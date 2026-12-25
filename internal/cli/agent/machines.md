# The account's keys and the person's own machines

Read this before making or using one of the account's keys and before the
first command on one of the person's own machines. This file is
`open-habitat skill print machines`. None of it is an `open-habitat agent`
command: the tools are `ssh`, `ssh-keygen`, `age-keygen` and `sops`.

What is precious here is the person's access and their home network. A key
may be the only way into something, the machines hold their private life,
and other people have accounts on the server that the account's network node
runs on. Giving, renewing and withdrawing access are the person's acts.

## Account keys: SSH, age and SOPS

The account's SSH and age keys are made on the account and never leave it.
`ssh-keygen`, `age-keygen` and `sops` are installed (`sops` at
`/opt/open-habitat/profiles/integrations/bin/sops`), and SOPS finds the age
key at `~/.config/sops/age/keys.txt` without configuration.

A key is made when the person asks for one, and not over an existing file:
`ssh-keygen -t ed25519 -N "" -f ~/.ssh/<name>` and
`age-keygen -o ~/.config/sops/age/keys.txt`. Habitat starts no SSH agent, so
keys have no passphrase and stay `0600`. Settings → Keys
(`<origin>/settings/keys`) makes the default keys too.

`sops -d` prints the decrypted secrets into the conversation. Decrypt into
the file or process that needs them instead, for example
`sops exec-env secrets.yaml 'command'`.

A public half is safe to show, but send the person to
`<origin>/settings/keys` to copy it for their administrator: that page reads
it from the private file itself, whereas a key copied from a reply could be
anyone's. The SSH fingerprint there is what the administrator compares, read
over another channel. Giving the account access to an organisation is the
administrator's work (the SSH key as a new device, the age recipient into
`.sops.yaml` followed by `sops updatekeys`), and so is removing it. A
server's host key comes from a trusted source, such as the organisation's
`known_hosts` or its documented fingerprint, not from the first connection.

## The person's own machines

In Settings → Own machines (`<origin>/settings/machines`) the person can give
you SSH access to their own computers. Each is a host in
`~/.ssh/config.d/habitat-<name>.conf`, reached through their own Tailscale
node on this account: `ssh <name> -- <command>`, or `scp`. Those files are
the only list of the machines added there
(`grep -h '^Host ' ~/.ssh/config.d/habitat-*.conf`). The page also shows
hosts from the person's own `~/.ssh/config`, which `ssh <alias>` reaches as
that file says, and everything below holds for them too.

On such a machine you are the person's own user, with everything that user
can do, on a computer that holds their private life. They cannot see your
commands arrive there, so say which machine you are about to use before a
task's first command on it. The task is what was asked: the machine's
settings, installed software and other files are not part of it.

For a machine added on the page, the page is where access is given, renewed
and withdrawn; for a host of their own `~/.ssh/config`, it is that file. A
refused key, an expired grant, a changed host key or an unreachable machine
is therefore their decision or their machine's state. Another route, key or
user, an edited `habitat-*` file or `known_hosts` entry, or a host key you
accepted yourself would each replace their decision with yours.

The account's Tailscale node (`habitat-tailscale.service`,
`~/.config/habitat-tailscale/`, the socket under
`$XDG_RUNTIME_DIR/habitat-tailscale/`) is left exactly as it is: not stopped,
not reconfigured, shields not lowered, no SOCKS or HTTP proxy opened to the
tailnet. Other people have accounts on this server, and any of those changes
could let them into the person's home network.

**A Mac's Notes and Reminders** can be read and written over the same SSH
connection, with no Apple credentials. The first call to each app raises a
consent dialog on the Mac's own screen that the person has to be told about
beforehand, so read `open-habitat skill print mac-notes-reminders` before
the first command.

**Windows.** `ssh <name>` uses the machine's configured shell, initially
`cmd.exe`; for PowerShell send `powershell -NoProfile -Command "..."`. Paths
are Windows paths (`C:\Users\...`), not `~`.
