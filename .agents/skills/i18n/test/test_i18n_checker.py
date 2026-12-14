import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


SCRIPT = Path(__file__).resolve().parents[1] / 'scripts' / 'i18n_checker.py'
sys.path.insert(0, str(SCRIPT.parent))
from i18n_checker import check_locale_completeness


class LocaleCompletenessTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)

    def dictionary(self, name, contents):
        path = self.root / 'locales' / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(contents, encoding='utf-8')
        return path

    def run_checker(self):
        return subprocess.run(
            [sys.executable, '-B', str(SCRIPT), str(self.root)],
            capture_output=True,
            text=True,
            check=False,
        )

    def test_reports_missing_key_with_either_locale_first(self):
        en = self.dictionary('en/ui.json', '{"title": "Title", "action": "Go"}')
        id = self.dictionary('id/ui.json', '{"title": "Judul"}')
        first = check_locale_completeness([en, id])
        second = check_locale_completeness([id, en])
        self.assertEqual(first, second)
        self.assertEqual(first['issues'], ['[X] id/ui: Missing 1 keys'])
        self.assertEqual(self.run_checker().returncode, 1)

    def test_reports_missing_namespace_even_when_empty(self):
        en = self.dictionary('en/ui.json', '{}')
        id = self.dictionary('id/ui.json', '{}')
        other = self.dictionary('id/help.json', '{}')
        result = check_locale_completeness([en, id, other])
        self.assertEqual(result['issues'], ['[X] en/help: Missing namespace'])
        self.assertEqual(self.run_checker().returncode, 1)

    def test_invalid_and_non_object_json_fail_the_cli(self):
        en = self.dictionary('en/ui.json', '{}')
        for contents in ('{bad json}', '[]', '{"a": NaN}'):
            with self.subTest(contents=contents):
                id = self.dictionary('id/ui.json', contents)
                result = check_locale_completeness([en, id])
                self.assertTrue(any(issue.startswith('[X] id/ui:') for issue in result['issues']))
                self.assertEqual(self.run_checker().returncode, 1)

    def test_unreadable_input_is_reported(self):
        en = self.dictionary('en/ui.json', '{}')
        missing = self.root / 'locales' / 'id' / 'ui.json'
        result = check_locale_completeness([en, missing])
        self.assertTrue(any(issue.startswith('[X] id/ui:') for issue in result['issues']))

    def test_matches_nested_keys_regardless_of_property_order(self):
        en = self.dictionary('en/ui.json', '{"nested": {"b": "B", "a": "A"}}')
        id = self.dictionary('id/ui.json', '{"nested": {"a": "One", "b": "Two"}}')
        result = check_locale_completeness([id, en])
        self.assertEqual(result['issues'], [])
        self.assertIn('[OK] All locales have matching keys', result['passed'])
        self.assertEqual(self.run_checker().returncode, 0)
