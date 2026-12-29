#!/usr/bin/env python3
"""Write the manifest inputs for a successor of a published release.

A product-only successor reuses every runtime archive of its predecessor but
still needs its own manifest, because the upgrade authenticates the
exact predecessor and every successor product file. This reads the
predecessor's release directory and the successor's product package and writes
`artifacts.json` (the predecessor's descriptors, optionally annotated with
an immutable archive source tag using --archive-release) and `upgrade.json`
(protocol 1, the predecessor's version, manifest and executable digests, and
every successor product file) into OUT, for
`runtime-release manifest --platform PLATFORM --artifacts-file OUT/artifacts.json
--upgrade-file OUT/upgrade.json`, where PLATFORM is the predecessor's, printed
in the result: an upgrade never changes the host's architecture.
"""
import argparse
import hashlib
import json
import re
import sys
import tarfile
from pathlib import Path


# ELF machine of each package architecture's executable.
MACHINES = {'amd64': 62, 'arm64': 183}
# Executables a generation carries beside the product binary. A predecessor
# package may predate either; a successor must carry both.
COMPANIONS = ('open-habitat-mcp-relay', 'iron-proxy')


def package_files(path, arch, *, require_companions=False):
    """Product files the upgrade authenticates: executables and web assets."""
    files, top = [], None
    with tarfile.open(path, 'r:gz') as tar:
        for member in tar.getmembers():
            head, _, rel = member.name.partition('/')
            top = top or head
            if not member.isfile():
                continue
            if rel in ('bin/open-habitat',) + tuple('bin/' + name for name in COMPANIONS):
                data = tar.extractfile(member).read()
                # The name is only a label; the upgrade must execute on the predecessor's host.
                if data[:6] != b'\x7fELF\x02\x01' or int.from_bytes(data[18:20], 'little') != MACHINES[arch]:
                    sys.exit(f'error: {path} {rel} is not a linux-{arch} executable')
                digest = hashlib.sha256(data).hexdigest()
                files.append({'path': rel.removeprefix('bin/'), 'sha256': digest, 'mode': 0o755})
            elif rel.startswith('web/'):
                digest = hashlib.sha256(tar.extractfile(member).read()).hexdigest()
                files.append({'path': rel, 'sha256': digest, 'mode': 0o644})
    if not any(f['path'] == 'open-habitat' for f in files):
        sys.exit(f'error: {path} lacks bin/open-habitat')
    for name in COMPANIONS if require_companions else ():
        if not any(f['path'] == name for f in files):
            sys.exit(f'error: {path} lacks bin/{name}')
    files.sort(key=lambda f: (f['path'] != 'open-habitat', f['path']))
    return files


