import json
import tempfile
import unittest
from pathlib import Path

import importlib.util


SCRIPT_PATH = Path(__file__).resolve().parents[1] / "scripts" / "check_plantuml.py"
spec = importlib.util.spec_from_file_location("check_plantuml", SCRIPT_PATH)
check_plantuml = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check_plantuml)


class PlantUmlCheckTests(unittest.TestCase):
    def test_discovers_puml_files_from_directory(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "a.puml").write_text("@startuml\nAlice -> Bob\n@enduml\n")
            nested = root / "nested"
            nested.mkdir()
            (nested / "b.puml").write_text("@startuml\nstart\nstop\n@enduml\n")
            (nested / "ignored.txt").write_text("@startuml\n@enduml\n")

            files = check_plantuml.discover_puml_files([root])

            self.assertEqual([path.name for path in files], ["a.puml", "b.puml"])

    def test_static_fallback_accepts_valid_file_without_render_tool(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "valid.puml"
            path.write_text("@startuml\nAlice -> Bob: hello\n@enduml\n")

            result = check_plantuml.run_checks([path], renderer=check_plantuml.StaticRenderer())

            self.assertEqual(result.exit_code, 0)
            self.assertEqual(result.files[0].status, "passed")
            self.assertEqual(result.files[0].method, "static")
            self.assertFalse(result.render_level_validation)

    def test_static_fallback_rejects_missing_enduml(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "invalid.puml"
            path.write_text("@startuml\nAlice -> Bob: hello\n")

            result = check_plantuml.run_checks([path], renderer=check_plantuml.StaticRenderer())

            self.assertEqual(result.exit_code, 1)
            self.assertEqual(result.files[0].status, "failed")
            self.assertIn("@enduml", result.files[0].message)

    def test_missing_file_is_usage_error(self):
        result = check_plantuml.run_checks([Path("/no/such/file.puml")], renderer=check_plantuml.StaticRenderer())

        self.assertEqual(result.exit_code, 2)
        self.assertEqual(result.files[0].status, "failed")

    def test_json_output_contains_summary(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "valid.puml"
            path.write_text("@startuml\nAlice -> Bob: hello\n@enduml\n")

            result = check_plantuml.run_checks([path], renderer=check_plantuml.StaticRenderer())
            payload = json.loads(result.to_json())

            self.assertEqual(payload["summary"]["total"], 1)
            self.assertEqual(payload["summary"]["failed"], 0)
            self.assertEqual(payload["files"][0]["method"], "static")


if __name__ == "__main__":
    unittest.main()
