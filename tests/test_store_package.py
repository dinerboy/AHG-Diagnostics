import io
import json
from pathlib import Path
import sys
import tarfile
from tempfile import TemporaryDirectory
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from verify_package import make_catalog


class StorePackageTests(unittest.TestCase):
    def test_expanded_archive_must_fit_the_declared_reservation(self):
        with TemporaryDirectory() as temporary:
            work = Path(temporary)
            app_id = "ahg_diagnostics"
            app = work / "apps" / app_id
            app.mkdir(parents=True)
            out = work / "store"
            quota = 2 * 1024 * 1024
            (app / "app.json").write_text(json.dumps({
                "version": "0.1.0", "autostart": False, "maxDiskUsage": quota,
            }), encoding="utf-8")
            (work / "build.py").touch()
            (work / "mgu-repo.json").write_text(json.dumps({
                "schema": 1, "apps": {"mguHmi": ["ID7"], "build": {
                    "shared": [], "python": "build.py", "output": "{id}@{version}.tgz",
                }},
            }), encoding="utf-8")
            archive = work / f"{app_id}@0.1.0.tgz"
            pkg = json.dumps({
                "name": app_id, "version": "0.1.0", "mguHmi": ["ID7"],
                "oapAppSettings": {"maxDiskUsage": quota},
            }).encode()
            with tarfile.open(archive, "w:gz") as payload:
                for name, data in (("package/package.json", pkg), ("package/payload", bytes(2_942_361))):
                    item = tarfile.TarInfo(name)
                    item.size = len(data)
                    payload.addfile(item, io.BytesIO(data))
            self.assertLess(archive.stat().st_size, quota)
            with self.assertRaisesRegex(ValueError, "exceeds its 2097152-byte disk reservation"):
                make_catalog(work, out, app_id)
            self.assertFalse(out.exists())