def taskfleet_pin(artifact):
    closure = artifact['closure']
    version, = (c['version'] for c in closure['components'] if c['name'] == 'taskfleet')
    path = 'runtime/taskfleet/taskfleet' if version in ('0.29.1', '0.30.0', '0.31.0', '0.32.0', '0.33.0', '0.34.0', '0.35.0', '0.36.0', '0.37.0') else 'runtime/agent-bin/taskfleet'
    sha, = (f['sha256'] for f in closure['files'] if f['path'] == path and f['component'] == 'taskfleet' and f['mode'] == 0o755)
    if not re.fullmatch(r'[0-9a-f]{64}', sha):
        raise ValueError('invalid Taskfleet binary digest')
    return version, sha


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('--predecessor', required=True, help='published release directory of the installed release')
    p.add_argument('--package', required=True, help="successor open-habitat-*-linux-<arch>.tar.gz for the predecessor's architecture")
    p.add_argument('--output', required=True, help='existing directory for artifacts.json and upgrade.json')
    p.add_argument('--archive-release', help='immutable predecessor GitHub tag holding archives without an existing archive_release; validated by release-upload-plan.py before upload')
    p.add_argument('--rebuilt-core', type=Path, help='rebuilt core artifact.json, for the bundled Taskfleet cutover')
    args = p.parse_args(argv)
    if args.archive_release is not None and not re.fullmatch(r'v[0-9]+\.[0-9]+\.[0-9]+(?:-[A-Za-z0-9]+(?:[.-][A-Za-z0-9]+)*)?', args.archive_release):
        p.error('--archive-release must be a named vX.Y.Z[-suffix] tag')
    pred, out = Path(args.predecessor), Path(args.output)
    raw = (pred / 'release.json').read_bytes()
    manifest = json.loads(raw)
    if args.archive_release:
        if args.archive_release != 'v' + manifest['version']:
            p.error('--archive-release must name the predecessor manifest version')
        for artifact in manifest['artifacts']:
            # Keep the original location across multiple product-only successors.
            artifact.setdefault('archive_release', args.archive_release)
    arch = manifest['platform'].removeprefix('ubuntu-24.04-')
    packages = sorted(pred.glob('open-habitat-*-linux-*.tar.gz'))
    if len(packages) != 1 or not packages[0].name.endswith('-linux-' + arch + '.tar.gz'):
        sys.exit(f'error: {pred} must hold exactly one product package for its platform {manifest["platform"]}')
    if not Path(args.package).name.endswith('-linux-' + arch + '.tar.gz'):
        sys.exit(f'error: the successor package must target the predecessor platform {manifest["platform"]}')
    previous = next(f for f in package_files(packages[0], arch) if f['path'] == 'open-habitat')
    upgrade = {'protocol': 1, 'predecessor_binary_sha256': previous['sha256'],
               'predecessor': {'version': manifest['version'], 'manifest_sha256': hashlib.sha256(raw).hexdigest()},
               'product': package_files(args.package, arch, require_companions=True)}
    if args.rebuilt_core:
        core = json.loads(args.rebuilt_core.read_bytes())
        if core['profile'] != 'core' or 'archive_release' in core:
            p.error('--rebuilt-core must name the newly built core descriptor')
        original, = (a for a in manifest['artifacts'] if a['profile'] == 'core')
        try:
            before, sha_before = taskfleet_pin(original)
            after, sha_after = taskfleet_pin(core)
        except (KeyError, ValueError) as e:
            p.error(f'Taskfleet cutover requires both binary closure pins: {e}')
        if before in ('0.28.0', '0.28.1') and after == '0.29.1':
            policy, protocol = 'isolated-4', 'staged-per-home-v1'
        elif before == '0.29.1' and after in ('0.30.0', '0.31.0', '0.32.0', '0.33.0', '0.34.0', '0.35.0', '0.36.0', '0.37.0'):
            policy, protocol = 'isolated-5', 'staged-per-home-v2'
        elif (before, after) in (('0.30.0', '0.31.0'), ('0.31.0', '0.32.0'), ('0.32.0', '0.33.0'), ('0.32.0', '0.34.0'), ('0.34.0', '0.36.0'), ('0.36.0', '0.37.0')):
            policy, protocol = 'isolated-5', 'router-only-v1'
        else:
            p.error(f'--rebuilt-core: unqualified Taskfleet edge {before} to {after}; '
                    'use 0.28.0/0.28.1 to 0.29.1, 0.29.1 to 0.30.0 through 0.37.0, '
                    'an adjacent forward edge from 0.30.0 through 0.33.0, 0.32.0 to 0.34.0, '
                    '0.34.0 to 0.36.0, or 0.36.0 to 0.37.0')
        if sha_before == sha_after:
            p.error('Taskfleet cutover requires different predecessor and successor bytes')
        upgrade['taskfleet_cutover'] = dict(contract_version=1, policy=policy, owner_protocol=protocol,
                                            predecessor_taskfleet_sha256=sha_before, successor_taskfleet_sha256=sha_after)
        manifest['artifacts'] = [core if a['profile'] == 'core' else a for a in manifest['artifacts']]
    for name, doc in (('artifacts.json', manifest['artifacts']), ('upgrade.json', upgrade)):
        with open(out / name, 'x') as f:
            json.dump(doc, f)
    print(json.dumps({'predecessor': upgrade['predecessor'], 'platform': manifest['platform'], 'product_files': len(upgrade['product'])}))


if __name__ == '__main__':
    main()
