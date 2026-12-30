#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""XI MOD · 发布包构建脚本（仅用 Python 标准库）
输出：out/XI-MOD-<version>.zip 与 .sha256，zip 根目录直接是应用文件。
- 只打包程序源码、资源种子、启动器与 Node 运行时，绝不打包 data/ 里的本机配置、Key 与缓存。
- --repo owner/name 会写入包内 catalog/app-meta.json，客户端以此作为默认更新仓库。
- 本地构建优先使用项目 runtime/node.exe；CI 或缺少时会从 nodejs.org 下载官方 win-x64 运行时。
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import sys
import tempfile
import urllib.request
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NODE_VERSION = "v22.23.2"
NODE_URL = f"https://nodejs.org/dist/{NODE_VERSION}/node-{NODE_VERSION}-win-x64.zip"
NODE_SHASUMS_URL = f"https://nodejs.org/dist/{NODE_VERSION}/SHASUMS256.txt"
NODE_EXE_SHA256 = "0d0f5e39f9f3d9587bc19f73eab3c2c9c4903fd02d6dbf9c853dd81b3d95fad4"
REQUIRED = [
    "server.js", "package.json", "README.md", "LICENSE", ".gitignore",
    "catalog/app-meta.json", "lib/v2.js", "lib/v2-motrix.js", "public/v2.html", "public/v2.js",
    "public/v2.css", "public/v2-motrix.js", "public/v2-motrix.css", "XI MOD.exe", "runtime/node.exe",
    "runtime/aria2c.exe", "runtime/aria2-LICENSE.txt",
    "runtime/webview2/Microsoft.Web.WebView2.Core.dll",
    "runtime/webview2/Microsoft.Web.WebView2.WinForms.dll",
    "runtime/webview2/WebView2Loader.dll",
    "scripts/check.js", "scripts/build_release.py", "scripts/update-apply.ps1",
    "launcher/ViceModLauncher.cs", "launcher/README.md",
]


def log(msg):
    print(msg, flush=True)


def read_version():
    pkg = json.load(open(os.path.join(ROOT, "package.json"), "r", encoding="utf-8"))
    ver = str(pkg.get("version", "")).strip()
    if not re.match(r"^\d+\.\d+\.\d+$", ver):
        raise SystemExit(f"package.json version invalid: {ver!r}")
    v2 = open(os.path.join(ROOT, "lib", "v2.js"), "r", encoding="utf-8").read()
    m = re.search(r"V2_APP_VERSION\s*=\s*['\"]([^'\"]+)['\"]", v2)
    if not m or m.group(1) != ver:
        raise SystemExit(f"version mismatch: package.json={ver} lib/v2.js={m.group(1) if m else 'missing'}")
    return ver


def copy_tree_clean(src, dst, ignore_names=(".DS_Store", "Thumbs.db", "desktop.ini")):
    if os.path.exists(dst):
        shutil.rmtree(dst)
    shutil.copytree(src, dst, ignore=shutil.ignore_patterns(*ignore_names))


