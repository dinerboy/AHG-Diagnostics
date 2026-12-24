"""Stage pinned community tools locally. Default builds never use a vehicle."""
import argparse
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import tarfile

ROOT = Path(__file__).resolve().parents[1]
KIT = ROOT / "references" / "idrive7-apps"
REVISION = "3ae40fb10404aff273bc52d1ecc1cc597ff6256a"
APP = "ahg_diagnostics"
SOURCE_TOOLS = (
    "kit/runtime", "kit/platform", "kit/localization", "kit/tools/build.py",
    "kit/tools/pack_data.py", "kit/tools/localize.py", "kit/tools/locale-revisions.json",
    "kit/tools/oapgen", "kit/tools/make_icon.js",
)


def run(*args, **kwargs):
    return subprocess.run(args, check=True, **kwargs)


def replace_once(path, before, after):
    source = path.read_text(encoding="utf-8")
    if source.count(before) != 1:
        raise ValueError(f"{path.name} no longer matches pinned source")
    path.write_text(source.replace(before, after, 1), encoding="utf-8", newline="\n")


def stage(work, emulator):
    work.mkdir(parents=True, exist_ok=True)
    if not (KIT / ".git").exists():
        KIT.parent.mkdir(parents=True, exist_ok=True)
        run("git", "init", str(KIT))
    has_pin = subprocess.run(("git", "-C", str(KIT), "cat-file", "-e", REVISION), capture_output=True)
    if has_pin.returncode:
        run("git", "-C", str(KIT), "fetch", "--depth=1",
            "https://github.com/cauliflowermossgrape/idrive7-apps.git", REVISION)
        run("git", "-C", str(KIT), "checkout", "--detach", REVISION)
    paths = (*SOURCE_TOOLS, "LICENSE")
    if emulator:
        paths += ("apps/redline", "kit/emu/web", "kit/tools/emu.js", "kit/tools/hu-stub.js")
    archive = run("git", "-C", str(KIT), "archive", REVISION, *paths, capture_output=True)
    with tarfile.open(fileobj=io.BytesIO(archive.stdout)) as source:
        source.extractall(work, filter="data")
    (work / "LICENSE").replace(work / "UPSTREAM-LICENSE.txt")
    app_source = ROOT / "apps" / APP
    if app_source.is_dir():
        app_stage = work / "apps" / APP
        shutil.copytree(app_source, app_stage, dirs_exist_ok=True)
        for original in app_source.iterdir():
            if original.is_file() and original.suffix in (".js", ".json"):
                (app_stage / original.name).write_text(
                    original.read_text(encoding="utf-8"), encoding="utf-8", newline="\n"
                )
    compact_ahg_builder(work / "kit/tools/build.py")
    if emulator:
        replace_once(work / "kit/tools/emu.js",
                     "[path.join(ROOT, 'kit', 'tools', 'build.py'), id]",
                     "[path.join(ROOT, 'kit', 'tools', 'build.py'), id, '--preview-only']")
    runtime = work / "kit/runtime"
    shutil.copyfile(work / "UPSTREAM-LICENSE.txt", runtime / "LICENSE.upstream.txt")


def compact_ahg_builder(builder):
    # AHG's UI is English. Keep the Latin atlases, and keep the stock build
    # behavior for reference apps. Skip translation catalogs and unused CJK data.
    replace_once(builder,
        "    hmi_locales = discover_hmi_locales() if language == 'en' else {}",
        "    ahg = spec['id'] == 'ahg_diagnostics' and language == 'en'\n"
        "    hmi_locales = discover_hmi_locales() if language == 'en' and not ahg else {}")
    replace_once(builder,
        "        if os.path.isdir(p):\n"
        "            shutil.copytree(p, os.path.join(src, 'javascript', 'kit', f))",
        "        if ahg and f == 'locales':\n"
        "            continue\n"
        "        if os.path.isdir(p):\n"
        "            excluded = shutil.ignore_patterns('cjk.json') if ahg and f == 'fonts' else None\n"
        "            shutil.copytree(p, os.path.join(src, 'javascript', 'kit', f), ignore=excluded)")


def store_builder(work):
    builder = work / "kit/tools/build.py"
    # The Store publishing spec permits SDK-free OAP releases and generates the SDK
    # from a stock donor on the unit. Keep upstream RHMI generation and omit SDK files.
    replace_once(builder,
        "    if not preview_only and not all(os.path.isfile(os.path.join(SDK, name)) for name in ('index.js', 'package.json')):\n"
        "        raise SystemExit('BMW oap-sdk is missing. Extract it from your own head unit with kit/tools/extract_sdk.js, '\n"
        "                         'or use --preview-only for an offline preview (no installable package).')",
        "    # This staged builder makes only Store donor packages, without embedded SDK.")
    replace_once(builder, "    os.makedirs(os.path.join(src, 'node_modules', 'oap-sdk'))\n", "")
    replace_once(builder,
        "    shutil.copy(os.path.join(SDK, 'index.js'), os.path.join(src, 'node_modules', 'oap-sdk', 'index.js'))\n"
        "    shutil.copy(os.path.join(SDK, 'package.json'), os.path.join(src, 'node_modules', 'oap-sdk', 'package.json'))",
        "    pkg['mguHmi'] = spec['mguHmi']\n"
        "    json.dump(pkg, open(os.path.join(src, 'package.json'), 'w', encoding='utf-8'), indent=2)")
    replace_once(builder,
        "    with gz_header_free(bundle) as gz, tarfile.open(fileobj=gz, mode='w') as tf:\n"
        "        for n in ('meta.json', 'source', 'rhmiData', 'rhmiDataStartWidget', 'oapgen'):\n"
        "            if os.path.exists(os.path.join(stage, n)):\n"
        "                tf.add(os.path.join(stage, n), arcname=n)",
        "    # Only the Store's OAP tgz is produced for this build.")
    replace_once(builder, "        tf.add(src, arcname='package')",
        "        def normalized(member):\n"
        "            member.mtime = member.uid = member.gid = 0\n"
        "            member.uname = member.gname = ''\n"
        "            member.mode = 0o755 if member.isdir() else 0o644\n"
        "            return member\n"
        "        tf.add(src, arcname='package', filter=normalized)")
    replace_once(builder,
        "    print(f'{app_id} {ver}: {os.path.relpath(bundle, ROOT)} ({os.path.getsize(bundle) // 1024} KiB), '",
        "    print(f'{app_id} {ver}: {os.path.relpath(npm, ROOT)} ({os.path.getsize(npm) // 1024} KiB), '")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("preview", "emulator", "store"))
    parser.add_argument("--app", choices=(APP, "redline"), default=APP)
    parser.add_argument("--port", type=int, default=8077)
    args = parser.parse_args()
    if args.mode == "store" and args.app != APP:
        parser.error("Store packaging is only configured for AHG Diagnostics")
    work = ROOT / "build" / ("store-tree" if args.mode == "store" else "emulator")
    stage(work, args.mode != "store")
    if args.mode == "store":
        from verify_package import make_catalog
        store_builder(work)
        shutil.copyfile(ROOT / "mgu-repo.json", work / "mgu-repo.json")
        run("python", "kit/tools/build.py", APP, cwd=work)
        make_catalog(work, ROOT / "build" / "store", APP)
    elif args.mode == "preview":
        run("python", "kit/tools/build.py", args.app, "--preview-only", cwd=work)
    else:
        env = dict(os.environ, AHG_DESKTOP_EMULATOR="1")
        run("node", "kit/tools/emu.js", args.app, "--port", str(args.port), cwd=work, env=env)


if __name__ == "__main__":
    main()
