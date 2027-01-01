#!/usr/bin/env python3
"""Check contrast ratios, target dimensions, and prose heuristics."""

import argparse
import json
import math
import os
from pathlib import Path
import re
import stat
import sys

MAX_AUDIT_BYTES = 5 * 1024 * 1024
HEX_PATTERN = re.compile(r"\A#[0-9a-fA-F]+\Z", re.ASCII)
CONTRAST_THRESHOLDS = {
    ("aa", "normal"): 4.5, ("aa", "large"): 3.0, ("aa", "ui"): 3.0,
    ("aaa", "normal"): 7.0, ("aaa", "large"): 4.5, ("aaa", "ui"): 3.0,
}
TOUCH_MIN_BY_PLATFORM = {"web": 44.0, "ios": 44.0, "android": 48.0}
AA_TARGET_MIN = 24.0
# WCAG 2.2 large text: >= 18pt (24px) or >= 14pt bold (14 * 96 / 72 = 18.666..px).
LARGE_TEXT_PX = 24.0
LARGE_BOLD_TEXT_PX = 14 * 96 / 72
PROSE_SPACING_GUIDELINES = (
    ("line_height", 1.5, "line-height"),
    ("paragraph_spacing", 2.0, "paragraph-spacing"),
    ("letter_spacing", 0.12, "letter-spacing"),
    ("word_spacing", 0.16, "word-spacing"),
)
AUDIT_SPECS = {
    "contrasts": ({"fg", "bg"}, {"canvas", "fg_alpha", "level", "kind", "font_size", "bold", "label"}),
    "targets": ({"width", "height"}, {"spacing", "platform", "mode", "label"}),
    "prose": ({"chars"}, {"line_height", "paragraph_spacing", "letter_spacing", "word_spacing", "viewport", "label"}),
}


class InputError(ValueError):
    """Raised when CLI arguments, colors, dimensions, or JSON inputs are invalid."""


def safe_text(value: str) -> str:
    """Escape control characters and non-ASCII code points into printable ASCII."""
    return "".join(ch if 32 <= ord(ch) < 127 else ascii(ch)[1:-1] for ch in value)


class Parser(argparse.ArgumentParser):
    """ArgumentParser that sanitizes error messages against control-character injection."""

    def error(self, message: str) -> None:
        super().error(safe_text(message))


def require_finite(value, name: str, *, min_val=None, exclusive_min=False, max_val=None) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise InputError(f"{name} must be a number.")
    try:
        num = float(value)
    except OverflowError as exc:
        raise InputError(f"{name} must be finite.") from exc
    if not math.isfinite(num):
        raise InputError(f"{name} must be finite.")
    if min_val is not None and (num <= min_val if exclusive_min else num < min_val):
        raise InputError(f"{name} must be {'>' if exclusive_min else '>='} {min_val}.")
    if max_val is not None and num > max_val:
        raise InputError(f"{name} must be <= {max_val}.")
    return num


def require_int(value, name: str, *, min_val: int = 1) -> int:
    if isinstance(value, bool) or not isinstance(value, int) or value < min_val:
        raise InputError(f"{name} must be an integer >= {min_val}.")
    return value


def require_choice(value, name: str, choices: tuple) -> str:
    if not isinstance(value, str):
        raise InputError(f"{name} must be a string.")
    lowered = value.lower()
    if lowered not in choices:
        raise InputError(f"Invalid {name}: {safe_text(value)}")
    return lowered


def require_optional_text(value, name: str):
    if value is None:
        return None
    if not isinstance(value, str):
        raise InputError(f"{name} must be a string.")
    return safe_text(value)


