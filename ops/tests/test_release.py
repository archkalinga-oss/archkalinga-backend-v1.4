import hashlib
import io
import json
from pathlib import Path
import sys
import tarfile
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import receive_release as receiver
import release_support as support

SHA = 'a' * 40
IMAGE = 'archkalinga-v14:' + SHA
ENV = 'APP_IMAGE=archkalinga-v14:old\nEMAIL_FROM=old@example.test\nRESEND_API_KEY=fake-test-only\nSECRET_KEY=fake-signing-secret\n'


def archive(tag):
    data = io.BytesIO()
    with tarfile.open(fileobj=data, mode='w:gz') as output:
        value = json.dumps([{'RepoTags': [tag]}]).encode()
        info = tarfile.TarInfo('manifest.json')
        info.size = len(value)
        output.addfile(info, io.BytesIO(value))
    return data.getvalue()


class ReleaseTests(unittest.TestCase):
    def test_only_exact_release_command(self):
        self.assertEqual(support.release_request('release ' + SHA + ' ' + 'b' * 64),
                         (SHA, 'b' * 64))
        for value in ['bash', 'release ../x x', 'release ' + SHA + ' ' + 'b'*64 + ';id']:
            with self.assertRaises(ValueError):
                support.release_request(value)

    def test_archive_checksum_and_tag_are_checked_before_loading(self):
        for tag, digest_ok, accepted in [(IMAGE, True, True),
                                         ('todo-lab:other', True, False),
                                         (IMAGE, False, False)]:
            data = archive(tag)
            digest = hashlib.sha256(data).hexdigest() if digest_ok else '0'*64
            with tempfile.TemporaryDirectory() as directory:
                operation = lambda: support.receive_archive(io.BytesIO(data), Path(directory)/'image', digest, IMAGE)
                if accepted:
                    operation()
                else:
                    with self.assertRaises(ValueError):
                        operation()

    def test_environment_preserves_every_other_setting(self):
        updated = support.update_environment(ENV, IMAGE)
        self.assertEqual(updated.replace(IMAGE, 'archkalinga-v14:old').replace(
            'notifications@archkalinga.com', 'old@example.test'), ENV)
        for value in [ENV.replace('RESEND_API_KEY=fake-test-only', 'RESEND_API_KEY='),
                      ENV + 'EMAIL_FROM=duplicate\n']:
            with self.assertRaises(ValueError):
                support.update_environment(value, IMAGE)

    def test_health_failure_restores_environment_and_old_writers(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root/'.env.deploy').write_text(ENV)
            backup = root/'backup.dump'
            backup.write_bytes(b'disposable archive')
            def run(args, **kwargs):
                if args[0] == 'curl':
                    raise RuntimeError('health failed')
                if args[0] == 'bash':
                    return str(backup).encode()
                return b'old-image\n'
            with patch.object(support, 'ROOT', root), patch.object(support, 'command', side_effect=run), \
                    patch.object(support, 'migration_digest', return_value=b'same'), \
                    patch.object(support, 'lab_state', return_value=b'unchanged'), \
                    patch.object(support, 'application_state', return_value=b'unchanged'), \
                    patch.object(support, 'compose') as compose, \
                    patch.object(receiver, 'start_writers') as start:
                with self.assertRaisesRegex(RuntimeError, 'health failed'):
                    receiver.deploy(IMAGE, root)
                self.assertEqual((root/'.env.deploy').read_text(), ENV)
                self.assertEqual(start.call_count, 2)
                compose.assert_called_once_with('stop', 'api', 'worker')

    def test_schema_change_never_stops_writers(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root/'.env.deploy').write_text(ENV)
            with patch.object(support, 'ROOT', root), \
                    patch.object(support, 'command', return_value=b'old-image'), \
                    patch.object(support, 'migration_digest', side_effect=[b'old', b'new']), \
                    patch.object(support, 'compose') as compose:
                with self.assertRaisesRegex(ValueError, 'Migration files changed'):
                    receiver.deploy(IMAGE, root)
                compose.assert_not_called()
                self.assertEqual((root/'.env.deploy').read_text(), ENV)

    def test_success_preserves_data_and_lab_and_keeps_private_rollback(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root/'.env.deploy').write_text(ENV)
            backup = root/'backup.dump'
            backup.write_bytes(b'disposable archive')
            def run(args, **kwargs):
                return str(backup).encode() if args[0] == 'bash' else b'unchanged'
            with patch.object(support, 'ROOT', root), patch.object(support, 'command', side_effect=run), \
                    patch.object(support, 'migration_digest', return_value=b'same'), \
                    patch.object(support, 'lab_state', return_value=b'unchanged'), \
                    patch.object(support, 'application_state', return_value=b'unchanged'), \
                    patch.object(support, 'compose'), patch.object(receiver, 'start_writers') as start:
                receipt = receiver.deploy(IMAGE, root)
                self.assertTrue(receipt['todoUnchanged'])
                self.assertFalse(receipt['migrationsRun'])
                self.assertEqual((root/'previous.env').read_text(), ENV)
                self.assertEqual((root/'previous.env').stat().st_mode & 0o777, 0o600)
                self.assertEqual((root/'.env.deploy').read_text(), support.update_environment(ENV, IMAGE))
                self.assertEqual(start.call_count, 1)


if __name__ == '__main__':
    unittest.main()
