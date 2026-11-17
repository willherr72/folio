"""Capture/check application inputs, local Cargo patches and renderer (Python 3.11+)."""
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
    info = directory.lstat()
    if (not stat.S_ISDIR(info.st_mode) or
            getattr(info, 'st_file_attributes', 0) & getattr(stat, 'FILE_ATTRIBUTE_REPARSE_POINT', 0)):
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


def strict_file(path, root):
    """Require a regular repository file without linked ancestor directories."""
    normalized = Path(os.path.abspath(path))
    relative = normalized.relative_to(root)
    current = root
    for part in relative.parts:
        current = current / part
        info = current.lstat()
        if (stat.S_ISLNK(info.st_mode) or
                getattr(info, 'st_file_attributes', 0) & getattr(stat, 'FILE_ATTRIBUTE_REPARSE_POINT', 0)):
            raise ValueError('Linked application input is unsupported')
    if not stat.S_ISREG(info.st_mode) or path.resolve(strict=True) != normalized:
        raise ValueError('Application input must be a regular repository file')
    return normalized


def application_files(root):
    paths = strict_files(root / 'src-tauri/capabilities', root)
    config = strict_file(root / 'src-tauri/tauri.conf.json', root)
    configurations = {config}
    platform_names = {f'tauri.{platform}.conf.json' for platform in ['windows', 'linux', 'macos', 'android', 'ios']}
    with os.scandir(config.parent) as entries:
        for entry in entries:
            name = entry.name.casefold()
            if name in platform_names:
                configurations.add(strict_file(config.parent / entry.name, root))
            elif ((name.startswith('tauri.') and name.endswith('.json5')) or
                    (name.startswith('tauri') and name.endswith('.toml'))):
                raise ValueError('Alternative Tauri configuration formats require explicit capture support')
    paths.update(configurations)
    # Conservatively bind icon references from the base and every platform
    # override; do not try to reproduce Tauri's full JSON merge semantics.
    for configuration in configurations:
        settings = json.loads(configuration.read_text(encoding='utf-8-sig'))
        if not isinstance(settings, dict) or not isinstance(settings.get('bundle', {}), dict):
            raise ValueError('Invalid Tauri configuration object')
        bundle = settings.get('bundle', {})
        if configuration != config and 'icon' not in bundle:
            continue
        icons = bundle.get('icon')
        if not isinstance(icons, list) or not icons:
            raise ValueError('Tauri must explicitly declare its icon input paths')
        for name in icons:
            if not isinstance(name, str) or not name or Path(name).is_absolute():
                raise ValueError('Invalid Tauri icon input path')
            paths.add(strict_file(config.parent / name, root))
    # These files drive the existing renderer/OCR preparation and packaging chain.
    for name in ['scripts/build-portable.ps1', 'scripts/collect-licenses.ps1',
                 'scripts/fetch-pdfium.ps1', 'scripts/setup-ocr.mjs',
                 'scripts/ocr-assets.mjs', 'scripts/ocr-assets.json',
                 'index.html', 'tsconfig.json', 'vite.config.ts', 'vitest.config.ts']:
        paths.add(strict_file(root / name, root))
    # Bind additional root frontend configurations if introduced later.
    with os.scandir(root) as entries:
        for entry in entries:
            name = entry.name.casefold()
            if ((name.startswith('tsconfig') and name.endswith('.json')) or
                    name.startswith(('vite.config.', 'vitest.config.')) or
                    name == '.env' or name.startswith('.env.')):
                paths.add(strict_file(root / entry.name, root))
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
    for name in ['src', 'tests', 'public', 'src-tauri/src', 'src-tauri/native', 'src-tauri/vendor/libjpeg-turbo-3.2.1']:
        paths.update(strict_files(root / name, root))
    paths.update(application_files(root))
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
    paths = {strict_file(path, root) for path in paths}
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