def parse_hex_color(raw, name: str, *, allow_alpha: bool = False):
    if not isinstance(raw, str) or not HEX_PATTERN.fullmatch(raw):
        raise InputError(f"Invalid {name} hex color: {safe_text(str(raw))}")
    body = raw[1:]
    if len(body) == 3:
        return tuple(int(ch * 2, 16) / 255.0 for ch in body), None
    if len(body) == 6:
        return tuple(int(body[i : i + 2], 16) / 255.0 for i in (0, 2, 4)), None
    if len(body) == 8 and allow_alpha:
        r, g, b, a = (int(body[i : i + 2], 16) / 255.0 for i in (0, 2, 4, 6))
        return (r, g, b), a
    allowed = "#RGB, #RRGGBB, or #RRGGBBAA" if allow_alpha else "#RGB or #RRGGBB"
    raise InputError(f"Invalid {name} hex length ({allowed}): {safe_text(raw)}")


def format_hex_rgb(rgb) -> str:
    return "#{:02x}{:02x}{:02x}".format(*(max(0, min(255, round(c * 255.0))) for c in rgb))


def linearize_srgb(channel: float) -> float:
    return channel / 12.92 if channel <= 0.04045 else ((channel + 0.055) / 1.055) ** 2.4


def relative_luminance(rgb) -> float:
    r, g, b = (linearize_srgb(c) for c in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def blend_over(fg, bg, alpha: float):
    inv = 1.0 - alpha
    return tuple(f * alpha + b * inv for f, b in zip(fg, bg))


def resolve_contrast_colors(spec: dict):
    fg_rgb, fg_hex_alpha = parse_hex_color(spec["fg"], "fg", allow_alpha=True)
    bg_rgb, bg_hex_alpha = parse_hex_color(spec["bg"], "bg", allow_alpha=True)
    canvas_raw = spec.get("canvas")
    if bg_hex_alpha is not None and bg_hex_alpha < 1.0 and canvas_raw is None:
        raise InputError("--bg with alpha requires --canvas.")
    if canvas_raw is not None:
        canvas_rgb, _ = parse_hex_color(canvas_raw, "canvas", allow_alpha=False)
        bg_rgb = blend_over(bg_rgb, canvas_rgb, 1.0 if bg_hex_alpha is None else bg_hex_alpha)
    fg_alpha_arg = spec.get("fg_alpha")
    if fg_hex_alpha is not None and fg_alpha_arg is not None:
        raise InputError("Specify alpha via #RRGGBBAA or fg_alpha, not both.")
    fg_alpha = (
        require_finite(fg_alpha_arg, "fg_alpha", min_val=0.0, max_val=1.0)
        if fg_alpha_arg is not None
        else (1.0 if fg_hex_alpha is None else fg_hex_alpha)
    )
    return blend_over(fg_rgb, bg_rgb, fg_alpha), bg_rgb, fg_alpha


def evaluate_contrast(spec: dict) -> dict:
    level = require_choice(spec.get("level", "aa"), "level", ("aa", "aaa"))
    kind = require_choice(spec.get("kind", "normal"), "kind", ("normal", "large", "ui"))
    bold = spec.get("bold", False)
    if not isinstance(bold, bool):
        raise InputError("bold must be a boolean.")
    font_size = spec.get("font_size")
    if font_size is not None:
        if kind == "ui":
            raise InputError("font_size cannot be used with kind 'ui'.")
        px = require_finite(font_size, "font_size", min_val=0.0, exclusive_min=True)
        kind = "large" if (px >= LARGE_TEXT_PX or (bold and px >= LARGE_BOLD_TEXT_PX)) else "normal"
    eff_fg, eff_bg, fg_alpha = resolve_contrast_colors(spec)
    fg_lum, bg_lum = relative_luminance(eff_fg), relative_luminance(eff_bg)
    ratio = (max(fg_lum, bg_lum) + 0.05) / (min(fg_lum, bg_lum) + 0.05)
    required = CONTRAST_THRESHOLDS[(level, kind)]
    passed = ratio >= required
    warnings = []
    if kind in ("normal", "large") and bg_lum < 0.15:
        r, g, b = eff_fg
        if r >= 0.7 and r > 1.8 * g and r > 1.8 * b:
            warnings.append("Saturated red text on dark surface can blur; add margin or soften hue.")
    if passed and ratio < required + 0.2:
        warnings.append(f"Thin contrast margin ({ratio:.2f}:1 vs {required:.1f}:1 threshold).")
    disp_ratio = round(ratio, 4)
    if not passed and disp_ratio >= required:
        disp_ratio = math.floor(ratio * 10000) / 10000
    return {
        "command": "contrast", "pass": passed, "label": require_optional_text(spec.get("label"), "label"),
        "fg": safe_text(spec["fg"].lower()), "bg": safe_text(spec["bg"].lower()),
        "composited_fg": format_hex_rgb(eff_fg), "fg_alpha": round(fg_alpha, 4),
        "fg_luminance": round(fg_lum, 6), "bg_luminance": round(bg_lum, 6),
        "ratio": disp_ratio, "level": level, "kind": kind,
        "required_ratio": required, "warnings": warnings,
    }


def evaluate_target(spec: dict) -> dict:
    width = require_finite(spec["width"], "width", min_val=0.0, exclusive_min=True)
    height = require_finite(spec["height"], "height", min_val=0.0, exclusive_min=True)
    spacing_raw = spec.get("spacing")
    spacing = require_finite(spacing_raw, "spacing", min_val=0.0) if spacing_raw is not None else None
    platform = require_choice(spec.get("platform", "web"), "platform", ("web", "ios", "android"))
    mode = require_choice(spec.get("mode", "touch"), "mode", ("aa", "touch"))
    aa_pass = width >= AA_TARGET_MIN and height >= AA_TARGET_MIN
    touch_min = TOUCH_MIN_BY_PLATFORM[platform]
    touch_pass = width >= touch_min and height >= touch_min
    passed = aa_pass if mode == "aa" else touch_pass
    warnings = []
    if mode == "aa":
        if not aa_pass:
            warnings.append("Check WCAG 2.5.8 exceptions separately. The spacing exception requires target geometry.")
        elif not touch_pass:
            warnings.append(f"Target meets the 24px AA size floor. {platform} touch guidance is {int(touch_min)}px.")
    return {
        "command": "target", "pass": passed, "aa_minimum_pass": aa_pass,
        "label": require_optional_text(spec.get("label"), "label"),
        "width": width, "height": height, "spacing": spacing, "platform": platform, "mode": mode,
        "required_aa": AA_TARGET_MIN, "required_touch": touch_min, "warnings": warnings,
    }


def evaluate_prose(spec: dict) -> dict:
    chars = require_int(spec["chars"], "chars", min_val=1)
    viewport = require_choice(spec.get("viewport", "standard"), "viewport", ("standard", "narrow"))
    chars_pass = 13 <= chars <= 80
    failed_checks = [] if chars_pass else ["chars"]
    warnings = []
    if chars_pass and chars > 75:
        warnings.append("Line length is above the suggested 50-75 character range.")
    elif chars_pass and viewport == "standard" and chars < 50:
        warnings.append("Line length is below the suggested 50-75 character range for a standard viewport.")
    spacings = {}
    for key, threshold, label in PROSE_SPACING_GUIDELINES:
        raw = spec.get(key)
        if raw is None:
            spacings[key] = None
            continue
        val = require_finite(raw, key, min_val=0.0, exclusive_min=(key == "line_height"))
        spacings[key] = val
        if val < threshold:
            failed_checks.append(label)
    return {
        "command": "prose", "pass": not failed_checks, "assessment": "readability_heuristic",
        "label": require_optional_text(spec.get("label"), "label"),
        "chars": chars, "viewport": viewport, "chars_pass": chars_pass,
        **spacings, "failed_checks": failed_checks, "warnings": warnings,
    }


def validate_item_keys(item, required: set, optional: set, context: str) -> None:
    if not isinstance(item, dict):
        raise InputError(f"{context} entry must be a JSON object.")
    missing = required - item.keys()
    if missing:
        raise InputError(f"{context} missing required fields: {', '.join(sorted(missing))}.")
    unknown = item.keys() - (required | optional)
    if unknown:
        bad = ", ".join(safe_text(str(k)) for k in sorted(unknown))
        raise InputError(f"{context} has unknown fields: {bad}.")


def reject_json_constant(token: str) -> None:
    raise InputError(f"Non-standard JSON constant not allowed: {safe_text(token)}")


def load_audit_spec(file_path: str) -> dict:
    path = Path(file_path)
    try:
        with path.open("rb") as handle:
            if not stat.S_ISREG(os.fstat(handle.fileno()).st_mode):
                raise InputError(f"Audit file must be a regular file: {safe_text(file_path)}")
            raw = handle.read(MAX_AUDIT_BYTES + 1)
        if len(raw) > MAX_AUDIT_BYTES:
            raise InputError(f"Audit file exceeds {MAX_AUDIT_BYTES} byte limit.")
        data = json.loads(raw.decode("utf-8"), parse_constant=reject_json_constant)
    except (OSError, UnicodeDecodeError, ValueError, RecursionError) as exc:
        if isinstance(exc, InputError):
            raise
        raise InputError(f"Cannot parse audit JSON: {safe_text(str(exc))}") from exc
    if not isinstance(data, dict):
        raise InputError("Audit JSON root must be an object.")
    unknown = set(data.keys()) - set(AUDIT_SPECS)
    if unknown:
        bad = ", ".join(safe_text(str(k)) for k in sorted(unknown))
        raise InputError(f"Unknown audit sections: {bad}.")
    for section in AUDIT_SPECS:
        if section in data and not isinstance(data[section], list):
            raise InputError(f"Audit section '{section}' must be a list.")
    return data


def run_audit(file_path: str) -> dict:
    data = load_audit_spec(file_path)
    evaluators = {"contrasts": evaluate_contrast, "targets": evaluate_target, "prose": evaluate_prose}
    results = []
    for section, (req, opt) in AUDIT_SPECS.items():
        for idx, item in enumerate(data.get(section, [])):
            validate_item_keys(item, req, opt, f"{section}[{idx}]")
            res = evaluators[section](item)
            res["category"], res["index"] = section, idx
            results.append(res)
    if not results:
        raise InputError("Audit JSON contains no checks to evaluate.")
    passed_count = sum(1 for r in results if r["pass"])
    failed_count = len(results) - passed_count
    return {
        "command": "audit", "pass": failed_count == 0, "file": safe_text(file_path),
        "summary": {
            "total": len(results), "passed": passed_count,
            "failed": failed_count, "warnings": sum(len(r["warnings"]) for r in results),
        },
        "results": results,
    }


def format_text_result(data: dict) -> str:
    cmd, status = data["command"], ("PASS" if data["pass"] else "FAIL")
    label = f" [{data['label']}]" if data.get("label") else ""
    lines = []
    if cmd == "contrast":
        lines.append(f"{status}{label}: ratio {data['ratio']:.4f}:1 ({data['level'].upper()} {data['kind']} >= {data['required_ratio']:.1f}:1)")
    elif cmd == "target":
        req = data["required_aa"] if data["mode"] == "aa" else data["required_touch"]
        lines.append(f"{status}{label}: {data['width']:g}x{data['height']:g} ({data['platform']} {data['mode']} >= {req:g}, aa_floor={data['aa_minimum_pass']})")
    elif cmd == "prose":
        failed = ", ".join(data["failed_checks"]) if data["failed_checks"] else "none"
        lines.append(f"{status}{label}: prose heuristic, {data['chars']} characters ({data['viewport']}, failed={failed})")
    elif cmd == "audit":
        s = data["summary"]
        lines.append(f"{status}: {s['passed']}/{s['total']} passed, {s['failed']} failed, {s['warnings']} warnings ({data['file']})")
    lines.extend(f"WARN: {safe_text(w)}" for w in data.get("warnings", []))
    return "\n".join(lines)


def build_parser() -> Parser:
    parser = Parser(prog="ui_ux_check.py", description=__doc__)
    parser.add_argument("--json", dest="root_json", action="store_true", help="Emit JSON output")
    sub = parser.add_subparsers(dest="command", required=True)
    p_c = sub.add_parser("contrast", help="Check WCAG 2.2 contrast ratio")
    p_c.add_argument("--fg", required=True, help="Foreground hex (#RGB, #RRGGBB, #RRGGBBAA)")
    p_c.add_argument("--bg", required=True, help="Background hex (#RGB, #RRGGBB)")
    p_c.add_argument("--canvas", help="Opaque canvas hex if --bg has alpha")
    p_c.add_argument("--fg-alpha", type=float, help="Foreground alpha in [0.0, 1.0]")
    p_c.add_argument("--level", type=str.lower, choices=("aa", "aaa"), default="aa")
    p_c.add_argument("--kind", type=str.lower, choices=("normal", "large", "ui"), default="normal")
    p_c.add_argument("--font-size", type=float, help="Font size in px to classify normal vs large")
    p_c.add_argument("--bold", action="store_true", help="Mark text as bold (14pt large text threshold)")
    p_c.add_argument("--label", help="Optional sanitized label")
    p_c.add_argument("--json", dest="sub_json", action="store_true", help="Emit JSON output")
    p_t = sub.add_parser("target", help="Check dimensions against the AA size floor or platform touch guidance")
    p_t.add_argument("--width", type=float, required=True, help="Target width (> 0)")
    p_t.add_argument("--height", type=float, required=True, help="Target height (> 0)")
    p_t.add_argument("--spacing", type=float, help="Record a gap in px (>= 0) for manual review")
    p_t.add_argument("--platform", type=str.lower, choices=("web", "ios", "android"), default="web")
    p_t.add_argument("--mode", type=str.lower, choices=("aa", "touch"), default="touch")
    p_t.add_argument("--label", help="Optional sanitized label")
    p_t.add_argument("--json", dest="sub_json", action="store_true", help="Emit JSON output")
    p_p = sub.add_parser("prose", help="Check line length and authored spacing against readability heuristics")
    p_p.add_argument("--chars", type=int, required=True, help="Characters per line (> 0)")
    p_p.add_argument("--line-height", type=float, help="Line-height multiplier (>= 1.5)")
    p_p.add_argument("--paragraph-spacing", type=float, help="Paragraph spacing multiple (>= 2.0)")
    p_p.add_argument("--letter-spacing", type=float, help="Letter spacing in em (>= 0.12)")
    p_p.add_argument("--word-spacing", type=float, help="Word spacing in em (>= 0.16)")
    p_p.add_argument("--viewport", type=str.lower, choices=("standard", "narrow"), default="standard")
    p_p.add_argument("--label", help="Optional sanitized label")
    p_p.add_argument("--json", dest="sub_json", action="store_true", help="Emit JSON output")
    p_a = sub.add_parser("audit", help="Run batch checks from a JSON specification")
    p_a.add_argument("--file", required=True, help="Path to JSON audit file")
    p_a.add_argument("--json", dest="sub_json", action="store_true", help="Emit JSON output")
    return parser


def dispatch_args(args: argparse.Namespace) -> dict:
    if args.command == "contrast":
        keys = ("fg", "bg", "canvas", "fg_alpha", "level", "kind", "font_size", "bold", "label")
        return evaluate_contrast({k: getattr(args, k) for k in keys})
    if args.command == "target":
        keys = ("width", "height", "spacing", "platform", "mode", "label")
        return evaluate_target({k: getattr(args, k) for k in keys})
    if args.command == "prose":
        keys = ("chars", "line_height", "paragraph_spacing", "letter_spacing", "word_spacing", "viewport", "label")
        return evaluate_prose({k: getattr(args, k) for k in keys})
    if args.command == "audit":
        return run_audit(args.file)
    raise InputError(f"Unsupported command: {safe_text(str(args.command))}")


def main(argv=None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    use_json = bool(getattr(args, "root_json", False) or getattr(args, "sub_json", False))
    try:
        result = dispatch_args(args)
    except InputError as exc:
        print(f"ERROR: {safe_text(str(exc))}", file=sys.stderr)
        return 2
    print(json.dumps(result, indent=2, ensure_ascii=True) if use_json else format_text_result(result))
    return 0 if result["pass"] else 1


if __name__ == "__main__":
    sys.exit(main())