def fetch_node_runtime(tmp_dir, node_url=None):
    node_url = node_url or NODE_URL
    log(f"downloading Node runtime: {node_url}")
    zpath = os.path.join(tmp_dir, "node.zip")
    req = urllib.request.Request(node_url, headers={"User-Agent": "XI-MOD-Release-Builder"})
    with urllib.request.urlopen(req, timeout=180) as resp, open(zpath, "wb") as f:
        shutil.copyfileobj(resp, f)
    # 校验官方 SHASUMS256，拒绝被镜像/代理替换的运行时
    try:
        sums = urllib.request.urlopen(urllib.request.Request(NODE_SHASUMS_URL, headers={"User-Agent": "XI-MOD-Release-Builder"}), timeout=60).read().decode("utf-8")
        fname = os.path.basename(node_url)
        expected = ""
        for line in sums.splitlines():
            parts = line.split()
            if len(parts) == 2 and parts[1] == fname:
                expected = parts[0].lower(); break
        if not expected:
            raise SystemExit("SHASUMS256.txt has no entry for " + fname)
        h = hashlib.sha256(open(zpath, "rb").read()).hexdigest().lower()
        if h != expected:
            raise SystemExit("Node runtime zip SHA-256 mismatch: expected %s got %s" % (expected, h))
        log("Node zip sha256 verified: " + h)
    except SystemExit:
        raise
    except Exception as e:
        raise SystemExit("failed to verify Node runtime against SHASUMS256.txt: " + str(e))
    out = os.path.join(tmp_dir, "node_runtime")
    os.makedirs(out, exist_ok=True)
    prefix = f"node-{NODE_VERSION}-win-x64/"
    with zipfile.ZipFile(zpath) as z:
        for name in ("node.exe", "LICENSE"):
            member = prefix + name
            if member not in z.namelist():
                raise SystemExit(f"node zip missing {member}")
            with z.open(member) as src, open(os.path.join(out, name), "wb") as dst:
                shutil.copyfileobj(src, dst)
    exe_hash = hashlib.sha256(open(os.path.join(out, "node.exe"), "rb").read()).hexdigest().lower()
    if exe_hash != NODE_EXE_SHA256:
        raise SystemExit("unexpected node.exe SHA-256: " + exe_hash)
    return out


