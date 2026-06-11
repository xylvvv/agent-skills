#!/usr/bin/env python3
import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
import urllib.error
import urllib.request
from pathlib import Path


class FileResult:
    def __init__(self, path, status, method, message="", output_path=None):
        self.path = str(path)
        self.status = status
        self.method = method
        self.message = message
        self.output_path = str(output_path) if output_path else None

    def to_dict(self):
        data = {
            "path": self.path,
            "status": self.status,
            "method": self.method,
            "message": self.message,
        }
        if self.output_path:
            data["output_path"] = self.output_path
        return data


class CheckResult:
    def __init__(self, files, render_level_validation):
        self.files = files
        self.render_level_validation = render_level_validation
        self.exit_code = self._exit_code()

    def _exit_code(self):
        if not self.files:
            return 2
        if any(item.method == "usage" for item in self.files):
            return 2
        if any(item.status == "failed" for item in self.files):
            return 1
        return 0

    def summary(self):
        failed = sum(1 for item in self.files if item.status == "failed")
        passed = sum(1 for item in self.files if item.status == "passed")
        return {
            "total": len(self.files),
            "passed": passed,
            "failed": failed,
            "render_level_validation": self.render_level_validation,
        }

    def to_json(self):
        return json.dumps(
            {
                "summary": self.summary(),
                "files": [item.to_dict() for item in self.files],
            },
            indent=2,
            sort_keys=True,
        )


class StaticRenderer:
    name = "static"
    render_level = False

    def render(self, path, output_format, out_dir):
        ok, message = static_check(path)
        status = "passed" if ok else "failed"
        return FileResult(path, status, self.name, message)


class CommandRenderer:
    render_level = True

    def __init__(self, name, command_builder):
        self.name = name
        self.command_builder = command_builder

    def render(self, path, output_format, out_dir):
        out_dir = Path(out_dir)
        out_dir.mkdir(parents=True, exist_ok=True)
        cmd = self.command_builder(path, output_format, out_dir)
        try:
            proc = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
        except subprocess.TimeoutExpired:
            return FileResult(path, "failed", self.name, "renderer timed out after 60 seconds")
        if proc.returncode != 0:
            message = (proc.stderr or proc.stdout or f"{self.name} exited {proc.returncode}").strip()
            return FileResult(path, "failed", self.name, message)
        output_path = expected_output_path(path, output_format, out_dir)
        return FileResult(path, "passed", self.name, "rendered successfully", output_path)


class KrokiRenderer:
    name = "kroki"
    render_level = True

    def __init__(self, url):
        self.url = url.rstrip("/")

    def render(self, path, output_format, out_dir):
        out_dir = Path(out_dir)
        out_dir.mkdir(parents=True, exist_ok=True)
        payload = Path(path).read_bytes()
        endpoint = f"{self.url}/plantuml/{output_format}"
        request = urllib.request.Request(endpoint, data=payload, method="POST")
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                body = response.read()
        except urllib.error.URLError as exc:
            return FileResult(path, "failed", self.name, str(exc))
        output_path = expected_output_path(path, output_format, out_dir)
        output_path.write_bytes(body)
        return FileResult(path, "passed", self.name, "rendered successfully", output_path)


def discover_puml_files(paths):
    files = []
    for raw in paths:
        path = Path(raw)
        if path.is_dir():
            files.extend(sorted(path.rglob("*.puml")))
        elif path.is_file() and path.suffix == ".puml":
            files.append(path)
        elif path.exists():
            continue
    return sorted(dict.fromkeys(files))


def static_check(path):
    path = Path(path)
    if not path.exists():
        return False, "file does not exist"
    if not path.is_file():
        return False, "path is not a file"
    if path.suffix != ".puml":
        return False, "file extension is not .puml"
    text = path.read_text(errors="replace")
    start_count = text.count("@startuml")
    end_count = text.count("@enduml")
    if start_count == 0:
        return False, "missing @startuml"
    if end_count == 0:
        return False, "missing @enduml"
    if start_count != end_count:
        return False, f"marker count mismatch: @startuml={start_count}, @enduml={end_count}"
    if text.find("@startuml") > text.rfind("@enduml"):
        return False, "@startuml appears after @enduml"
    return True, "static checks passed"


def expected_output_path(path, output_format, out_dir):
    suffix = "." + output_format.lstrip(".")
    return Path(out_dir) / (Path(path).stem + suffix)


def plantuml_cli_renderer():
    exe = shutil.which("plantuml")
    if not exe:
        return None
    return CommandRenderer(
        "plantuml-cli",
        lambda path, fmt, out_dir: [exe, f"-t{fmt}", "-o", str(out_dir), str(path)],
    )


