"""Check the staged OAP payload and write a local MGU Store folder catalog."""
import hashlib
import json
from pathlib import PurePosixPath
import re
import shutil
import tarfile
import xml.etree.ElementTree as ET


def require(condition, message):
    if not condition:
        raise ValueError(message)


def make_catalog(work, out, app_id):
    app = json.loads((work / "apps" / app_id / "app.json").read_text(encoding="utf-8"))
    version = app["version"]
    require(re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", version), "Invalid Store version")
    repo = json.loads((work / "mgu-repo.json").read_text(encoding="utf-8"))
    build = repo["apps"]["build"]
    require(repo["schema"] == 1 and repo["apps"]["mguHmi"] == ["ID7"], "Wrong source layout or HMI")
    for item in [*build["shared"], build["python"]]:
        require((work / item).exists(), "Missing Store build input " + item)
    artifact = work / build["output"].format(id=app_id, version=version)
    with tarfile.open(artifact, "r:gz") as archive:
        members = archive.getmembers()
        names = {member.name for member in members}
        require(len(names) == len(members), "Duplicate archive paths")
        for member in members:
            name = PurePosixPath(member.name)
            require(name.parts[0] == "package" and ".." not in name.parts and
                "oap-sdk" not in name.parts and "node_modules" not in name.parts and
                (member.isfile() or member.isdir()), "Unexpected archive entry " + member.name)
        def read(name):
            file = archive.extractfile("package/" + name)
            require(file is not None, "Missing package file " + name)
            return file.read()
        pkg = json.loads(read("package.json"))
        require((pkg["name"], pkg["version"], pkg["mguHmi"]) == (app_id, version, ["ID7"]), "Package identity mismatch")
        require("mguAppStartType" not in pkg and not app["autostart"], "App must be foreground only")
        quota = pkg["oapAppSettings"]["maxDiskUsage"]
        expanded = sum(member.size for member in members if member.isfile())
        require(type(quota) is int and quota == app["maxDiskUsage"] and quota > 0,
                "Invalid OAP package disk reservation")
        require(expanded < quota, f"Expanded OAP package ({expanded} bytes) exceeds its {quota}-byte disk reservation")
        manifest = json.loads(read("manifest.json"))
        proxies = manifest["proxies"]
        require(proxies["de.bmw.infotainment.vehicle.CDS"]["attributes"] == {"statusBattery2": "s"},
                "AHG vehicle signal must be subscription-only")
        read(pkg["main"])
        read("javascript/kit/LICENSE.upstream.txt")
        layout = json.loads(read("rhmiData/application.json"))["application"]
        require(layout["name"] == app_id and layout["version"] == version, "RHMI identity mismatch")
        descriptions = layout["uiDescriptions"]
        require(any("ID7" in item["hmi"] for item in descriptions), "Missing ID7 layout")
        for item in descriptions:
            ET.fromstring(read("rhmiData/" + item["applicationFilePath"].removeprefix("./")))
            json.loads(read("rhmiData/" + item["uiDescriptionFilePath"].removeprefix("./")))
        icon = read("rhmiData/variantGroups/Common/images/" + layout["entryPoints"][0]["icon"])
        require(icon.startswith(b"\x89PNG\r\n\x1a\n") and len(icon) <= 128 * 1024, "Invalid Store icon")
    out.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(artifact, out / artifact.name)
    icon_name = app_id + ".png"
    (out / icon_name).write_bytes(icon)
    record = {
        "id": app_id, "kind": "app", "title": app["title"], "description": app["description"],
        "author": app["vendor"], "version": version, "mguHmi": ["ID7"],
        "icon": icon_name, "iconSha256": hashlib.sha256(icon).hexdigest(),
        "artifact": {"name": artifact.name, "url": artifact.name, "size": artifact.stat().st_size,
                     "sha256": hashlib.sha256(artifact.read_bytes()).hexdigest()},
    }
    (out / "catalog.json").write_text(json.dumps({"schema": 2, "components": [record]}, indent=2) + "\n", encoding="utf-8")
    print(f"Store package verified: {record['artifact']['sha256']}  {artifact.name}"
          f" ({expanded} bytes expanded, {quota} reserved)")
