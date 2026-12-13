import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest


SKILL = Path(__file__).resolve().parents[1]
SCRIPT = SKILL / "scripts" / "ts_diagnostic.py"
REPO = SKILL.parents[2]
LOCAL_TYPESCRIPT = REPO / "apps" / "docs" / "node_modules" / "typescript"

FAKE_COMPILER = """
const fs = require('node:fs');
const args = process.argv.slice(2);
const scenario = process.env.JUSTUI_TS_DIAGNOSTIC_TEST;
if (args.includes('--version')) {
  console.log('Version 6.0.3');
} else if (args.includes('--showConfig')) {
  if (scenario === 'malformed') {
    console.error('error TS5023: Unknown compiler option.');
    process.exitCode = 2;
  } else if (scenario === 'bad-json') {
    console.log('not valid JSON');
  } else {
    const files = scenario === 'solution' ? [] : ['./index.ts'];
    const compilerOptions = { strict: true, incremental: true };
    if (scenario === 'nocheck') compilerOptions.noCheck = true;
    if (scenario === 'generate-trace') compilerOptions.generateTrace = './trace';
    if (scenario === 'target-del') compilerOptions.target = 'ES2022\x7f';
    if (scenario === 'non-incremental') delete compilerOptions.incremental;
    const config = { compilerOptions, files };
    if (scenario === 'solution') config.references = [{path: './child'}];
    console.log(JSON.stringify(config));
  }
} else if (scenario === 'timeout') {
  setTimeout(() => {}, 10000);
} else if (scenario === 'diagnostic' || scenario === 'inconsistent') {
  console.error('index.ts(1,7): error TS2322: Type a cannot be used.\\u001b\\u202e');
  process.exitCode = scenario === 'diagnostic' ? 2 : 0;
} else if (scenario === 'config-error') {
  console.error('tsconfig.json(1,1): error TS5101: An option has been deprecated.');
  process.exitCode = 2;
} else if (scenario === 'config-error-no-loc') {
  console.error('error TS18003: No inputs were found.');
  process.exitCode = 2;
} else if (scenario === 'silent-failure') {
  process.exitCode = 2;
} else if (scenario === 'large-failure') {
  console.log('x'.repeat(700000));
  console.error('index.ts(1,7): error TS2322: Type a cannot be used.');
  process.exitCode = 2;
} else {
    if (args.includes('--tsBuildInfoFile')) {
      const cache = args[args.indexOf('--tsBuildInfoFile') + 1];
      if (!args.includes('--noEmit') || !cache || cache.startsWith(process.cwd())) {
        throw new Error('Missing isolated cache or noEmit');
      }
      fs.writeFileSync(cache, 'fixture');
    } else if (!args.includes('--noEmit')) {
      throw new Error('Missing noEmit');
    }
    if (args.includes('--extendedDiagnostics') && scenario !== 'no-metrics') {
      if (scenario === 'bad-metrics') {
        console.log('Files: 1\\x1fs\\nFiles: \\u0661\\u0662s\\nFiles:\\t25');
      } else {
        console.log('Files:  25\\nInstantiations: 12\\nCheck time: 0.02s\\nTotal time: 0.05s');
        console.log('Unrequested detail');
      }
    }
}
"""


