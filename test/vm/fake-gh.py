#!/usr/bin/python3
"""Guest-only native gh stand-in. No network or real credential store."""
import json, os, pathlib, signal, sys, time
args=sys.argv[1:]
started=time.monotonic()
with open('/tmp/native-gh-entry-'+str(os.getuid()),'a') as entry:
    entry.write(json.dumps({'uid':os.getuid(),'home':os.environ.get('HOME',''),'argc':len(args)})+'\n')
home=pathlib.Path(os.environ['HOME'])
assert str(home) in ('/home/agent-a','/home/agent-b','/home/agent-c') and os.getuid() in (21001,21002,21034)
assert 'PRODUCT_VM_TOKEN' not in repr(args) and all('PRODUCT_VM_TOKEN' not in v for v in os.environ.values())
log=home/'gh-argv.jsonl'
with log.open('a') as f: f.write(json.dumps({'argv':args,'stdin':args[:2]==['auth','login'],'uid':os.getuid(),'parent_pid':os.getppid()})+'\n')
def finish(status):
    # Guest-only command completion receipt; never log token, stdin or output.
    with (home/'gh-completed.jsonl').open('a') as f:
        f.write(json.dumps({'command':args[:2],'elapsed':round(time.monotonic()-started,2),'status':status})+'\n')
    sys.exit(status)
cred=home/'.config/gh/hosts.yml'
# Guest-only fault switch; no production executable reads this path. The root
# proof sets it before a fresh synthetic callback, then removes it.
fault=pathlib.Path('/run/fixture-gh-fault')
mode=fault.read_text().strip() if fault.is_file() else ''
if args==['auth','status','--hostname','github.com']:
    if mode=='lost-ack':
        # Guest-only process loss after accepting the one-shot handoff. The
        # daemon cannot acknowledge the request; the gateway must not retry.
        os.kill(os.getppid(),signal.SIGKILL)
        finish(6)
    if cred.is_file(): finish(0)
    # gh 2.45's exact no-hosts diagnostic: the adapter infers absence only
    # from this wording, never from the exit code alone.
    sys.stderr.write('You are not logged into any GitHub hosts. To log in, run: gh auth login\n')
    finish(1)
if args==['auth','login','--hostname','github.com','--with-token','--git-protocol','https']:
    token=sys.stdin.read(4097)
    if mode=='fail-login': finish(2)
    assert token == 'PRODUCT_VM_TOKEN_'+home.name.replace('-','_')+'_FIXTURE_ONLY_92764'
    cred.parent.parent.mkdir(mode=0o700, exist_ok=True)
    cred.parent.mkdir(mode=0o700, exist_ok=True)
    cred.write_text('github.com:\n    oauth_token: '+token+'\n')
    cred.chmod(0o600)
    if mode=='post-install-lost-ack' and home.name=='agent-c':
        # Only the disposable guest has this switch. The write and chmod have
        # completed under the assigned UID; the daemon has not received a reply.
        os.kill(os.getppid(),signal.SIGKILL)
        finish(6)
    finish(0)
if args==['auth','setup-git','--hostname','github.com']:
    assert cred.is_file()
    finish(0)
if args==['api','--hostname','github.com','user','--include','--jq','{id: .id, login: .login}']:
    assert cred.is_file()
    print('HTTP/2.0 200 OK\nX-OAuth-Scopes: repo, read:org\n')
    print(json.dumps({'id':39999 if mode=='wrong-id' else (31001 if home.name=='agent-a' else 31002 if home.name=='agent-b' else 31003),'login':home.name.replace('-','')}))
    finish(0)
if args==['config','get','git_protocol','--host','github.com']:
    print('https');finish(0)
if args[:3]==['auth','logout','--hostname']:
    cred.unlink(missing_ok=True);finish(0)
finish(3)
