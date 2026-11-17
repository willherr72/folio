"""Local Cargo patches and their build data belong to the product source guard."""
from pathlib import Path
import ast,importlib.util,json,os,shutil,subprocess,sys,tempfile,unittest
from unittest import mock

SCRIPT=Path(__file__).with_name('build-fingerprint.py')
PARSER='src-tauri/vendor/ttf-parser-0.25.1/src/tables/cff/folio.rs'
PATCHES={'harfrust':'harfrust-0.13.3','jpeg-decoder':'jpeg-decoder-0.3.2',
         'ttf-parser':'ttf-parser-0.25.1','lopdf':'lopdf-0.45.0',
         'pdfium-render':'pdfium-render-0.9.4'}

class VendoredParserFingerprintTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup)
        self.root=Path(self.temp.name)/'repository';self.script=self.root/'scripts/build-fingerprint.py'
        self.script.parent.mkdir(parents=True);shutil.copy2(SCRIPT,self.script)
        # The copied driver resolves its own repository root. Supply its small
        # mandatory metadata files without copying the real product or renderer.
        for node in ast.walk(ast.parse(SCRIPT.read_text(encoding='utf-8'))):
            if isinstance(node,ast.Constant)and isinstance(node.value,str):
                path=Path(node.value)
                if not path.is_absolute()and path.suffix in {'.json','.toml','.rs','.patch','.dll','.lock','.ps1','.mjs','.ts','.html'}:
                    target=self.root/path;target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(b'fixture')
        for name in ['src','src-tauri/src','src-tauri/native','src-tauri/vendor/libjpeg-turbo-3.2.1',
                     'src-tauri/capabilities','src-tauri/icons','tests','public/ocr']:
            (self.root/name).mkdir(parents=True,exist_ok=True)
        (self.root/'src-tauri/tauri.conf.json').write_text(json.dumps({'bundle':{'icon':['icons/icon.ico','icons/icon.png']}}))
        for name in ['src-tauri/icons/icon.ico','src-tauri/icons/icon.png',
                     'src-tauri/capabilities/main.json','index.html','vite.config.ts',
                     'vitest.config.ts','tsconfig.json','tests/typechecked.test.tsx',
                     'public/ocr/manifest.json','scripts/build-portable.ps1',
                     'scripts/collect-licenses.ps1','scripts/fetch-pdfium.ps1',
                     'scripts/setup-ocr.mjs','scripts/ocr-assets.mjs','scripts/ocr-assets.json']:
            path=self.root/name;path.write_bytes(b'fixture input')
        self.cargo=self.root/'src-tauri/Cargo.toml'
        self.cargo.write_text('[package]\nname="fixture"\nversion="1.0.0"\n[patch.crates-io]\n'+
            ''.join(f'{name} = {{path="vendor/{directory}"}}\n'for name,directory in PATCHES.items()))
        for directory in PATCHES.values():
            package=self.root/'src-tauri/vendor'/directory
            (package/'src').mkdir(parents=True,exist_ok=True)
            (package/'src/lib.rs').write_text('pub fn dependency() {}\n')
            (package/'Cargo.toml').write_text('[package]\nname="fixture"\nversion="1.0.0"\n')
        self.parser=self.root/PARSER;self.parser.parent.mkdir(parents=True);self.parser.write_text('pub fn proof() {}\n')
        self.evidence=self.root/'evidence';self.evidence.mkdir()
        self.call('write',success=True)

    def call(self,mode,success,directory=None):
        result=subprocess.run([sys.executable,'-B',self.script,mode,directory or self.evidence],capture_output=True)
        self.assertEqual(result.returncode==0,success,result.stdout.decode()+result.stderr.decode())
        return result

    def local(self,name):
        return self.root/'src-tauri/vendor'/PATCHES[name]/'src/lib.rs'

    def loaded_driver(self):
        spec=importlib.util.spec_from_file_location('fingerprint_under_test',self.script)
        module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
        return module

    def deny_directory(self,directory):
        original=os.scandir
        def scan(path):
            if Path(path).resolve()==directory.resolve():
                raise PermissionError('fixture directory cannot be enumerated')
            return original(path)
        return mock.patch('os.scandir',side_effect=scan)

    def test_manifest_includes_the_compiled_parser(self):
        manifest=json.loads((self.evidence/'build-source-fingerprint.json').read_text())
        self.assertIn(PARSER,manifest['files'])

    def test_changed_parser_bytes_are_rejected(self):
        self.parser.write_text('pub fn proof() { panic!("changed") }\n')
        self.call('check',success=False)

    def test_new_parser_module_membership_is_rejected(self):
        self.parser.with_name('unreviewed.rs').write_text('pub fn extra() {}\n')
        self.call('check',success=False)

    def test_manifest_includes_every_declared_patch(self):
        manifest=json.loads((self.evidence/'build-source-fingerprint.json').read_text())
        for name in PATCHES:
            self.assertIn(self.local(name).relative_to(self.root).as_posix(),manifest['files'])

    def test_changed_harfrust_bytes_are_rejected(self):
        self.local('harfrust').write_text('pub fn changed() {}\n')
        self.call('check',success=False)

    def test_changed_jpeg_decoder_bytes_are_rejected(self):
        self.local('jpeg-decoder').write_text('pub fn changed() {}\n')
        self.call('check',success=False)

    def test_deleted_dependency_member_is_rejected(self):
        self.local('harfrust').unlink()
        self.call('check',success=False)

    def test_added_non_rust_build_data_is_rejected(self):
        self.local('jpeg-decoder').with_name('huffman.inc').write_bytes(b'build data')
        self.call('check',success=False)

    def test_future_patch_under_another_registry_is_captured(self):
        package=self.root/'src-tauri/vendor/next-codec';package.mkdir()
        (package/'Cargo.toml').write_text('[package]\nname="next-codec"\nversion="1.0.0"\n')
        (package/'table.bin').write_bytes(b'compiled lookup table')
        with self.cargo.open('a')as out:out.write('\n[patch."https://registry.example.invalid/index"]\nnext-codec={path="vendor/next-codec"}\n')
        directory=self.root/'new-evidence';directory.mkdir();self.call('write',True,directory)
        manifest=json.loads((directory/'build-source-fingerprint.json').read_text())
        self.assertIn('src-tauri/vendor/next-codec/table.bin',manifest['files'])

    def test_missing_declared_patch_refuses_new_capture(self):
        with self.cargo.open('a')as out:out.write('missing={path="vendor/absent"}\n')
        directory=self.root/'new-evidence';directory.mkdir();self.call('write',False,directory)
        self.assertFalse((directory/'build-source-fingerprint.json').exists())

    def test_declared_patch_cannot_escape_repository(self):
        external=Path(self.temp.name)/'external';external.mkdir()
        (external/'Cargo.toml').write_text('[package]\nname="external"\nversion="1.0.0"\n')
        with self.cargo.open('a')as out:out.write('external={path="../../external"}\n')
        directory=self.root/'new-evidence';directory.mkdir();self.call('write',False,directory)
        self.assertFalse((directory/'build-source-fingerprint.json').exists())

    def test_invalid_manifest_refuses_new_capture(self):
        self.cargo.write_text('[broken TOML')
        directory=self.root/'new-evidence';directory.mkdir();self.call('write',False,directory)

    def test_stored_fingerprint_tampering_is_rejected(self):
        path=self.evidence/'build-source-fingerprint.json';manifest=json.loads(path.read_text())
        manifest['fingerprint']='0'*64;path.write_text(json.dumps(manifest))
        self.call('check',success=False)

    def test_capture_checker_itself_is_bound(self):
        with self.script.open('a')as out:out.write('\n# changed capture rule\n')
        self.call('check',success=False)

    def test_existing_receipt_is_never_overwritten(self):
        path=self.evidence/'build-source-fingerprint.json';before=path.read_bytes()
        self.call('write',success=False)
        self.assertEqual(path.read_bytes(),before)

    def test_remote_only_patch_needs_no_local_directory(self):
        with self.cargo.open('a')as out:out.write('remote={git="https://example.invalid/remote"}\n')
        directory=self.root/'new-evidence';directory.mkdir();self.call('write',True,directory)

    def test_existing_directory_without_package_manifest_is_refused(self):
        (self.root/'src-tauri/vendor/not-a-package').mkdir()
        with self.cargo.open('a')as out:out.write('missing={path="vendor/not-a-package"}\n')
        directory=self.root/'new-evidence';directory.mkdir();self.call('write',False,directory)

    def test_non_string_local_path_is_refused(self):
        with self.cargo.open('a')as out:out.write('invalid={path=123}\n')
        directory=self.root/'new-evidence';directory.mkdir();self.call('write',False,directory)

    def test_linked_dependency_subtree_is_not_silently_omitted(self):
        target=self.root/'shared-assets';target.mkdir();(target/'table.bin').write_bytes(b'build data')
        link=self.local('harfrust').parent/'linked-data'
        try:link.symlink_to(target,target_is_directory=True)
        except OSError as error:self.skipTest(f'OS cannot create this fixture link: {error}')
        directory=self.root/'new-evidence';directory.mkdir();self.call('write',False,directory)

    def test_unreadable_patch_subtree_does_not_write_incomplete_receipt(self):
        blocked=self.local('harfrust').parent/'blocked';blocked.mkdir();(blocked/'used.rs').write_text('pub fn used() {}')
        directory=self.root/'new-evidence';directory.mkdir();driver=self.loaded_driver()
        with self.deny_directory(blocked),mock.patch.object(sys,'argv',[str(self.script),'write',str(directory)]):
            with self.assertRaises(PermissionError):driver.main()
        self.assertFalse((directory/'build-source-fingerprint.json').exists())

    def test_unreadable_added_patch_subtree_cannot_pass_check(self):
        # This source did not exist in the original receipt. Hiding its directory
        # must fail instead of making the old membership appear unchanged.
        blocked=self.local('jpeg-decoder').parent/'blocked';blocked.mkdir();(blocked/'used.rs').write_text('pub fn used() {}')
        driver=self.loaded_driver();receipt=self.evidence/'build-source-fingerprint.json';before=receipt.read_bytes()
        with self.deny_directory(blocked),mock.patch.object(sys,'argv',[str(self.script),'check',str(self.evidence)]):
            with self.assertRaises(PermissionError):driver.main()
        self.assertEqual(receipt.read_bytes(),before)

    def test_unreadable_product_subtree_does_not_write_incomplete_receipt(self):
        blocked=self.root/'src/blocked';blocked.mkdir();(blocked/'used.ts').write_text('export const used=1;')
        directory=self.root/'new-evidence';directory.mkdir();driver=self.loaded_driver()
        with self.deny_directory(blocked),mock.patch.object(sys,'argv',[str(self.script),'write',str(directory)]):
            with self.assertRaises(PermissionError):driver.main()
        self.assertFalse((directory/'build-source-fingerprint.json').exists())

    def test_missing_required_source_directory_refuses_capture(self):
        (self.root/'src').rmdir()
        directory=self.root/'new-evidence';directory.mkdir();driver=self.loaded_driver()
        with mock.patch.object(sys,'argv',[str(self.script),'write',str(directory)]):
            with self.assertRaises(FileNotFoundError):driver.main()
        self.assertFalse((directory/'build-source-fingerprint.json').exists())

    def test_unchanged_inputs_pass_check(self):
        self.call('check',success=True)

    def test_changed_capability_permissions_are_rejected(self):
        (self.root/'src-tauri/capabilities/main.json').write_text('{"permissions":["core:window:allow-destroy"]}')
        self.call('check',False)

    def test_capability_membership_changes_are_rejected(self):
        path=self.root/'src-tauri/capabilities/extra.json';path.write_text('{}')
        self.call('check',False);path.unlink()
        (self.root/'src-tauri/capabilities/main.json').unlink()
        self.call('check',False)

    def test_referenced_icon_bytes_are_rejected_when_changed(self):
        for name in ['icon.ico','icon.png']:
            with self.subTest(name=name):
                path=self.root/'src-tauri/icons'/name;before=path.read_bytes()
                path.write_bytes(before+b'changed');self.call('check',False)
                path.write_bytes(before)

    def test_referenced_icon_outside_default_directory_is_captured(self):
        icon=self.root/'branding/custom.ico';icon.parent.mkdir();icon.write_bytes(b'custom icon')
        (self.root/'src-tauri/tauri.conf.json').write_text(json.dumps({'bundle':{'icon':['../branding/custom.ico']}}))
        directory=self.root/'new-evidence';directory.mkdir();self.call('write',True,directory)
        files=json.loads((directory/'build-source-fingerprint.json').read_text())['files']
        self.assertIn('branding/custom.ico',files)
        icon.write_bytes(b'changed');self.call('check',False,directory)

    def test_missing_icon_refuses_new_capture(self):
        (self.root/'src-tauri/icons/icon.png').unlink()
        directory=self.root/'new-evidence';directory.mkdir();self.call('write',False,directory)
        self.assertFalse((directory/'build-source-fingerprint.json').exists())

    def test_invalid_icon_configuration_refuses_new_capture(self):
        for index,icons in enumerate([None,'icons/icon.ico',[],[7],[''],['missing.ico']]):
            with self.subTest(icons=icons):
                (self.root/'src-tauri/tauri.conf.json').write_text(json.dumps({'bundle':{'icon':icons}}))
                directory=self.root/f'bad-{index}';directory.mkdir();self.call('write',False,directory)
                self.assertFalse((directory/'build-source-fingerprint.json').exists())

    def test_outside_repository_icon_refuses_new_capture(self):
        outside=Path(self.temp.name)/'outside.ico';outside.write_bytes(b'outside')
        for index,name in enumerate(['../../outside.ico',str(outside)]):
            with self.subTest(name=name):
                (self.root/'src-tauri/tauri.conf.json').write_text(json.dumps({'bundle':{'icon':[name]}}))
                directory=self.root/f'outside-{index}';directory.mkdir();self.call('write',False,directory)

    def test_linked_icon_refuses_new_capture(self):
        icon=self.root/'src-tauri/icons/icon.ico';icon.unlink()
        try:icon.symlink_to(self.root/'src-tauri/icons/icon.png')
        except OSError as error:self.skipTest(f'OS cannot create fixture link: {error}')
        directory=self.root/'new-evidence';directory.mkdir();self.call('write',False,directory)

    def test_unreadable_capability_directory_refuses_new_capture(self):
        directory=self.root/'new-evidence';directory.mkdir();driver=self.loaded_driver()
        with self.deny_directory(self.root/'src-tauri/capabilities'),mock.patch.object(sys,'argv',[str(self.script),'write',str(directory)]):
            with self.assertRaises(PermissionError):driver.main()
        self.assertFalse((directory/'build-source-fingerprint.json').exists())

    def test_frontend_entry_configuration_typecheck_and_assets_are_bound(self):
        for name in ['index.html','vite.config.ts','vitest.config.ts','tsconfig.json',
                     'tests/typechecked.test.tsx','public/ocr/manifest.json']:
            with self.subTest(name=name):
                path=self.root/name;before=path.read_bytes()
                path.write_bytes(before+b'changed');self.call('check',False)
                path.write_bytes(before)

    def test_new_frontend_configuration_or_public_member_is_bound(self):
        for name in ['tsconfig.extra.json','public/new-asset.bin','tests/new.test.tsx']:
            with self.subTest(name=name):
                path=self.root/name;path.write_bytes(b'new input');self.call('check',False);path.unlink()

    def test_repository_build_preparation_helpers_are_bound(self):
        for name in ['build-portable.ps1','collect-licenses.ps1','fetch-pdfium.ps1',
                     'setup-ocr.mjs','ocr-assets.mjs','ocr-assets.json']:
            with self.subTest(name=name):
                path=self.root/'scripts'/name;before=path.read_bytes()
                path.write_bytes(before+b'changed');self.call('check',False);path.write_bytes(before)

    def test_platform_override_membership_and_bytes_are_bound(self):
        path=self.root/'src-tauri/tauri.windows.conf.json'
        path.write_text('{"app":{"windows":[{"title":"Override"}]}}')
        self.call('check',False)
        directory=self.root/'override-evidence';directory.mkdir();self.call('write',True,directory)
        original=path.read_bytes();path.write_text('{"app":{"windows":[{"title":"Changed"}]}}')
        self.call('check',False,directory);path.write_bytes(original);path.unlink()
        self.call('check',False,directory)

    def test_platform_override_icon_is_captured_and_checked(self):
        icon=self.root/'src-tauri/icons/windows.ico';icon.write_bytes(b'override icon')
        (self.root/'src-tauri/tauri.windows.conf.json').write_text('{"bundle":{"icon":["icons/windows.ico"]}}')
        directory=self.root/'override-evidence';directory.mkdir();self.call('write',True,directory)
        files=json.loads((directory/'build-source-fingerprint.json').read_text())['files']
        self.assertIn('src-tauri/tauri.windows.conf.json',files)
        self.assertIn('src-tauri/icons/windows.ico',files)
        self.assertIn('src-tauri/icons/icon.ico',files)
        icon.write_bytes(b'changed');self.call('check',False,directory)

    def test_missing_or_linked_override_icon_refuses_capture(self):
        (self.root/'src-tauri/tauri.windows.conf.json').write_text('{"bundle":{"icon":["icons/windows.ico"]}}')
        directory=self.root/'missing-override';directory.mkdir();self.call('write',False,directory)
        icon=self.root/'src-tauri/icons/windows.ico'
        try:icon.symlink_to(self.root/'src-tauri/icons/icon.ico')
        except OSError as error:self.skipTest(f'OS cannot create fixture link: {error}')
        directory=self.root/'linked-override';directory.mkdir();self.call('write',False,directory)

    def test_vite_env_membership_and_bytes_are_bound(self):
        for name in ['.env','.env.local','.env.production','.env.production.local']:
            with self.subTest(name=name):
                path=self.root/name;path.write_text('NODE_ENV=development\n')
                self.call('check',False)
                directory=self.root/('evidence-'+name[1:]);directory.mkdir();self.call('write',True,directory)
                path.write_text('NODE_ENV=production\n');self.call('check',False,directory)
                path.unlink();self.call('check',False,directory)

    def test_linked_vite_env_refuses_capture(self):
        path=self.root/'.env.production'
        try:path.symlink_to(self.root/'public/ocr/manifest.json')
        except OSError as error:self.skipTest(f'OS cannot create fixture link: {error}')
        directory=self.root/'linked-env';directory.mkdir();self.call('write',False,directory)

if __name__=='__main__':unittest.main()
