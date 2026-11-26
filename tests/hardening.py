#!/usr/bin/env python3
"""Offline CLI regressions. Run from any directory; KUJO_BIN selects the runtime."""
from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = Path(os.environ.get('SCENT_SCRIPT', ROOT / 'scent.kujo')).resolve()
KUJO = shutil.which(os.environ.get('KUJO_BIN', 'kujo'))
if not KUJO:
    raise SystemExit('Set KUJO_BIN to an installed Kujo runtime.')
KUJO = str(Path(KUJO).resolve())


class Hardening(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='scent-hardening-')
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.repo = self.root / 'repo'
        self.repo.mkdir()
        self.out = self.root / 'pack'
        subprocess.run(['git', 'init', '-q', str(self.repo)], check=True)

    def pack(self, *args, code=0):
        result = subprocess.run([KUJO, 'run', str(SCRIPT), 'pack', '--task', 'audit',
                                 '--out', str(self.out), '--json', *args],
                                cwd=self.repo, text=True, capture_output=True, timeout=120)
        self.assertEqual(result.returncode, code, result.stdout + result.stderr)
        return result

    def context(self):
        return json.loads((self.out / 'context.json').read_text())

    def test_drive_path_rel(self):
        # Execute the actual source helper; the Kujo inline runner isolates tests
        # from top-level functions and importing the CLI would execute main().
        source = SCRIPT.read_text()
        helper = source[source.index('func path_rel('):source.index('\nfunc has_parent_path_segment')]
        cases = [(r'C:\repo', r'C:\repo\src\main.kujo', 'src/main.kujo'),
                 ('C:/repo', r'C:\repo\src\main.kujo', 'src/main.kujo'),
                 (r'C:\repo', r'C:\repo', '.'),
                 (r'C:\repo', r'C:\repo-other\secret', 'C:/repo-other/secret'),
                 ('/repo', r'/repo/literal\name', r'literal\name')]
        calls = ','.join('path_rel(' + json.dumps(root) + ',' + json.dumps(full) + ')'
                         for root, full, _ in cases)
        probe = self.root / 'path_probe.kujo'
        probe.write_text(helper + '\nprint(to_json([' + calls + ']))\n')
        result = subprocess.run([KUJO, 'run', str(probe)], text=True, capture_output=True, timeout=30)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(json.loads(result.stdout), [expected for _, _, expected in cases])

    def test_mixed_tokens(self):
        jwt = 'abcdefghij.klmnopqrst.uvwxyzABCD'
        provider = 'sk-ABCDEFGHIJKLMNOPQRSTUVWXYZ123456'
        (self.repo / 'mixed.txt').write_text(f'{provider} {jwt}\n{jwt} {provider}\n')
        self.pack('--include', 'mixed.txt', '--task', f'{provider} {jwt}')
        for artifact in self.out.iterdir():
            text = artifact.read_text()
            self.assertNotIn(jwt, text, artifact.name)
            self.assertNotIn(provider, text, artifact.name)
        types = [r['redaction_type'] for r in self.context()['redactions']]
        self.assertEqual(types.count('jwt'), 3)

    def test_inline_credentials_and_equals_task_do_not_escape(self):
        task_secret = 'fixture-private-task-value'
        json_secret = 'fixture private JSON value'
        yaml_secret = 'fixture private YAML body'
        (self.repo / 'config.json').write_text(
            json.dumps({'ordinary': 'keep', 'nested': {'accessToken': json_secret + ' "quoted"'}}))
        (self.repo / 'config.yml').write_text(f'password: |-\n  {yaml_secret}\npublic: keep\n')
        result = self.pack('--include', 'config.json', '--include', 'config.yml',
                           '--task', 'TOKEN=' + task_secret)
        for artifact in self.out.iterdir():
            text = artifact.read_text()
            for secret in (task_secret, json_secret, yaml_secret):
                self.assertNotIn(secret, text, artifact.name)
                self.assertNotIn(secret, result.stdout)
        metadata = json.loads((self.out / 'metadata.json').read_text())
        self.assertIn('TOKEN=[REDACTED:TOKEN]', metadata['flags'])
        rejected = subprocess.run([KUJO, 'run', str(SCRIPT), 'pack',
                                   '--task=TOKEN=' + task_secret, '--bogus',
                                   '--out', str(self.out)], cwd=self.repo, text=True,
                                  capture_output=True, timeout=120)
        self.assertEqual(rejected.returncode, 2)
        self.assertNotIn(task_secret, rejected.stdout + rejected.stderr)
        context = self.context()
        files = {row['path']: row['content'] for row in context['selected_files']}
        self.assertEqual(json.loads(files['config.json']),
                         {'ordinary': 'keep', 'nested': {'accessToken': '[REDACTED:JSON_CREDENTIAL]'}})
        self.assertEqual(files['config.yml'], 'password: [REDACTED:PASSWORD]\n\npublic: keep\n')
        self.assertIn(('config.json', 1, 'json_credential'),
                      [(row['file'], row['line'], row['redaction_type']) for row in context['redactions']])

    def test_private_key_provenance(self):
        (self.repo / 'keys.txt').write_text('-----BEGIN PRIVATE KEY-----\nprivate\n'
            '-----END PRIVATE KEY-----\npassword=example\n')
        self.pack('--include', 'keys.txt')
        records = self.context()['redactions']
        self.assertEqual([(r['line'], r['redaction_type']) for r in records],
                         [(1, 'private_key'), (4, 'password')])
        self.assertEqual(self.context()['selected_files'][0]['content'],
                         '[REDACTED:PRIVATE_KEY]\npassword=[REDACTED:PASSWORD]\n')

    def test_normalized_exclusions(self):
        (self.repo / 'docs').mkdir()
        (self.repo / 'docs' / 'private.txt').write_text('EXCLUDED_MARKER')
        (self.repo / 'safe.txt').write_text('safe')
        self.pack('--include', '.', '--exclude', 'docs//./private.txt')
        self.assertEqual([f['path'] for f in self.context()['selected_files']], ['safe.txt'])

    def test_symlink_command_discovery(self):
        outside = self.root / 'package.json'
        outside.write_text('{"scripts":{"test":"echo outside"}}')
        (self.repo / 'package.json').symlink_to(outside)
        (self.repo / 'safe.txt').write_text('safe')
        self.pack('--include', 'safe.txt')
        self.assertEqual(self.context()['commands'], [])

    def test_excluded_tree_does_not_consume_candidate_cap(self):
        bulk = self.repo / 'a_bulk'
        bulk.mkdir()
        for i in range(2001):
            (bulk / f'{i:04}.txt').touch()
        (self.repo / 'z_wanted.txt').write_text('wanted')
        self.pack('--exclude', 'a_bulk')
        self.assertEqual([f['path'] for f in self.context()['selected_files']], ['z_wanted.txt'])

    def test_output_failure_exit(self):
        (self.repo / 'safe.txt').write_text('safe')
        self.out.write_text('not a directory')
        result = self.pack('--include', 'safe.txt', code=4)
        self.assertIn('error:', result.stdout)
        self.assertEqual(self.out.read_text(), 'not a directory')

    def test_publication_refuses_protected_destinations(self):
        destination = self.repo / 'subdir'
        destination.mkdir()
        source = destination / 'context.json'
        source.write_text('{"fixture": "tracked source"}')
        subprocess.run(['git', '-C', str(self.repo), 'add', 'subdir/context.json'], check=True)
        self.out = destination
        self.assertIn('tracked repository files', self.pack(code=4).stdout)
        self.assertEqual(source.read_text(), '{"fixture": "tracked source"}')
        self.out = self.repo
        self.assertIn('repository root', self.pack(code=4).stdout)
        self.out = self.root / 'output-link'
        self.out.symlink_to(destination, target_is_directory=True)
        self.assertIn('symbolic link', self.pack(code=4).stdout)

    def test_publication_refuses_separate_git_metadata(self):
        worktree = self.root / 'separate'
        git_dir = self.root / 'git-storage'
        subprocess.run(['git', 'init', '-q', '--separate-git-dir', str(git_dir), str(worktree)],
                       check=True)
        self.repo = worktree
        self.out = git_dir / 'absent' / 'deeper'
        self.assertIn('Git metadata', self.pack(code=4).stdout)
        self.assertFalse(self.out.exists())

    def test_active_publication_keeps_the_prior_pack(self):
        (self.repo / 'safe.txt').write_text('safe')
        self.pack('--include', 'safe.txt')
        previous = {entry.name: entry.read_bytes() for entry in self.out.iterdir()}
        lock = self.out / '.scent-publish.lock'
        lock.write_text('active fixture')
        result = self.pack('--task', 'later generation', code=4)
        self.assertIn('output directory is busy', result.stdout)
        self.assertEqual(lock.read_text(), 'active fixture')
        self.assertEqual({entry.name: entry.read_bytes() for entry in self.out.iterdir() if entry != lock},
                         previous)

    def test_atomic_hardlink_replacement(self):
        (self.repo / 'safe.txt').write_text('safe')
        self.out.mkdir()
        victim = self.root / 'victim'
        victim.write_text('sentinel')
        os.link(victim, self.out / 'context.json')
        self.pack('--include', 'safe.txt', '--format', 'json')
        self.assertEqual(victim.read_text(), 'sentinel')
        self.assertNotEqual(victim.stat().st_ino, (self.out / 'context.json').stat().st_ino)

    def test_failed_atomic_publish_preserves_destination(self):
        (self.repo / 'safe.txt').write_text('safe')
        self.out.mkdir()
        destination = self.out / 'context.json'
        destination.mkdir()
        (destination / 'sentinel').write_text('unchanged')
        self.pack('--include', 'safe.txt', '--format', 'json', code=4)
        self.assertEqual((destination / 'sentinel').read_text(), 'unchanged')
        self.assertEqual(list(self.out.iterdir()), [destination])

    def test_concurrent_default_outputs_are_distinct(self):
        (self.repo / 'safe.txt').write_text('safe')
        def run(task):
            result = subprocess.run([KUJO, 'run', str(SCRIPT), 'pack', '--task', task,
                                     '--include', 'safe.txt', '--json'], cwd=self.repo,
                                    capture_output=True, text=True, check=True, timeout=120)
            return json.loads(result.stdout)
        with ThreadPoolExecutor(max_workers=2) as executor:
            receipts = list(executor.map(run, ['first audit', 'second audit']))
        self.assertNotEqual(receipts[0]['output_dir'], receipts[1]['output_dir'])
        for receipt, task in zip(receipts, ['first audit', 'second audit']):
            self.assertEqual(json.loads(Path(receipt['context_json']).read_text())['task'], task)

    def test_artifact_permissions(self):
        (self.repo / 'safe.txt').write_text('safe')
        self.pack('--include', 'safe.txt')
        self.assertTrue(all(path.stat().st_mode & 0o777 == 0o600 for path in self.out.iterdir()))
        (self.out / 'context.json').chmod(0o640)
        self.pack('--include', 'safe.txt')
        self.assertEqual((self.out / 'context.json').stat().st_mode & 0o777, 0o640)

    def test_atomic_write_byte_limit(self):
        destination = self.root / 'bounded.txt'
        destination.write_text('sentinel')
        probe = self.root / 'bounded.kujo'
        prefix = SCRIPT.read_text().split('func main()')[0]
        probe.write_text(prefix + '\ncontent := repeat("é", 4194304)\n' +
                         'print(to_json(write_text(' + json.dumps(str(destination)) +
                         ', content + "x")))\n')
        result = subprocess.run([KUJO, 'run', str(probe)], check=True, capture_output=True,
                                text=True, timeout=120)
        error = json.loads(result.stdout)
        self.assertFalse(error['ok'])
        self.assertEqual(error['exit_code'], 4)
        self.assertEqual(destination.read_text(), 'sentinel')
        self.assertFalse(list(self.root.glob('*.scent-*.tmp')))
        probe.write_text(prefix + '\nprint(to_json(write_text(' + json.dumps(str(destination)) +
                         ', repeat("é", 4194304))))\n')
        result = subprocess.run([KUJO, 'run', str(probe)], check=True, capture_output=True,
                                text=True, timeout=120)
        self.assertTrue(json.loads(result.stdout)['ok'])
        self.assertEqual(destination.stat().st_size, 8388608)

    def test_truncated_process_output_is_not_complete(self):
        probe = self.root / 'process.kujo'
        prefix = SCRIPT.read_text().split('func main()')[0]
        argv = [sys.executable, '-c', 'print("x" * 1048577)']
        probe.write_text(prefix + '\nr := run_process(parse_json(' +
                         json.dumps(json.dumps(argv)) + '))\n' +
                         'print(to_json({"success": r.success, "stdout": r.stdout}))\n')
        result = subprocess.run([KUJO, 'run', str(probe)], check=True, capture_output=True,
                                text=True, timeout=120)
        receipt = json.loads(result.stdout)
        self.assertFalse(receipt['success'])
        self.assertEqual(receipt['stdout'], '')

    def test_score_order_equivalence(self):
        # Execute the real private helper without the CLI; oracle is Python's
        # lexicographic score/path ordering, including ties and unusual names.
        items = [{'score': (i * 17) % 11,
                  'candidate': {'rel_path': f'{63-i:03}-é\n.md'}, 'reason': str(i)}
                 for i in range(64)]
        probe = self.root / 'sort.kujo'
        prefix = SCRIPT.read_text().split('func main()')[0]
        probe.write_text(prefix + '\nprint(to_json(sort_scored(parse_json(' +
                         json.dumps(json.dumps(items)) + '))))\n')
        result = subprocess.run([KUJO, 'run', str(probe)], check=True, capture_output=True,
                                text=True, timeout=120)
        self.assertEqual(json.loads(result.stdout),
                         sorted(items, key=lambda row: (-row['score'], row['candidate']['rel_path'])))

    def test_isolated_eval_smoke(self):
        # Keep launch smoke independent of the growing source/audit checkout.
        (self.repo / 'README.md').write_text('# Smoke fixture\n')
        (self.repo / 'settings.json').write_text('{"mode":"local"}\n')
        (self.repo / 'tests').mkdir()
        (self.repo / 'tests' / 'smoke.txt').write_text('offline fixture\n')
        result = self.pack('--dry-run', '--max-files', '3', '--max-file-bytes', '10000')
        receipt = json.loads(result.stdout)
        self.assertFalse(self.out.exists())
        self.assertEqual(receipt['included_files'], 3)
        self.assertEqual(receipt['warnings'], [])
        self.assertIsNone(receipt['context_md'])
        self.assertIsNone(receipt['context_json'])
        self.assertGreater(receipt['estimated_tokens'], 0)
        self.assertLessEqual(receipt['estimated_tokens'], receipt['budget'])
        self.assertLess(len(result.stdout.encode()), 1024)

    def test_dry_run_receipt_and_formats(self):
        (self.repo / 'safe.txt').write_text('safe\n')
        receipt = json.loads(self.pack('--include', 'safe.txt', '--dry-run').stdout)
        self.assertFalse(self.out.exists())
        self.assertIsNone(receipt['context_json'])
        self.assertLess(len(json.dumps(receipt)), 1024)
        self.pack('--include', 'safe.txt')
        context = self.context()
        inventory = json.loads((self.out / 'files.json').read_text())
        for key, expected in [('is_changed', 1), ('is_staged', 0), ('is_unstaged', 0)]:
            self.assertIs(type(inventory[0][key]), int)
            self.assertEqual(inventory[0][key], expected)
        self.assertEqual(receipt['estimated_tokens'], context['estimated_tokens'])
        self.assertEqual(receipt['included_files'], len(context['selected_files']))
        self.assertEqual(receipt['selected_files'], [
            {key: file[key] for key in ('path', 'reason', 'score', 'estimated_tokens', 'truncated')}
            for file in context['selected_files']])
        self.assertEqual(receipt['excluded_count'], len(context['excluded']))
        self.assertNotIn('content', receipt['selected_files'][0])
        self.assertNotIn('content_hash', receipt['selected_files'][0])
        self.pack('--include', 'safe.txt', '--format', 'md')
        self.assertFalse((self.out / 'context.json').exists())
        self.pack('--include', 'safe.txt', '--format', 'json')
        self.assertFalse((self.out / 'context.md').exists())


if __name__ == '__main__':
    unittest.main()