def main():
    ap = argparse.ArgumentParser(description="Build XI MOD Windows release zip")
    ap.add_argument("--out", default=os.path.join(ROOT, "dist"), help="output directory (default: dist)")
    ap.add_argument("--repo", default="", help="GitHub owner/repo written into catalog/app-meta.json")
    ap.add_argument("--node-url", default=NODE_URL, help="Node win-x64 zip URL for CI/fallback")
    ap.add_argument("--keep-stage", action="store_true", help="keep staging directory for inspection")
    args = ap.parse_args()

    ver = read_version()
    repo = (args.repo or "").strip()
    if repo and not re.match(r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$", repo):
        raise SystemExit(f"--repo invalid: {repo!r} (expected owner/repo)")
    out_dir = os.path.abspath(args.out)
    os.makedirs(out_dir, exist_ok=True)
    stage_parent = os.path.join(out_dir, "_stage")
    stage = os.path.join(stage_parent, f"XI-MOD-{ver}")
    if os.path.exists(stage_parent):
        shutil.rmtree(stage_parent)
    os.makedirs(stage, exist_ok=True)

    # 程序文件（白名单，不碰 data/ 与任何本机运行产物）
    for f in ("server.js", "package.json", "README.md", "LICENSE", "CHANGELOG.md", "CONTRIBUTING.md", "SECURITY.md", "OPEN_SOURCE.md", ".gitignore"):
        src = os.path.join(ROOT, f)
        if os.path.exists(src):
            shutil.copy2(src, os.path.join(stage, f))
        elif f in ("server.js", "package.json", "README.md", "LICENSE"):
            raise SystemExit(f"missing required file: {f}")
    for d in ("lib", "public", "catalog", "scripts", "launcher"):
        copy_tree_clean(os.path.join(ROOT, d), os.path.join(stage, d))
    # 发布包内置真实更新仓库
    meta_path = os.path.join(stage, "catalog", "app-meta.json")
    with open(meta_path, "w", encoding="utf-8", newline="\n") as f:
        json.dump({"githubRepo": repo}, f, ensure_ascii=False, indent=2)
        f.write("\n")

    # 启动器：优先使用新编译的 XI MOD.exe，兼容旧文件名
    launcher = os.path.join(ROOT, "XI MOD.exe")
    if not os.path.exists(launcher):
        launcher = os.path.join(ROOT, "VI MOD.exe")
    if not os.path.exists(launcher):
        raise SystemExit("missing launcher: XI MOD.exe / VI MOD.exe")
    shutil.copy2(launcher, os.path.join(stage, "XI MOD.exe"))

    # Node 运行时
    os.makedirs(os.path.join(stage, "runtime"), exist_ok=True)
    local_node = os.path.join(ROOT, "runtime", "node.exe")
    if os.path.exists(local_node) and os.path.getsize(local_node) > 5_000_000 and "--force-download-node" not in sys.argv:
        shutil.copy2(local_node, os.path.join(stage, "runtime", "node.exe"))
        local_lic = os.path.join(ROOT, "runtime", "LICENSE")
        if os.path.exists(local_lic):
            shutil.copy2(local_lic, os.path.join(stage, "runtime", "LICENSE"))
        lh = hashlib.sha256(open(local_node, "rb").read()).hexdigest().lower()
        if lh != NODE_EXE_SHA256:
            raise SystemExit("local runtime/node.exe is not the official Node.js binary (sha256=" + lh + "); rerun with --force-download-node")
        log(f"runtime: local runtime/node.exe verified official ({os.path.getsize(local_node)} bytes)")
    else:
        with tempfile.TemporaryDirectory(prefix="ximod-node-") as tmp:
            rt = fetch_node_runtime(tmp, args.node_url)
            for name in os.listdir(rt):
                shutil.copy2(os.path.join(rt, name), os.path.join(stage, "runtime", name))
        log("runtime: downloaded Node " + NODE_VERSION)

    # aria2 下载引擎（Motrix 下载器用，随包分发；GPLv2，见 runtime/aria2-LICENSE.txt）
    aria2_src = os.path.join(ROOT, "runtime", "aria2c.exe")
    if not os.path.exists(aria2_src):
        raise SystemExit("missing runtime/aria2c.exe")
    shutil.copy2(aria2_src, os.path.join(stage, "runtime", "aria2c.exe"))
    aria2_lic = os.path.join(ROOT, "runtime", "aria2-LICENSE.txt")
    if not os.path.exists(aria2_lic):
        raise SystemExit("missing runtime/aria2-LICENSE.txt")
    shutil.copy2(aria2_lic, os.path.join(stage, "runtime", "aria2-LICENSE.txt"))
    log("runtime: aria2c.exe copied")

    # WebView2 原生窗口组件（启动器用，随包分发）
    wv_src = os.path.join(ROOT, "runtime", "webview2")
    wv_dst = os.path.join(stage, "runtime", "webview2")
    if not os.path.isdir(wv_src):
        raise SystemExit("missing runtime/webview2 (WebView2 SDK components)")
    copy_tree_clean(wv_src, wv_dst)

    # 自检 stage 必需文件
    for rel in REQUIRED:
        p = os.path.join(stage, rel)
        if not os.path.exists(p):
            raise SystemExit("stage missing: " + rel)

    # 打包（zip 根目录即应用文件）
    zip_name = f"XI-MOD-{ver}.zip"
    zip_path = os.path.join(out_dir, zip_name)
    if os.path.exists(zip_path):
        os.remove(zip_path)
    count = 0
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for base, dirs, files in os.walk(stage):
            dirs.sort()
            for fn in sorted(files):
                full = os.path.join(base, fn)
                rel = os.path.relpath(full, stage).replace("\\", "/")
                z.write(full, rel)
                count += 1
    size = os.path.getsize(zip_path)
    h = hashlib.sha256()
    with open(zip_path, "rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    sha_path = zip_path + ".sha256"
    with open(sha_path, "w", encoding="ascii", newline="\n") as f:
        f.write(f"{h.hexdigest()}  {zip_name}\n")
    log(f"zip: {zip_path} ({size / 1024 / 1024:.2f} MB, {count} entries)")
    log(f"sha256: {h.hexdigest()}")
    if not args.keep_stage:
        shutil.rmtree(stage_parent, ignore_errors=True)
    log("release repo: " + (repo or "(empty)"))


if __name__ == "__main__":
    main()