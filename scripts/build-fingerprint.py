"""Capture/check source, local Cargo patch trees and the renderer (Python 3.11+)."""
from pathlib import Path
import hashlib
import json
import os
import stat
import sys
import tomllib


def strict_files(directory, root):
    """Enumerate every member or raise; glob deliberately suppresses I/O errors."""
    directory.resolve(strict=True).relative_to(root)
    if not stat.S_ISDIR(directory.lstat().st_mode):
        raise ValueError('Source input directory is missing or unsupported')
    paths = set()
    pending = [directory]
    while pending:
        current = pending.pop()
        with os.scandir(current) as entries:
            for entry in entries:
                path = Path(entry.path)
                info = entry.stat(follow_symlinks=False)
                is_directory = stat.S_ISDIR(info.st_mode)
                reparse = getattr(info, 'st_file_attributes', 0)
                if stat.S_ISLNK(info.st_mode) or (is_directory and reparse & getattr(stat, 'FILE_ATTRIBUTE_REPARSE_POINT', 0)):
                    raise ValueError('Linked source input entries are unsupported')
                path.resolve(strict=True).relative_to(root)
                if is_directory:
                    pending.append(path)
                elif stat.S_ISREG(info.st_mode):
                    paths.add(path)
                else:
                    raise ValueError('Source input entry is not a regular file or directory')
    return paths


def local_patch_files(root):
    manifest = root / 'src-tauri/Cargo.toml'
    with manifest.open('rb') as stream:
        patches = tomllib.load(stream).get('patch', {})
    if not isinstance(patches, dict):
        raise ValueError('Invalid Cargo patch configuration')
    paths = set()
    for registry in patches.values():
        if not isinstance(registry, dict):
            raise ValueError('Invalid Cargo patch table')
        for dependency in registry.values():
            if not isinstance(dependency, dict) or 'path' not in dependency:
                continue
            relative = dependency['path']
            if not isinstance(relative, str) or not relative:
                raise ValueError('Invalid local Cargo patch path')
            package = (manifest.parent / relative).resolve(strict=True)
            if not package.is_relative_to(root):
                raise ValueError('Local Cargo patch is outside the repository')
            if not package.is_dir() or not (package / 'Cargo.toml').is_file():
                raise ValueError('Local Cargo patch package is missing')
            paths.update(strict_files(package, root))
    return paths


def capture(root):
    root = root.resolve()
    paths = set()
    for name in ['src', 'src-tauri/src', 'src-tauri/native', 'src-tauri/vendor/libjpeg-turbo-3.2.1']:
        paths.update(strict_files(root / name, root))
    paths.add(root / 'src-tauri/build.rs')
    # Derive membership from every Cargo patch table, not a list of crate names
    # or extensions: include build scripts, embedded data and future packages.
    paths.update(local_patch_files(root))
    paths.update(root / name for name in ['package.json', 'package-lock.json', 'src-tauri/Cargo.toml',
                 'src-tauri/Cargo.lock', 'src-tauri/tauri.conf.json', 'scripts/build-fingerprint.py',
                 'src-tauri/resources/pdfium/pdfium.dll', 'src-tauri/resources/pdfium/provenance.json',
                 'scripts/pdfium-source-lock.json', 'patches/pdfium/form-text-state-inheritance.patch',
                 'patches/pdfium/fractional-horizontal-advances.patch', 'patches/pdfium/ordered-default-colors.patch',
                 'patches/pdfium/embedded-form-font-preference.patch', 'patches/pdfium/fractional-form-borders.patch',
                 'patches/pdfium/form-separator-coordinates.patch', 'patches/pdfium/list-selection-state.patch'])
    return {p.relative_to(root).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(paths)}


def fingerprint(files):
    return hashlib.sha256(json.dumps(files, sort_keys=True, separators=(',', ':')).encode()).hexdigest()


def main():
    if len(sys.argv) != 3 or sys.argv[1] not in ['write', 'check']:
        raise SystemExit('Expected write DIRECTORY or check DIRECTORY')
    root = Path(__file__).resolve().parent.parent
    target = Path(sys.argv[2]).resolve() / 'build-source-fingerprint.json'
    files = capture(root)
    digest = fingerprint(files)
    if sys.argv[1] == 'write':
        with target.open('x', encoding='utf-8') as output:
            json.dump(dict(files=files, fingerprint=digest), output, indent=2)
            output.write('\n')
    else:
        expected = json.loads(target.read_text(encoding='utf-8'))
        if fingerprint(expected['files']) != expected['fingerprint']:
            raise SystemExit('Recorded source fingerprint does not match its file set')
        if expected['files'] != files:
            raise SystemExit('Product, dependency or renderer inputs changed, or capture membership expanded')
    print(digest)


if __name__ == '__main__':
    main()