def plantuml_jar_renderer():
    jar = os.environ.get("PLANTUML_JAR")
    java = shutil.which("java")
    if not jar or not java or not Path(jar).is_file():
        return None
    return CommandRenderer(
        "plantuml-jar",
        lambda path, fmt, out_dir: [java, "-jar", jar, f"-t{fmt}", "-o", str(out_dir), str(path)],
    )


def container_renderer(engine):
    exe = shutil.which(engine)
    if not exe:
        return None
    if not container_image_available(exe):
        return None

    def build(path, fmt, out_dir):
        path = Path(path).resolve()
        out_dir = Path(out_dir).resolve()
        mount_root = common_mount_root(path.parent, out_dir)
        rel_file = path.relative_to(mount_root)
        rel_out = out_dir.relative_to(mount_root)
        return [
            exe,
            "run",
            "--rm",
            "-v",
            f"{mount_root}:/work",
            "-w",
            "/work",
            "plantuml/plantuml",
            f"-t{fmt}",
            "-o",
            str(rel_out),
            str(rel_file),
        ]

    return CommandRenderer(engine, build)


def container_image_available(exe):
    try:
        proc = subprocess.run(
            [exe, "image", "inspect", "plantuml/plantuml"],
            capture_output=True,
            text=True,
            timeout=5,
        )
    except (OSError, subprocess.TimeoutExpired):
        return False
    return proc.returncode == 0


def common_mount_root(left, right):
    left_parts = Path(left).resolve().parts
    right_parts = Path(right).resolve().parts
    common = []
    for a, b in zip(left_parts, right_parts):
        if a != b:
            break
        common.append(a)
    if not common:
        return Path("/")
    return Path(*common)


def choose_renderer(output_format="svg", out_dir=None, allow_network=False, kroki_url=None):
    for renderer in [
        plantuml_cli_renderer(),
        plantuml_jar_renderer(),
        container_renderer("docker"),
        container_renderer("podman"),
    ]:
        if renderer:
            return renderer
    if allow_network and kroki_url:
        return KrokiRenderer(kroki_url)
    return StaticRenderer()


def normalize_paths(paths):
    found = discover_puml_files(paths)
    missing = [Path(item) for item in paths if not Path(item).exists()]
    return found, missing


def run_checks(paths, renderer=None, output_format="svg", out_dir=None):
    out_dir = Path(out_dir) if out_dir else Path(tempfile.mkdtemp(prefix="plantuml-check-"))
    renderer = renderer or choose_renderer(output_format=output_format, out_dir=out_dir)
    files, missing = normalize_paths(paths)
    results = [FileResult(path, "failed", "usage", "file or directory does not exist") for path in missing]
    if not files and not missing:
        results.append(FileResult("<input>", "failed", "usage", "no .puml files found"))
        return CheckResult(results, render_level_validation=False)
    for path in files:
        ok, message = static_check(path)
        if not ok:
            results.append(FileResult(path, "failed", "static", message))
            continue
        results.append(renderer.render(path, output_format, out_dir))
    render_level = bool(files) and getattr(renderer, "render_level", False)
    return CheckResult(results, render_level_validation=render_level)


def print_text_result(result):
    summary = result.summary()
    print(
        f"PlantUML check: {summary['passed']}/{summary['total']} passed; "
        f"render_level_validation={str(summary['render_level_validation']).lower()}"
    )
    for item in result.files:
        line = f"- [{item.status}] {item.path} via {item.method}: {item.message}"
        if item.output_path:
            line += f" -> {item.output_path}"
        print(line)


def parse_args(argv):
    parser = argparse.ArgumentParser(description="Validate PlantUML .puml files.")
    parser.add_argument("paths", nargs="+", help=".puml files or directories to validate")
    parser.add_argument("--format", default="svg", choices=["svg", "png"], help="render output format")
    parser.add_argument("--out-dir", help="directory for rendered outputs")
    parser.add_argument("--json", action="store_true", help="print JSON result")
    parser.add_argument("--allow-network", action="store_true", help="allow remote Kroki/PlantUML-compatible rendering")
    parser.add_argument("--kroki-url", help="Kroki-compatible base URL, used only with --allow-network")
    return parser.parse_args(argv)


def main(argv=None):
    args = parse_args(argv or sys.argv[1:])
    renderer = choose_renderer(args.format, args.out_dir, args.allow_network, args.kroki_url)
    result = run_checks(args.paths, renderer=renderer, output_format=args.format, out_dir=args.out_dir)
    if args.json:
        print(result.to_json())
    else:
        print_text_result(result)
    return result.exit_code


if __name__ == "__main__":
    sys.exit(main())
