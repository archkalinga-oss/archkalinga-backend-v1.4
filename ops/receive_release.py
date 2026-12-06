#!/usr/bin/env python3
"""Forced SSH command: deploy only this stack; never migrate or replace volumes."""
from datetime import datetime, timezone
import fcntl
import hashlib
import json
import os
from pathlib import Path
import shutil
import signal
import sys
import tempfile

import release_support as support


def start_writers():
    support.compose('up', '-d', '--no-deps', '--wait', '--wait-timeout', '150',
                    'api', 'worker')


def deploy(image, directory):
    environment = (support.ROOT / '.env.deploy').read_text()
    updated = support.update_environment(environment, image)
    old_image = support.command(['docker', 'inspect', '--format',
                                '{{.Config.Image}}', 'archkalinga-v14-api-1']).decode().strip()
    if support.migration_digest(old_image) != support.migration_digest(image):
        raise ValueError('Migration files changed: explicit maintenance review required')
    lab = support.lab_state()
    data_containers = support.command(['docker', 'inspect', '--format', '{{.Id}}',
                                      'archkalinga-v14-db-1', 'archkalinga-v14-redis-1'])
    stopped = False
    try:
        stopped = True
        support.compose('stop', 'api', 'worker')
        before = support.application_state()
        backup = support.command(['bash', str(support.ROOT / 'ops/backup.sh')]).decode().strip()
        with Path(backup).open('rb') as source:
            support.command(['docker', 'exec', '-i', 'archkalinga-v14-db-1',
                             'pg_restore', '--list'], stdin=source)
        # Preserve a private rollback environment; do not send it to CI or artifacts.
        snapshot = directory / 'previous.env'
        snapshot.write_text(environment)
        snapshot.chmod(0o600)
        support.write_environment(updated)
        if before != support.application_state():
            raise RuntimeError('Application data changed before writer restart')
        start_writers()
        support.command(['curl', '--fail', '--silent', '--max-time', '15',
                         'http://127.0.0.1:18014/health/ready'])
        support.compose('exec', '-T', 'worker', 'node', 'ops/check-worker.mjs')
        if support.lab_state() != lab:
            raise RuntimeError('Todo lab metadata changed during release')
        current = support.command(['docker', 'inspect', '--format', '{{.Id}}',
                                  'archkalinga-v14-db-1', 'archkalinga-v14-redis-1'])
        if current != data_containers:
            raise RuntimeError('Persistent service containers changed')
        return {'image': image, 'backup': backup,
                'applicationFingerprint': hashlib.sha256(before).hexdigest(),
                'sender': 'notifications@archkalinga.com', 'todoUnchanged': True,
                'migrationsRun': False}
    except Exception:
        if stopped:
            support.write_environment(environment)
            start_writers()
        raise


def main():
    os.umask(0o077)
    def interrupted(signum, frame):
        raise RuntimeError('Release interrupted; restoring previous writers')
    for signum in (signal.SIGTERM, signal.SIGHUP, signal.SIGINT):
        signal.signal(signum, interrupted)
    sha, digest = support.release_request(os.environ.get('SSH_ORIGINAL_COMMAND', ''))
    image = 'archkalinga-v14:' + sha
    releases = support.ROOT / '.releases'
    releases.mkdir(mode=0o700, exist_ok=True)
    with (releases / 'release.lock').open('w') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if shutil.disk_usage(support.ROOT).free < 3 * 1024 ** 3:
            raise RuntimeError('At least 3 GiB free disk space is required')
        with tempfile.TemporaryDirectory(prefix='incoming-', dir=releases) as temporary:
            archive = Path(temporary) / 'image.tar.gz'
            support.receive_archive(sys.stdin.buffer, archive, digest, image)
            support.command(['docker', 'load', '--input', str(archive)])
            timestamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
            directory = releases / (timestamp + '-' + sha)
            directory.mkdir(mode=0o700)
            receipt = deploy(image, directory)
            receipt['releasedAt'] = timestamp
            (directory / 'receipt.json').write_text(json.dumps(receipt, indent=2))
            print(json.dumps(receipt))


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        # Never include captured command output or environment data in CI logs.
        print('Release failed: ' + str(error), file=sys.stderr)
        sys.exit(1)
