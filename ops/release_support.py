"""Restricted release helpers. Never print environment values or database contents."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tarfile
import tempfile

ROOT = Path('/opt/archkalinga-v14')
MAX_ARCHIVE = 1024 * 1024 * 1024


def command(args, *, stdin=None):
    input_options = {'stdin': stdin} if hasattr(stdin, 'read') else {'input': stdin}
    result = subprocess.run(args, **input_options, stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE, check=False)
    if result.returncode:
        raise RuntimeError('Release command failed: ' + args[0])
    return result.stdout


def compose(*args):
    return command(['bash', str(ROOT / 'ops/compose.sh'), *args])


def release_request(value):
    match = re.fullmatch(r'release ([0-9a-f]{40}) ([0-9a-f]{64})', value)
    if not match:
        raise ValueError('Only a checksummed ArchKalinga release is accepted')
    return match.groups()


def receive_archive(stream, destination, expected_digest, image):
    digest = hashlib.sha256()
    size = 0
    with destination.open('xb') as output:
        while chunk := stream.read(1024 * 1024):
            size += len(chunk)
            if size > MAX_ARCHIVE:
                raise ValueError('Release archive exceeds limit')
            digest.update(chunk)
            output.write(chunk)
    if digest.hexdigest() != expected_digest:
        raise ValueError('Release checksum mismatch')
    with tarfile.open(destination, 'r:gz') as archive:
        member = archive.getmember('manifest.json')
        if not member.isfile() or member.size > 65536:
            raise ValueError('Invalid image manifest')
        with archive.extractfile(member) as source:
            manifest = json.load(source)
        if len(manifest) != 1 or manifest[0].get('RepoTags') != [image]:
            raise ValueError('Archive must contain only the requested image tag')


def update_environment(original, image):
    changed = original
    for key, value in [('APP_IMAGE', image),
                       ('EMAIL_FROM', 'notifications@archkalinga.com')]:
        if len(re.findall(r'^' + key + r'=.*$', changed, re.M)) != 1:
            raise ValueError('Expected one ' + key + ' setting')
        changed = re.sub(r'^' + key + r'=.*$', key + '=' + value,
                         changed, flags=re.M)
    key = re.findall(r'^RESEND_API_KEY=.+$', original, re.M)
    if len(key) != 1 or re.findall(r'^RESEND_API_KEY=.+$', changed, re.M) != key:
        raise ValueError('Existing Resend key must be preserved')
    return changed


def write_environment(value):
    path = ROOT / '.env.deploy'
    with tempfile.NamedTemporaryFile(mode='w', dir=ROOT, prefix='.env.release-',
                                     delete=False) as output:
        temporary = Path(output.name)
        output.write(value)
        output.flush()
        os.fsync(output.fileno())
    try:
        temporary.chmod(0o600)
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)


def migration_digest(image):
    script = """const fs=require('node:fs'),crypto=require('node:crypto');
const hash=crypto.createHash('sha256');
function walk(path){for(const name of fs.readdirSync(path).sort()){
 const child=path+'/'+name;
 if(fs.statSync(child).isDirectory())walk(child);
 else {hash.update(child);hash.update(fs.readFileSync(child));}}}
walk('/app/dist/database/migrations');console.log(hash.digest('hex'));"""
    return command(['docker', 'run', '--rm', '--network', 'none', '--read-only',
                    '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges',
                    '--memory', '128m', '--entrypoint', 'node', image, '-e', script])


def lab_state():
    return command(['docker', 'inspect', '--format',
                    '{{.Id}}|{{.Image}}|{{.State.StartedAt}}',
                    'todo-lab-api-1', 'todo-lab-nginx-1', 'todo-lab-db-1'])


def application_state():
    """Hash every public application table; rows never leave the DB process."""
    sql = (ROOT / 'ops/release-fingerprint.sql').read_text()
    result = command(
        ['bash', str(ROOT / 'ops/compose.sh'), 'exec', '-T', 'db', 'psql',
         '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-U', 'archkalinga', '-d',
         'archkalinga_v14'], stdin=sql.encode())
    if len(result.strip().splitlines()) != 41:
        raise ValueError('Expected exactly 41 application tables')
    return result
