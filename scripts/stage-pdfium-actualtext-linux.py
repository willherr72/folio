#!/usr/bin/env python3
"""Rebuild the qualified Linux x86-64 ActualText candidate in a new directory."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import platform
import shutil
import subprocess


QUALIFIED_PROVENANCE = "4cb884c18044f3f0ab0e95e4805fa266aece7ddc257ff2576d1ef46a455de729"
PATCH = "patches/pdfium/actualtext-supplementary-linux.patch"
PATCH_SHA256 = "f23b18f44454062a9bba2bcfca884794e6d87d03ef35df5404440e38a951ec9b"
LIBRARY_SHA256 = "bcbb9fe48be16ae64e4cce35fba6059c7f4c60fcba334d680ae574eba335d908"
INPUT_FILES = {
    "core/fpdftext/cpdf_textpage.cpp": "a64a3ad6fbff5a51f9104822d4eb1ca59c33bf647ef4da589da561a57a3ac568",
    "core/fpdftext/cpdf_textpagefind.cpp": "67d55a90a2c732711cf45a2740a35233780d2afec7792ba9ceb6881b221d14d7",
}
OUTPUT_FILES = {
    "core/fpdftext/cpdf_textpage.cpp": "6afa50580d544ec1b0b75fffb65014f5eed17777480e1748862fc3e99ba17d4d",
    "core/fpdftext/cpdf_textpagefind.cpp": "781a296c699aca0928051f0e47e7830d80316abee8378dc77da333097644f365",
}
DISTRIBUTOR_PATCHES = {
    "shared_library.patch": "0fbc6207a5c9da8528914418598a494a3ed358ccb8ee91c8b3f8c1f95ab84057",
    "public_headers.patch": "b21cedea243ced82977251000e356240de038712b8cf8721b3dda3d595c6affd",
    "clang_rt.patch": "45a4f7b5796c381bbf4cd74c54d613d63b8644df96ab3fa32ad7d9132b21f151",
}


def verify_files(root, files):
    for name, expected in files.items():
        path = root / name
        with path.open("rb") as stream:
            actual = hashlib.file_digest(stream, "sha256").hexdigest()
        if actual != expected:
            raise ValueError(f"{path}: expected SHA-256 {expected}, got {actual}")


def revision(checkout):
    return subprocess.check_output(
        ["git", "-C", checkout, "rev-parse", "HEAD"], text=True
    ).strip()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path, help="populated qualified Linux clean-rebuild cache")
    parser.add_argument("output", type=Path, help="new private staging directory")
    parser.add_argument("--jobs", type=int, default=16)
    args = parser.parse_args()
    if platform.system() != "Linux" or platform.machine() != "x86_64":
        parser.error("the staged recipe requires Linux x86-64")
    cache = args.cache.resolve()
    output = args.output.resolve()
    if output.is_relative_to(cache) or output.exists() or args.jobs < 1:
        parser.error("use a new output directory outside the cache and a positive job count")

    folio = Path(__file__).resolve().parent.parent
    source_lock = "scripts/pdfium-source-lock.json"
    verify_files(cache / "candidate", {"build-provenance.json": QUALIFIED_PROVENANCE})
    qualified = json.loads((cache / "candidate/build-provenance.json").read_text())
    verify_files(cache / "candidate", {"libpdfium.so": qualified["librarySha256"]})
    verify_files(folio, {
        source_lock: qualified["sourceLockSha256"],
        **qualified["patches"],
        PATCH: PATCH_SHA256,
    })
    verify_files(cache / "distributor/patches", DISTRIBUTOR_PATCHES)

    cached_pdfium = cache / "checkout/pdfium"
    lock = json.loads((folio / source_lock).read_text())
    depot_tools = lock["repositories"]["depot_tools"]["commit"]
    repositories = {
        cached_pdfium: qualified["repositories"]["pdfium"],
        cache / "distributor": qualified["repositories"]["distributor"],
        cache / "depot_tools": depot_tools,
        **{cached_pdfium / name: commit for name, commit in qualified["dependencies"].items()},
    }
    for checkout, expected in repositories.items():
        actual = revision(checkout)
        if actual != expected:
            raise ValueError(f"{checkout}: expected revision {expected}, got {actual}")

    output.mkdir()
    pdfium = output / "pdfium"
    shutil.copytree(
        cached_pdfium, pdfium, symlinks=True,
        ignore=lambda directory, _names: {"out"} if Path(directory) == cached_pdfium else set(),
    )
    verify_files(pdfium, {**qualified["changedFiles"], **qualified["tools"], **INPUT_FILES})
    build = pdfium / "out/folio-linux-clean"
    build.mkdir(parents=True)
    (build / "args.gn").write_text("".join(
        f"{name} = {json.dumps(value)}\n" for name, value in qualified["gnArgs"].items()
    ))

    env = os.environ.copy()
    env["PATH"] = f"{pdfium / 'third_party/ninja'}:{cache / 'depot_tools'}:{env['PATH']}"
    env["DEPOT_TOOLS_UPDATE"] = "0"
    commands = [
        ["patch", "--batch", "--forward", "--fuzz=0", "-p1", "-i", str(folio / PATCH)],
        ["buildtools/linux64/gn", "gen", str(build.relative_to(pdfium))],
        ["third_party/ninja/ninja", "-C", str(build.relative_to(pdfium)), "-j", str(args.jobs), "pdfium"],
    ]
    with (output / "build.log").open("w") as log:
        subprocess.run(commands[0], cwd=pdfium, env=env, stdout=log, stderr=subprocess.STDOUT, check=True)
        verify_files(pdfium, OUTPUT_FILES)
        for command in commands[1:]:
            subprocess.run(command, cwd=pdfium, env=env, stdout=log, stderr=subprocess.STDOUT, check=True)

    verify_files(build, {"libpdfium.so": LIBRARY_SHA256})
    shutil.copy2(build / "libpdfium.so", output / "libpdfium.so")
    (output / "provenance.json").write_text(json.dumps({
        "folioCommit": revision(folio),
        "qualifiedCache": str(cache),
        "qualifiedProvenanceSha256": QUALIFIED_PROVENANCE,
        "qualified": qualified,
        "depotTools": depot_tools,
        "distributorPatches": DISTRIBUTOR_PATCHES,
        "actualTextPatch": {"path": PATCH, "sha256": PATCH_SHA256},
        "actualTextInputFiles": INPUT_FILES,
        "actualTextOutputFiles": OUTPUT_FILES,
        "commands": commands,
        "librarySha256": LIBRARY_SHA256,
    }, indent=2) + "\n")
    print(output / "libpdfium.so")


if __name__ == "__main__":
    main()
