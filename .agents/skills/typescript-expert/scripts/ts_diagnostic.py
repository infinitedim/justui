#!/usr/bin/env python3
"""Inspect or check a TypeScript project with its installed compiler."""

import argparse
from dataclasses import dataclass
import json
import math
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory, TemporaryFile


CONFIG_OUTPUT_LIMIT = 4 * 1024 * 1024
CHECK_OUTPUT_LIMIT = 512 * 1024
DIAGNOSTIC = re.compile(r"^(?:(.+\(\d+,\d+\)):[ ]*)?error (TS\d{4,}):", re.ASCII)
OPTION_ERROR_CODES = {
    "TS5023", "TS5024", "TS5025", "TS5052", "TS5053", "TS5055", "TS5058",
    "TS5069", "TS5074", "TS5083", "TS5088", "TS5090", "TS5095", "TS5096",
    "TS5098", "TS5101", "TS5107", "TS5110", "TS5112", "TS6046", "TS6064",
    "TS6379", "TS18002", "TS18003",
}
METRIC = re.compile(
    r"^([A-Za-z ]+):[ ]*(\d+(?:\.\d+)?[ ]*(?:s|ms|K|KB|MB|GB|KiB|MiB|GiB)?)$",
    re.ASCII,
)
VERSION_PATTERN = re.compile(r"Version (\d+\.\d+\.\d+(?:[-.][A-Za-z0-9.-]+)?)", re.ASCII)
METRICS = {
    "Files", "Lines of Library", "Lines of Definitions", "Lines of TypeScript",
    "Identifiers", "Symbols", "Types", "Instantiations", "Memory used",
    "Parse time", "Bind time", "Check time", "Emit time", "Total time",
}
SUMMARY_OPTIONS = (
    "target", "module", "moduleResolution", "strict", "noUncheckedIndexedAccess",
    "exactOptionalPropertyTypes", "incremental", "composite", "noCheck",
)


class Unavailable(Exception):
    """Required compiler or configuration evidence is missing."""


@dataclass
class CompilerResult:
    returncode: int
    stdout: str
    stderr: str
    truncated: bool


def safe_text(text):
    return "".join(char if 32 <= ord(char) < 127 else ascii(char)[1:-1] for char in text)


class Parser(argparse.ArgumentParser):
    def error(self, message):
        super().error(safe_text(message))


def timeout_seconds(value):
    try:
        number = float(value)
    except ValueError as exc:
        raise argparse.ArgumentTypeError("expected seconds") from exc
    if not math.isfinite(number) or number <= 0:
        raise argparse.ArgumentTypeError("expected positive finite seconds")
    return number


def select_config(project, cwd):
    if project is None:
        for directory in (cwd, *cwd.parents):
            config = directory / "tsconfig.json"
            if config.is_file():
                return config.resolve()
        raise Unavailable("No tsconfig.json found. Select a project with --project.")
    path = Path(project).resolve()
    if path.is_dir():
        path = path / "tsconfig.json"
    if not path.is_file():
        raise Unavailable(f"Project config does not exist: {path}")
    return path.resolve()