@unittest.skipUnless(shutil.which("node"), "Node is required by the compiler fixture")
class DiagnosticsFixture(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix="justui-ts-diagnostic-test-")
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve()
        self.workdir = self.root / "apps" / "example"
        self.workdir.mkdir(parents=True)
        self.config = self.workdir / "tsconfig.json"
        self.config.write_text('{"files":["index.ts"]}', encoding="ascii")
        (self.workdir / "index.ts").write_text("export const value = 1;\n", encoding="ascii")

    def run_helper(self, *args, scenario="", cwd=None):
        env = dict(os.environ, JUSTUI_TS_DIAGNOSTIC_TEST=scenario)
        if os.name == "posix":
            # The old helper spawned npx. Keep its failing regression offline.
            stub = self.root / "npx"
            stub.write_text("#!/bin/sh\nexit 127\n", encoding="ascii")
            stub.chmod(0o700)
            env["PATH"] = f"{self.root}{os.pathsep}{env.get('PATH', '')}"
        return subprocess.run(
            [sys.executable, str(SCRIPT), *args],
            cwd=cwd or self.workdir,
            env=env,
            capture_output=True,
            text=True,
            timeout=20,
        )

    def install_fake_compiler(self):
        package = self.root / "node_modules" / "typescript"
        launcher = package / "bin" / "tsc"
        launcher.parent.mkdir(parents=True)
        launcher.write_text(FAKE_COMPILER, encoding="ascii")
        (package / "package.json").write_text(
            '{"name":"typescript","bin":{"tsc":"./bin/tsc"}}', encoding="ascii"
        )
        return package

    def assert_failure(self, result, exit_code):
        self.assertEqual(result.returncode, exit_code, result.stdout + result.stderr)
        self.assertNotIn("PASS", result.stdout)

    @unittest.skipUnless(os.name == "posix", "Legacy npx stub requires POSIX")
    def test_compiler_unavailable_never_passes(self):
        result = self.run_helper()
        self.assert_failure(result, 2)
        self.assertIn("compiler", result.stderr.lower())

    def test_project_from_workspace_and_nearest_config(self):
        self.install_fake_compiler()
        result = self.run_helper("--project", "apps/example", "--mode", "config", cwd=self.root)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("strict=true", result.stdout)
        self.assertIn("Root files: 1", result.stdout)
        child = self.workdir / "nested"
        child.mkdir()
        result = self.run_helper(cwd=child)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("PASS", result.stdout)
        self.assertFalse(list(self.root.rglob("*.tsbuildinfo")))

    def test_reports_launcher_and_config_failures(self):
        self.install_fake_compiler()
        for scenario in ("malformed", "bad-json", "config-error", "silent-failure", "solution", "inconsistent"):
            with self.subTest(scenario=scenario):
                self.assert_failure(self.run_helper(scenario=scenario), 2)
        self.assert_failure(self.run_helper("--project", "missing.json"), 2)

    def test_reports_compiler_diagnostics_without_terminal_controls(self):
        self.install_fake_compiler()
        result = self.run_helper(scenario="diagnostic")
        self.assert_failure(result, 1)
        self.assertIn("TS2322", result.stderr)
        self.assertNotIn("\x1b", result.stderr)
        self.assertNotIn("\u202e", result.stderr)

    def test_truncated_output_cannot_be_reported_as_clean(self):
        self.install_fake_compiler()
        result = self.run_helper(scenario="large-failure")
        self.assertIn(result.returncode, (1, 2))
        self.assertNotIn("PASS", result.stdout)
        self.assertLess(len(result.stdout + result.stderr), 8000)

    def test_timeout_is_unavailable(self):
        self.install_fake_compiler()
        result = self.run_helper("--timeout", "1", scenario="timeout")
        self.assert_failure(result, 2)
        self.assertIn("timed out", result.stderr)

    def test_perf_reports_filtered_metrics(self):
        self.install_fake_compiler()
        result = self.run_helper("--mode", "perf")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("Cold", result.stdout)
        self.assertIn("Instantiations: 12", result.stdout)
        self.assertIn("Check time: 0.02s", result.stdout)
        self.assertNotIn("Unrequested detail", result.stdout)
        self.assertFalse(list(self.root.rglob("*.tsbuildinfo")))

    def test_rejects_unusable_options_and_sanitizes_summary(self):
        self.install_fake_compiler()
        for scenario in ("config-error-no-loc", "nocheck", "generate-trace"):
            with self.subTest(scenario=scenario):
                self.assert_failure(self.run_helper(scenario=scenario), 2)
        self.assert_failure(self.run_helper("--mode", "perf", scenario="no-metrics"), 2)
        self.assert_failure(self.run_helper("--mode", "perf", scenario="bad-metrics"), 2)
        sanitized = self.run_helper("--mode", "config", scenario="target-del")
        self.assertEqual(sanitized.returncode, 0, sanitized.stderr)
        self.assertNotIn("\x7f", sanitized.stdout)
        clean = self.run_helper(scenario="non-incremental")
        self.assertEqual(clean.returncode, 0, clean.stderr)
        self.assertFalse(list(self.root.rglob("*.tsbuildinfo")))

    def test_rejects_invalid_compiler_package_metadata(self):
        package = self.install_fake_compiler()
        outside = self.root / "outside.js"
        outside.write_text("console.log('bad');\n", encoding="ascii")
        (package / "package.json").write_text(
            '{"name":"typescript","bin":{"tsc":"../../outside.js"}}',
            encoding="ascii",
        )
        self.assert_failure(self.run_helper("--mode", "config"), 2)
        (package / "package.json").write_text(
            '{"name":"other-pkg","bin":{"tsc":"./bin/tsc"}}',
            encoding="ascii",
        )
        self.assert_failure(self.run_helper("--mode", "config"), 2)

    @unittest.skipUnless(
        LOCAL_TYPESCRIPT.is_dir() and os.name == "posix",
        "The JustUI TypeScript installation is unavailable for this integration fixture",
    )
    def test_installed_compiler_reads_jsonc_and_preserves_composite_cache(self):
        packages = self.root / "node_modules"
        packages.mkdir()
        (packages / "typescript").symlink_to(LOCAL_TYPESCRIPT, target_is_directory=True)
        (self.workdir / "base.json").write_text(
            "{ // inherited compiler settings\n"
            '  "compilerOptions":{"strict":true,"composite":true,'
            '"tsBuildInfoFile":"./keep.tsbuildinfo"},\n}\n',
            encoding="ascii",
        )
        self.config.write_text(
            json.dumps({"extends": "./base.json", "files": ["./index.ts"]}),
            encoding="ascii",
        )
        cache = self.workdir / "keep.tsbuildinfo"
        cache.write_bytes(b"baseline")
        config_result = self.run_helper("--mode", "config")
        self.assertEqual(config_result.returncode, 0, config_result.stderr)
        self.assertIn("strict=true", config_result.stdout)
        result = self.run_helper()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(cache.read_bytes(), b"baseline")
        self.assertEqual(list(self.workdir.glob("*.tsbuildinfo")), [cache])
        self.assertFalse((self.workdir / "index.js").exists())
        self.assertFalse((self.workdir / "index.d.ts").exists())
        (self.workdir / "index.ts").write_text(
            'export const value: number = "wrong";\n', encoding="ascii"
        )
        self.assert_failure(self.run_helper(), 1)

    @unittest.skipUnless(
        LOCAL_TYPESCRIPT.is_dir() and os.name == "posix",
        "The JustUI TypeScript installation is unavailable for this integration fixture",
    )
    def test_broken_imported_json_reports_project_diagnostic(self):
        packages = self.root / "node_modules"
        packages.mkdir()
        (packages / "typescript").symlink_to(LOCAL_TYPESCRIPT, target_is_directory=True)
        (self.workdir / "data.json").write_text("{ invalid", encoding="ascii")
        (self.workdir / "index.ts").write_text(
            'import data from "./data.json"; export const value = data;\n',
            encoding="ascii",
        )
        self.config.write_text(
            json.dumps({
                "compilerOptions": {
                    "resolveJsonModule": True,
                    "module": "ESNext",
                    "moduleResolution": "Bundler",
                },
                "files": ["./index.ts"],
            }),
            encoding="ascii",
        )
        result = self.run_helper()
        self.assert_failure(result, 1)
        self.assertIn("TS1136", result.stderr)


if __name__ == "__main__":
    unittest.main()
