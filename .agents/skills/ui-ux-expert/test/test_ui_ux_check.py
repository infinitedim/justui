import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

SKILL = Path(__file__).resolve().parents[1]
SCRIPT = SKILL / "scripts" / "ui_ux_check.py"
sys.path.insert(0, str(SKILL / "scripts"))

import ui_ux_check as check  # noqa: E402


class UiUxUnitTests(unittest.TestCase):
    def run_cli(self, *args):
        return subprocess.run(
            [sys.executable, "-B", str(SCRIPT), *args],
            capture_output=True,
            text=True,
            timeout=15,
        )

    def run_json(self, *args, expected_code=0):
        res = self.run_cli(*args)
        self.assertEqual(res.returncode, expected_code, res.stdout + res.stderr)
        self.assertEqual(res.stderr, "")
        return json.loads(res.stdout)

    def write_temp_json(self, tmpdir, name, content):
        path = Path(tmpdir) / name
        path.write_text(content if isinstance(content, str) else json.dumps(content), encoding="ascii")
        return path

    def test_contrast_wcag_boundaries_and_piecewise_srgb(self):
        self.assertAlmostEqual(check.linearize_srgb(10 / 255.0), (10 / 255.0) / 12.92, places=9)
        self.assertAlmostEqual(check.linearize_srgb(11 / 255.0), ((11 / 255.0 + 0.055) / 1.055) ** 2.4, places=9)
        black_white = self.run_json("contrast", "--fg", "#000000", "--bg", "#ffffff", "--json", expected_code=0)
        self.assertEqual(black_white["ratio"], 21.0)
        aa_pass = self.run_json("contrast", "--fg", "#767676", "--bg", "#ffffff", "--json", expected_code=0)
        self.assertTrue(aa_pass["pass"])
        self.assertGreater(aa_pass["ratio"], 4.5)
        self.assertTrue(any("Thin contrast margin" in w for w in aa_pass["warnings"]))
        aa_fail = self.run_json("contrast", "--fg", "#777777", "--bg", "#ffffff", "--json", expected_code=1)
        self.assertFalse(aa_fail["pass"])
        self.assertLess(aa_fail["ratio"], 4.5)

    def test_contrast_alpha_and_canvas_compositing(self):
        alpha_large = self.run_json(
            "contrast", "--fg", "#00000080", "--bg", "#ffffff", "--kind", "large", "--json", expected_code=0
        )
        self.assertAlmostEqual(alpha_large["ratio"], 4.0041, places=2)
        self.assertTrue(alpha_large["pass"])
        alpha_normal = self.run_json(
            "contrast", "--fg", "#000000", "--fg-alpha", "0.5", "--bg", "#ffffff", "--json", expected_code=1
        )
        self.assertFalse(alpha_normal["pass"])
        with_canvas = self.run_json(
            "contrast", "--fg", "#000000", "--bg", "#ffffff80", "--canvas", "#000000", "--json", expected_code=0
        )
        self.assertTrue(with_canvas["pass"])
        self.assertEqual(self.run_cli("contrast", "--fg", "#000000", "--bg", "#ffffff80", "--json").returncode, 2)
        self.assertEqual(self.run_cli("contrast", "--fg", "#00000080", "--fg-alpha", "0.5", "--bg", "#fff").returncode, 2)

    def test_contrast_font_size_levels_and_dark_red_warning(self):
        bold_large = self.run_json(
            "contrast", "--fg", "#777777", "--bg", "#ffffff", "--font-size", "18.67", "--bold", "--json", expected_code=0
        )
        self.assertEqual(bold_large["kind"], "large")
        nonbold_normal = self.run_json(
            "contrast", "--fg", "#777777", "--bg", "#ffffff", "--font-size", "18.66", "--json", expected_code=1
        )
        self.assertEqual(nonbold_normal["kind"], "normal")
        bold_normal = self.run_json(
            "contrast", "--fg", "#777777", "--bg", "#ffffff", "--font-size", "18.65", "--bold", "--json", expected_code=1
        )
        self.assertEqual(bold_normal["kind"], "normal")
        aaa_large = self.run_json(
            "contrast", "--fg", "#767676", "--bg", "#ffffff", "--level", "aaa", "--font-size", "24", "--json", expected_code=0
        )
        self.assertTrue(aaa_large["pass"])
        red_dark = self.run_json("contrast", "--fg", "#ff4444", "--bg", "#121212", "--json", expected_code=0)
        self.assertTrue(red_dark["pass"])
        self.assertTrue(any("red text" in w.lower() for w in red_dark["warnings"]))
        red_ui = self.run_json("contrast", "--fg", "#ff4444", "--bg", "#121212", "--kind", "ui", "--json", expected_code=0)
        self.assertEqual(red_ui["warnings"], [])

    def test_contrast_invalid_inputs_return_2(self):
        bad_cases = (
            ("contrast", "--fg", "000000", "--bg", "#ffffff"),
            ("contrast", "--fg", "#gggggg", "--bg", "#ffffff"),
            ("contrast", "--fg", "#1234", "--bg", "#ffffff"),
            ("contrast", "--fg", "#000000", "--bg", "#ffffff", "--fg-alpha", "1.2"),
            ("contrast", "--fg", "#000000", "--bg", "#ffffff", "--fg-alpha", "nan"),
            ("contrast", "--fg", "#000000", "--bg", "#ffffff", "--kind", "ui", "--font-size", "18"),
        )
        for args in bad_cases:
            with self.subTest(args=args):
                res = self.run_cli(*args, "--json")
                self.assertEqual(res.returncode, 2)
                self.assertEqual(res.stdout, "")

    def test_target_aa_and_platform_touch_rules(self):
        aa_24 = self.run_json("target", "--width", "24", "--height", "24", "--mode", "aa", "--json", expected_code=0)
        self.assertTrue(aa_24["pass"])
        self.assertTrue(aa_24["warnings"])
        touch_24 = self.run_json("target", "--width", "24", "--height", "24", "--mode", "touch", "--json", expected_code=1)
        self.assertFalse(touch_24["pass"])
        self.assertTrue(touch_24["aa_minimum_pass"])
        for gap in ("3", "6"):
            spaced_unverified = self.run_json(
                "target", "--width", "20", "--height", "20", "--spacing", gap, "--mode", "aa", "--json", expected_code=1
            )
            self.assertFalse(spaced_unverified["pass"])
        for platform in ("web", "ios"):
            self.assertTrue(self.run_json("target", "--width", "44", "--height", "44", "--platform", platform, "--json")["pass"])
        self.assertFalse(
            self.run_json("target", "--width", "44", "--height", "44", "--platform", "android", "--json", expected_code=1)["pass"]
        )
        self.assertTrue(self.run_json("target", "--width", "48", "--height", "48", "--platform", "android", "--json")["pass"])
        self.assertEqual(self.run_cli("target", "--width", "-1", "--height", "44").returncode, 2)
        self.assertEqual(self.run_cli("target", "--width", "44", "--height", "44", "--spacing", "-0.5").returncode, 2)

    def test_target_scalar_spacing_cannot_verify_aa_exception(self):
        # A 16px target and a 12px target with an 8px gap have centers 22px apart.
        target = {"width": 16, "height": 16, "spacing": 8, "mode": "aa"}
        result = self.run_json(
            "target", "--width", "16", "--height", "16", "--spacing", "8", "--mode", "aa", "--json", expected_code=1
        )
        self.assertFalse(result["pass"])
        self.assertFalse(result["aa_minimum_pass"])
        self.assertEqual(result["spacing"], 8)
        self.assertTrue(any("geometry" in warning for warning in result["warnings"]))

        with tempfile.TemporaryDirectory(prefix="ui-ux-target-") as tmp:
            path = self.write_temp_json(tmp, "audit.json", {"targets": [target]})
            audit = self.run_json("audit", "--file", str(path), "--json", expected_code=1)
            self.assertFalse(audit["pass"])
            self.assertFalse(audit["results"][0]["aa_minimum_pass"])

    def test_contrast_large_bold_boundary_uses_fourteen_points(self):
        args = ("contrast", "--fg", "#808080", "--bg", "#ffffff", "--bold", "--json")
        below = self.run_json(*args, "--font-size", "18.66", expected_code=1)
        above = self.run_json(*args, "--font-size", "18.67")
        self.assertEqual(below["kind"], "normal")
        self.assertEqual(above["kind"], "large")

    def test_prose_line_length_and_spacing_thresholds(self):
        clean_65 = self.run_json("prose", "--chars", "65", "--line-height", "1.5", "--json", expected_code=0)
        self.assertTrue(clean_65["pass"])
        self.assertEqual(clean_65["assessment"], "readability_heuristic")
        self.assertEqual(clean_65["warnings"], [])
        warn_78 = self.run_json("prose", "--chars", "78", "--json", expected_code=0)
        self.assertTrue(warn_78["pass"])
        self.assertTrue(warn_78["warnings"])
        self.assertFalse(self.run_json("prose", "--chars", "81", "--json", expected_code=1)["pass"])
        self.assertFalse(self.run_json("prose", "--chars", "12", "--viewport", "standard", "--json", expected_code=1)["pass"])
        self.assertFalse(self.run_json("prose", "--chars", "12", "--viewport", "narrow", "--json", expected_code=1)["pass"])
        narrow_13 = self.run_json("prose", "--chars", "13", "--viewport", "narrow", "--json", expected_code=0)
        self.assertTrue(narrow_13["pass"])
        self.assertEqual(narrow_13["warnings"], [])
        lh_fail = self.run_json("prose", "--chars", "65", "--line-height", "1.4", "--json", expected_code=1)
        self.assertIn("line-height", lh_fail["failed_checks"])
        spacing_pass = self.run_json(
            "prose", "--chars", "65", "--line-height", "1.5", "--paragraph-spacing", "2.0",
            "--letter-spacing", "0.12", "--word-spacing", "0.16", "--json", expected_code=0
        )
        self.assertTrue(spacing_pass["pass"])
        spacing_fail = self.run_json(
            "prose", "--chars", "45", "--paragraph-spacing", "1.5", "--letter-spacing", "0.10",
            "--word-spacing", "0.15", "--json", expected_code=1
        )
        self.assertEqual(spacing_fail["failed_checks"], ["paragraph-spacing", "letter-spacing", "word-spacing"])
        self.assertTrue(spacing_fail["warnings"])
        self.assertEqual(self.run_cli("prose", "--chars", "0").returncode, 2)

    def test_audit_batch_pass_fail_and_schema_errors(self):
        with tempfile.TemporaryDirectory(prefix="ui-ux-audit-") as tmp:
            all_pass = self.write_temp_json(tmp, "pass.json", {
                "contrasts": [{"fg": "#000000", "bg": "#ffffff", "label": "ink"}],
                "targets": [{"width": 48, "height": 48, "platform": "android"}],
                "prose": [{"chars": 65, "line_height": 1.6}],
            })
            res_pass = self.run_json("audit", "--file", str(all_pass), "--json", expected_code=0)
            self.assertEqual(res_pass["summary"], {"total": 3, "passed": 3, "failed": 0, "warnings": 0})
            mixed = self.write_temp_json(tmp, "mixed.json", {
                "contrasts": [{"fg": "#767676", "bg": "#ffffff"}, {"fg": "#777777", "bg": "#ffffff"}],
                "targets": [{"width": 40, "height": 40}],
                "prose": [{"chars": 81}],
            })
            res_fail = self.run_json("audit", "--file", str(mixed), "--json", expected_code=1)
            self.assertEqual(res_fail["summary"], {"total": 4, "passed": 1, "failed": 3, "warnings": 1})
            bad_files = (
                self.write_temp_json(tmp, "bad.json", "{invalid"),
                self.write_temp_json(tmp, "empty.json", {}),
                self.write_temp_json(tmp, "unknown_sec.json", {"colors": []}),
                self.write_temp_json(tmp, "unknown_key.json", {"targets": [{"width": 44, "height": 44, "extra": 1}]}),
                self.write_temp_json(tmp, "bool_chars.json", {"prose": [{"chars": True}]}),
                self.write_temp_json(tmp, "nan.json", '{"targets":[{"width":NaN,"height":44}]}'),
                Path(tmp) / "missing.json",
            )
            for path in bad_files:
                res = self.run_cli("audit", "--file", str(path), "--json")
                self.assertEqual(res.returncode, 2, path.name)
                self.assertEqual(res.stdout, "")

    def test_security_sanitization_and_json_flag_positions(self):
        cleaned = check.safe_text("\x1b[31mDanger\x00\x7f\x9b\u202e")
        self.assertNotIn("\x1b", cleaned)
        self.assertNotIn("\x00", cleaned)
        self.assertNotIn("\x7f", cleaned)
        self.assertNotIn("\x9b", cleaned)
        self.assertNotIn("\u202e", cleaned)
        res_before = self.run_json("--json", "contrast", "--fg", "#000", "--bg", "#fff", "--label", "\x1b[31mRed\u202e")
        self.assertEqual(res_before["ratio"], 21.0)
        self.assertNotIn("\x1b", res_before["label"])
        self.assertIn("\\x1b", res_before["label"])
        text_out = self.run_cli("contrast", "--fg", "#000", "--bg", "#fff", "--label", "\x1b[31mText")
        self.assertEqual(text_out.returncode, 0)
        self.assertIn("PASS", text_out.stdout)
        self.assertNotIn("\x1b", text_out.stdout)
        bad_flag = self.run_cli("contrast", "--fg", "#000", "--bg", "#fff", "--bad\x1b[31m")
        self.assertEqual(bad_flag.returncode, 2)
        self.assertNotIn("\x1b", bad_flag.stderr)
        self.assertIn("\\x1b", bad_flag.stderr)
        bad_choice = self.run_cli("contrast", "--fg", "#000", "--bg", "#fff", "--level", "\x1b[31mbad\u202e")
        self.assertEqual(bad_choice.returncode, 2)
        self.assertNotIn("\x1b", bad_choice.stderr)
        self.assertNotIn("\u202e", bad_choice.stderr)

    def test_audit_hardening_and_contrast_text_precision(self):
        near_fail = self.run_cli("contrast", "--fg", "#6e7978", "--bg", "#ffffff")
        self.assertEqual(near_fail.returncode, 1)
        self.assertIn("FAIL:", near_fail.stdout)
        self.assertIn("4.4976:1", near_fail.stdout)
        self.assertNotIn("4.50:1", near_fail.stdout)
        with tempfile.TemporaryDirectory(prefix="ui-ux-sec-") as tmp:
            big_int = self.write_temp_json(tmp, "big.json", '{"targets":[{"width":' + ("1" + "0" * 400) + ',"height":44}]}')
            res_big = self.run_cli("audit", "--file", str(big_int))
            self.assertEqual(res_big.returncode, 2, res_big.stderr)
            self.assertNotIn("Traceback", res_big.stderr)
            deep = self.write_temp_json(tmp, "deep.json", '{"a":' * 200000 + "1" + "}" * 200000)
            res_deep = self.run_cli("audit", "--file", str(deep))
            self.assertEqual(res_deep.returncode, 2, res_deep.stderr)
            self.assertNotIn("Traceback", res_deep.stderr)
            oversized = self.write_temp_json(tmp, "big_bytes.json", {"prose": [{"chars": 65}] * 10})
            with mock.patch.object(check, "MAX_AUDIT_BYTES", 32):
                with self.assertRaises(check.InputError) as cap:
                    check.load_audit_spec(str(oversized))
                self.assertIn("byte limit", str(cap.exception))
                proc_maps = Path("/proc/self/maps")
                if proc_maps.exists():
                    with self.assertRaises(check.InputError) as proc_cap:
                        check.load_audit_spec(str(proc_maps))
                    self.assertIn("byte limit", str(proc_cap.exception))
            dev_null = Path("/dev/null")
            if dev_null.exists():
                with self.assertRaises(check.InputError):
                    check.load_audit_spec(str(dev_null))


if __name__ == "__main__":
    unittest.main()