def compiler_command(project_dir):
    for directory in (project_dir, *project_dir.parents):
        package = directory / "node_modules" / "typescript"
        manifest = package / "package.json"
        if manifest.is_file():
            break
    else:
        raise Unavailable("No installed TypeScript compiler found for this project.")

    try:
        metadata = json.loads(manifest.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise Unavailable("Cannot read the installed TypeScript package manifest.") from exc
    if not isinstance(metadata, dict) or metadata.get("name") != "typescript":
        raise Unavailable("The installed compiler package must be named typescript.")
    bins = metadata.get("bin")
    executable = bins.get("tsc") if isinstance(bins, dict) else None
    if not isinstance(executable, str) or not executable or Path(executable).is_absolute():
        raise Unavailable("The installed TypeScript package has no supported tsc launcher.")
    package = package.resolve()
    launcher = (package / executable).resolve()
    if package not in launcher.parents or not launcher.is_file():
        raise Unavailable("The installed tsc launcher must be a file in its compiler package.")
    node = shutil.which("node")
    if not node:
        raise Unavailable("Node.js is required for the installed TypeScript package launcher.")
    return [node, str(launcher)]


def run_compiler(command, cwd, timeout, output_limit):
    env = os.environ.copy()
    # External Node instrumentation can execute hooks or write side files.
    for key in ("NODE_OPTIONS", "NODE_PATH", "NODE_COMPILE_CACHE", "NODE_V8_COVERAGE"):
        env.pop(key, None)
    env["NODE_DISABLE_COMPILE_CACHE"] = "1"
    try:
        with TemporaryFile() as stdout, TemporaryFile() as stderr:
            completed = subprocess.run(
                command, cwd=cwd, env=env, stdin=subprocess.DEVNULL,
                stdout=stdout, stderr=stderr, timeout=timeout, check=False,
            )
            stdout.seek(0)
            stderr.seek(0)
            output = stdout.read(output_limit + 1)
            errors = stderr.read(output_limit + 1)
    except subprocess.TimeoutExpired as exc:
        raise Unavailable(f"TypeScript compiler timed out after {timeout:g}s.") from exc
    except OSError as exc:
        raise Unavailable(f"Cannot run the local TypeScript compiler: {exc.strerror}") from exc
    return CompilerResult(
        completed.returncode,
        output[:output_limit].decode("utf-8", errors="replace"),
        errors[:output_limit].decode("utf-8", errors="replace"),
        len(output) > output_limit or len(errors) > output_limit,
    )


def compiler_diagnostics(result):
    lines = (*result.stdout.splitlines(), *result.stderr.splitlines())
    return [match.groups() for line in lines if (match := DIAGNOSTIC.match(line))]


def config_evidence(command, config, cwd, timeout):
    result = run_compiler(
        [*command, "--project", str(config), "--showConfig", "--pretty", "false"],
        cwd, timeout, CONFIG_OUTPUT_LIMIT,
    )
    if result.truncated:
        raise Unavailable("Effective TypeScript configuration exceeded the output limit.")
    if result.returncode != 0:
        print_diagnostics(compiler_diagnostics(result))
        raise Unavailable(f"Cannot resolve TypeScript configuration (compiler exit {result.returncode}).")
    try:
        effective = json.loads(result.stdout)
    except ValueError as exc:
        raise Unavailable("Compiler did not return valid effective configuration JSON.") from exc
    if not isinstance(effective, dict) or not isinstance(effective.get("compilerOptions"), dict):
        raise Unavailable("Compiler did not report effective compiler options.")
    roots = effective.get("files")
    if not roots and effective.get("references"):
        raise Unavailable("Solution config has references but no root files. Select a leaf with --project.")
    if not isinstance(roots, list) or not roots or any(not isinstance(file, str) or not file for file in roots):
        raise Unavailable("Effective configuration does not contain any verified root files.")
    return effective["compilerOptions"], len(roots)


def print_diagnostics(diagnostics):
    # Codes and locations remain useful without echoing source-derived messages.
    for location, code in diagnostics[:12]:
        suffix = f" at {safe_text(location[:300])}" if location else ""
        print(f"  {safe_text(code)}{suffix}", file=sys.stderr)
    if len(diagnostics) > 12:
        print(f"  {len(diagnostics) - 12} more diagnostics", file=sys.stderr)


def is_config_diagnostic(location, code, config, cwd):
    if code in OPTION_ERROR_CODES:
        return True
    if not location:
        return False
    candidate = Path(location.rsplit("(", 1)[0])
    try:
        resolved = candidate.resolve() if candidate.is_absolute() else (cwd / candidate).resolve()
    except OSError:
        resolved = candidate
    if resolved == config:
        return True
    return candidate.name.startswith(("tsconfig", "jsconfig")) and candidate.suffix in {".json", ".jsonc"}


def compiler_exit_code(result, config=None, cwd=None):
    diagnostics = compiler_diagnostics(result)
    print_diagnostics(diagnostics)
    if result.truncated:
        raise Unavailable("Compiler output exceeded the capture limit.")
    if result.returncode == 0 and not diagnostics:
        return 0
    if result.returncode not in (1, 2) or not diagnostics:
        raise Unavailable(f"Compiler did not complete a recognized check (exit {result.returncode}).")
    if any(is_config_diagnostic(location, code, config, cwd or Path.cwd()) for location, code in diagnostics):
        raise Unavailable("Compiler rejected the effective project configuration.")
    print(f"FAIL: {len(diagnostics)} compiler diagnostics (exit {result.returncode}).", file=sys.stderr)
    return 1


def show_summary(config, cwd, version, options, root_count):
    project = os.path.relpath(config, cwd) if config.drive == cwd.drive else str(config)
    print(f"Project: {safe_text(project)}")
    print(f"TypeScript: {safe_text(version)} (installed package launcher)")
    print(f"Root files: {root_count}")
    settings = [
        f"{name}={safe_text(json.dumps(options[name], ensure_ascii=True)[:120])}"
        for name in SUMMARY_OPTIONS if name in options
    ]
    if settings:
        print("Effective options: " + ", ".join(settings))


def show_metrics(result):
    rows = []
    for line in result.stdout.splitlines():
        match = METRIC.fullmatch(line.strip(" \r"))
        if match and match[1] in METRICS:
            rows.append(safe_text(f"{match[1]}: {match[2].strip(' ')}"))
    if not rows:
        raise Unavailable("This compiler did not emit recognized performance metrics.")
    print("Cold compiler run (one sample, isolated build-info cache):")
    for row in rows:
        print(f"  {row}")


def check_project(command, config, options, args, cwd):
    if options.get("noCheck"):
        raise Unavailable("The project enables noCheck. Use a config that performs type checking.")
    for option in ("generateTrace", "generateCpuProfile"):
        if options.get(option):
            raise Unavailable(f"The project enables {option}, which writes profiling files.")
    check = [*command, "--project", str(config), "--noEmit", "--pretty", "false"]
    if args.mode == "perf":
        check.append("--extendedDiagnostics")
    with TemporaryDirectory(prefix="typescript-diagnostic-") as scratch:
        if options.get("incremental") or options.get("composite") or "tsBuildInfoFile" in options:
            check.extend(("--tsBuildInfoFile", str(Path(scratch) / "isolated.tsbuildinfo")))
        result = run_compiler(check, cwd, args.timeout, CHECK_OUTPUT_LIMIT)
    exit_code = compiler_exit_code(result, config, cwd)
    if exit_code:
        return exit_code
    if args.mode == "perf":
        show_metrics(result)
    print("PASS: compiler check completed.")
    return 0


def main():
    parser = Parser(prog="ts_diagnostic.py", description=__doc__)
    parser.add_argument("--project", help="Path to a tsconfig file or its directory")
    parser.add_argument("--mode", choices=("config", "check", "perf"), default="check")
    parser.add_argument("--timeout", type=timeout_seconds, default=60.0, help="Seconds per compiler process (default 60)")
    args = parser.parse_args()
    cwd = Path.cwd()
    try:
        config = select_config(args.project, cwd)
        command = compiler_command(config.parent)
        result = run_compiler([*command, "--version"], cwd, args.timeout, 4096)
        version = VERSION_PATTERN.fullmatch(result.stdout.strip(" \r\n"))
        if result.returncode != 0 or result.truncated or not version:
            raise Unavailable("Installed TypeScript launcher did not report a compiler version.")
        options, root_count = config_evidence(command, config, cwd, args.timeout)
        show_summary(config, cwd, version[1], options, root_count)
        if args.mode == "config":
            print("Configuration inspected.")
            return 0
        return check_project(command, config, options, args, cwd)
    except (Unavailable, OSError, RuntimeError, ValueError) as exc:
        print(f"UNAVAILABLE: {safe_text(str(exc))}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
