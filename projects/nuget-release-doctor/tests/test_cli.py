"""Black-box integration checks; only Python's standard library is needed."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import subprocess
import threading
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
DLL = ROOT / "bin" / "Release" / "net8.0" / "NuGetReleaseDoctor.dll"


class Feed(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/index.json":
            result = {"resources": [{"@type": ["Example/1", "PackageBaseAddress/3.0.0"],
                                     "@id": f"http://127.0.0.1:{self.server.server_port}/flat/"}]}
        elif self.path == "/flat/demo.widgets/index.json":
            result = {"versions": ["1.2.3", "1.2.4"]}
        elif self.path == "/bad/index.json":
            result = {"notTheResources": True}
        else:
            self.send_error(404)
            return
        data = json.dumps(result).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *_):
        pass


def invoke(*args, expected=0):
    p = subprocess.run(["dotnet", str(DLL), *map(str, args)], cwd=ROOT, capture_output=True, text=True, timeout=30)
    assert p.returncode == expected, (p.returncode, p.stdout, p.stderr)
    return p


def fixture(path, package_id="Demo.Widgets", version="01.2.3.0+build.9"):
    with zipfile.ZipFile(path, "w") as archive:
        archive.writestr("demo.nuspec", f'''<package xmlns="http://schemas.microsoft.com/packaging/2013/05/nuspec.xsd">
        <metadata><id>{package_id}</id><version>{version}</version><description>Fixture package</description>
        <dependencies><group targetFramework="net8.0"><dependency id="Some.Dependency" version="[2.0,3.0)" /></group></dependencies>
        </metadata></package>''')


def main():
    subprocess.run(["dotnet", "build", "-c", "Release", "--nologo"], cwd=ROOT, check=True, timeout=120)
    assert "Usage:" in invoke("--help").stdout
    with tempfile.TemporaryDirectory() as t, ThreadingHTTPServer(("127.0.0.1", 0), Feed) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            artifact = Path(t) / "fixture.nupkg"
            fixture(artifact)
            local = json.loads(invoke(artifact, "--json", "--project", "test folder/project.csproj").stdout)
            assert local["package"]["normalizedVersion"] == "1.2.3", local
            assert local["package"]["dependencies"] == [{"id": "Some.Dependency", "versionRange": "[2.0,3.0)", "targetFramework": "net8.0"}], local
            assert local["suggestion"]["packArgs"][2] == "test folder/project.csproj", local
            base = f"http://127.0.0.1:{server.server_port}"
            listed = json.loads(invoke(artifact, "--json", "--feed", base + "/index.json").stdout)
            assert listed["feed"]["status"] == "present" and listed["suggestion"]["version"] == "1.2.5", listed
            plain = invoke(artifact, "--feed", base + "/flat/").stdout
            assert "Feed check: present" in plain and "-p:PackageVersion=1.2.5" in plain, plain
            fixture(artifact, "Demo.Unknown", "1.0.0-preview.1")
            missing = json.loads(invoke(artifact, "--json", "--feed", base + "/index.json").stdout)
            assert missing["feed"]["status"] == "not-listed" and "not guaranteed publishable" in missing["feed"]["note"], missing
            failed = json.loads(invoke(artifact, "--json", "--feed", base + "/bad/index.json", expected=3).stdout)
            assert failed["feed"]["status"] == "unknown", failed
            artifact.write_text("not a zip")
            invoke(artifact, expected=2)
            invoke(artifact, "--feed", "https://name:secret@example.invalid/index.json", expected=2)
        finally:
            server.shutdown()
    print("NuGet Release Doctor: 8 integration scenarios passed")


if __name__ == "__main__":
    main()

