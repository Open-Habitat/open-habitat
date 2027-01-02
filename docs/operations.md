# Install and operate Open Habitat

> **This guide is written for an AI agent to read.**
>
> Give your coding agent the guide from the release you want it to install.
> For GitHub's latest stable release, use
> [operations.md](https://github.com/Open-Habitat/open-habitat/releases/latest/download/operations.md).
> GitHub's `latest` link excludes prereleases. To install a prerelease or a
> specific version, choose the tag on [GitHub Releases](https://github.com/Open-Habitat/open-habitat/releases)
> and download `https://github.com/Open-Habitat/open-habitat/releases/download/vX.Y.Z/operations.md`,
> replacing `vX.Y.Z` with the full tag. If an older release has no guide asset,
> read `docs/operations.md` at that release's tag, not on the development branch.
>
> If the server cannot reach GitHub, give the agent a local copy of the
> selected release's guide. See [Using a release mirror](#using-a-release-mirror).
>
> The agent reads the guide, asks you for what only you can supply, and shows
> you each plan before it changes the server.

## If you are the agent

The person who gave you this page administers a Linux server and wants Open
Habitat on it. They may know little about Linux. You do the installation, on
that server as root; they make the decisions and do the few things only they
can.

Start by finding out what exists: whether you are on the server or reach it
over SSH, its distribution, architecture and `/home` filesystem, and whether
Open Habitat is already installed, in which case this is an upgrade and
[Named-release upgrade](#named-release-upgrade) applies instead. Then tell
the person in plain words what the installation needs from them and in what
order, before you begin.

Before using this guide's commands, agree on the exact release tag with the
administrator. If you got this guide through `latest`, from the website, or
from an unversioned local copy, get the guide for the agreed tag first.
For upgrades use the guide for the destination release.

Only the person can supply these, so ask for them instead of guessing:

- the DNS name people will use, and how HTTPS reaches the server
  (certificate, ingress or tunnel);
- how people should sign in: passkey or GitHub. Only for GitHub, ask who
  may sign in and administer, give the exact callback address for the OAuth
  app they register, and check for [account name collisions](#account-names);
- the storage mode, explained below. It cannot be changed after the first
  preparation, so explain the two choices and let them choose.

Secrets never pass through the conversation. A client secret or a private
key pasted into a chat stays in its history and reaches the model provider.
Have the person put each secret straight into its protected file on the
server, or create it there with a command, and refer to it by path.

Nothing here is changed on a guess. `host check`, `host plan` and every
`--dry-run` are read-only: run them freely and read their results. Show the
person each plan and wait for their yes before the command that carries
`--approved-plan`. `host prepare` restarts login and session services and
interrupts everyone's running sessions on that server, so agree a time for
it.

A refusal or a stopped operation is evidence to understand, not the end of
the work. What the release itself says it changes (its migrations, new
accounts, new units) is expected; your judgement is telling that apart from
something nobody declared, and you make it from the release, its source at
that tag and what you observe on the server. A command that ends without a
terminal record has an unknown outcome, so read `host operation show` before
anything else; once you know where it stopped, the same command with its
original approval is how an interrupted apply or upgrade is continued. A
server left behind its fence serves nobody, which is a cost to the people who
work there and not a safe place to rest.
[When a host operation stops](#when-a-host-operation-stops) says what the
fences protect and how each kind of operation is continued.

Once the product package is extracted, `./bin/open-habitat skill print
operator` prints the same procedure in a compact form that matches that
release exactly. This page follows the main branch and can be ahead of the
release you downloaded; where the two differ, the release's own text is
right for that release.

You are done when the person has signed in through their own browser and
sees their workspaces, not when `host apply` returns.

## Quickstart: fresh Ubuntu 24.04 to first sign-in

This path uses a fresh Ubuntu 24.04 LTS server with a single ext4 disk, a public
DNS name, and HTTPS served directly by Open Habitat. For a shared server with
untrusted users, plan [per-user storage limits](#supported-fresh-installation)
instead. If HTTPS comes through an existing proxy or tunnel, configure that
route and use the listener appropriate to it instead of the direct listener
below. Configure [sign-in behind a proxy or tunnel](#sign-in-behind-a-proxy-or-tunnel)
so visitors do not share the proxy's sign-in budget. Keep a second SSH
connection available for recovery.

For installation, allow the server to reach its configured Ubuntu APT mirrors
(including `universe`). For release downloads, allow GitHub's API
(`api.github.com`), `github.com` and its release asset redirects, or use the
[HTTPS release mirror](#using-a-release-mirror). Local passkeys need no identity
provider; GitHub sign-in and model providers need their own service access.
Google's package host (`dl.google.com`) is optional: without Chrome, only
Oma selain (the server browser) and the agent's `read_page` tool are unavailable.
The browser you use to sign in to Habitat does not depend on host Chrome.

In a December 9, 2026 trial of v0.1.13 on 4 vCPU and 8 GB RAM, it took
about 7 minutes from requesting the VM to signing in with a passkey and
reaching AI account setup. Live prepare took 23 seconds; apply took just under
2 minutes, including OS packages and Chrome. No model reply was tested. DNS,
approvals and provider authorization can add time.

1. **Agree on the site.** For a first trial, choose **local passkeys**: the
   owner signs in without an OAuth app or external identity provider. Ask the
   administrator the [sizing questions](#server-sizing) and how the first user
   will connect a model provider. A passkey signs into Habitat, not into the
   model provider. If the site needs GitHub sign-in instead, have the
   administrator register an OAuth app with callback
   `https://YOUR_HOST/auth/github/callback`, follow the token guidance below,
   and supply the client ID and first administrator's GitHub login. Point the
   hostname at the server and allow inbound TCP 443 and restricted SSH. For a
   standalone HTTP-01 certificate, also allow TCP 80, including for renewal.
2. **Prepare the inputs.** As root on the server (`sudo -i` if needed), confirm
   Ubuntu 24.04 and the filesystem, then install the download tools:

   ```bash
   . /etc/os-release; printf '%s %s\n' "$ID" "$VERSION_ID"
   dpkg --print-architecture
   findmnt -no FSTYPE,UUID -T /home
   apt-get update && apt-get install -y ca-certificates curl jq
   install -d -o root -g root -m 0711 /etc/open-habitat
   install -d -o root -g root -m 0700 /etc/open-habitat/secrets
   ```

   Supply a browser-trusted full certificate chain and its private key as
   regular files, not symlinks. For example, with DNS already resolving to
   this server, obtain a certificate and copy it into the protected input
   directory. For direct HTTPS, check that DNS returns the server's address,
   not a proxy or a cached old address. Use your actual hostname and contact
   email:

   ```bash
   FQDN=habitat.example.org
   ACME_EMAIL=admin@example.org
   apt-get install -y certbot
   certbot certonly --standalone --non-interactive --agree-tos \
     --email "$ACME_EMAIL" -d "$FQDN"
   install -m 0600 "/etc/letsencrypt/live/$FQDN/fullchain.pem" /etc/open-habitat/secrets/tls.crt
   install -m 0600 "/etc/letsencrypt/live/$FQDN/privkey.pem" /etc/open-habitat/secrets/tls.key
   ```

   Plan [certificate rotation](#rotating-the-tls-certificate-and-key) now:
   renewal of Certbot's files alone does not update the served certificate.
   For GitHub, have the administrator put the app secret directly into a
   root-owned `0600` file at `/etc/open-habitat/secrets/github`. Do not send
   it through the agent, command arguments, or the site declaration.
3. **Download a named release.** Run [Download and verify a release](#download-and-verify-a-release)
   as root. Read the shipped operator skill before proceeding: it takes
   precedence for that release. Keep this Bash shell so the next block can use
   `version`, `manifest_sha`, and the extracted working directory.
4. **Write the declaration.** Use only the block for your sign-in choice.
   In either case, confirm the example's gateway UID/GID and user pool are
   unused and reserve them before continuing.

   **Local passkeys (first trial).** Set your hostname. Leave admission and
   administrators empty: the private setup link creates the owner after apply.
   Do not precreate their Linux account.

   ```bash
   FQDN=habitat.example.org
   home_uuid=$(findmnt -no UUID -T /home)
   test "$(findmnt -no FSTYPE -T /home)" = ext4 && test -n "$home_uuid" || exit 1
   jq --arg version "$version" --arg sha "$manifest_sha" --arg host "$FQDN" \
     --arg uuid "$home_uuid" \
     '.release = {version: $version, manifest_sha256: $sha} |
      .gateway.listen = "0.0.0.0:443" |
      .gateway.origin = ("https://" + $host) |
      .gateway.sign_in = "local" |
      del(.gateway.oauth_callback, .gateway.oauth_client_id, .gateway.oauth_secret_file) |
      .identities.admission = [] | .identities.administrators = [] |
      .storage.home_uuid = $uuid | .storage.enforce_user_quota = false |
      del(.storage.default_limit_bytes)' site/example.json > site.json
   install -m 0600 site.json /etc/open-habitat/site.json
   ```

   **GitHub (alternative).** Replace the hostname, login and client ID. The
   block resolves the login to a numeric subject and uses it for both admission
   and administration. If the login collides with an existing local account or
   group, follow [Account names](#account-names) first.

   ```bash
   FQDN=habitat.example.org
   GITHUB_LOGIN=replace-with-github-login
   CLIENT_ID=replace-with-oauth-client-id
   subject=$(curl -fsSL "https://api.github.com/users/$GITHUB_LOGIN" | jq -er '.id | numbers | tostring')
   home_uuid=$(findmnt -no UUID -T /home)
   test "$(findmnt -no FSTYPE -T /home)" = ext4 && test -n "$home_uuid" || exit 1
   jq --arg version "$version" --arg sha "$manifest_sha" --arg host "$FQDN" \
     --arg client "$CLIENT_ID" --arg subject "$subject" --arg uuid "$home_uuid" \
     '.release = {version: $version, manifest_sha256: $sha} |
      .gateway.listen = "0.0.0.0:443" |
      .gateway.origin = ("https://" + $host) |
      .gateway.oauth_callback = (.gateway.origin + "/auth/github/callback") |
      .gateway.oauth_client_id = $client |
      .identities.admission = [$subject] | .identities.administrators = [$subject] |
      .storage.home_uuid = $uuid | .storage.enforce_user_quota = false |
      del(.storage.default_limit_bytes)' site/example.json > site.json
   install -m 0600 site.json /etc/open-habitat/site.json
   ```
5. **Preview, approve, run.** Show each plan to the administrator and get
   their separate approval before running its live command. Replace the
   placeholder with `data.plan.plan_id` from that preview. The prepare and
   apply IDs are not interchangeable. On a stock host, the prepare preview
   can say `ready: false` with `storage.boot_policy: preparation_required`:
   that is what prepare is about to fix. Check `approvable` and read the full
   plan before proceeding. Require a ready, approvable apply preview. `host
   check` helps diagnose failures. Missing Chrome is a warning, not a
   failed installation. Its result tells you how to add the browser later.

   ```bash
   ./bin/open-habitat host prepare --site /etc/open-habitat/site.json --dry-run --json
   # Stop for approval, including the session restart, before this command:
   ./bin/open-habitat host prepare --site /etc/open-habitat/site.json \
     --approved-plan PREPARE_PLAN_ID --approve-disruption --output=jsonl
   ./bin/open-habitat host apply --site /etc/open-habitat/site.json --dry-run --json
   # Stop again for approval before this command:
   ./bin/open-habitat host apply --site /etc/open-habitat/site.json \
     --approved-plan APPLY_PLAN_ID --output=jsonl
   ./bin/open-habitat host check --site /etc/open-habitat/site.json --json
   curl -fsS "https://$FQDN/api/v1/site/sign-in"
   ```
6. **Sign in and get a reply.** For local passkeys, the administrator runs
   `./bin/open-habitat host sign-in-link --json` as root from the extracted
   product directory in a private SSH terminal. They open the `link` in
   their own browser within 30 minutes. Do not copy it into chat or logs.
   Choose an unused Linux
   account name, then create a passkey. This creates the owner and signs them
   in; on later visits to the site, use **Sign in with a passkey**. See
   [The sign-in link](#the-sign-in-link) if a link expires. For GitHub, open
   the HTTPS site and sign in with the GitHub account admitted above.

   If the app shows **Sign in to an AI service**, have the user authorize
   their subscription or enter their API key directly in the browser, never
   in the coding agent's chat. On v0.1.13 this screen cannot be skipped to
   open a workspace or conversation. Without a provider credential, stop
   here and record that passkey sign-in worked but the model check was not
   run. Otherwise, open or create a workspace, start a conversation and send
   a simple prompt such as `Reply with READY.` A real model reply is the
   final check.

### Sign-in behind a proxy or tunnel

By default, sign-in rate limiting uses the gateway's TCP peer and ignores
forwarding headers. If all requests arrive through an ingress proxy, configure
`gateway.sign_in_client_ip` in `site.json`. For example, for Cloudflare
Tunnel with a dedicated origin connection from the proxy at `192.0.2.10`:

```json
"sign_in_client_ip": {
  "trusted_proxies": ["192.0.2.10"],
  "header": "CF-Connecting-IP"
}
```

List only the actual proxy peers and any trusted upstream hops, as exact IPs
or narrow CIDRs dedicated to those proxies. Keep the origin listener reachable
only through the intended ingress. An allowlist entry trusts **every** caller
from that address or network. On a shared Habitat host, hosted accounts and
all their agents are local processes too: a loopback-only listener does not
keep them out. Do not trust loopback on a shared host unless you separately
restrict it to ingress. Leave the setting off if untrusted callers can reach
the listener from a trusted address. Use unscoped addresses; a peer with an
IPv6 zone is not trusted.

Choose one header:

- `X-Forwarded-For`: configure each trusted proxy to append the IP of its
  actual peer (IP literals without ports). The gateway walks the chain from
  right to left, skipping trusted hops and using the first untrusted IP.
- `Forwarded`: same walk over `for=` values. At the trust boundary, discard
  incoming `Forwarded` fields and start a clean chain with the connecting
  IP; subsequent trusted proxies append their actual peer. In particular,
  do not append to raw client input that can contain malformed quoting.
- `CF-Connecting-IP`: accept one IP literal from Cloudflare ingress. Make
  sure no client or alternate route to the origin can supply it. Do not use
  Cloudflare's Pseudo IPv4 **Overwrite Headers** mode: it hides the IPv6
  address needed for /64 grouping.

The gateway uses the peer if the selected header is missing, oversized or
unusable, or if the chain contains no untrusted address. IPv4 uses one bucket
per IP; IPv6 uses one per /64. This changes only sign-in throttling, not
identity or access policy. Validate the site and use the normal `host apply`
flow to publish the setting (which restarts the gateway if configuration
changes). Do not edit the generated `gateway.json` on a managed installation.

## Download and verify a release

Use this Bash block for both installation and upgrade. On the target, run it
in a root shell. Use curl 8.4.0 or newer (included in Ubuntu 24.04) so the
download cap also applies when the server does not report a size up front.
The block limits GitHub release metadata to 4 MiB and each release asset to
1 GiB, then checks each asset's published size and digest. Choose an exact tag on
[GitHub Releases](https://github.com/Open-Habitat/open-habitat/releases) and
confirm any prerelease with the administrator. The default route downloads
directly from GitHub. If the target cannot reach GitHub, follow
[Using a release mirror](#using-a-release-mirror) first and use the exact tag
approved on the connected machine. Do not select by `latest` or ask the
mirror which release to use.

The example selects `core` and `integrations`. For an upgrade, use the
profiles already selected by the site; resolve profile changes separately.
For a fresh install with the optional editor, see
[Editor and agent view origins](#editor-and-agent-view-origins). Only the
selected profiles are downloaded. Run the entire block together; if it stops,
fix the reported input and start again in a fresh shell. Do not resume at the
extraction or copy commands. Keep the private download directory until the
install or upgrade is complete (or until both mirror handoffs are complete on
the connected machine).

Some optional profiles depend on other profiles in the same manifest: `uv`
requires `native-build`, `python` requires `uv` (and therefore `native-build`),
`browser` requires `python` (and therefore `uv` and `native-build`), and
`documents` requires `media`. List every dependency in both the `profiles`
entry in `site.json` and this block's `profiles` array. If the site declaration
omits a dependency, `host check`, `host plan`, `host apply` and `doctor --host`
name what is missing, what requires it, and the replacement `profiles` line
for `site.json`. Apply stops before staging or installing anything, even if the
archives are already present. If a declared profile's archive is missing, the
diagnostic names the archive instead; run this download block again.

```bash
set -euo pipefail
umask 077
tag=vX.Y.Z  # replace with the full approved tag
arch=$(dpkg --print-architecture)
profiles=(core integrations) # add selected optional profiles and their dependencies
asset_base=''             # mirror only: e.g. https://releases.example.org/habitat
trusted_metadata_dir=''   # mirror only: absolute path, e.g. /root/release-inputs/metadata
stage_only=no             # yes only when preparing the mirror on a connected machine
incoming=/var/lib/open-habitat/release
repo=Open-Habitat/open-habitat

fail() { printf '%s\n' "$*" >&2; exit 1; }
valid_tag() { [[ $1 =~ ^v[0-9]+\.[0-9]+\.[0-9]+(-[A-Za-z0-9]+([.-][A-Za-z0-9]+)*)?$ ]]; }
valid_tag "$tag" || fail "Invalid release tag: $tag"
[[ $arch == amd64 || $arch == arm64 ]] || fail "Unsupported architecture: $arch"
[[ $stage_only == yes || $stage_only == no ]] || fail 'stage_only must be yes or no'
if [[ -n $asset_base || -n $trusted_metadata_dir ]]; then
  [[ $stage_only == no && $asset_base =~ ^https://[A-Za-z0-9.-]+(:[0-9]+)?(/[A-Za-z0-9._~/-]*)?$ &&
     $trusted_metadata_dir == /* && -d $trusted_metadata_dir ]] ||
    fail 'Mirror mode requires an HTTPS asset base and a separate, absolute trusted metadata directory'
  asset_base=${asset_base%/}
fi
stage_parent=$HOME
if [[ $stage_only == no ]]; then
  stage_parent=/var/lib/open-habitat-install
  install -d -m 0700 "$stage_parent"
fi
stage=$(mktemp -d "$stage_parent/download.XXXXXXXX")
cd "$stage"
mkdir assets metadata

https_fetch() {
  local max_bytes=$1
  shift
  curl -q --proto '=https' --proto-redir '=https' --globoff --fail --silent --show-error \
    --retry 3 --max-filesize "$max_bytes" --remove-on-error "$@"
}
release_metadata() {
  local source=$1 file="metadata/$1.json"
  valid_tag "$source" || fail "Invalid archive source tag: $source"
  [[ ! -f $file ]] || return 0
  if [[ -n $asset_base ]]; then
    cp -- "$trusted_metadata_dir/$source.json" "$file" ||
      fail "Missing or unreadable trusted metadata for $source"
  else
    https_fetch 4194304 --location "https://api.github.com/repos/$repo/releases/tags/$source" -o "$file"
  fi
  jq -es --arg tag "$source" 'length == 1 and (.[0] |
    .tag_name == $tag and .draft == false and .immutable == true and
    (.published_at | type == "string" and length > 0) and (.assets | type == "array"))' \
    "$file" > /dev/null || fail "Invalid published release metadata for $source"
}
asset() {
  jq -er --arg name "$2" '[.assets[] | select(.name == $name)] |
    select(length == 1) | .[0] |
    select((.digest | test("^sha256:[0-9a-f]{64}$")) and
           (.size | type == "number" and . > 0 and . == floor)) |
    [.digest[7:], .size] | @tsv' "metadata/$1.json" ||
    fail "Missing, duplicate or invalid asset metadata: $1/$2"
}
fetch_verified() {
  local source=$1 name=$2 sha=$3 bytes=$4 path="assets/$1/$2" status
  local max_asset_bytes=1073741824 # 1 GiB; the exact published size is checked below
  mkdir -p "assets/$source"
  if [[ -n $asset_base ]]; then
    status=$(https_fetch "$max_asset_bytes" --write-out '%{http_code}' "$asset_base/$source/$name" -o "$path")
    [[ $status == 200 ]] || fail "Expected HTTP 200 without redirects for $source/$name; got $status"
  else
    https_fetch "$max_asset_bytes" --location "https://github.com/$repo/releases/download/$source/$name" -o "$path"
  fi
  [[ $(stat -c %s "$path") == "$bytes" ]] || fail "Size mismatch: $source/$name"
  printf '%s  %s\n' "$sha" "$path" | sha256sum --check
}

release_metadata "$tag"
manifest="release-linux-$arch.json"
package="open-habitat-${tag#v}-linux-$arch.tar.gz"
manifest_asset=$(asset "$tag" "$manifest")
package_asset=$(asset "$tag" "$package")
read -r manifest_sha manifest_size <<< "$manifest_asset"
read -r package_sha package_size <<< "$package_asset"
fetch_verified "$tag" "$manifest" "$manifest_sha" "$manifest_size"
fetch_verified "$tag" "$package" "$package_sha" "$package_size"
manifest_path="assets/$tag/$manifest"
version=${tag#v}
jq -es --arg platform "ubuntu-24.04-$arch" --arg version "$version" \
  'length == 1 and (.[0] | .platform == $platform and .version == $version)' \
  "$manifest_path" > /dev/null || fail 'Release version or platform does not match'
archives=()
for profile in "${profiles[@]}"; do
  [[ $profile =~ ^[a-z][a-z0-9-]*$ ]] || fail "Invalid profile: $profile"
  entry=$(jq -er --arg p "$profile" --arg tag "$tag" \
    '[.artifacts[] | select(.profile == $p)] | select(length == 1) | .[0] |
     (if has("archive_release") then .archive_release | select(type == "string" and . != $tag)
      else $tag end) as $source |
     select((.archive | type == "string") and (.sha256 | type == "string") and (.size | type == "number")) |
     [$source, .archive, .sha256, .size] | @tsv' "$manifest_path") || fail "Invalid manifest entry for $profile"
  read -r source archive sha bytes <<< "$entry"
  [[ $archive == "$profile-linux-$arch.tar.gz" ]] || fail "Wrong archive name for $profile"
  release_metadata "$source"
  published=$(asset "$source" "$archive")
  read -r published_sha published_size <<< "$published"
  [[ $sha == "$published_sha" && $bytes == "$published_size" ]] ||
    fail "Manifest and GitHub asset metadata disagree for $source/$archive"
  fetch_verified "$source" "$archive" "$sha" "$bytes"
  archives+=("assets/$source/$archive")
done

if [[ $stage_only == yes ]]; then
  printf 'Verified asset tree: %s/assets\nTrusted metadata: %s/metadata\n' "$stage" "$stage"
else
  tar -xzf "assets/$tag/$package" --no-same-owner
  [[ -d $incoming ]] || install -d -m 0755 "$incoming"
  install -m 0444 "${archives[@]}" "$incoming/"
  install -m 0444 "$manifest_path" "$incoming/release.json"
  cd "${package%.tar.gz}"
  ./bin/open-habitat skill print operator
  printf 'version=%s\nmanifest_sha256=%s\noperator_binary=%s/bin/open-habitat\n' \
    "$version" "$manifest_sha" "$PWD"
fi
```

### Using a release mirror

The mirror only serves bytes. The release choice and the SHA-256 digests still
come from GitHub, not the mirror; Open Habitat releases are unsigned. If you
cannot get authentic release metadata on a connected machine, stop.

1. On a machine with trusted HTTPS access to GitHub, choose the exact tag
   and confirm any prerelease. Download that release's `operations.md` asset
   as described above, and find out the target's architecture and selected
   profiles. Run the block
   above with those inputs, `stage_only=yes`, and both mirror settings empty.
   Use Bash with curl 8.4.0 or newer, `jq` and GNU coreutils. This mode does
   not need root or unpack or run the product. If the connected machine is
   a different architecture or doesn't have `dpkg`, replace the `arch` line
   with `arch=amd64` or `arch=arm64` for the target.
2. Upload **only the contents of `assets/`** from the printed staging location
   to the static HTTPS mirror, unchanged and with the tag directories intact.
   For example, a successor's `v1.2.3/release-linux-amd64.json` and product
   package may use `v1.2.0/core-linux-amd64.tar.gz`. Make the objects readable
   by the HTTPS server without changing their bytes; the staged files are
   private. Keep older objects as long as any mirrored release needs them.
   Confirm the full set can be downloaded
   from the target network at `<asset_base>/<tag>/<asset-name>` with a trusted
   TLS certificate and without redirects. The target needs read access only.
3. Deliver the guide and `metadata/` directly over authenticated SSH, not
   through the mirror. Put them in a fresh root-owned `0700` directory under
   `/root` on the target, with `0600` files. The metadata directory contains
   the original GitHub release API response as `<tag>.json` for the selected
   tag and for each archive source tag. Tell the agent the local guide path,
   exact approved tag, HTTPS asset base and absolute trusted metadata directory.
4. On the target, run the same block as root with `stage_only=no`, the named
   tag, and both mirror settings filled in. It reads no metadata from the
   mirror and does not fall back to GitHub. For an upgrade, repeat the trusted
   transfer for the successor and follow [Named-release upgrade](#named-release-upgrade).

This route only replaces release downloads. It does not mirror Ubuntu package
repositories or make other external services reachable.

## Multiplayer key

To enable multiplayer, put the provider API key in a root-readable secret file
and configure the `multiplayer` block in the site file. For example:

```json
{
  "multiplayer": {
    "provider": "anthropic",
    "api_key_file": "/etc/open-habitat/multiplayer.key",
    "models": ["claude-sonnet-4-6"],
    "default_model": "claude-sonnet-4-6"
  }
}
```

Set `provider` to `anthropic` or `openai`, matching the key. If upgrading an
existing configuration, add `"provider": "openai"` to keep using its existing
key. List models supported by the installed Pi runtime and by the provider's
hosted web search, and include the default on that list. Enable web search in
the provider's project settings if required.

An Anthropic multiplayer key must be scoped to a workspace, not the whole
organization. In the Claude Console's API Keys page, use the workspace
selector to confirm that the key belongs to a named workspace, not Organization.
If the apply-time scope check cannot reach Anthropic and a turn later hits this
refusal, look for `anthropic_workspace_key_required` in the gateway journal.

Keep this key separate from onboarding and personal keys. Use a dedicated
provider project with its own spend controls. Admitted server users can use
the site's inference and web-search quota without receiving the key. Remove
the `multiplayer` configuration and apply it to disable access.

## Server sizing

Ask the administrator how many people will use the server **at once**, how
many agents they expect to run in parallel, and whether those agents will run
heavy builds on this server or elsewhere. Propose a starting size, then check
available RAM, swap, CPU saturation and disk space during their real workload.
These are starting points, not minimum requirements or capacity guarantees:

| Workload | Start with | Example SSD budget |
| --- | --- | --- |
| One light user, builds elsewhere | 2 vCPU / 4 GB RAM | 80 GB |
| Trial or a couple of developers | 4 vCPU / 8 GB RAM | 160 GB |
| Team with concurrent on-server builds | 8 vCPU / 16 GB RAM | 320 GB or more |

On the 4 vCPU / 8 GB test server, the base install used about 6 GB of disk
including the OS and retained downloads. With no users signed in, the host
used about 0.6 GB of RAM. A small TypeScript `npm run build` added about
250 MiB peak process RSS; npm was supplied separately for the test. That is
not a proxy for a large build or several active editors and agents. Install
the project toolchains your developers need; the base server does not need
npm or Cargo to install Open Habitat.

Leave space for repositories, build caches, images, journals and overlapping
runtime generations during upgrades. A memory-backed or undersized filesystem
is not a substitute for SSD space. The storage **mode** cannot be changed in
place after preparation. If you need enforced user limits, size and mount
`/home` separately now; if you choose a shared filesystem, monitor space so
one build cannot exhaust the disk for the entire server. Changing mode needs
another installation even if your provider can grow the volume.

### Provider examples

List prices checked **December 9, 2026**, before tax. Compare the actual region,
CPU allocation, disk and transfer budget rather than just the plan names.

| Size | [Hetzner Germany](https://docs.hetzner.com/general/infrastructure-and-availability/price-adjustment/), no public IPv4 | [AWS Lightsail](https://aws.amazon.com/lightsail/pricing/), Linux with IPv4 | AWS EC2 Linux on demand, US West (Oregon) |
| --- | --- | --- | --- |
| Light | CPX22, $22.99/mo (80 GB) | 2 vCPU / 4 GB, $24/mo (80 GB) | [t3a.medium](https://aws.amazon.com/ec2/instance-types/t3/), $0.0376/h (about $27/mo) |
| Trial | CPX32, $41.99/mo (160 GB) | 2 vCPU / 8 GB, $44/mo (160 GB); for 4 vCPU, $84/mo (16 GB, 320 GB) | [c6a.xlarge](https://aws.amazon.com/ec2/instance-types/c6a/), $0.153/h (about $112/mo) |
| Builds | CPX42, $81.99/mo (320 GB) | 8 vCPU / 32 GB, $164/mo (640 GB) | [c6a.2xlarge](https://aws.amazon.com/ec2/instance-types/c6a/), $0.306/h (about $223/mo) |

Lightsail's bundles do not match every CPU/RAM pair; the 8 GB bundle has only
2 vCPU. AWS costs roughly twice as much for the CPU-matched trial and build
bundles shown here, and the EC2 compute alone can cost more than twice as much.
That is not true of every light-use plan. EC2 monthly estimates use 730 hours
and exclude EBS and public IPv4. AWS bills internet egress beyond the applicable
[EC2 free allowance](https://aws.amazon.com/ec2/pricing/on-demand/) or
[Lightsail bundle allowance](https://aws.amazon.com/lightsail/pricing/).
Check burst credits for sustained builds, not just vCPU count.

## Supported fresh installation

Use Ubuntu 24.04 LTS on amd64 or arm64 with systemd and `/home` on an ext4 filesystem.
The customer supplies the machine, current OS security updates, DNS,
ingress/firewall, certificates, protected secrets
and any persistent `/home` mount configuration. The product never formats a
volume or edits fstab.

Choose the storage mode before the first preparation; it is part of the
installation's identity and cannot be changed later without a fresh
installation:

- **Per-user limits** (`storage.enforce_user_quota: true`): `/home` is a
  separately mounted ext4 volume with a journal and internal, enforced user
  quotas, and every new account gets `storage.default_limit_bytes`.
  Administrators can change each person's limit, and a full limit stops only
  that person.
- **No per-user limits** (`storage.enforce_user_quota: false`, no
  `default_limit_bytes`): `/home` may be a directory on an ordinary
  single-filesystem server's root filesystem, or a separate ext4 mount without
  quotas. Every home shares that filesystem with no limit, so **one person,
  or one of their agents, can fill the disk for everybody, and on a single
  filesystem also for the operating system and the product's own state**
  (journals, broker and gateway state, logs). Use it only where the people
  trust each other with the disk and the operator watches free space.
  Settings and the administrator storage page say that limits are not in use
  and show the shared disk.

`storage.home_uuid` is the UUID of the ext4 filesystem that holds `/home` in
either mode: `findmnt -no UUID -T /home`. On a single-filesystem server that is
the root filesystem's UUID.

`/`, `/var` and `/opt` may be separate filesystems. Apply and upgrade stage a
runtime generation in `/opt/open-habitat/staging` and publish it with one
atomic rename into `/opt/open-habitat/generations`, so everything below
`/opt/open-habitat` must stay on one filesystem: do not mount anything below
it. Otherwise maintenance stops with `generation_staging_cross_device` before
anything is published, and the same approved input continues once the mount
is gone.

Obtain the product package and the runtime release from the GitHub release.
The release trust is the SHA-256 that GitHub states for each asset
(`assets[].digest` in `gh api repos/Open-Habitat/open-habitat/releases/tags/<tag>`,
also shown on the release page). The downloaded package and manifest must hash
to those figures before anything is extracted or run as root; the package's own
checksum inventory detects corruption, not a replacement. Extract the package into a root-owned, non-writable directory, retaining
its `bin/` and `web/` layout. No source checkout, fleet-management tooling, npm or Go is needed
on the installation host.

Each architecture has its own product package (`open-habitat-VERSION-linux-amd64`
or `-linux-arm64`) and its own runtime release, whose manifest names its
platform (`ubuntu-24.04-amd64` or `ubuntu-24.04-arm64`); the operator refuses a
release for another architecture with `release_platform_mismatch`.
A published release that carries both architectures names every
architecture-specific asset after its architecture: the manifest is
`release-linux-<arch>.json` and the archives are `<profile>-linux-<arch>.tar.gz`.
Save the manifest as `release.json`, the name the operator reads; keep the
archives' names, because the manifest names them. An artifact's optional
`archive_release` names the immutable published GitHub tag in this same
repository that holds that archive; when absent, download it from the chosen
release itself. Authenticate the chosen manifest against GitHub's stated digest
**before** following those tags. Require each referenced release to be published
and immutable and its asset's GitHub digest and size to equal the chosen
manifest's `sha256` and `size`; verify the downloaded bytes against both.
Do not follow arbitrary URLs or recursively load another manifest. A source tag
is a location, never a substitute for the chosen manifest's digest, inventory
or version. All archives still arrive locally before the offline operator runs. Copy `release.json` and every
selected archive into `/var/lib/open-habitat/release/` as root-owned,
non-writable regular files; parents must be root-owned and not writable by other
users. The manifest's version goes in `site.release.version` and GitHub's stated
digest of `release-linux-<arch>.json` in `site.release.manifest_sha256`. That
pin is the whole runtime trust: the operator accepts exactly the manifest bytes
that hash to it and checks every archive and product file against the manifest.
Releases are unsigned, and nothing else in the download, such as a checksum
file, can stand in for that pin.

Choose the primary sign-in source in `gateway.sign_in` in `site.json`:

- `github`, also when the key is omitted: people sign in through the
  installation's GitHub OAuth app. `gateway.oauth_callback`,
  `gateway.oauth_client_id` and `gateway.oauth_secret_file` are required.
  Everything this guide says about GitHub sign-in, admission by GitHub login
  and team admission applies to this source.
- `local`: people sign in with a passkey and no outside provider, so the
  installation needs no GitHub OAuth app and no GitHub account. The three
  `gateway.oauth_` keys must be absent, and `host check` and `host apply`
  read no OAuth secret file. `gateway.origin` must be a DNS name of at least
  two labels, written in lowercase (`habitat.example.org`), or `localhost`: a
  passkey cannot be made for an IP address or a single-label host, and
  `host check` refuses `local` on such an origin (`$.gateway.origin`). Write
  an internationalized name in its ASCII (`xn--`) form, which is what browsers send. A passkey belongs to the origin's host, so
  changing that host later makes every passkey unusable. The gateway of a
  `local` installation has no GitHub sign-in, reconnect or disconnect
  routes, no lookup or admission by GitHub login and no team admission; a
  person can still use `gh` in their own terminal. Root's
  `admin access lookup` and `admin access add` answer
  `github_sign_in_absent` there, since nobody admitted by GitHub id could
  sign in. Its owner comes from [the sign-in link](#the-sign-in-link):
  confirm the prefilled details, choose a free account name if necessary,
  and create one passkey. The browser then signs in without GitHub.

- `oidc`: people sign in with their organization's account. There is no
  email admission list. The owner's passkey and root's recovery link still
  work independently of the identity provider. Use the same DNS origin
  requirements as `local`. Remove all three `gateway.oauth_` fields.

The public `GET /api/v1/site/sign-in` names the primary sign-in source and
no person. See below before moving an existing installation to OIDC.

### Microsoft Entra ID sign-in

1. In the Entra admin center, register a **new** application for Habitat
   sign-in. Select **Accounts in this organizational directory only** and
   add a **Web** redirect URI: your exact `gateway.origin` followed by
   `/auth/oidc/callback`, for example
   `https://habitat.example.org/auth/oidc/callback`. Do not enable implicit
   grants or public-client flows.
2. Under **Token configuration**, add `acct` and `verified_primary_email`
   as optional claims for the **ID token**, not the access token. If
   configuring the app manifest, add both names under `optionalClaims.idToken`. `acct` must say member (`0`); a guest (`1`),
   a missing claim, a different tenant, or a token naming an external
   identity provider is refused. Check that the tenant publishes the
   user's **PrimaryAuthoritativeEmail** as `verified_primary_email`.
   Habitat never substitutes `preferred_username`, a bare `email` claim
   or email-domain verification for an authoritative address. First-time
   sign-in requires a verified address to avoid allocating a duplicate
   account. Already linked members can sign in without an email claim.
3. Create a client secret and save its **value** (not its identifier) in a
   root-owned `0600` file. Use the **Directory (tenant) ID** in `issuer` and
   the **Application (client) ID** in `client_id`. Use the real tenant GUID,
   not `common`, `organizations`, the tenant's domain, or the integration
   application's ID. Merge these keys into your existing `gateway` object:

   ```json
   {
     "sign_in": "oidc",
     "oidc": {
       "issuer": "https://login.microsoftonline.com/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/v2.0",
       "client_id": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
       "client_secret_file": "/etc/open-habitat/keys/entra-sign-in.secret"
     }
   }
   ```

4. The application asks for `openid profile email` only. Do not grant
   Graph mail, file, calendar or other integration permissions to this app.
   Use a separate [Microsoft 365 integration app](#microsoft-app-registration) if needed.
   Run `host check`, `host plan` and `host apply`. Test a member with an
   authoritative primary email and a guest account before opening the site.
   In a private root shell, use `host sign-in-link` to establish or recover
   the owner's independent passkey and check that it works.

### Other OpenID Connect providers

Use the same `gateway.oidc` fields and exact Web redirect URI. Set
`organisation_restricted: true` inside `gateway.oidc` only after restricting
the issuer or the client to the intended organization **at the provider**.
Do not use a public client that arbitrary users can sign into: Habitat
trusts the configured provider to enforce this boundary. Use a confidential
web client with authorization code flow and S256 PKCE. The issuer, discovery
endpoints and public signing keys must be available over HTTPS from the
gateway; the browser must reach the authorization endpoint. Include `email`
and boolean `email_verified: true` in the ID token for first-time sign-in.
Administrator confirmation asks the provider to show its account chooser
and verifies a new sign-in as the same Habitat account.
No provider tokens are passed to an agent or stored by Habitat. Signing out
ends the Habitat session, not the browser's session at the provider.

### Moving existing accounts to OIDC

1. While the site still uses GitHub sign-in, upgrade Habitat and add
   `preferred_email_domains` to the `gateway` object in `site.json`, for
   example `"preferred_email_domains": ["example.org", "example.net"]`.
   Use the domains of the verified addresses your identity provider will
   issue. Run `host check`, `host plan` and `host apply`, then have everyone
   **sign in once with GitHub after applying the setting**; an already-open
   session does not update the stored address. Keep the same list when
   switching to OIDC.

   Domain matching ignores ASCII case, but matches whole domains only.
   List subdomains separately and use ASCII DNS A-labels (Punycode) for
   internationalised domains; Habitat does not convert Unicode addresses.
   Of the verified addresses in these domains, Habitat prefers the one it
   already stored, then GitHub's primary, then the earliest listed domain
   with a match. If that domain has two different matches, it records neither
   and keeps the old address only if GitHub still verifies it. With no
   matching address (or no setting), it uses GitHub's verified primary as
   before. It never uses the GitHub profile email. An incomplete or failed
   GitHub email response leaves the record alone; the gateway journal logs
   the subject and failure or ambiguity, not the addresses.

   Before switching, inspect `admin access list --json`. Each row's
   `email_migration` reports whether there is a stored verified address
   (`stored: "verified"`) and whether its domain is preferred. A
   `preferred_domain: true` is a readiness check, not a guarantee: the IdP
   must issue the *same* verified address, and the account must remain
   admitted. For a missing or unexpected match, check the person's verified
   addresses in GitHub and have them sign in again before the switch.
2. Keep the existing binding's admission when applying the switch. If an
   existing account was admitted only through a GitHub team you are removing,
   retain that existing subject in `identities.admission` for the switch;
   do not add new OIDC people to that list. Previously withdrawn accounts
   are not restored by matching an email.
3. If an existing account has **never** had a stored verified email, root
   can supply it in `gateway.oidc.migration_emails`. This is a fallback for
   existing accounts (including the local owner), not an admission list.
   Pick the subject from `admin access list --json`; verify ownership of
   the address before declaring it. For example, inside `gateway.oidc`:

   ```json
   "migration_emails": {"123456": "person@example.org"}
   ```

   The operator list reports a configured declaration as `fallback` only
   when no previous address record or competing stored address takes
   precedence. A cleared record is not a never-verified account. The
   declaration does not override a private primary address already stored.

After applying the switch, **everyone using the new sign-in method must
sign in again**; GitHub sessions do not carry over. The local owner's
independent passkey remains available.

GitHub becomes a code host, not a way to sign in to Habitat. Do not copy the
old GitHub OAuth app credentials into the OIDC configuration. Keep the old
app registered at GitHub and do not revoke its grants while people still use
them: a token GitHub already rejects outright cannot prove its previous
permissions for this repair. A person new
to Habitat connects GitHub from **Settings → Code hosts**. People who moved
from GitHub keep their existing GitHub account and credential. If a private
repository reports that its organization requires single sign-on, open the
warning there or in **Code hosts**, sign in to the organization on GitHub,
then authorize **GitHub CLI** with the device code using the original GitHub
account. Use a session signed in directly with the organization, rather
than one opened through a device link. Habitat only switches the credential
after the new authorization can read that repository. Where the organization restricts OAuth apps, have
an owner approve GitHub CLI before the move.

The first organizational sign-in with a matching verified email opens the
existing account, keeping its Linux identity, files and roles. A stored
verified email takes precedence; the optional declaration does not override
it. No account is created for a missing or denied migration target. After
linking, the account is recognized by the provider's issuer and subject;
the email is not its account ID. When re-registering the sign-in app changes
the subject, the verified email reconnects the user to the existing account.
Back up `/var/lib/open-habitat-gateway/sign-in-identities.json` with the
gateway's private administration state. If the file is lost or unreadable,
restore it rather than clearing the administration marker or recreating an
empty index; the owner's passkey is independent. Remove a migration entry
when no longer needed, especially before permanently deleting its target.

If returning to a release older than this setting (including v0.8.0),
remove `gateway.preferred_email_domains` from the saved site configuration
first: the old site parser and gateway config reader both reject unknown
fields. Use gateway configuration rendered without the setting for that
release; do not start its gateway with a newer `gateway.json` containing it.
The identity file format is unchanged. With the older release on GitHub
sign-in, the next successful email refresh records the verified primary again.

Permanent removal erases the Habitat account and its sign-in links. It is
not a ban from the organisation: a member who remains eligible at the
provider can create an empty account on a later sign-in. To prevent that,
remove their eligibility at the provider before permanently removing the
Habitat account.

Exclude `/auth/oidc/start` and `/auth/oidc/callback` from ingress request
logging, analytics and caching. The start can carry a private entry link and
the callback carries a short-lived sign-in code.


### Browser session lifetimes and admission

Set `gateway.session_idle_days` and `gateway.session_absolute_days` in
`site.json` and apply the site. Each is an optional whole number from 1 to 365.
The defaults are 90 days idle and 365 days from sign-in. Browser requests can
renew the idle deadline, but never past the absolute deadline; traffic on an
open relay alone does not renew it. The settings apply to new sessions, not
ones already issued. A device link uses the configured idle lifetime but
inherits the absolute deadline of the original sign-in, even through chains
of links. To end an existing session sooner, end it from the account's
session list or withdraw the person's access as an administrator.

At gateway startup and once a day during normal operation, the gateway asks
the broker about each subject with a live session. It ends the subject's
checked browser sessions and their relays on a definite denial; it does not
stop native work or delete published links. Maintenance defers the sweep.
An outage is not a denial: the gateway logs a degraded
`session_admission_recheck` event and retries unanswered checks, starting
at five minutes and backing off to an hour. An earlier unconfirmed team
record is distinct from a broker outage and does not end a session or
trigger the rapid retry. Explicit operator and administrator withdrawal
still takes effect immediately.

The broker can recheck local and other broker-owned admission without asking
the sign-in provider. For external membership a provider must offer a
non-interactive check by stable subject, with a reliable distinction between
confirmed absence and unavailable or incomplete data. A login-time claim or
interactive user token is not that check. GitHub OAuth sign-in has no such
background source configured; neither does OIDC. The startup event reports
`unsupported` for external rechecks, and the broker still checks its recorded
admission. To cut off a departing member with an active session immediately,
withdraw access in Habitat as well as disabling their IdP access.

### Fresh local installation, in brief

1. Obtain and verify the product and runtime for your architecture as above.
   Supply a DNS name and a certificate trusted by the browser; do not bypass
   certificate errors. Keep SSH/root access for recovery.
2. Start from the package's `site/example.json`. Set `gateway.sign_in` to
   `local`, remove all three `gateway.oauth_` fields, and set
   `identities.admission` and `identities.administrators` to empty arrays.
   Fill in the release pin, HTTPS origin, certificate paths, identity pool and
   storage mode/UUID for this machine. Do not precreate the owner's account.
3. Follow the preparation and apply commands below, inspecting each dry-run
   and approving its own returned plan ID. Resolve every failed check.
4. In a private root SSH terminal, run `./bin/open-habitat host sign-in-link`
   from the extracted product directory. Open its link privately, confirm
   the prefilled display name and choose a free Linux account name, then
   create one passkey.
   The SSH account is never adopted by Habitat.
5. The browser is now signed in. If the site supplies no usable AI
   configuration, the existing AI-account onboarding still follows; it is
   not another Habitat sign-in and does not require GitHub. Later visits use
   the passkey button. Manage keys in Settings › Sign-in.

### Inviting people to a local installation

To let administrators invite people, set `identities.runtime_admission` to
`true` in `site.json` and apply the site with `host apply`. Then an administrator
can open **Settings › Users and access › Invitations**. Add an optional note
and choose whether to give the invitee the administrator role. Copy and share
the link privately: it is displayed only once, expires after 72 hours and the
first person who completes passkey setup with it gets the account. Opening the
page does not use it. Use the invitations list to revoke a link that went to
the wrong person; remove the person instead if it has already been used.

The invitee chooses a free Linux account name, display name and passkey. An
invitation never adopts an existing account or makes someone the owner. The
operator switch gates new links and redemption, not accounts already created;
turning it back on makes unused, unexpired, unrevoked links usable again.
Revoke individual links if they should stay unusable. An invitation can be redeemed only while its creator is still an admitted
administrator. Revoke their unused links if they should stay unusable even
if the creator is later reinstated.

Remove invited people in **Users and access** as on a GitHub installation,
using their Linux account name to confirm removal. Restoring withdrawn access
requires `identities.runtime_admission` to be on. If an invited person loses
all their passkeys, only root can make them a recovery link. A site
administrator cannot make one in the browser.

### The sign-in link

Only root can make a setup or recovery link. For the owner, run this from a
private root terminal in the extracted product directory:

```sh
./bin/open-habitat host sign-in-link --json
```

It prints `link`, a one-time address of the form
`https://<origin>/setup#<secret>`, with `kind`, `expires_at` and a warning.
The link works for 30 minutes and one completed recovery or setup. Whoever
completes it first gets the account. Open your own link yourself; for someone
else, verify their identity and give it privately to that person only. Paste
it into the browser's address bar, not a shell command, ticket or shared log.
The command prints the link once and the broker keeps only a hash of its
secret. If a link may have leaked, rerun the same command: it ends the
previous link for that account (`replaced_earlier_link`) without ending anyone
else's link or changing any passkey. `--dry-run` previews the target and
whether an earlier link is live, without writing or printing a link.

Without `--person`, what the link does depends on whether the installation
has an owner:

- **No owner yet (`kind: "setup"`).** The link's holder chooses the owner's
  Linux account name and becomes the owner, an administrator who is in no
  `site.json` list. `suggested_account` is the account that ran `sudo`; that
  name is always taken, and the broker never gives the owner an existing
  user, group or home, and proposes free names beside it. Like an invitation,
  it lets the holder choose a name only for the one new account.
- **Afterwards (`kind: "recovery"`).** The link recovers the owner's
  existing account, which `account` names, for someone who has lost every
  passkey. It creates no account and changes no name.

On a `local` installation, recover an invited person's existing account by
naming their exact **Linux account name**, not their display name. Check it
in **Users and access** first, then run as root:

```sh
./bin/open-habitat host sign-in-link --person example-guest --dry-run --json
./bin/open-habitat host sign-in-link --person example-guest --json
```

Check the returned `account` before handing over the link. Withdrawn access
must be restored first; a scheduled removal must be cancelled if it can still
be cancelled. A removed account cannot be recovered. Anyone who signs in
through an outside provider must recover access there. Turning invitations
off does not take this option away from people who already joined.

The broker records the owner as its own admission source beside
`identities.admission`. `host apply` carries that source over unchanged,
like runtime admissions, so the owner stays admitted whatever `site.json`
lists, and `admin access list` shows them as root's. `host plan`'s
`sign_in_link` shows `people`, each with their account, and `grant`, the
latest owner link: what it does, for which account, and when it was made,
expires and was used. A person there without an `account` is a setup that
stopped before its account existed; they are admitted nowhere, and the next
setup link replaces them.

The command needs the site applied first, because the link is written into
the broker's state: before that, and while a first sign-in or host operation
is mid-change, it answers `broker_state_unavailable` and writes nothing. On a
`github` installation it answers `sign_in_source_not_local`.

A made link is recorded in the system journal under the identifier
`open-habitat` (`journalctl -t open-habitat`, event `sign_in_link`), and its
use or refusal in the broker's journal (`broker_exchange` with operation
`grant_redeem`). Neither carries the link.

The gateway keeps the passkeys in
`/var/lib/open-habitat-gateway/local-identities.json`, beside its session
and administration records: each local person's display name and the public
keys of their passkeys. It holds no secret, so a copy of it signs nobody in;
whoever can write it can add a passkey, so it stays the gateway's private
file. A passkey is good only for the origin's host and only from the site
origin itself. The gateway journal records passkeys registered
(`passkey_register`), used (`passkey_sign_in`, `passkey_verify`) and revoked
(`passkey_revoke`), and what became of a link (`sign_in_link`), each with the
account name and a short fingerprint of the passkey, never the link or a
person's id.

If that file is lost, the accounts are untouched and nobody's passkey works:
make a recovery link for each affected account to start its passkey record
again. If it is damaged the gateway does not start
(`invalid_local_identity_state`), because replacing it would silently take
every local person's way in; restore it, or move it away and use recovery
links. A setup whose answer from the broker was lost is settled
by the broker's own record: the owner signs in with the passkey they made,
or, if the account was never created, opens the same link again.

Recovery adds a new passkey to the same account. The page offers to remove
old keys, selected by default; their sessions end when they are removed.
The host cannot erase keys from a password manager. Neither recovery nor
an upgrade changes the person's home or native credentials.

If `administration.json` was lost too, recovering the passkey does **not**
restore administrator privileges. With the gateway running, identify the
existing owner's `local:<id>` using root's `admin users list --json` and
`host plan --site /etc/open-habitat/site.json --json` (`sign_in_link.people`).
Check the account, add that exact subject to `identities.administrators` in
`site.json`, then preview and approve `host apply` as above. This restores a
site-declared administrator role, not the lost owner designation. Leave the
broker's link admission alone and do not edit gateway state files.

`admin role update 'local:<id>' --administrator true` can restore immediate
access, but is not durable recovery on its own: a later apply removes a role
absent from both the site declaration and the gateway's designations. Record
it in the site declaration before the next apply or upgrade.

To replace the owner rather than recover their account, use root's
`admin access list --json` to identify and check the old owner's exact
`local:<id>`, then run:

```sh
sudo ./bin/open-habitat host owner revoke 'local:<id>' --dry-run --json
sudo ./bin/open-habitat host owner revoke 'local:<id>' --json
```

This ends that person's Habitat sessions, published addresses and conversation
shares, ends their outstanding recovery link, removes their link admission,
and stops their Habitat daemon and sockets. It does **not** delete their Linux
account, files, native credentials, SSH access or own user-manager processes.
If another source also admits them, first remove that admission through the
normal `host apply` procedure. The next `host sign-in-link` sets up a **new**
owner with a new Linux account; it never hands the old owner's home to someone
else. The old account name remains taken. A failed revocation may already have
closed access: repair the reported fault and retry the **same old subject**,
even if someone else has since joined. Retrying never revokes the new owner.

Changing the origin's hostname requires recovery at the **new** host: install
its DNS and trusted certificate, update the origin and apply the site first,
then mint a new link. Old-host passkeys cannot authenticate on the new host;
remove them during recovery. Do not switch `gateway.sign_in` to migrate a
person. A certificate renewal for the same hostname needs no new passkey.

For `github`, register the GitHub OAuth app with its callback at
`https://<origin>/auth/github/callback`, and under the app's **Optional
features** opt out of expiring user tokens. GitHub enables them by default
for OAuth apps registered since August 2026. Such a token works for eight
hours. The person's `gh` cannot refresh it, and Habitat keeps no refresh
token, so after eight hours `git push` and `gh` stop working until the person
signs in again. A sign-in that receives an expiring token logs
`github_token_expiring` in the gateway journal. Run
`open-habitat host check --site /etc/open-habitat/site.json` (or add `--json`)
to see the same condition as a non-blocking warning with the fix. The warning
reflects the gateway's latest successful GitHub exchange, survives restarts,
and clears after a later sign-in receives a non-expiring token. It does not
assert that every person's existing gh token has been replaced. No observation
yet means no expiry warning; unreadable or invalid observation state produces
a separate warning. The gateway records only `expiring` or `non-expiring` in
its private `/var/lib/open-habitat-gateway/github-token-expiry` file, never a
token or account name. JSON carries warnings in the result's `warnings` array
(inside `error.result` if other host checks block); text prints `warning:` lines.

Tokens issued before the opt-out still expire. Waiting until the old token
expires and then signing in again installs a lasting one. An ordinary sign-in keeps gh's login while it works, so
after the opt-out each person reconnects once from Settings › Koodipalvelut
(GitHub › Yhdistä GitHub uudelleen), which replaces gh's token with a lasting
one at once.

To admit a GitHub team without letting browser administrators add people or
teams, leave `identities.runtime_admission` off (the default) and add a team to
`identities.teams` in `site.json`. For example, inside `identities`:

```json
"teams": [
  {"provider": "github", "org_id": "700", "org": "example-org", "team_id": "900", "slug": "operators"}
]
```

Use the numeric `id` and `organization.id` from GitHub's authenticated
`GET /orgs/{org}/teams/{team_slug}` reply. `org` and `slug` are the names shown
in the access list; membership is checked against the pinned IDs. Preview and
approve `host apply` as for individual admission. Use an empty
`identities.admission` array if no one should be allowed individually. Turning
runtime admission off does not withdraw existing runtime admissions: review
and remove any unwanted entries in Settings › Käyttäjät ja pääsy. Removal of
a declared team must go through `site.json` and `host apply`; a bound person
whom the apply makes no longer admitted loses sessions and Open Habitat
listeners, not their account or files. If a prior sign-in already found that
person had left the team or could not confirm their membership, the apply
itself does not end an older session. The gateway's session recheck ends it
when the broker reports a definite denial.

When runtime admission is on, a browser administrator can also add
`organisation/team` in Settings › Käyttäjät ja pääsy. Both kinds appear in
`admin access list`, with a combined limit of eight teams. Declaring a listed
runtime team takes it over if its pinned organisation and team IDs match (or
its organisation ID and slug match and it is not pinned yet). A conflicting
runtime pin must be detached first; removing a declaration does not restore
the old runtime source.

Only GitHub sign-in currently supports declared teams. A sign-in provider must
supply stable group IDs and authoritative membership tied to the authenticated
subject. It must distinguish confirmed membership, confirmed non-membership,
and an unavailable answer. Passkeys alone supply no group membership.

At every sign-in the gateway asks GitHub, with that person's own token (the `read:org`
scope sign-in already requests), whether they are an active member; a pending
invitation is not membership. Nothing is stored for this but the answer.
Leaving on GitHub alone is not detected in the background. The next sign-in
refreshes the broker's record and is refused if the team was the only source
of admission. The daily session recheck acts on that recorded change or on a
team removed from Habitat; use Poista… › Vain pääsy to end access at once.
Someone also allowed one by one keeps access when they leave a team. Before
adding a team:

- If the organisation restricts OAuth app access, an owner approves Open
  Habitat's OAuth app in the organisation's Settings › Third-party access ›
  OAuth app policy (a member can request it from their GitHub
  Settings › Applications › Authorized OAuth Apps). Without the approval GitHub
  answers no membership question: members are refused with "membership could
  not be checked", and the access page says when GitHub last failed to answer.
  If the organisation enforces SAML single sign-on, each member's
  authorisation must be granted for it as well.
- Use a team without child teams: GitHub counts a child team's members as the
  parent's.
- For teams added in the browser, the first lookup that resolves the team
  pins its numeric ID. Declared teams are pinned from the start. A new team
  that later takes the old name does not inherit admission.

Start from the shipped `site/example.json` and `site/schema.json`. Write a
private root-owned `/etc/open-habitat/site.json` declaring the home UUID,
gateway UID/GID, the sign-in source, an unoccupied reserved UID/GID pool,
numeric GitHub admission
and administrator subjects, the storage mode (with a nonzero default limit
when limits are in use), exact runtime target and selected profiles. Keep
OAuth/TLS secrets in the protected files referenced by the site, not in argv, environment variables, the release tree or the site
itself. Both site and secret references must be single-link regular files with
mode `0600` and trusted parents. The shared `/etc/open-habitat` must be
root:root `0711` (or `0755`), without access/default ACLs, **not 0700**.
Create it with `install -d -o root -g root -m 0711 /etc/open-habitat`;
create source `/etc/open-habitat/secrets` separately as root:root `0700`.
The shared parent's search permission grants no read access to 0600 inputs or
the separate generated root:gateway-group 0750 subtree. Check/plan report
`gateway_parent_requires_root_0711_or_0755_no_acl` for unusable metadata.
After stat/getfacl confirms an otherwise root:root ACL-free 0700 parent, the
operator repairs it with `chmod 0711 /etc/open-habitat`; apply does not change
customer bootstrap permissions. Never recursively chmod or add ACLs. Reserve the UID/GID range against other account
creators. Gateway UID/GID must also be unused initially. Do not precreate the
gateway account/group, broker files or user bindings. Its non-login service
identity must remain exclusive: another member of its primary group could
read OAuth/TLS secrets. The generated secret parent must have no named/default
ACLs; unsafe existing metadata is refused, never silently cleared.

Product service/socket fragments are fixed qualified policy. Foreign fragments,
full instance units and overrides (including global service/socket drop-ins)
are refused rather than adopted: they can add root hooks, ambient capabilities
or extra groups despite correct base template bytes. The one drop-in the
product writes itself is `open-habitat-daemon@<user>.service.d/open-habitat-slice.conf`,
which puts a person's daemon in their user slice; it is accepted only with
exactly the broker's bytes. Put resource budgets on user slices (see
per-person resource limits under daily operation). Keep the declaration and referenced secret inputs unchanged while
maintenance runs; external delivery that changes them is an input drift refusal.
App registrations go in the operator file described under Integrations; the
site's `integrations.browser_setup` only decides whether a browser
administrator may write them.

### Site rules

An entry in `site.json` declares the rule for everyone, even
when it states its default. For example, stop new scheduled runs without
deleting schedules:

```json
{"rules":{"version":1,"entries":[
  {"for":"everyone","id":"scheduled_runs","value":0}
]}}
```

A value from 1 to 100 sets the active-schedule limit. With the editor
profile installed, `editor.extensions` takes `"builtin"` or `"gallery"`.
With views configured, `public_links` sets the maximum days for public links
(1–365); zero pauses them. These entries use the existing
consumers and their current limits. If you already set `scheduled_runs`,
`editor.extensions` or `views.link_max_days` in their original locations, keep
that setting **or** move it into `rules`, not both. Further rule IDs are
rejected until there is an enforcement path.

- `server_browser`: `"full"` (default), `"nosave"` or `"off"`. Changing mode closes the open browser. The ordinary profile is not deleted or opened in `nosave`. Each disposable session needs a running systemd user manager, and its profile, cache and default downloads live in a private runtime directory removed when the service ends, including on a crash. Files deliberately saved elsewhere are not deleted. If that manager is unavailable, the browser refuses to start instead of opening the ordinary profile.
- `read_page`: `false` refuses the next managed page-reader call, even in an agent already running. The server browser and Brave Search are independent. Both browser features still require the installed Chrome runtime when allowed.
- `editor`: `false` closes open workspace VS Code windows and prevents their relaunch. Notify people to save first; files already saved and personal extensions are not removed. The browser's text editor is independent. `editor.extensions` uses the effective rule at the next VS Code start, without removing existing extensions.
- `server_history`: `true` by default. Only administrators can open Server state and its history; there is no experiment switch. The gateway samples machine-wide memory, CPU, pressure and disk figures even when nobody has the page open. It keeps two-second readings for an hour in memory and appends minute summaries, warning changes and gaps to `server-history.json` in its private state. No account, process, conversation or path is stored. The page shows the last 24 hours. Processor wait is the share of time at least one task was waiting for CPU in the kernel's ten-second pressure average. It is a reading, not a warning; low available memory and low disk space still warn. Older history can show processor-wait events recorded by earlier versions. Startup, a daily or size-triggered cleanup, and expiry after collection stops remove old records; during collection expired records can remain on disk until the next cleanup (at most about one extra day while sampling). Set the rule to `false` to stop collecting without hiding live readings. A truncated last record is ignored; failed writes are retried without stopping the live page.

These rules control the managed tools, not other clients the person runs in a shell.

`ai.providers` takes `"all"` or a list of route IDs, such as
`["openai-codex","openai"]`; an empty list allows none. A subscription and an
API key of the same service are separate routes: `claude-bridge` is the Claude
subscription, `anthropic` an Anthropic API key. An unknown ID is refused with
the plan. `ai.own_keys` set to `false` pauses people's own API keys; the site's
key, subscriptions and plans that connect with a key keep working.

Both rules pause and never delete. They apply to work Habitat starts:
conversations, scheduled runs, Taskfleet workers and background recaps. They
do not stop a person from running a native client from a shell; for a firm
limit, control outbound traffic as well. If a list in `site.json` excludes the
stored site AI key or the suggested onboarding service, the list wins: the key
is not given out, the suggestion is dropped, and **Settings › AI key** and
**Onboarding** say what to repair. The browser refuses a change that would
cause the same conflict.

`mail_accounts` set to `false` pauses IMAP and SMTP, CalDAV and CardDAV
accounts, iCloud included. Habitat stops connecting, renewing and checking them
and removes them from the guidance agents read, within half a minute. The
accounts and passwords stay in the tools' own files and people can still remove
them. `himalaya` and `curl` run as the person, so an agent that already knows a
command, or reads those files, is not blocked. Microsoft 365, Google and
Dropbox are not affected by `mail_accounts`.

`microsoft.max_level` sets the highest Microsoft 365 level Habitat offers:
`"full"` (default), `"nosend"`, `"drafts"`, `"read"`, or `"off"`. For example:

```json
{"rules":{"version":1,"entries":[
  {"for":"everyone","id":"microsoft.max_level","value":"read"}
]}}
```

Habitat offers only eligible registered levels at or below the ceiling. It
checks a pending sign-in again and refuses an actual grant that exceeds the
ceiling. Existing per-level connections above the ceiling are paused, not
converted. Managed calls stop at their next dispatch; folder sync pauses
without an extra upload. Settings keeps the account visible, with removal
and explicit sign-in at the eligible levels. Raising the ceiling resumes a
still-valid connection without another sign-in. In the protected Microsoft
experiment, the companion instead enforces the ceiling on each operation:
Read pauses drafts but permits already-allowed reads; Off also stops new
sign-ins. No rule grants consent, changes tenant eligibility or opts anyone
into the experiment.

The ceiling is **not a limit on the upstream grant or a shell sandbox**.
Register only the acceptable levels for a firm legacy grant limit, and
retire and revoke broader applications already in use at Microsoft. Habitat
does not revoke tokens or remove local files because of a site rule.

`google.max_level` accepts `"full"` (default), `"read"`, or `"off"`.
`dropbox.max_level` also accepts `"app_folder"`. Dropbox `"read"` means
read-only access to the whole account, while `"app_folder"` allows changes in
one app's folder and no access to the rest of Dropbox. Neither includes the
other. Full offers all registered modes; a Dropbox App folder registration
works without a Full Dropbox registration.

An incompatible Google or Dropbox connection pauses as a whole, including
its sync. Habitat keeps the sign-in and local files and does not upload one
last time. Restoring a compatible rule resumes an otherwise valid login.
The person can remove a paused connection or explicitly sign in again at an
allowed level. A legacy Google sign-in with no verifiable application binding
pauses under Read until the person signs in again. Dropbox uses a separate
local folder and backup location when the remote root changes. A legacy
Dropbox connection whose identity was never verified may need the previous
rule restored before Habitat can identify it for renewal; it can still be
removed without deleting its local files.

These rules stop activity Habitat manages, not a native client run from the
shell. They do not narrow or revoke grants at Google or Dropbox: use the
provider's registration and grant controls to enforce that boundary.

`public_links` also covers links people have already sent. At zero, public
links are paused and whoever opens a still-current link reads why. Under a
positive limit, a link expires at the earlier of the owner's chosen end and
the current maximum counted from the start of the publication (from address
creation if an old record has no start). The same rule applies whether the
maximum is set on the Rules page or in `site.json`, including through
`views.link_max_days`. An expired link no longer opens publicly. The owner sees
if the server's maximum ended it and can withdraw it or publish it again at
the same address. Raising the maximum can reopen a link only within its
original term and only if it was not withdrawn. Sharing with named people on
the server is another setting (`views.internal_sharing`); neither turns the
other off.

An upgrade from a release that capped only new and renewed links under
`site.json` can close existing public links immediately. Under a positive
configured maximum, `host plan` and the plan in `host upgrade` report
`public_links_past_site_limit` when it can be read from the gateway's address
store. This count is a snapshot of recorded publications beyond that maximum
but still within the owner's chosen term, not a check of files in people's
homes. It contains no addresses or owner information. `host plan` uses the
proposed declaration; `host upgrade` uses the installed rule (or the gateway
setting on older installations). A missing count means no applicable declared
limit or no observation (for example, when resuming an upgrade without a new
plan), not zero.

With the `multiplayer` key configured, `shared_conversations` takes `"full"`,
`"talk"` or `"off"`. Under `"talk"` invited people read and write, but full
rights cannot be given and those already given act as a participant's, from the
next tool call of a run in progress. Under `"off"` nobody but the owner is in a
shared conversation: an open page is cut off within seconds and says why,
invitations are refused, and new shared conversations cannot be started. The
owner continues alone. Memberships, roles and history are kept, and people can
still be removed. Messages accepted before the rule wait for it, also over a
restart of the owner's daemon.

`experiments` takes `"all"` or a list of the experiments people may turn on for
themselves, by the IDs that `open-habitat agent experimental list` shows; an
empty list allows none. An entry with `landed: false` is unavailable even under
`"all"`: Settings offers no switch, `agent experimental update <id> --on` is
refused, and an earlier saved choice has no effect in this release. The list
is what is allowed, so an experiment that a
later release adds stays off until you add it. An ID this release does not have
is refused with the plan. An experiment that ends in a later release is ignored
in a saved browser choice and in a stored rule; an existing `site.json`
declaration naming one is accepted and dropped at the next apply.

People's own choices are kept: an experiment left out is paused for those who had
it on, applies to them again when it is allowed, and is not turned on for anyone
else. It stops at the next safe point:

- A Microsoft folder on the server starts no new sync pass and uploads nothing on
  the way out. The copy stays. Removing the Microsoft account ends the sync.
- Protected Microsoft connections refuse the next call. The connection and its
  chosen permissions are kept, and it can be removed.
- Antigravity finishes a turn in progress, then closes its sessions.

The daemon notices a change within about half a minute; what the gateway, the
key proxy and the secrets companion decide follows at the next request. A
running secrets companion or key proxy from an earlier release does not know
the rule until it has restarted.

Without the key proxy, a site key copy given before this release is not marked
as the site's. When personal keys are turned off, the gateway marks the
recorded copies within a minute and repeats for people it could not reach.
Until then such a copy is treated as a personal key.

Read the current values and sources with `open-habitat admin rules list
--json` as root. An administrator can set or reset an unlocked rule under
**Server administration › Rules**. The browser never changes values declared
in `site.json`.

Read `site_rules.entries` and `site_rules.unlocks` in `host plan --json` before
applying: the plan shows the value and source that each row will have, and
which declarations are being removed. An omitted setting does not lock the
row. Removing a declaration reveals a saved browser choice, if any, otherwise
the default.

`host apply` publishes `/opt/open-habitat/site-rules.json` even with no rules
declared; upgrading the binary alone does not initialize it. After an upgrade
to a release with new rules, the installed ones stay in force but the Rules
page and `admin rules list` cannot read them until apply runs. Both then name
the command, as do the `site_rules_apply_required` warnings of `host check`
and of a completed `host upgrade` (`warnings` in its result). No unit, socket
or manually managed policy file is needed. The publisher leaves a fixed
`/opt/open-habitat/site-rules-required` marker so a missing snapshot can't
restore older defaults on a rules-aware installation. The public files contain
no actors; keep `/var/lib/open-habitat/broker/site-rules.json` private in broker
backups. Do not edit these files. A retry resolves an interrupted publication
from the published revision. With no pending publication, apply can recreate a missing
or truncated public file from the private record. If the public revision
cannot identify which pending record took effect, leave both private records
intact and restore the known-good public snapshot before retrying. When
restoring from backup, restore the private records and their matching public
revision together; do not remove a valid but mismatched snapshot to force
apply through.

### Site text for people and agents

An administrator saves one short text under **Settings › Onboarding › Site
rules**. The text is not secret: it is readable on the host and becomes part of the native
prompt in newly launched or restarted Habitat Pi conversations and in
terminal Pi sessions and Taskfleet Pi workers that resolve to Habitat’s
shipped `pi` launcher. A personal `pi` earlier on `PATH`, an explicit path
to another Pi, or another harness does not get the text automatically. No
personal Pi settings are changed. Restart running Pi sessions to pick up
edits. Save an empty field to remove the text. `site.json` does not declare
this text.

The gateway's security audit report includes a one-time `site_text` /
`acknowledge` receipt for each person who acknowledges the onboarding step.
This records who acted and when, not which revision they read. Changing or
clearing the rules does not erase the acknowledgement or ask for another.
Removing and later re-admitting the same sign-in identity does not erase
that audit receipt either.
The text guides people and agents. It does not detect or block material.
Teksti ohjaa ihmisiä ja agentteja. Se ei tunnista eikä estä aineistoa.

### Optional administrator process census

The **Server** page always shows the machine and the signed-in
administrator's own work. To also show the programs running under other
accounts and system services, set the top-level `"server_census": true` in
`site.json` and apply the declaration. Leave it out to keep the reader off.
The ordinary account still has no Server page; sign-in and Settings →
Account tell people what an administrator can see while this policy is on.

Only the separate, unprivileged process reader receives the proc visibility
exemption. Do not assign the group to any login, daemon or the gateway, and
do not relax `hidepid` to fill missing readings. The reader sends fixed
program labels, never commands, paths or titles. Running daemons may report
their own measurements and how many pieces of work are active. Missing
reports make some readings unknown; these measurements are not enforcement
or permission to stop someone else's work.

Use `host check` and `host doctor` to check the optional socket and service.
If the reader is unavailable, the rest of the site and own-work reads do not
depend on it. To remove the reader, set `server_census` to `false` or omit it
and apply again. This stops and removes the reader units; the reserved
non-login account remains so its UID is not recycled. For a test-server
trial, qualify the upgrade with the setting omitted, then opt in with a
separate apply and check both an administrator and an ordinary account.

### Applying the site declaration

When an admitted person's GitHub login in lower case is already a local
account or group on the server, declare another name for them first; see
[Account names](#account-names).

Inspect effective inputs and the fixed installation paths:

```sh
./bin/open-habitat host config path --json
./bin/open-habitat host config show --site /etc/open-habitat/site.json --json
```

No environment interpolation, includes or hidden per-key overrides apply to
privileged site operations. Preparation is explicit disruptive maintenance:

```sh
./bin/open-habitat host prepare --site /etc/open-habitat/site.json --dry-run --json
./bin/open-habitat host prepare --site /etc/open-habitat/site.json \
  --approved-plan <prepare-plan-id> --approve-disruption --output=jsonl
./bin/open-habitat host plan --site /etc/open-habitat/site.json --json
./bin/open-habitat host apply --site /etc/open-habitat/site.json --dry-run --json
./bin/open-habitat host apply --site /etc/open-habitat/site.json \
  --approved-plan <apply-plan-id> --output=jsonl
```

Take the plan IDs from the returned documents; preparation and apply approvals
are different. Failed read-only qualification exits 1 with the typed document
under stderr `error.result.data`, never a successful empty observation. Live
maintenance streams progress and exactly one terminal result/error/cancelled
record. `--json` is single-document and only valid with `--dry-run` here.
Signals use exits 130/143. `host operation show <operation-id> --json` inspects
durable intent; a phase is not proof that its action completed. No terminal
record means an unknown outcome, not proof of unchanged state or closed HTTP.
A returned apply failure after maintenance starts reports `entry_closure` as
`verified_closed` or `unavailable`. For `unavailable`, keep external ingress
closed and inspect the gateway: closure could not be durably confirmed, and
stopping only that gateway is the operator's last-resort fallback.

Preparation proves bounded unprivileged EDQUOT and cleanup (per-user limits
only; without them it reports `prepare.quota_probe` as `no_change /
user_quota_not_declared`), establishes the empty proc exemption group, installs
the storage/binding boot gates and restarts proc/logind/polkit policy. Without
per-user limits, host check reports `storage.quota_format` and
`storage.enforcement` as `pass / user_quota_not_declared`, and the boot gate
verifies only that `/home` is on the declared ext4 filesystem, writable and
without mounts below it. Schedule a maintenance window; this affects
native sessions. Apply never runs preparation or a release upgrade implicitly.

### Continuing a preparation stopped at session restart

If `host operation show <id> --json` reports a running **prepare** at
`session_restarting`, use the corrected product binary without changing the
site's runtime release pins. Run `host prepare --site /etc/open-habitat/site.json
--dry-run --json` again. A supported continuation reports check
`operation.fence: pass / prepare_session_continuation_verified` and plans only
policy roll-forward and session restarts, not another quota probe. Approve
**that newly returned prepare plan ID**, with `--approve-disruption` and
`--output=jsonl` as above. This narrowly scoped prepare continuation differs
from apply's original-approval continuation below.

The operator retains the original operation ID/approval in the journal and
rolls its intent forward. It accepts only matching receipt/fence copies, the
same runtime target, a completed/cleaned EDQUOT probe with no residual directory
and unchanged original quota limits on the same mount, and matching product
policies (allowing the old name-based proc unit to become numeric). It does not
reset a journal, replay the quota probe, repair identities or waive storage
checks. A complete trusted policy `.next` matching the desired bytes and mode may
finish publication; unknown/partial policy stages and any journal publication
split remain fenced. Any other phase, changed policy, missing probe or changed
mount stays fenced for diagnosis. Continue before reboot/remount: the legacy
probe is bound to its original kernel mount instance, not just a UUID. The
continuation reads the journal, the probe's record and the installed unit as
they stand, so they are left as found
([When a host operation stops](#when-a-host-operation-stops)). An interruption after numeric policy publication can be continued by
the same preview/approval procedure. Successful continuation returns `prepared`;
verify the operation is completed and run `host check` before apply. Missing
runtime inputs may still block installation independently of preparation.
A fresh host normally warns `server_browser.chrome: google_chrome_not_installed`.
This check is not a pass for the server browser, but does not affect host
readiness. Use `host apply --dry-run` to determine whether apply is approvable;
after apply, all required checks must pass.

Apply reopens inputs and compares approval under the shared root lock, stages
and authenticates immutable runtime generations, installs unmet Ubuntu minimum-version
requirements through the host apt (no removals, downgrades or held-package changes), installs numeric gateway
sysusers and nested units, and initializes only a genuinely empty broker.
A root-owned HTTP fence keeps entry points closed while the gateway starts;
the private control socket remains usable for quota/role convergence. With
per-user limits apply sets the quota default through that API and verifies
readback; without them it leaves the gateway's default alone, and the broker
creates accounts with no limit. Generated gateway
configuration and TLS copies live under `/etc/open-habitat/gateway/`; per-user
bindings stay separate under `/etc/open-habitat-daemon/daemon/user-mappings/`.
Use the installed unit's explicit ExecStart configuration path for component
inspection, not an assumed global default. Unbound requested
administrators return `deferred_until_bound`: apply records them as pending
(`admin settings show` lists `pending_administrators`), and the gateway grants
the role at the sign-in that creates the binding, without another apply. A
browser administrator can also name an admitted person administrator in
Käyttäjät ja pääsy, before or after their first sign-in; apply leaves such
designations (`designated_administrators`) alone, and declaring the same id in
site.json makes the role site.json's. Per-user quota overrides, committed
bindings, native credentials and personal files are never reseeded or reset.

### Rotating the TLS certificate and key

Renew externally before expiry, covering the app hostname and every configured
editor hostname/wildcard. The operator owns renewal scheduling and any DNS
provider credentials; do not put DNS administration credentials on the host.
Read `gateway.tls_cert_file` and `gateway.tls_key_file` from the protected site
file for the **source** paths. The serving copies are
`/etc/open-habitat/gateway/tls.crt` and `tls.key`; do not edit those generated
copies or `gateway.json` directly.

1. Finish any incomplete host operation first. During a maintenance window,
   obtain a valid renewed PEM chain/key, check expiry/SANs and verify that their
   public keys match (for example compare `openssl x509 -pubkey -noout -in
   NEW_CHAIN` with `openssl pkey -pubout -in NEW_KEY`). Keep private-key bytes
   out of command arguments and logs.
2. Stage each new source file beside its configured path, owned by root with
   mode `0600`, no symlinks or hardlinks, under protected root-owned parents;
   atomically rename it over the old source. Replace both files before planning
   and retain a protected recoverable copy until verification succeeds. Keep
   the site declaration and runtime version/manifest digest unchanged.
   For example, after setting `cert` and `key` to the exact source paths
   declared by the site (not the generated copies), and `newcert`/`newkey`
   to protected renewal files:

   ```sh
   install -o root -g root -m 0600 "$newcert" "$cert.renewing"
   install -o root -g root -m 0600 "$newkey" "$key.renewing"
   mv -T "$cert.renewing" "$cert"
   mv -T "$key.renewing" "$key"
   ```

   Refuse preexisting `.renewing` paths/symlinks before staging. Keep backup
   copies root-only. These commands run as root in a maintenance window with
   no concurrent operator; never print the private key.
3. Use the installed product's ordinary `host apply --site
   /etc/open-habitat/site.json --dry-run --json`, inspect its plan and approve
   its **new** plan ID with `--output=jsonl`:

   ```sh
   "$oh" host apply --site /etc/open-habitat/site.json --dry-run --json
   "$oh" host apply --site /etc/open-habitat/site.json \
     --approved-plan <NEW_PLAN_ID> --output=jsonl
   ```

   Here `oh` is the authenticated product executable. Apply copies the source TLS files
   into the generated gateway directory with root:gateway-group `0640` under
   `0750`, then **restarts `open-habitat-gateway.service`** when configuration
   bytes change. There is no TLS hot reload or `systemctl reload` path. The
   restart interrupts browser connections; it does not replace personal homes
   or native credentials. Do not change source files again mid-operation; an
   interrupted apply continues only with its original protected inputs and
   original approval.
4. Require successful apply, `systemctl is-active open-habitat-gateway.service`
   and `host check --site /etc/open-habitat/site.json --json`. From outside,
   use CA-validating `curl --fail https://APP_HOST/healthz` (never `-k`) and
   inspect the presented certificate with `openssl s_client -connect
   APP_HOST:443 -servername APP_HOST -verify_hostname APP_HOST -verify_return_error`, checking the new
   serial/expiry/SANs. Verify editor hosts too. When an ingress proxy terminates
   TLS, rotate/verify that edge independently and check the origin hop's new
   certificate using its verified TLS server name and appropriate CA.

For apply, an exact successful repeat verifies postconditions and returns `no_change`
without another receipt or service restart. Before an operation starts, a
changed approved observation is `stale_plan`; obtain a fresh plan. After it
starts, changed protected inputs block continuation: a fresh approval cannot
supersede the incomplete operation. Restoring file bytes alone does not restore
reference identity. An interrupted apply is continued with the same protected
desired inputs and its original approval, and it reobserves the native
postconditions first; malformed or partial broker transactions and foreign
state stay closed until their cause is found.
[When a host operation stops](#when-a-host-operation-stops) says how a stopped
apply is finished and why its fence, journal and ledger are left as they are.
Release changes and native non-Ubuntu tool drift require a separately
qualified upgrade, not ordinary apply.

### Named-release upgrade

Administrators can see newer published Open Habitat releases in the bell
and in Settings › Server. The check compares the installed version with
published release metadata. It neither qualifies a successor for this site
nor installs it; follow the named-release procedure below.

The predecessor must have been installed by this operator version’s apply, which
records authenticated release/site/unit generation evidence. Earlier experimental
generations without it are not adopted or migrated; use this contract for the
first installation, before admitting pilot users.

Run [Download and verify a release](#download-and-verify-a-release) for the
approved successor tag and the site's existing profiles, using a fresh trusted
metadata handoff if downloading from a mirror. The block delivers the successor
manifest and archives to the same incoming release directory and extracts the
verified product into a private root-owned directory. Read its operator skill
and use the printed `operator_binary` path below. Set only
`site.release.version` and `site.release.manifest_sha256` to the printed
`version` and `manifest_sha256`;
converge admission, roles, profiles or quota changes separately before planning
the release transition.

When upgrading from a release without `file_offers.max_bytes`, new file offers
keep working at the 512 MiB default without a separate `host apply`.

The upgrade converges no administration. Administrators must already be
site.json's (`upgrade.predecessor` reports `predecessor_administrators_not_applied`
otherwise). The quota default is the gateway's current value: a default an
administrator changed in the browser after the last apply neither blocks the
upgrade nor is reset by it, and per-user limits are never touched. Site.json's
`storage.default_limit_bytes` still says what the next host apply sets, so
before that apply either write the browser value into site.json or accept that
apply returns the default to the declared one (existing accounts keep their
limits; only accounts created afterwards get the new default). A refused
predecessor names the failing observation in `upgrade.predecessor`'s reason
(`predecessor_admission_not_applied`, `predecessor_unit_policy_drift`,
`predecessor_runtime_packages_not_ready`, `predecessor_service_inactive`, and
so on); diagnose that observation on the running predecessor rather than
editing the successor's inputs.
The successor's manifest, pinned by its GitHub-stated digest in
`site.release.manifest_sha256`, must name this exact predecessor, its executable
digest, the compatibility protocol and every successor binary/web file. A
package checksum supplied by the package itself is not release authentication.

A product-only replacement still needs a new release manifest: the
transition authenticates the successor executable and web assets, not only the
runtime archives. Reuse unchanged runtime archive bytes and descriptors, but
issue a distinct release version/digest with the exact predecessor and successor
product inventory. Leaving `site.release` on the old runtime manifest cannot
install a new product. Publish the new manifest together with the product and
identify unchanged archive hashes in the handoff.

A maintainer's release operator cuts such a product-only release of this repository
from a commit whose clean gate passed. When runtime inputs changed since the
predecessor it refuses unless each changed profile is passed as a native
build output with `--rebuilt ARCH=DIR` for both architectures; those archives
then replace the profile's descriptor and are uploaded with the release. Its
parts also work alone.
`scripts/successor-descriptors.py --archive-release vPREDECESSOR` annotates
archives without a source tag and preserves an existing source tag, so
repeated cuts point directly to the original asset. A rebuilt profile uses its
new descriptor without `archive_release` and is uploaded with the new release.
Keep the complete local archive closure for writing and verifying the
manifest, even when those bytes will not be uploaded.
`python3 scripts/release-upload-plan.py --directory ASSETS --tag vVERSION
--json` then lists the exact assets to upload. A release consists of both
architectures' packages and manifests, `release-gate.json` and any new
archives; the planner checks each reused archive's immutable source with
authenticated `gh` and refuses mismatched or other files. Upload only its
`upload` paths, **not a directory glob**, and before publishing compare the
digest GitHub states for each draft asset with the verified local bytes.
Retain every referenced source release for as long as any supported successor
needs it: immutability of its bytes does not replace source availability.

```sh
/path/to/successor/bin/open-habitat host upgrade --site /etc/open-habitat/site.json --dry-run --json
/path/to/successor/bin/open-habitat host upgrade --site /etc/open-habitat/site.json \
  --approved-plan <upgrade-plan-id> --approve-maintenance --output=jsonl [--lead-time 2m | --immediate]
```

The first real invocation stages the complete immutable generation and preflights
its Ubuntu requirements with a read-only apt simulation, without changing selectors or installed packages. Its
`staged` result names `plan.owner_binary`. Invoke **that exact absolute binary**
with the same arguments/approval to enter maintenance. That binary owns the
upgrade until it completes, also for inspection and continuation: the
`current` selector may point at either generation while the upgrade is open.
Predecessor operation inspection reports the owning
generation and binary; an older journal parser must not rewrite unfamiliar
records. Upgrade journals use schema 2 and name their owner.

Runtime payloads are kept once per set of runtime archives, in
`/opt/open-habitat/payloads/<digest>/<profile>`, and each generation links its
`payloads` to the set its manifest names. When a release ships the same runtime
archives as one already installed, staging rereads those payloads and checks
every file against the new manifest instead of extracting them again; the
result's `runtime_payloads` says per profile whether it was `reused`,
`verified` or `published` and how long each part took. A release that changes
any runtime archive extracts the whole set once. The first upgrade from a
release whose generation still holds its own payloads extracts them once into
this store. A payload set is deleted only after no generation or selector
names it, so removing an unused old generation, as before, is what frees its
runtime space at the next upgrade. A store entry whose files no longer match
stops staging with `release_archive_invalid` and is never repaired in place.
If neither `/opt/open-habitat/core` nor a profile link points into it, remove
that entry directory and repeat the same command, which extracts it again; if
the running installation uses it, the installed runtime itself is damaged and
needs diagnosis before any upgrade.

The invocation that enters maintenance first announces it. After the successor
is staged and requalified, the owner publishes when the stop begins, by default
two minutes ahead (`--lead-time 10m` for up to 60 minutes; `--immediate` skips
the announcement in an emergency). Neither flag grants an approval. Each
person's browser shows a banner with the local time, and every running
conversation's agent is told what the stop will do to it: its Pi ends, what it
started from its own tools ends, `/tmp` is emptied, and only work under the
person's user manager keeps running. At the deadline the stop begins whatever
the agents are doing; a turn that finishes early does not bring it forward and
new work does not push it back. The JSONL stream reports the schedule as soon
as it is published (`phase: "announced"`), and the result's `announcement`
gives the UTC deadline, the schedule ID and how many conversations were told
(`reach`), separately from the upgrade's `outcome`. Interrupting the command
during the countdown withdraws the announcement and leaves the predecessor
serving; a new attempt announces a fresh full lead time. The first upgrade into
the release that brings this cannot announce, because its predecessor's
daemons do not read the schedule. A turn the stop cut is started again after
the restart with a message saying what was cut off, as after any graceful
restart of a person's daemon. The daemon being stopped records the cut, and
releases up to 0.1.24 end before they have done so: an upgrade from one of
them leaves a cut turn resting until its person writes to it.

A browser sends a message or a queued message as a keepalive request so one
already on its way reaches the daemon when the tab closes; browsers bound all
in-flight keepalive request bodies together to 64 KiB, so a message whose
serialized request is above 60 KiB (leaving room for a Stop request) is an
ordinary request and can be lost if the tab closes while it is in flight. Stop
pressed while a message is still being written waits for that write and then
clears the queue and stops the turn.

Messages people have sent and that still wait, in an agent's queue or for an
agent that is starting, are kept over the stop and follow the continued turn in
their order, each once, about a minute after the successor's daemon starts. The
daemon keeps their text in the person's own home (`~/pi-owners/<id>.unsent`,
mode 0600) only until the conversation's history has it, or until the person
sends or removes text a Stop or queue restore gave back to the field. Like
other undelivered messages, such a record pins its conversation record until
sent or removed or the conversation is closed, and marks the conversation as
not delivered in the rail. After a crash or a reboot without a graceful stop,
or when history cannot prove what the agent got, nothing is sent: the message
stands in its conversation as not delivered, with a button to send it, and the
conversation is raised to the person. A shell command typed with `!` is never
run again by a restart. The daemon being stopped
does the keeping, so an upgrade **from** 0.1.25 or earlier still loses messages
that wait in an agent's queue. Before that one upgrade, ask people to let queued
messages go through or to copy them; a turn it cut then says in the
conversation that a queued message may be missing.

Do not wait for agents to go quiet before
upgrading, and let the operator's tooling wait for the command's terminal
result instead; a published release is not permission to restart an
installation.

A person's removal and an upgrade never overlap. While a removal is under
way (its data stage has begun; `admin access list --state removing` shows
it removing), the preview reports `upgrade.removal` as
`removal_in_progress` and is not approvable, and a removal the broker starts
during the countdown stops the run at the deadline with
`upgrade_removal_in_progress`, before anything closes. No approval overrides
either; upgrade with a fresh plan after the removal completes, or resolve
the hold that keeps it from completing. A removal that is only scheduled,
still before its due time, does not block: it waits for the upgrade instead,
as the person-removal section below describes.

Schedule the maintenance window explicitly. Add `--approve-interruption` only
when interruption of daemon work is approved; the preview's `work` lists each
live daemon with what stopping it would cut. `active_turns` counts the work a
quiet window waits for: conversations with a turn, a question, a command the
person ran, Habitat's own work (settled history renames, recaps, publishing a finished turn) or
an unreadable state, and handle-less jobs such as naming a history, a clone or a publish's push.
`background_processes` counts processes Pi started that keep running, such as
a preview server; they would hold every window, so they are not waited for,
and the plan's `upgrade.background_processes` action says that they stop.
`active_work` names each conversation and job. `work_census` says what the
counts rest on: `daemon` when the predecessor offers its work census,
`list_only` when an older predecessor offers only its conversation list,
which sees turns but not commands, Habitat's work or background processes,
and `unavailable` when neither could be read (`turns_observable` is then
false). A live daemon is conservatively unobservable
work: an idle census cannot exclude a previously admitted in-flight request.
Without that approval the operator refuses rather than assuming drain. The old `maintenance enter`
marker is unrelated. Root's upgrade fence denies new native agent mutations;
HTTP entry and product socket activation close independently. Unpublished
`.next` deny markers also close entry; they grant no startup permission, even
with a live lease. Opening/completion refuses an unresolved publication instead
of deleting it or claiming readiness.

The upgrade stops only the product's system units. Native SSH/tmux sessions and everything in a
person's user manager (the browser shell, the editor, Taskfleet runs, timers)
keep running on the generation they started with; the preview lists those units
under `user_units_left_running`. Browser Pi conversations are daemon children
and are cut. A later command through `current`, the profile links or `PATH`
runs the new generation; a security fix that must reach a long-running user
process needs that process restarted deliberately.

#### Continuing a stopped upgrade

Where the upgrade stopped decides what state the host is in. `host operation
show <id> --json`, run with the owner binary, gives the phase; the operation's
`owner_generation` names that binary as
`/opt/open-habitat/generations/<owner_generation>/open-habitat`.

- A `staged` result, a refusal before the journal has an operation, and an
  interruption during the countdown switched and stopped nothing: the
  predecessor serves and a fresh preview is as good as the first.
- An operation at `started` has closed nothing either, and the predecessor
  still serves. It is in the journal, though, so it continues only with its
  own plan and unchanged inputs, and announces a fresh full lead time.
- From `quiescing` onwards HTTP and native entry are closed and stay closed
  through any failure, and nobody can work until the operation completes.
- A completed operation with a `server_browser` warning has reopened entries
  and the successor is serving. Use the result's repair command if you need
  [the server browser or `read_page`](#reading-web-pages).

A stopped upgrade is continued by running the same command again: the exact
`plan.owner_binary`, the same `--approved-plan` and the same approvals, with
the site declaration, its secret and certificate files and the delivered
release untouched since the plan. The operation is bound to the declaration's
content, to the product executable and to each secret and certificate file as
a file (its inode, size and timestamps), so a secret or certificate that
delivery tooling rewrites with the same content no longer matches; keep such
tooling quiet until the upgrade completes.

```sh
/opt/open-habitat/generations/<owner_generation>/open-habitat host upgrade \
  --site /etc/open-habitat/site.json --approved-plan <ORIGINAL_UPGRADE_PLAN_ID> \
  --approve-maintenance [--approve-interruption] --output=jsonl
```

It takes up the same operation ID and its proof, without a second countdown
once the stop has begun, and ends with `upgraded` on a completed operation at
a higher sequence; one more repeat verifies the result and returns
`no_change`. Until structural acceptance is recorded, the continuation runs
the steps again from `quiescing`, each against the state it finds, so a
refusal first met at `verifying` can come back at an earlier phase: the cause
is the same, and the phase is not what identifies it. If structural
acceptance was already recorded, it
finishes reopening without quiescing again: it revalidates the installed
successor and starts missing product consumers without stopping healthy user
work or replaying old administrator and quota values.

Before repeating, deal with whatever stopped it. A native failure (exit 2: a
unit that did not start, a listener that did not answer, a package step) is
found in the terminal event, `journalctl` and `systemctl status`, and
repairing that condition on the host is ordinary upgrade work. What the
operation recorded about itself is different: its journal, fence markers,
selectors and proof are how the owner knows what it has done and what the
host looked like before, so changing them does not move the upgrade forward;
it removes what the remaining steps check against. A new plan cannot replace
an unfinished upgrade, another release's binary cannot adopt it (the plan
binds the product executable, and an owner reads only a proof it wrote), and
there is no downgrade or binary rollback. The cold-start gate has the same
shape: listener probes behind the fence are allowed only while a live upgrade
holds both the operation lock and its own kernel lease, so no other host
command can open a host whose upgrade writer died.

Do not start an older Habitat against a home with workspace sign-in assignments.
This release withholds the `workspace-subscriptions` experiment. An assigned
workspace keeps its separate sign-in and cannot send messages. To resume on
the personal sign-in, archive open conversations and stop other managed work
in that workspace, then choose **Personal sign-in** for it under **Settings ›
AI › Subscriptions**. Start a new conversation: the old history remains readable
and never continues on the personal sign-in. There is no recovery control for
people with no assigned workspace.

Before reopening, the owner requires component executables adopted, Node and
Pi starting under real mapped UIDs, both peer-authenticated listeners, and
broker and gateway state preserved. A journal phase alone is intent, not
readiness. The gateway, session and administration hashes are preservation
evidence only while entry is closed; they are not snapshots to enforce once
ordinary use resumes. Protocol 1 qualifies policy-content changes within the
fixed policy path set; adding or removing policy paths needs a separately
qualified compatibility protocol.

`recovery_required` from an upgrade means the owner will not continue on its
own from what it found. The terminal result names the cause in
`recovery.reason` (in the stream's terminal event `data`, and in
`error.result.data` otherwise), and while the operation can still take it
the operation record keeps it as `recovery_reason` and `recovery_record`
until the next phase advance clears them. Read that record with the owner
binary's `host operation show`: a predecessor binary older than these fields
cannot read a record that carries them and reports only `recovery_required`. None of the
reasons is a route past its check:

- `plan_mismatch`: the journal holds another plan ID or an operation that is
  not a running upgrade. Use the original plan.
- `inputs_changed`: the site inputs differ from those the operation recorded.
  Return to the original inputs.
- `publication_split`: a journal, proof or acceptance publication was cut in
  half or is malformed (a `.next` file beside the published name in
  `/var/lib/open-habitat/host`, a receipt that does not match, or a fence
  stage file), or its stage file could not be created at all (a full or
  read-only filesystem leaves no `.next` behind). It is never guessed
  forward; read both copies before deciding anything.
- `proof_unreadable`: the proof is missing after `quiescing`, unreadable, or
  written by another release's owner: run the owner that wrote it.
- `preservation_mismatch` and `preservation_unreadable`: the broker or
  gateway state is not what the proof recorded, or could not be read to
  compare, as described next. `recovery.record` names the record, never its
  contents: `broker.configuration`, `broker.admission`, `broker.ledger_head`,
  `broker.ledger`, `broker.binding:<subject>`, `gateway.sessions` or
  `gateway.administration` (just `broker` when it cannot be narrowed).
- `acceptance_incomplete`: after the last step the acceptance record is
  missing or a fence marker is still present, so completion is not claimed.
- `selector_unexpected`: a selector under `/opt/open-habitat` names neither
  the predecessor nor the successor.
- `admission_unpublished`: resuming after acceptance, the broker's published
  admission is not the one the site declares.
- `lease_unavailable`: another process holds the live upgrade lease.
- `unclassified`: a refusal from code the upgrade shares with apply that it
  did not name: a staged publication outside the upgrade's own records (look
  for a `.next` file beside a policy, selector or journal name) or a stage
  file that could not be created.

Broker preservation is what shows that nobody's account changed hands while
the host was closed. Once the broker has stopped, the proof
(`/var/lib/open-habitat/host/<operation>-upgrade-proof.json`) commits to its
state: one digest over its configuration and admission byte for byte and over
the ledger (every binding's subject, UID, account name and any recorded
companion) and its head, with the list of people who had no companion. Its
`users` list does name each person's account, UID and whether they were
admitted, as the owner saw them at the stop. For the rest it is a commitment
and not a copy, so it can confirm a broker state but cannot show what that
state was. After the successor broker starts, the owner compares again and
accepts exactly the differences the successor declares for its own first
start. There is one: a successor broker records a secrets companion
(`companion_uid`) for an admitted person who had none, advancing the ledger
and head generation by one per person. That is the release doing what it
says, and the upgrade passes through it. A companion that changes, a person
added, removed or renumbered, a changed admission or any other difference
stops the upgrade with `recovery_required` and entry closed, and repeating
the command stops the same way for as long as the difference is there.

When the same owner and plan return the same refusal every time, find the
difference itself. `recovery.record` says which record moved (a changed
`broker.admission` beside the ledger head is what an admission or removal
change leaves); the proof's digests cannot show how, so read the broker's
state under `/var/lib/open-habitat/broker` against the proof's `users` and
independent evidence of what it was before the stop (a backup, the operator's own readback of people and bindings
taken before the upgrade, and people's accounts and homes on the host, which
an upgrade leaves alone), and find what made it. There are two kinds, and they call for opposite things.

A change that came from outside the release (a restored ledger, a hand edit,
another tool creating accounts, delivery tooling) is what the check exists to
catch. Stop its source, undo or explain it, and take the finding to the
administrator before anything reopens.

A change the release's own code makes at its first start, which its own owner
then does not accept, is a defect in the release. No supported command
finishes that operation, and a corrected release cannot take it over, so
waiting does not reopen the host: everyone stays locked out until someone
acts. Report it (a public issue with synthetic details, or private
vulnerability reporting if it exposes anything), and tell the administrator
at once that the host is closed, why, and that reopening it means a repair
outside the supported commands. Whether to make that repair is the
administrator's decision, because it sets aside a check that exists to protect
their people; it is not the agent's to take silently, and not one to settle by
leaving the host closed.

The repair stands on doing by hand the comparison the owner could not:

- every person's subject, UID, account name, home and admission are shown to
  be what they were before the stop, from that independent evidence, the
  ledger and the accounts themselves;
- each remaining difference is traced to the release's own source at its tag,
  so that nothing is left that the release does not account for. The proof
  gives the strongest form of this: when undoing exactly the traced change in
  a copy of the broker state, and computing the digest as that release's
  source computes it, reproduces the proof's digest, nothing else moved;
- `/var/lib/open-habitat/host` and the broker state are copied aside,
  unchanged, before anything is touched.

Then correct only the record that the verified state contradicts, and let the
owner binary finish the same operation with its original plan and approvals,
so that its structural and listener checks still run. The broker ledger is
never the record that gives way: it is what ties each person to their UID,
and an edited or older ledger is how one person's UID, and with it their
home, reaches someone else. If any difference stays unexplained, the check is
doing its job and the host stays closed with the administrator informed. A
proof rewritten without that comparison proves nothing afterwards.

v0.1.11's own upgrade owner compares the broker byte for byte and accepts no
migration, so an upgrade into v0.1.11 from a release without companions stops
at `verifying` in exactly this way. An installation that has not started that
upgrade goes to a later successor that carries the declared migration and
names the installed release as its predecessor; one already closed by it is
the release-defect case above.

Do not start the published v0.1.20 → v0.1.21 upgrade with the `browser`
profile selected. Its v0.1.21 owner requires a predecessor browser runtime
that v0.1.20 does not ship. An installation still serving v0.1.20 needs a
corrected successor that explicitly names v0.1.20; one already stopped by
v0.1.21 needs the release-defect procedure above. A successor that names
v0.1.21 is not an alternate owner for that stop.

If preview reports `upgrade.selector.browser` with
`historical_runtime_unverified`, keep the historical link and its generation
metadata for diagnosis. Check whether the installed generation and the exact
payload it names are still present and can be verified. Do not remove the
link just to get approval or fabricate a missing `browser/runtime` directory.

Keep public ingress closed until you verify certificate validation, an admitted
GitHub browser callback, first-login quota and native Pi authorization. VM
production-daemon startup under two UIDs is not provider entitlement or browser
sign-in acceptance. After a reboot, require the real storage/proc gates, broker,
gateway and admitted per-user listeners healthy before reopening ingress.

### Build and verify runtime archives (development releases)

On a trusted Linux build host with Go and rootless Podman, build the core and
integrations archives every release carries, and write one manifest for
them. The scripts build their own multi-architecture builder image
(`runtime/builder/Containerfile`). Each build targets one architecture
(`--target linux-amd64|linux-arm64`, default the build host's); core and
integrations run npm on the locked Node, so they build on a host of the target
architecture, while the other profiles only fetch and inventory pinned files and
build for either target anywhere. Every archive in one release is built for the
same target, and `manifest --platform` names it; it refuses Ubuntu requirements
or `runtime/bin` executables of another architecture.

```sh
export TMPDIR=/var/tmp
CGO_ENABLED=0 go build -o /var/tmp/runtime-release ./cmd/runtime-release
./scripts/build-core-runtime.sh /var/tmp/new-core-release
./scripts/build-profile-runtime.sh integrations /var/tmp/new-integrations-profile
cp /var/tmp/new-integrations-profile/integrations.tar.gz /var/tmp/new-core-release/
python3 - <<'PY_ARTIFACTS'
import json
from pathlib import Path
out = Path('/var/tmp/new-core-release')
artifacts = [json.loads((out / 'artifact.json').read_text()),
             json.loads(Path('/var/tmp/new-integrations-profile/artifact.json').read_text())]
(out / 'artifacts.json').write_text(json.dumps(artifacts))
PY_ARTIFACTS
/var/tmp/runtime-release manifest --directory /var/tmp/new-core-release \
  --artifacts-file /var/tmp/new-core-release/artifacts.json --version 0.0.0-runtime-test \
  --platform ubuntu-24.04-amd64 --commit "$(git rev-parse HEAD)"
```

It verifies the complete closure, writes `release.json` and reports its exact
SHA-256. Transfer only `core.tar.gz`, `integrations.tar.gz` and `release.json`
from that directory to the recipient. Build scratch and `artifact.json` are not
installation inputs. The checked-in npm/non-Ubuntu artifact locks are exact build inputs; Ubuntu
requirements declare direct packages and qualified **minimum** versions. Manifest schema version 2's
`packages[].version` field means minimum version, with Debian version
ordering, not an exact pin. Ubuntu dependencies come from the customer's apt;
ensure its package indexes are current (`apt-get update`) before planning.
The operator never updates indexes implicitly. A missing/older requirement is
shown in plan as `ubuntu.package.<name>` and simulated against the host candidate;
apply repeats the solve inside the journaled staging/activation phase. Apt runs
non-interactively, cannot remove or downgrade packages or change held packages,
and must meet the minimum on post-install readback. An unavailable/too-old
candidate refuses with `ubuntu_package_requirement_unsatisfied`; refresh the
customer repositories or resolve pins/holds. Before an operation starts, obtain a
fresh plan; continue an incomplete operation with its original approval. Newer installed
Ubuntu packages satisfy the requirement and do not block check/apply/upgrade.
The optional server-browser download is separate from the release manifest:
Google Chrome from Google APT, and `fonts-noto-cjk`, `fonts-noto-core` (with
`fonts-noto-mono`) and `fonts-noto-color-emoji` from Ubuntu APT. See
[the browser installation details](#reading-web-pages).

### Troubleshooting host apt failures

`runtime_package_install_failed` and `runtime_package_solve_failed` include an
operator-only stderr excerpt (at most 2048 bytes) with an `apt` cause class.
The incomplete operation receipt's `apt_failure` preserves the same diagnostic
for `host operation show`; normal phase advancement clears it. Credentials, URL
userinfo, queries and fragments are redacted; URLs retain the mirror and a
package archive basename, not arbitrary repository paths. Very long output keeps
only its tail; an unknown class or missing detail is not evidence of a cause.
Consult local apt/dpkg logs if the excerpt is insufficient.

- `mirror_index_mismatch`: a mirror 404, hash mismatch or unexpected size usually
  means stale indexes or an out-of-sync mirror. Run `sudo apt-get update` on the
  customer host and check that Ubuntu release, updates and security sources are
  consistent. If necessary select a synchronized mirror; do not disable signature
  or hash checks or pin an obsolete package version to bypass the failure.
- `unmet_dependencies`: inspect apt's named dependency and the configured suites,
  repository components, pins and candidates. Make those sources consistent.
- `held_or_broken_packages`: inspect `apt-mark showhold` and `dpkg --audit`.
  Resolve the customer's held/broken or interrupted transaction deliberately;
  the operator does not remove holds or run a repair transaction automatically.
- `dpkg_lock`: let the owning apt/dpkg or unattended-upgrades process finish.
  Do not delete lock files or kill a package writer to force progress.

These classes are diagnostic hints, not permission to retry automatically.
Before installation starts, refresh the plan and approval after changing apt
state. For an incomplete operation, retain its original approval and inspect
its phase, native dpkg state and entry closure before deliberate continuation.
No index update, repair, removal, downgrade or hold change is implicit.

Only non-Ubuntu archive verification and staging are offline. The manifest
retains complete component/file digests and upstream licence records for those
archives, including Node third-party notices and npm package notices/licences.
These records do not grant
rights beyond upstream terms; in particular the Claude SDK/bridge dependencies
retain their supplied terms, not a blanket MIT licence for the bundle.

Optional archives use the same trust boundary and link-free format. Build a
selected, release-qualified profile from its checked-in lock the same way
(for example `./scripts/build-profile-runtime.sh editor NEW_OUTPUT`), copy its
archive beside the others and add its `artifact.json` to the same descriptor
array before writing the manifest, in a fresh directory.

Transfer every archive named by the manifest, not just `core.tar.gz`.
The helper writes, verifies and stages **all** manifest profiles; it cannot
silently call core-only verification a complete profile verification. Every
profile needs a complete file/component/licence inventory. Npm components require their corresponding complete native locks even in optional
archives; Ubuntu debs are never shipped. The uv archive also carries the exact release source and every crate
in that source's Cargo.lock, with retained notices and declarations; keep those
sources with the archive when redistributing. Editor executable aliases use its
bundled Node and real target paths, not the recipient's ambient Node.

A buildable lock alone is not a qualified or advertised capability. Exclude a
profile from the delivered manifest when its licence/redistribution closure or
mapped-user workflow remains unverified; report a typed reason with the release
evidence. Never copy personal skills, provider configuration or credentials.
Profile selection and install/activation still belong to the host executor;
this helper does not write runtime selectors or provider/editor configuration.

Non-Ubuntu locks need a compatible Ubuntu platform. Ubuntu owns all of its
packages and their security updates, including git, gh, tmux and profile tools.
Qualify the direct requirements in a disposable current Ubuntu 24.04 container
with `bash scripts/test-ubuntu-requirements.sh`; this is a real apt transaction,
not mapped-user workflow or live installation acceptance.

For copyleft redistribution, provide corresponding source or a compliant offer
as the applicable licences require. A retained copyright inventory alone is not
that offer. The uv profile carries its locked source graph; Ubuntu source
provision and any provider entitlement remain release/operator obligations,
not a blanket licence grant from a development release.

Before installing, the runtime release can be checked unprivileged with the
`bin/runtime-release` of a product package whose own bytes matched GitHub's
stated digest. Take the version and the manifest digest from the GitHub
release, never from a checksum file beside the download:

```sh
gh api repos/Open-Habitat/open-habitat/releases/tags/<tag> \
  --jq '.assets[] | select(.name == "release-linux-<arch>.json") | .digest'
/path/to/product/bin/runtime-release verify \
  --directory /srv/incoming/runtime \
  --version <exact-runtime-version> \
  --manifest-sha256 <64-hex digest after "sha256:">
```

It always emits JSON (`--json` is optional; older binaries reject that flag).
The directory must contain
`release.json` and **every** archive named by the manifest. The version is the
**runtime** version, which may differ from the product version when a newer
product reuses unchanged runtime bytes. `runtime-release contract show --json`
reports the running verifier's `data.verification_contract` without reading or
verifying a release. Successful `verify` output reports that same identifier,
plus `data.manifest_verification_contract` (empty for older manifests) and
`data.manifest_sha256`. The manifest writer binds `verification_contract` into
`release.json`, so changing it changes the independently approved digest.
These identifiers describe checks, not binary authenticity or installation
readiness. Trust the verifier through the existing release-delivery process;
an absent, unfamiliar or differing contract must not authorize reuse of an old
verification result. The product always verifies fully, regardless of the field.
Exit 0 with `data.status=verified`
means the manifest hashes to the given digest and the complete archive closure
matches it; it is not installed-host qualification.

For private staging, root may use `runtime-release stage` with the same inputs
and `--stage-parent <existing-root-owned-0700-directory>`. The caller must
establish trusted parent ancestry; this build tool is not an installation
executor. It verifies the pinned target, complete inventory, file bytes,
licence references and npm locks before extracting into a new private child;
it never activates that child, starts a service or installs/downgrades a package.
No installation readiness follows from staging alone. Newer Ubuntu security
updates satisfy the declared minimums; never downgrade or hold packages to match
an old build. The customer's apt owns all Ubuntu dependency closure and updates.

For a manually installed product **not managed by host apply**, root can publish
and select just the core runtime without changing the product or its services:

```sh
sudo /path/to/product/bin/runtime-release install \
  --directory /path/to/test-release/runtime \
  --version <exact-runtime-version> \
  --manifest-sha256 <independently-approved-64-hex-digest> \
  --select core
```

A test release built with `--runtime-cache` supplies this `runtime/` closure.
Use its runtime manifest version, not the product version. The command always
emits JSON (`data.status=installed` on success). It requires root, a trusted
root-owned `/var/lib/open-habitat` parent for the shared host operation lock,
and already-installed runtime package minimums; it does not run apt. It refuses
host installation/operation journals and a host-managed `current` generation:
use host upgrade there. A manually maintained product `current` is left alone.
Only `--select core` is supported; optional-profile activation remains host
apply's responsibility.

A core payload not yet installed is authenticated, preflighted and extracted
into the content store `<prefix>/payloads/<digest>/core`, keyed by the archive
digest; one already there, from any release naming the same archive, is reread
and checked file by file against this manifest instead. The release's generation
`<prefix>/generations/runtime-<manifest-digest>` links to it. The command uses
the host's publication and Pi-selector writer, points `core` and
`pi-runtime.json` at the payload, and leaves site settings, product binaries,
units and running processes alone. An existing core alias must point into this
prefix's payload store or generation payload layout; foreign layouts are
refused rather than adopted. Invalid archives leave selection unchanged; an
ordinary selector write failure rolls back the core alias. After an
interruption, repeat the same command. A retry rechecks the published file
bytes, rather than trusting the directory's existence. Old generations are
retained for running processes; operators must remove them only when unused,
and a payload no remaining generation names is deleted by the next install.
This operation does not establish full host readiness or install browser sandbox
policy. `--prefix <absolute-path>` selects a different trusted runtime prefix for
disposable qualification; the installed daemon still reads the standard path.

Use `bash scripts/test-ubuntu-requirements.sh` to qualify the apt adapter in a
disposable Ubuntu container. It does not prove multi-user daemon startup,
provider consent, customer projects, quota preparation or live activation.
The older networkless runtime VM recipes expect the previous archived-deb
format; they are not schema-2 qualification. Initial installation must pass the
new product's host plan/apply checks and the customer's real acceptance.

### Headless QA browser assets

The optional `browser` profile carries Python Playwright's qualification
wheelhouse and its matching Chromium headless shell. When selecting it, also
select its authenticated Python/uv/native-build dependency profiles, and
retain the wheelhouse separately from customer dependencies. Set
`PLAYWRIGHT_BROWSERS_PATH=/opt/open-habitat/profiles/browser/browsers` for QA
processes. Project-local Playwright must match the archive's locked version;
use the project's frozen uv lock, not a global Playwright install. An ordinary
`uv run playwright install` without a browser argument also requests unavailable
browsers; do not silently download or advertise them. The selected headless shell
is used by `chromium.launch(headless=True)` with no explicit channel. Full Chrome,
headed Chromium, other Playwright versions, video/FFmpeg assets and GPU/media
parity are separate qualifications, not implied by a screenshot/click probe.
Retain the shell's complete `LICENSE.headless_shell` and wheel notices; source
provision obligations above still apply. This development build does not grant
Google Chrome redistribution rights. The `open-habitat-headless-shell`
AppArmor profile lets the QA shell start its sandbox on Ubuntu 24.04; it also
covers retained core payloads for existing turns and rollback. Browser
sandbox/security acceptance is not established by the default Playwright
headless workflow.

### Runtime and native session policy

The supported operator path above installs proc/logind/polkit policy and the
separate gateway secret and broker binding parents. Do not install the dynamic
gateway sysusers template alongside its generated numeric declaration. Never
hand-copy the broker's initial JSON examples into an occupied installation.
The gateway cannot read homes; mapped daemons cannot read gateway secrets.

The daemon validates the pinned Node/Pi tree selected by
`/opt/open-habitat/pi-runtime.json`. A daemon that refuses a startup check
logs `service_failed` with `reason` `server_failed` and a fixed `detail` word
naming the check; a selector naming a safe tree of another Pi or Node version
than the release pins logs `pi_runtime_version_unsupported`, and an unsafe or
unreadable tree `pi_runtime_untrusted`. Host apply and upgrade also publish
`/opt/open-habitat/site-origin.json`, the declared `gateway.origin` and whether
`views` is declared, world-readable so a person's agent can give them links to
this site and knows whether it can show views; daemons treat it as display
data only. Pi and gh authorization still belong to
each person's native stores. No install or login step downloads Pi or shares a
provider key. An unmet Ubuntu minimum or non-Ubuntu archive mismatch is a typed qualification failure, not
permission to downgrade a customer security update or install apt holds.

Every installation's core runtime also carries **Taskfleet 0.28.1**, the
**workmux 0.1.278** it creates worktrees with, Taskfleet's bundled Pi skills
and a `pi` launcher, in `/opt/open-habitat/core/agent-bin` and
`/opt/open-habitat/core/taskfleet/skills`. Install and upgrade bring them like
the rest of the core runtime; there is nothing to set up per person. Each
binary is the upstream release archive pinned by SHA-256, with its licence, the
Cargo.lock it was released from and every locked crate's licence record in the
closure. A person's agents and terminal find these commands last on their
`PATH`, so `taskfleet run create` works from any conversation and its Pi
workers run the release's own Node and Pi through the launcher; a Taskfleet or
Pi the person installed in `~/.local/bin` takes precedence. The same directory
holds `pbcopy` and `pbpaste` for commands run in a browser terminal: `pbcopy`
offers text to the browser's clipboard through the terminal's tmux (OSC 52)
and `pbpaste` prints tmux's newest paste buffer; neither reads the browser's
clipboard, and outside a terminal both fail at once. The skills reach
Pi through a shipped extension (`/opt/open-habitat/core/taskfleet/extension.mjs`)
that offers them after Pi's own discovery, so a skill of the same name the
person or the repository has wins. Nothing is written into a person's Pi
settings. Taskfleet runs its supervisors and tmux
server as transient units in the person's own user manager, which the broker's
lingering keeps available. `host check` names it as `runtime.taskfleet`:
`taskfleet_runtime_planned` before the release's generation is installed,
`taskfleet_runtime_installed` when the installed bytes are the pinned ones, and
`taskfleet_runtime_drift` when they are not. Git and tmux are Ubuntu
requirements of the core runtime.

Upgrading from Taskfleet 0.28.0 to 0.28.1 does not change the state schema
and needs no migration or supervisor drain. If upgrading from a version
before 0.28.0, drain older Taskfleet supervisors and their tmux servers
before switching to state schema 3. Taskfleet reads older run records, but
older supervisors must stop writing before the upgrade. `host upgrade`
preserves native workers; it does not enforce this drain. Across a state-schema
change, keep Taskfleet launches and resident resumes paused until the switch is
complete, and do not let an older binary write to the same state afterward.
Check `taskfleet version`
from a new Habitat terminal after upgrading. For the unpartitioned core,
Habitat does not replace a personal binary earlier on `PATH`. Use 0.28.0 or newer: 0.27.0 understands
the resolver but rejects structured refusals as resolver errors, and earlier
versions cannot run the resolver at all. Habitat logs a warning if it detects
an older binary. Reopen pre-upgrade terminal shells and restart pre-upgrade
conversation processes so new commands inherit the resolver. For native Claude
Code, keep gateway overrides in its native settings files so they apply
consistently outside Taskfleet too.

The Linux `upgrade.taskfleet_cutover` capability qualifies the staged
0.28.0/0.28.1 → 0.29.1 and 0.29.1 → 0.30.0 through 0.37.0 edges separately.
Finish isolated-4 in each populated home before taking the isolated-5 edge;
Taskfleet 0.37.0 cannot admit a populated unpartitioned home. The isolated-5 edge authenticates the
Taskfleet executable at `runtime/taskfleet/taskfleet` in each core closure,
not the shim at `runtime/agent-bin/taskfleet`. It leaves predecessor
supervisors running and does not move runs. Retain the schema-3 and schema-4
writers' original paths and bytes and every live launcher path, even when a
predecessor store appears quiet. Use the guarded Taskfleet command from new Habitat
conversations. The raw successor is an owner input, not a command to put on a
personal `PATH`: it can write to the legacy layout in an unqualified home.
Neither 0.29.0 nor rollback to a legacy-only runtime is a supported substitute.

In the upgrade result, `taskfleet_homes` reports each account as `activated`
or `pending`. Pending is not a host-upgrade failure: the guarded command
refuses in that home, while existing workers and unrelated accounts keep
working. Address the reported gate blocker and repeat the same approved
staged upgrade using its immutable owner path while that release is installed.
Repeating a staged upgrade also qualifies bindings added since the upgrade,
without stopping the host a second time. Do not remove Taskfleet's inhibit or
continuation records to fix an uncertain activation; reconcile under the
original staged gate. A genuinely empty Linux home initializes directly into
isolated schema 5 without an older binary. A provisioned isolated-4 home
requires the authenticated edge even if it contains no runs.

The 0.30.0 → 0.31.0, 0.31.0 → 0.32.0, 0.32.0 → 0.33.0, 0.32.0 → 0.34.0,
0.34.0 → 0.36.0, and 0.36.0 → 0.37.0 upgrades
authenticate both router executables without running a home migration or
changing either retained writer link. If the upgrade
plan reports `taskfleet_previous_admission_pending`, repeat the original
staged upgrade while its owner is still installed. Use its per-account
`taskfleet_homes` report to find and resolve the blocker. The router-only check
does not change admission state; it blocks the switch if it cannot prove the
old owner is no longer needed. Taskfleet 0.34.0 keeps isolated schema 5, but
older writers cannot operate checkout-bound manual Pi conversations; keep the
v2 writer available until those conversations end. Taskfleet 0.36.0 keeps
schema 5 and adds only optional run fields, so an older writer drops the
context observation without changing a run's lifecycle.

Browser conversations and the composer's `/` list load a workspace's own
project resources: skills in `.agents/skills` or `.pi/skills`, prompt
templates, `.pi/settings.json`, project MCP servers from `.pi/mcp.json` and
project extensions, including packages those settings name, which Pi installs
on first use. Pi guards these with its project trust, whose prompt RPC mode
cannot show; without a decision it skips them silently. The daemon therefore
starts Pi with its own one-run `--approve` when the working directory,
symlinks resolved, lies below the person's `~/src`, which includes Habitat's
and Taskfleet's worktrees in `~/src/<workspace>__worktrees`. Elsewhere Pi's
default stands. Trust does not limit what the agent's tools can do, and the
person's agent already runs code in these directories, so the prompt would
protect little here. Nothing is written to `~/.pi/agent/trust.json`; a
`false` the person saved there for the directory or its nearest ancestor is
honoured by leaving the flag out, as is a store the daemon cannot read, so
that Pi decides from its own read. The release's `pi` launcher
(`/opt/open-habitat/core/agent-bin/pi`), which runs Taskfleet's Pi workers and
`pi` in a Habitat terminal, applies the same rule to its working directory and
the store Pi reads (`$PI_CODING_AGENT_DIR/trust.json` when that is set). It
honors an explicit trust choice (`--approve`, `--no-approve` and their short
forms). Once started, Pi applies a run's `--approve` to every directory it
switches to. A person's own `pi` earlier on `PATH` is not affected by the launcher.

New personal conversations and terminal shells in managed workspaces pass
`TASKFLEET_PI_TRUST_DEFAULT=approve` to commands they start. Taskfleet records
it for an unattended Pi worker, and only uses it when the run's source has no
saved decision. Saved denials and invalid or unreadable stores still prevent
approval; a worker profile's explicit Pi trust flag still takes precedence.
Taskfleet rechecks on fresh launches and resident rounds without editing the
store. The environment is inherited, not a path restriction: when starting an
unattended Pi worker for an external or unknown checkout from one of these
sessions, use `--pi-trust-default no-approve` to override the inherited
default. Taskfleet does not pass the environment default on to its workers.
Existing shell processes, editor terminals and SSH shells do not get this
setting from Habitat. An existing resident keeps the default recorded at
creation, if any; updating the runtime does not add one.

Agents search the web through the AI provider the person already uses, with
no search key or service to set up. A shipped extension
(`/opt/open-habitat/core/web-search/extension.mjs`), loaded by the launcher and
browser conversations like the skills extension, adds the provider's own
search tool to each request: OpenAI's for the ChatGPT subscription and OpenAI
keys, Anthropic's search and fetch for Anthropic keys. On the Claude
subscription the core runtime's Claude bridge lets Claude Code run its own
WebSearch and WebFetch. Searches count against the person's plan or are billed
to their key as the provider prices them, and the queries go to that provider.
Where an organisation has turned web search off for its API key, the first
request of a conversation fails with the provider's error and the conversation
continues without search. Other providers get no search this way.

#### Web search key and iron-proxy

A person, or the administrator for everyone, can give agents a Brave Search
key in Settings, for models that have no web search of their own (above).
Where the installation runs its iron-proxy, an agent in ordinary work uses
that key without seeing it (ADR 0044). This is a sensible best effort, not a
defence against an agent that sets out to dig the key out.

The service is `open-habitat-iron.service`. `host apply` and `host upgrade`
install it and enable it so that it starts with the gateway and follows the
gateway through stop and restart; an upgrade therefore restarts it on the new
release. It runs `open-habitat iron exec` as its own account,
`open-habitat-iron`, in its own state directory (`/var/lib/open-habitat-iron/`,
mode 02770, group `open-habitat-iron`), with the pinned `iron-proxy` from the
current generation. The gateway is a member of that group, which is how it
files keys, tokens and its copies of the site key records there and reads
iron's management token; iron's account is in no group of the gateway's, can
read nothing of the gateway's state or sockets and is not allowed `AF_UNIX`.
`sysusers.d/open-habitat.conf` declares the account and the membership;
`host apply` and `host upgrade` create them and, on a server where iron ran as
the gateway's account, stop the gateway and iron, move
`/var/lib/open-habitat-gateway/iron/` to the new directory and copy the site key
records beside it (refusing links, files of other owners and second names for a
file) before the gateway and iron start again. A
deployment that installs the units itself does the same: create the account and
group `open-habitat-iron`, add `open-habitat-gateway` to the group, stop the
gateway and iron,
`mv /var/lib/open-habitat-gateway/iron /var/lib/open-habitat-iron`, copy
`site-search-key.json` and `site-ai-key.json` (when present) from the gateway's
state into it, `chown -R open-habitat-iron:open-habitat-iron` it with mode
0660 for files and 02770 for directories, then restart the gateway. Nothing has to be
configured. On first start it makes its own CA (valid ten years), a
management token and its listen addresses, and renews the addresses at every
start. Its tunnel and management listeners are on loopback only; iron's other
listeners are bound to loopback ports nobody is told about.

Daily limits of site API keys are enforced by the same service and need no
configuration. `iron exec` answers iron on a further loopback port, with a
certificate made at each start, and keeps the daily counts in
`site-api-usage.db` in the state directory, private to iron's account, for
30 days besides today. The gateway files the limits in `site-api-limits.json`
and reads the totals from `site-api-usage.json`. A day is the server's
calendar day in the service's time zone. If the counts cannot be opened or
written, calls with a site API key are refused (HTTP 503 with
`X-Open-Habitat-Refusal: site-api-unavailable`) and the service says so in
its journal at start; model, search and Slack calls are not affected. Iron's
own log lines pass through `iron exec` to the journal unchanged.

From those log lines `iron exec` also counts, per key and day, the calls a
service answered 401 or 403 to a site API key, and keeps the current unbroken
run of such answers; both are in the same database and projection, as totals
with nothing of a request. When such a run has lasted, the gateway sends the
key's own test request (the saved test path on the key's first host, from the
gateway, as when an administrator tests a key) and tells administrators that
the key has stopped working only if that is refused too. The test is repeated
at most every 15 minutes while the run goes on and only while an
administrator has Open Habitat open. A gateway restart forgets the finding
until the next such test.

It publishes two public files in `/run/open-habitat-iron/` (world-readable,
removed when the service stops): `proxy`, its tunnel address, and `ca.crt`,
its CA certificate. The search extension's loader reads them and sends its one
request, to `api.search.brave.com`, through iron, trusting that CA for that
request only. No `HTTPS_PROXY`, CA setting or key is placed in anyone's
environment, so the agent's other tools are unaffected.

Saving a key in Settings makes the gateway have the person's own daemon try it
with one search, file it in iron's state directory (`keys/own-<name>`, or for
the administrator's key a copy of the gateway's `site-search-key.json`, made at
every reload), and ask iron to reload. The person's daemon is given a random proxy
token, which it writes where the extension reads its key
(`~/.config/web-search/key.json`, with the key's last four characters for
Settings). Iron replaces that token with the key only on requests over TLS to
`api.search.brave.com`; the token means nothing to the provider or anywhere
else, and another person's token does not reach this person's key. Removing a
key removes the token and the file; removing the administrator's key ends
searching with it for everyone who relied on it, since each of them holds a
token and no copy. Nothing reads a key back. A restart of the gateway or of
iron needs no step; iron starts from what is on disk.

**An installation where no iron has ever run** keeps working as before: a key
saved in Settings is tried and written into the person's own
`~/.config/web-search/key.json` by their daemon, and the shared key is given
to each person as a copy. That is the state of an upgraded host until
`open-habitat-iron.service` has started once (`systemctl status
open-habitat-iron.service`). A key already in a person's file keeps working
after the iron service starts: it is not a token, so iron passes it on
unchanged. It moves behind iron when the person saves it again; the shared
key moves when an administrator saves it again, which gives everyone who had a
copy a token. Settings describes the behaviour with iron; until iron runs,
agents on the installation can still read the key in their home.

Once iron has run on the installation, a key is never saved without it: while
the service is stopped, failed or restarting, saving a key (a person's or the
administrator's) answers that search is unavailable, and a person who signs in
for the first time in that moment gets the shared key at the next save. Saving
the key as before would put it in the person's home, which is what iron is
for. The directory `/var/lib/open-habitat-iron/` is what says iron has
run here; removing it (below) returns the installation to the first case.

If searching fails with the provider's refusal after an upgrade or restart,
check the service and its log (`journalctl -u open-habitat-iron`); the
tunnel's loopback port changes at each start and the extension reads it again
for every search. Iron's log names the key file used for a swap, never a key
or a token. To resume from nothing, stop the service and delete
`/var/lib/open-habitat-iron/`; every key must then be saved again.
A deployment that installs its units itself installs
`open-habitat-iron.service` from the release and enables it.

#### Model-provider API keys and iron-proxy

The same service keeps the API keys of the model providers Settings › AI
offers (OpenAI, Anthropic, DeepSeek and Google) away from agents in ordinary
work (ADR 0044). ChatGPT, Claude and Google AI Ultra sign-ins and every other
OAuth credential are not API keys and stay as they are.

A key saved in Settings goes through the gateway, which files it in iron's
state directory (`keys/own-<provider>-<id>`, or for the administrator's site
AI key the gateway's own `site-ai-key.json`, which iron reads in place), asks
iron to reload, and has the person's daemon write the person's proxy token as
Pi's key for that provider (`~/.pi/agent/auth.json`, with the key's last four
characters and where it came from). Pi's requests carry the token. A shipped
Pi extension (`/opt/open-habitat/core/model-keys/extension.mjs`, loaded by
browser conversations, the `pi` launcher Taskfleet workers use and the
daemon's title and icon helpers) sends exactly the requests that carry a token
to a provider's own host through iron's tunnel, and iron swaps the token for
that person's key (OpenAI and DeepSeek: inside `Authorization: Bearer`;
Anthropic: `X-Api-Key`; Google: `X-Goog-Api-Key`), only over TLS and only on
that provider's host. Requests that carry no token, such as a subscription
sign-in or a key kept the old way, are not touched, and nothing is placed in
anyone's environment. A person's own Pi of their own installation reads the
same `auth.json` but does not load the extension, so it cannot use a key kept
behind iron.

The site AI key works the same way: every person who is given it holds their
own token, and iron reads the one key in `site-ai-key.json`. Setting a new
site key needs no rotation of copies, deleting it ends its use for everyone
at once (their conversations then say that the provider did not accept the
key, until the person saves a key of their own), and a person who joined
before iron and still holds a real copy of the site key gets a token in place
of it when an administrator gives the key (`admin ai-key seed`). If the site
AI key is from Anthropic, it must be scoped to a workspace, not the whole
organization. In the Claude Console's API Keys page, use the workspace
selector to confirm that the key belongs to a named workspace, not Organization.
The gateway checks the scope when an administrator sets the key, and logs
`anthropic_workspace_key_required` if it finds an existing organization-scoped
site AI key at startup.

**Keys already in a person's home** are moved the next time that person saves
a model key in Settings, or at once with `open-habitat admin ai-key move
--github-id ID`: the gateway has the person's daemon hand over each literal
key, files it with iron, and replaces it in `auth.json` by the token only
where Pi still holds exactly that key; a key that is not literal (a command, a
variable) or a subscription is left alone, and a failure half way leaves the
key in both places until the move is run again. A key given to the agent CLI
(`agent credential update`) is written to the home as before, because the
agent already holds it; the next save or move takes it behind iron.

**When a conversation cannot reach a key.** The turn ends with one message
that says what to do, and is not retried, since waiting does not fix it:

- iron is not running (the files in `/run/open-habitat-iron` are absent): the
  turn first waits up to 15 seconds, which covers the gateway restarting iron,
  then fails. A browser conversation shows that the server's key proxy is not
  running and asks the person to have the administrator start it; a terminal
  `pi` shows the same in words that name `systemctl start
  open-habitat-iron.service`.
- the provider refuses the key (the route is gone, the key was removed or the
  provider revoked it): the conversation offers to save the key again in
  Settings > AI. With every provider failing this way, check the service.

The daemon's title and icon helpers send the same requests, but report only
that no model answered, as they do for any failure.

As with the search key, where iron has run but does not answer, saving a key
and giving the site key are refused, and a person who signs in for the first
time meanwhile gets no site key until an administrator gives it. Where no iron
has ever run, keys are saved and given as before.

#### Reading web pages

Every agent also has a `read_page` tool. It opens a URL in the core runtime's
headless Chromium (`/opt/open-habitat/core/browsers/`) as the person and
returns the rendered page's readable text, its links and, on request, a
screenshot. It is loaded by the launcher and by browser conversations, like
the search extension. Each read starts logged out and keeps nothing. Pages go
only to the site, never to a rendering service. A read is bounded:

- 60 seconds at most (30 by default);
- 25 MB of transfers;
- two reads at a time per agent process.

Every connection of a read goes through a proxy of that read inside the
agent's process. The proxy refuses loopback, private, link-local and CGNAT
(tailnet) addresses unless the agent's own URL is such an address, and
WebRTC is kept to the proxy. A page cannot reach services on the host or the
person's network by redirect, script, worker or DNS rebinding.

Each read starts the host's Google Chrome with its sandbox, its own temporary
profile, and a private Playwright pipe. It does not use a person's signed-in
browser or find a browser on the agent's `PATH`. Chrome's background requests
have a non-forwarding proxy; the page context has only the read's proxy. The
Ubuntu 24.04 AppArmor profile for `/opt/google/chrome/chrome` grants the user
namespaces Chrome needs. If Chrome is missing, too old, altered, or cannot
start its sandbox, the tool refuses the read instead of using a fallback
browser. For `browser_unavailable`, fetch a public page directly if possible;
otherwise tell the person that the administrator can install or repair Chrome.
A Chrome package update takes effect on the next launch, even in a running agent.

The server browser (a person's own Chrome on the server, which
they watch and sign in to and their agents drive) runs Google Chrome on a
TigerVNC display. TigerVNC (`tigervnc-standalone-server`, from Ubuntu's
universe component) is a core Ubuntu requirement like the others. Chrome
comes from Google's own apt repository, because no Chromium build that may
be redistributed exists for both architectures and a browser people sign in
to must take security updates as they appear. Chrome is optional.
After apply or upgrade reopens entries (also on a no-change run), it checks
Chrome's installed package state, minimum version and package files. If
missing, broken or too old, it writes
`/etc/apt/sources.list.d/google-chrome.sources` and Google's signing key
`/usr/share/keyrings/google-chrome.gpg` exactly as Chrome's own package
writes them, refreshes only that source's index, and checks that the
candidate comes from Google's Chrome stable repository. It installs
`google-chrome-stable` with the same authentication, no-removal and
no-downgrade rules as Ubuntu requirements. An existing administrator
`google-chrome.list` is not overwritten. The index refresh has a 12-second
limit and package downloads a 45-second limit, separate from local APT
computation. Package configuration starts only once the archives are present. From then on Chrome's package owns its source and key
and APT updates Chrome. Apply, upgrade and `host browser install` install
`/etc/apt/apt.conf.d/52open-habitat-google-chrome` to allow Google's Chrome
stable repository in unattended-upgrades. This adds an origin; it does not
install unattended-upgrades, enable APT's periodic jobs, or edit other APT
files. When removing Habitat, remove only that drop-in (and its `.next`
staging file, if present); leave the scheduler and other APT policy alone.

Once Chrome is usable, the same step attempts each missing Ubuntu Noto font
package, on fresh installs and upgrades (including from v0.1.25). The Ubuntu
24.04 set is about 85 MB to download and 149 MB installed, including the Mono
dependency. It covers Chinese, Japanese, Korean, Arabic, Hebrew, Indic and
Thai text, and colour emoji, in both the server browser and agent page reader.
Chrome's normal fallback respects the page's language when choosing among the
regional CJK faces; Habitat sets no global font preference. Reopen an already
running browser if it still shows boxes after the fonts are installed.

Missing fonts do not stop the installation, upgrade or repair command. The
result's `server_browser.font_warnings` (or `data.font_warnings` from
`host browser install`) names missing packages and gives the same command to
retry. If the Ubuntu indexes are stale, refresh them with `sudo apt-get update`
first. A missing font does not make `host browser check` fail.

`host check` reports whether unattended-upgrades is installed, whether APT's
periodic refresh and upgrade are scheduled with active timers and loadable
services, and whether the effective origin lists cover Chrome. An operator
override can still remove the origin. Package holds, exclusions and dependency
problems can still block an upgrade even when the origin is covered.

Per-read Chrome processes start from the new binary on their next launch.
A person's running server browser keeps using the old Chrome until it
restarts, and Chrome itself asks to be relaunched an hour after it
notices the new version. The browser host relaunches Chrome first, inside the
same display and profile so tabs and sign-ins come back: when the person next
opens the view after the agent has been away for a couple of minutes, or when
nobody has used the browser for ten minutes, and never while the person
drives, an agent command holds it or the agent waits for the person. No flag
or policy hides Chrome's own prompt: the only switch that does also stops
Safe Browsing and extension updates. AppArmor needs nothing extra: Ubuntu's own profile
for `/opt/google/chrome/chrome` grants its sandbox the user namespaces it
needs.

Chrome's own offers to the person at the screen would stop an agent that
drives the page while nobody watches: a bubble offering to save an address,
a card or a password, to translate the page or to sign in to Chrome, a
survey, a promotional tab, or a site's request for notifications, location,
camera, microphone, clipboard reading or a USB, serial, HID or Bluetooth
device. Apply and upgrade therefore install the root-owned managed policy
`/etc/opt/chrome/policies/managed/open-habitat.json`, which turns those off
and blocks those permissions, on every run and before the Chrome step, and put
it back if it is changed or removed; local edits do not survive, but Chrome
also reads any other file an administrator places in that directory. The
policy is machine-wide, so it applies to every Chrome on the host, and
`chrome://policy` in the server browser lists it. Saved passwords still fill
and people can still sign in to Google's sites. Chrome reads policy when it
starts, so a running browser follows a new file after its next relaunch.
`host check` reports the file as `server_browser.chrome_policy`:
`chrome_policy_missing`, `chrome_policy_changed`, `chrome_policy_unsafe` for
a file or directory that is not root-owned or that others can write, which
apply refuses to replace, or `chrome_policy_unreadable` for a directory on
the path that people's browsers cannot enter or list, which apply does not
widen, or `chrome_policy_staged` for an `open-habitat.json.next` left by an
interrupted write, which Chrome reads too. The browser step publishes a stage
that matches, but refuses to replace an unexpected stage or unsafe file.
Apply and upgrade report the browser configuration problem without failing the
site operation. Inspect the managed file or stage as root before repairing it.

The server browser does not open the site's own address. The person's daemon
passes the host of `/opt/open-habitat/site-origin.json` to the browser host,
which starts Chrome with a resolver rule that makes that name unresolvable, so
navigation, redirects, frames, fetches and popups, including those an agent
drives over DevTools, all fail (Chrome shows its name-not-resolved page, and an
agent's `Page.navigate` or `Target.createTarget` to it gets a plain refusal).
This keeps a GitHub sign-in held in the server browser from being used to open
a session of the site itself. Views live on their own origin and are
unaffected. Without a published site address nothing is blocked. A browser
already running follows after its next start.

`host check` reports `server_browser.chrome` as a warning when Chrome cannot
be used. Apply and upgrade still finish; `server_browser` records `present`,
`installed`, `unavailable`, `verification_failed` or `configuration_failed`.
A warning gives the observed condition, the repair step that stopped (if
any), the features affected and the repair and verification commands. An
installed package that is stale, incomplete or altered is not reported as
simply missing. The qualified minimum is 157.0.8103.38-1; newer packages are
accepted and never downgraded. Browser launches still require a usable,
verified package and the Chrome sandbox. Read-only checks never contact Google.

Once APT and the Google source are reachable, the administrator can repair or
add Chrome and its fallback fonts on the running host, without a new apply
plan or service restart:

```bash
sudo /opt/open-habitat/current/open-habitat host browser install --output=jsonl
/opt/open-habitat/current/open-habitat host browser check --json
```

Use `host browser install --dry-run --json` to see what it would attempt
without changing files or contacting APT repositories. Candidate and dependency
availability are resolved on the real attempt. On an offline host it is fine
to leave Chrome absent, or to install a qualifying package through the
administrator's package distribution. Until it is
available, the Oma selain panel and account settings say the administrator can
add it. Agent browser commands and `read_page` report `browser_unavailable`;
ordinary public HTTP fetches do not need Chrome.

The proc exemption group must have no ordinary members. Only logind and polkit
receive it through the installed drop-ins; never exempt the gateway, daemons,
users or a shared administrative group. Check the effective `/proc` mount and
running service groups after installation/reboot. User resource budgets such
as `MemoryMax=`, `TasksMax=` and `CPUWeight=` remain customer policy; set them
on user slices as described under per-person resource limits.

A person's daemon, and the Pi conversations and tools it starts, have a
private `/tmp` that disappears whenever the daemon stops, as on every upgrade.
Their `/var/tmp` is `/var/lib/open-habitat-tmp/<user>/` on the host, which
systemd creates for the daemon unit as that user, mode `0700`. It survives
restarts, upgrades and reboots as `/var/tmp` does over SSH, but no other
account can see it. The person's browser shell and SSH sessions see the
host's own `/var/tmp`, so to them an agent's files are under that path.
Like the host's `/var/tmp`, it lives on `/var`, not in the home, so it does
not count against per-user limits. The tmpfiles policy removes anything in
it that has not been used for 30 days. Removing a person through Open
Habitat deletes their directory there; if you remove an account by hand,
delete `/var/lib/open-habitat-tmp/<user>` too, because a later account with
the same UID can read it and one with the same name would inherit it.

### Editor and agent view origins

The workspace editor is optional and needs three things. First, a same-site per-person hostname namespace: for `app.example.org`, set `oauth.editor_origin` to `https://oh-code-*.example.org`. The single `*` is substituted with a deterministic 52-character lowercase identity hash. It must occur inside the leftmost DNS label; that expanded label must fit 63 characters. HTTPS DNS names only, without ports, paths, credentials, queries or fragments. The browser frames the editor beside the conversation, and its session cookie reaches the frame only when app and editor share the registrable domain.

Reserve this namespace for the gateway. Supply wildcard DNS and tunnel/ingress routing to the same gateway listener, preserving the browser's Host header, and a public-edge certificate covering the resulting hosts. This single-label form works with Cloudflare Universal SSL's `*.example.org` coverage. A zone-wide wildcard route also sends unrelated names to the gateway: only the exact configured app host serves the app, only identity-bound child hosts accept editor sessions, and other hosts are rejected (health/readiness probes remain available). Do not delegate editor child names or serve unrelated content on them. Apply the same access policy and trusted ingress-header handling to every child host. For a TLS origin hop, retain certificate verification with an explicit verified origin TLS server name and CA, or provide a certificate covering the child hosts.

Alternatively, `https://code.example.org` reserves deep children `<id>.code.example.org`. This costs an additional wildcard certificate for `*.code.example.org`; Cloudflare Universal SSL does **not** cover it (use Advanced Certificate Manager or an appropriate custom edge certificate). Route and secure those children as above. The base host itself never accepts editor sessions. A previous single-host configuration therefore fails closed at that host without breaking the app; changing DNS alone does not make a shared editor host safe. Without `editor_origin` no editor is offered. Never serve the editor on the app's own host: code-server runs extension and webview code on its origin.

Second, a pinned code-server release (4.141.0 is the verified one) unpacked into a root-owned, non-user-writable tree, and `/opt/open-habitat/editor.json` with `{"code_server": "<tree>/bin/code-server"}` and optionally `"idle_timeout_seconds"` (default 1800), root-owned like `pi-runtime.json`. Third, nothing else: the daemon writes Open Habitat's small built-in VS Code extension (it opens conversation file links at their line) next to code-server's own built-in extensions in a private per-person directory at each start, so no extension is installed into code-server or any home. The daemon starts code-server as the person on first use, on a `0600` socket with authentication off (the socket and the daemon relay are the authentication), as `open-habitat-editor.service` with `systemd-run --user` when the account lingers and otherwise as its own child; code-server stops itself when idle. Its settings, extensions and workbench state are code-server's own, under `~/.local/share/code-server/`; the host stores nothing else about the editor. By default the editor keeps code-server's own gallery (Open VSX) and each person's own extensions. To offer only the extensions that ship with the editor, use the `editor.extensions` site rule described above. In `builtin` mode the editor starts without a gallery (the extensions view offers no search or install), reads extensions from a fresh empty read-only directory in its private per-person directory instead of `~/.local/share/code-server/extensions` (so nothing a person installed earlier is loaded, and nothing is deleted), and an install, whether from a gallery or a package file, fails for want of a place to write. The Open Habitat extension and code-server's built-in ones are unaffected. This restricts what the editor's interface can install, for example from a lookalike listing in the public gallery; it is not a boundary around the person's own account, because the integrated terminal and every agent run as that person and can write into their own files. There is deliberately no allowlist mode: the editor can enforce one only through a setting in the person's own settings file, which the person (or anything driving their editor) can change, whereas dropping the gallery and the writable directory is enforced by how the daemon starts the process. Each editor process costs roughly 150 MiB idle and 0.5–0.8 GiB with a folder, a file and a terminal open, so budget memory per active person.

Scheduled agent runs are available to every person. An agent makes a schedule when its person asks for recurring work, and at each due time the person's own daemon starts a new conversation with the schedule's prompt; the schedules live in the person's `~/.local/state/open-habitat/schedules.json` and fire on the same timer as scheduled wakes (`open-habitat-wake.timer` in the person's user manager), so no unit or service is added. Optional fallback models and the runs' fallback records live in `schedule-fallbacks.json` beside it, so an older release still reads the schedules and ignores the fallback. Runs spend the person's own model quota. In Rules, `scheduled_runs` is the maximum active schedules per person (1–100, default 20); zero turns scheduled runs off. A `site.json` declaration of the rule, or the equivalent `scheduled_runs.enabled` and `scheduled_runs.max_active` settings, locks that row. Both control paths publish to `/opt/open-habitat/site-rules.json`. While off, existing schedules stay listed and running jobs can finish, but no new runs start; one-off wakes still go ahead. The administrator never sees or runs anyone's schedules.

Agent HTML views are optional too. An agent offers a workspace HTML file or a small static site (`open-habitat agent view offer`); the person opens it beside the conversation or in a tab of its own. Each view runs on a host of its own, so the installation needs a second same-site namespace: in `site.json` set `views.origin_template`, which host apply publishes as `oauth.view_origin`, to for example `https://oh-view-*.example.org` for an app at `app.example.org`. Same-site means that the app host and every view host share one registrable domain on the [Public Suffix List](https://publicsuffix.org/) (`example.org` here). WebKit, the engine of Safari and of every browser on iOS, refuses a frame's cookie whose registrable domain differs from the page's, and under a suffix the list does not carry (an internal name such as `.lan`, `.internal` or `.localhost`) it counts every host as a site of its own; there, and when the namespace sits in another registrable domain than the app, private views open blank ("the view's session has ended") in those browsers while Chromium and Firefox show them. The rules are the editor template's single-label form: one `*` in the leftmost label, substituted with a 52-character label derived from the person and the view, HTTPS without port or path, never matching the app host, and it must not be able to name an editor host (`oh-code-*` and `oh-view-*` side by side are fine). Route the namespace like the editor's (wildcard DNS and ingress to the same gateway listener with Host preserved, certificate coverage such as Cloudflare Universal SSL's `*.example.org`, the same access policy on every child host). A view host serves nothing but one view's frozen files, read from the person's own `~/.local/state/open-habitat/views/` through their daemon, with a sandboxing CSP on every response; view and public link hosts also send `Connection-Allowlist: (response-origin)` when Chromium identifies itself as version 158 or later, or when the request includes the full version and it is at least 157.0.8094. Where enforced, the header blocks WebRTC and restricts page-initiated network requests and navigations. The gateway asks for the full version with `Accept-CH`, but the hint can be absent, notably in frames across origins. The fallback sandbox is not a full network boundary on requests without a usable version hint or on clients without header support. An ingress or CDN in front of the gateway must pass `Sec-CH-UA*` request headers and the `Connection-Allowlist`, `Accept-CH` and `Vary` response headers unchanged, and must not cache these hosts' responses. The private view's cookie is host-only, `SameSite=None` (the sandboxed page's own requests are cross-site) and authorizes reading that one view while the app session lasts. No unit, socket or service is added. Without `views` the browser shows no view card, so a person's daemon refuses view offers with `views_unavailable` (the agent offers the files instead) and nothing else changes; the published `/opt/open-habitat/site-origin.json` says which applies. Views are owner-only unless the operator enables shared links: `views.link_max_days` (1–365, published as `oauth.view_link_max_days`) lets a person publish, in the browser only, one of their views or file offers so that anyone who has its link can open it without signing in, for at most that many days at a time. A published file offer opens as a page the gateway writes (its files, with images, video and audio shown, a one-file table or text's beginning, and every file and the whole offer downloadable), read from the owner's `~/.local/state/open-habitat/files/` through their daemon like a view's files. Each view and offer has one address, reserved privately when the browser first needs it and kept until deleted: publishing, expiry and stopping sharing never change it, so sharing again revives earlier copies, and a newly exported version is a new view with its own address. The content lives on the address's own host of the same view namespace (`https://oh-view-<label>.example.org/<token>/`), so it needs no new DNS name or certificate; the token is the first path segment, and the content host sets and reads no cookie and serves only that view while it is public, read from the owner's daemon on every request, with `noindex` and a disallowing `robots.txt`. A public address serves the view or offer as it was when the person published it, not as it is now: publishing reads every file once through the owner's daemon and records each file's path and size and a SHA-256 of each 256 KiB chunk, and a public read sends only chunks that match. A file the person's agent rewrote or removed after publication is refused with a page saying the content has changed (`409`; a download already under way is cut instead), a file added later is not found, and a rewritten export manifest changes neither the entry, the offer page's title nor its file list. Publishing again records the content as it is then, at the same address. The person's own private views stay live and show the export as it is. The gateway keeps the addresses in `/var/lib/open-habitat-gateway/view-links.json` (0600, beside the sessions; it holds the secrets) and each publication's record in `/var/lib/open-habitat-gateway/view-publications/` (0700, one 0600 file per publication, named by the address and the record's digest, which the address stores; a record that is missing, loosened or does not match that digest makes the address answer `503` until it is published again). Upgrading to the release that introduced these records needs no operator step: a publication from before it has no record of what was published, so the gateway treats it as private (it logs `view_address` with `reason` `republish_required` and the count at start) until its owner publishes it again, which revives the same address; recording it during the upgrade would freeze whatever the export holds by then, which may already differ from what was shared. Removing the setting pauses every publication and restoring it resumes those not yet expired. A removed, loosened or unreadable file disables view addresses (the gateway logs `view_address_store_unavailable` with a fixed reason) without touching the rest of the app or the file; restore it and restart the gateway. An administrator lists current publications' metadata (never an address) and deletes any address for good in Settings › Käyttäjät ja pääsy, and revoking or withdrawing a person deletes theirs. The release that introduced stable addresses resets the earlier movable links once during `host upgrade` (the plan names `upgrade.view_addresses`): every link shared before it stops working, and a gateway started on that older file disables addresses until the upgrade's reset (`open-habitat upgrade-view-addresses`, run as the gateway account with the gateway stopped) has run. The gateway bounds public reads per address and per site (concurrent relays and a daily byte budget, reset by a restart). Habitat's `oauth.access` pin does not apply to GET/HEAD reads of currently public entry addresses (`/n/<entry>` on the app host) and their token-bearing content paths on view hosts. Private addresses, owner frames, APIs and all other application paths remain behind the pin. For "anyone" to mean the internet, both the entry route and view namespace must reach the gateway without an ingress access policy or edge cache in front of them. An upstream policy such as Cloudflare Access, or tailnet-only network reachability, still limits who can open public links; that remains the operator's choice.

To let signed-in people share views and file offers with named users without
publishing a link, set `views.internal_sharing` to `named` in `site.json`.
It is `off` by default, independent of `views.link_max_days`, and needs the
same `views.origin_template` as owner views. `server` also permits named
sharing; the level for everyone is not available yet. The owner shares an
output or view with **Selected people** in its sharing menu; recipients use
Outputs › Shared with you without any personal switch. Choosing **Only you**
or withdrawing a person ends that grant. Changing the site policy to `off`
pauses grants; restoring it resumes grants that the owner has not withdrawn.
Named shares have no expiry in this slice. They use the isolated view hosts to
read the recorded export from the owner’s daemon, never the public link host;
no additional DNS or certificate is needed. Internal sharing and following
have no site rule of their own: `views.internal_sharing` controls availability
and the `experiments` rule does not reach them.

A new named share shows each version the owner's agent offers of the same
output, until the owner goes back to an earlier one or shares only that
version. Shares made before this feature keep their frozen promise until
their owner turns updates on. The owner's agent can then replace content
recipients already see, but not who sees it, and public links stay on their
version until the owner moves them. While a person has such a share, the
gateway keeps one request waiting at that person's daemon, so their daemon
stays running. The share's versions and pause are kept with the addresses in
`view-links.json`, and the digests of versions that went out in
`view-publications/`; an earlier release cannot read a `view-links.json` that
holds a following share, so end those shares before going back to one.

Public links can instead live on one fixed host: set `views.link_origin` in `site.json` (published as `oauth.view_link_origin`) to for example `https://share.example.org`. A published view or file offer is then `https://share.example.org/<token>/`, served there directly without a redirect, and that is the address the person sees and copies. The operator adds exactly one DNS name for that host, routed to the same gateway listener with Host preserved like the view namespace, and one certificate covering that one name (an ordinary single-name or one-level wildcard certificate is enough, unlike the per-address hosts' second level). The value is one exact HTTPS DNS name without port, path or `*`; it must not be the app host and must not be a name the view or editor template can produce, and it needs `views.origin_template`. The host has no access policy of its own in Habitat: everything on it is either a currently public token or a refusal, it sets and reads no cookie, every answer carries the view sandbox, and each view's CSP sources are scoped to its own token path, so one public view cannot frame or load another's. Under the `oauth.access` pin only GET/HEAD of currently public tokens pass without an assertion, as on view hosts, so the host, too, must reach the gateway without an ingress access policy or edge cache for "anyone" to mean the internet. All public views share that domain's reputation; a host under a different registrable domain from the app's keeps it apart, and keeps the app's cookies cross-site to public content. Configuring the host changes no address and no secret: `/n/<entry>` links shared earlier redirect once to the new address, and content URLs on an address's former own host keep answering there while the address is public (a view host never redirects to another origin). Removing the setting returns every address to its own host of the view namespace.

A view address is a bearer secret in a URL path, so the ingress in front of the gateway must neither record nor cache it. The secret appears in three places: the entry path `/n/<entry>` on the app host, the first path segment of every request on a content host (`https://oh-view-<label>.example.org/<token>/…`, or `https://share.example.org/<token>/…` on a configured public link host), and the query of the sign-in start (`/auth/github/start?return_to=/n/<entry>`) when someone opens a private address before signing in. The gateway itself never logs these: its request diagnostics name the route class, never the path or the query, and the sign-in keeps the destination with the pending flow instead of passing it to GitHub. Every entry, redirect, error and content response carries `Cache-Control: no-store`, `Referrer-Policy: no-referrer` and `X-Robots-Tag: noindex` and sets no cookie, and the gateway rechecks publication, expiry, the site's switch and the owner's denial on every content request, so a recipient's bookmark of either URL stops working when the address does. These guarantees end at the gateway. A reverse proxy's access log, a tunnel's request logging at debug level, a CDN's request logs or log export, and URL analytics on the app, view or public link hosts would each keep the secrets, and an edge cache that overrides `no-store` (such as a Cloudflare *Cache Everything* rule with an edge TTL) would go on serving a redirect or content after the owner made the view private, an administrator deleted it or the person was revoked. So exclude the app host's `/n/` and `/auth/github/start` paths the whole view namespace and the public link host from access logs and analytics, or keep such logs as private as `view-links.json`, and put no cache rule over the app host, the view namespace or the public link host. To check an installation, publish a view, then `curl -sI https://app.example.org/n/<entry>` twice: each answer is `302` to the content address with `no-store`, and behind Cloudflare `cf-cache-status` is `DYNAMIC` or `BYPASS`, never `HIT`. Make the view private and repeat: the entry answers `200` with the app page and the content URL `404`.

The interface is in Finnish, US and UK English, and, as Beta translations, Simplified (`zh-CN`) and Traditional (`zh-TW`) Chinese and Japanese (`ja`). Each person chooses System or a language in Settings › Appearance; the choice lives in their own `~/.config/open-habitat/preferences.json` and follows them across devices. Someone who has not chosen gets the server default, and System follows the browser: a browser in one of those languages gets it (Hong Kong and Macao Chinese get `zh-TW`) and any other gets US English. The installation sets the default with `ui.default_language` (`system`, `fi`, `en-US`, `en-GB`, `zh-CN`, `zh-TW` or `ja`; omitted means `system`) in `site.json`, which host apply publishes as `oauth.default_language`. An administrator's choice in Settings › Server takes its place and is kept in the gateway's administration state, so a later apply does not undo it. Sign-in and the landing page know no person yet and follow the server default and the browser; the gateway answers them at the public `GET /api/v1/site/language`, which names nothing but that default.

An agent offers workspace files to the person in a conversation (`open-habitat agent file offer`). The daemon freezes a copy under the person's `~/.local/state/open-habitat/files/` (at most 200 files per offer, counted against their quota). Offers stay until removed. The gateway serves the bytes as attachments, with only images, audio and video announced by type for the app's own elements, and a sandboxing CSP on every response.

The default is 512 MiB per offer. To raise it, add an entry like `{"for":"everyone","id":"file_offers.max_bytes","value":2147483648}` to `rules.entries` in `site.json` (with `rules.version` set to `1`) and run the approved `host apply`. Values are bytes: 536870912, 1073741824, 2147483648 or 5368709120. Lowering the limit does not remove previously frozen copies, and raising it does not raise a person's quota or the separate public link publication limit. Allow roughly 10 MiB/s or more sustained copy throughput for the largest offer to reply within the command's nine-minute budget. If the reply timed out, check the conversation or reuse the original idempotency key before attempting to create another copy.

### Browser transport and script policy

Every response the gateway serves over TLS (the app host, each editor host, each view host and the public link host) carries `Strict-Transport-Security: max-age=31536000`. It has no `includeSubDomains`, because each of those hosts sends the header itself and the app host may be the apex of a domain whose other names you serve some other way; and no `preload`, which a browser vendor's list cannot take back from here. Adding either is an operator decision about the whole registrable domain, made at the ingress. An ingress that also sets HSTS (a CDN's setting) should send the gateway's value or a longer one, and should not send a second `Strict-Transport-Security` header; remove the ingress's own if you want this one alone. A response without TLS state, such as a loopback probe, carries none, and a browser ignores the header on plain HTTP anyway. Once a browser has seen it, it refuses the host over plain HTTP for a year, so bring up HTTPS on every host name before people open them.

The app's own responses carry a script policy as well as the framing rules: only scripts from the app host run (no inline script, event-handler attribute or `javascript:` URL), `object-src` and `base-uri` are closed, and the page may connect only to the app host and, for dictation, the speech provider's regional WebSocket endpoints. Images come from the app, from `data:` and `blob:` previews and from GitHub's avatar host. The policy needs `'unsafe-eval'` because the contract validators compile their checks with `new Function`, and `'wasm-unsafe-eval'` for the PDF viewer's decoders. If an installation's ingress rewrites or adds a `Content-Security-Policy` header to the app host, the browser applies every policy it receives, so the stricter result wins: add sources there only by changing the gateway.

## Integrations

Every installation ships the integration tools in the required `integrations`
profile, so a site's `profiles` always lists `core` and `integrations`. The
profile carries **himalaya 2.2.1** (IMAP), **rclone 1.76.0**, **gog
0.52.0**, **tea 0.16.0** (Gitea), **glab 1.141.0** (GitLab), **sops 3.13.3**
(the person's own SOPS, at `/opt/open-habitat/profiles/integrations/bin/sops`), **tailscale/tailscaled 1.106.6** (each person's own Tailscale node, below), **@softeria/ms-365-mcp-server 0.209.1** with the `microsoft-native`
adapter, **MSAL 7.2.5** and their own **Node 22.24.0**, and a Pi wrapper that
runs the same release's core **Pi 1.12.0** for native `pi mcp add/remove`. Each
upstream executable is pinned by archive and file SHA-256 with its upstream
licence texts as a component of the manifest's closure. CalDAV and CardDAV use
Ubuntu's `/usr/bin/curl`, which the profile declares as an Ubuntu requirement.
Nothing is downloaded at login or run time, and no tool is installed by hand.

Apply and upgrade write the `tools` section of
`/opt/open-habitat/integrations.json` (root:root `0644`, readable by mapped
users), pointing at `/opt/open-habitat/profiles/integrations/bin/<tool>` and
`/usr/bin/curl`. The profile link moves with each upgrade, so the file does not
change. The product owns only `tools`: every other section is the operator's
and is kept byte for byte. A plan refuses an existing file that is not a
single-link, root-owned regular file holding one JSON object without group or
world write (`installation.integrations_config`) rather than replacing it. IMAP, CalDAV and CardDAV are available as soon as apply
completes. Google, Microsoft and Dropbox show as waiting for the administrator's
app settings until their app section below is added; the daemon reads the file
on demand, so no restart is needed. Keep actual app values out of git and shell
arguments.

An administrator normally adds the app sections in the browser, under Settings
→ Palvelimen ylläpito → Palvelinintegraatiot, which guides the Google setup step by
step. The root broker writes the one section asked for, keeps every other byte
of the file, and does so under the same operation lock as apply, so a request
during maintenance is refused (`host_busy`) and nothing is written. Root can do
the same with `open-habitat admin integrations set|clear --provider P`, giving
the secret on stdin (`--client-secret-file -`). `admin integrations list` and
`host plan`'s `integrations` show each section's client id and who set it when;
a section edited by hand shows as root's. Secrets are never shown. To keep the
file root's alone, set

```json
"integrations": {"browser_setup": false}
```

in site.json and run apply; the broker then refuses browser and CLI writes, and
hand edits work as before. The broker's service needs `/opt/open-habitat`
writable for this, which the shipped unit declares. Every person still connects their own accounts in Settings →
Data for agents; the operator configures no one's connection.

### Own machines over Tailscale

Settings → Omat koneet lets a person give their agent SSH access to their own
computer over their own tailnet. The operator configures nothing: the
integrations profile ships Tailscale's static `tailscale` and `tailscaled`,
and the person's daemon writes and starts a systemd **user** unit
(`~/.config/systemd/user/habitat-tailscale.service`) in their account. It
needs the person's user manager to run with lingering, which the broker
enables for admitted accounts; without it the page says the account's
services cannot be started. Each node runs in userspace networking, adds no
interface, route or DNS to the host, opens no TCP port, keeps its LocalAPI
socket in the account's `0700` runtime directory and its state in
`~/.local/state/habitat-tailscale`, and its locked config keeps shields up.
The host itself never joins a tailnet for this feature.

Habitat starts its nodes with `--no-logs-no-support`, so they do not send
client diagnostic logs to Tailscale. Vendor support that needs those logs
is unavailable; local journal output remains available. When the upgraded
Habitat daemon starts for an account, it updates the unmodified managed unit
and restarts the node only if it is running. This can briefly interrupt SSH;
node state and boot enablement are unchanged. Independent or overridden units
are not migrated. The daemon retries failed migrations; repeated
`tailnet_unit_reconcile` events mean the user manager or the unit needs attention.
An old managed unit can still run until its account's Habitat daemon first starts after upgrading.

The `own_machines` rule (on by default) pauses the Habitat-managed node and
its SSH connections, not the person's independently managed Tailscale. The
node can only resume automatically if its user unit is enabled. Off does not
remove keys, state or saved machines; the person can still remove a saved
machine and see the command to remove the matching SSH key entry on the remote
machine.

What an administrator must know and tell people: **root on this server can
use a person's grant.** The account's SSH key and the node's key are files in
the home, so root can read them or run `ssh` as the person. The grant is
bounded by the person's machine: one line in `authorized_keys` with
`restrict` and `from=` the node's tailnet address, and on a Mac Remote Login
for that one user without full disk access. By default the line has no end
and stays until the person removes it; a person who picks 7, 30 or 90 days
gets `expiry-time=` as well, which on Windows needs the machine's OpenSSH
Server 8.2 or newer. On Windows, for a member of Administrators the line goes in
`%ProgramData%\ssh\administrators_authorized_keys`, which an elevated
PowerShell writes.
The page says this before anything is saved. Removing a machine in Habitat
does not withdraw it from a copy of the key; the person removes the line on
the machine, which the page gives as a command.

### Gitea and GitLab servers

A Gitea or GitLab connection needs no app section: each person pastes their
server's address (gitlab.com by default for GitLab) and a personal access
token in Settings → Koodipalvelut, and the token lives only in their own tea
or glab file (`~/.config/glab-cli/config.yml`, one account per GitLab server). What the operator provides is the route and
the trust. The host must reach the Gitea's HTTPS address by DNS or IP over the
network, LAN or VPN the operator has set up; the connector refuses link-local,
metadata, unspecified and multicast destinations, and dials loopback only when
the person typed a loopback address. A certificate from a private CA is trusted
through the OS store (`/usr/local/share/ca-certificates/` and
`update-ca-certificates`), never through the connector. Each person's daemon
reads that store once when it starts, so after adding a CA restart the daemons
that should use it (`systemctl restart open-habitat-daemon@<user>.service`);
Git, tea and glab read it on every run. Without the route or the trust a
connection attempt answers `unreachable` or `tls_untrusted`, and nothing is
written. A self-hosted GitLab whose `external_url` names another address than
the one people connect to has its projects left out of the list (the token is
never sent elsewhere); fix `external_url` on the GitLab server.

### Slack app manifest

Get `docs/slack-app-manifest.json` from the source tree of the release you
are configuring:
`https://github.com/Open-Habitat/open-habitat/blob/vX.Y.Z/docs/slack-app-manifest.json`
(replace `vX.Y.Z` with that exact tag). In Slack's app dashboard, use
**Create from a manifest** to create and install the internal app. Keep the app
non-distributed, scoped to the intended workspace (not the Enterprise
organization), and leave token rotation off. Slack's workspace approval and
data-sharing policies still apply. This integration uses Slack Web API reads,
not the optional MCP setting or the example redirect in the template. Do not
set up a callback or share the Slack app's client secret with Habitat.

For the intended Slack user, copy the **User OAuth Token** (`xoxp-…`) from the
app's **OAuth & Permissions** page. Paste it in Habitat under Settings → Data
for agents → Slack. Verify and confirm the workspace and Slack user shown.
Habitat ignores Slack's implicit `identify` scope: do not add it to the app.
The token must still have read scopes from the template. Habitat refuses other
extra scopes and names them in Settings when it can. A running iron-proxy is
required. In a new conversation, the agent can read channels, DMs and
threads and search within the connected user's scopes. Do not paste the token
in agent chat, command arguments, the agent's terminal or a ticket.

For trusted automation outside the agent account, `agent slack-key update`
accepts the token via `--secret-file -` and a private `--session-file` for an
authenticated HTTPS Settings session. The browser is the normal setup route.
Disconnect removes access in Habitat; revoke the token separately in the app's
Slack settings. No Slack API call is needed for local disconnect.

### Dropbox app registration

Create a **Scoped access → Full Dropbox** application in the Dropbox App
Console. Enable these permissions before connecting accounts:
`account_info.read`, `files.metadata.read`, `files.metadata.write`,
`files.content.read`, `files.content.write`, `sharing.read`, `sharing.write`.
Register exactly `http://localhost:53682/` as an OAuth2 redirect URI. This is an
authorization-code flow with PKCE and offline refresh tokens, **not** device
flow or implicit grant. No listener, public callback, gateway OAuth secret or
inbound firewall opening is needed: the person pastes the final loopback URL
from their browser into the integration dialog. In development mode, enable
additional users in the App Console so testers other than the app owner can
authorize it; obtain production approval before exceeding Dropbox's development
limits.

Add this section to `/opt/open-habitat/integrations.json` beside `tools`:

```json
"dropbox": {"client_id": "<Dropbox app key>", "client_secret": "<Dropbox app secret>"}
```

These are the installation's app credentials, not a person's tokens.

Verify a real account's consent, initial quota-checked sync, local edit upload,
cloud edit download and reconnect after a daemon restart before relying on it.
The initial choice covers the **whole Dropbox**, not selected subfolders. Its
files live under `~/cloud/dropbox/<lowercase-email>/`. The first import can take
minutes or hours; the dialog stays open while it runs and can cancel it.
A daemon restart, including a release upgrade, stops a running first import;
the daemon can resume a chosen pass whose work directory shows it was interrupted.
Other integration writes are refused while the initial import is busy rather
than queued to execute after a browser timeout. Normal bisync passes run about a
minute apart and never automatically resync after loss of native state. If a
mass-deletion or listing safeguard stops sync, inspect both sides before an
explicit recovery; do not add `--force` or automatically reinitialize. The
native-default 50% deletion safeguard is retained. The current page reports
restarts, not the specific native block; an operator may need to resolve it
using rclone as the person after inspecting both copies. On
reconnection, the first sync of a Dropbox, Google Drive, OneDrive or SharePoint
folder keeps the local files it replaces or removes in a dated folder under
`~/.local/share/rclone/first-sync-backups/`, grouped by the local sync path. A
retry of the same first sync saves into a separate subfolder of that dated
folder. Backups count toward home storage; Habitat does not move or prune
older backups, including those in the legacy rclone `*-backups/` folders.
Removing a connection keeps local files unless the person chooses Trash, and
does not revoke the app grant at Dropbox.

#### Dropbox account levels

A person chooses one of three levels when connecting, and *Vaihda taso…*
changes it later with a new sign-in. Dropbox enforces each one:

- **Koko Dropbox** (full) is the application above with all its scopes; files
  sync both ways under `~/cloud/dropbox/<account>/`.
- **Vain luku** (read) asks the same application for `account_info.read`,
  `files.metadata.read` and `files.content.read` only, so it needs nothing
  more from the operator. Its files are a one-way mirror of Dropbox
  (`rclone sync`): local changes never reach Dropbox and the next pass
  overwrites them. The person chooses the mirror like the two-way sync, and
  local files the first mirror pass would overwrite or delete go to the backup
  directory above.
- **Vain sovelluskansio** (app folder) needs a second application, created as
  **Scoped access → App folder** with the same permissions and redirect URI.
  It sees only `Apps/<application name>/` in the person's Dropbox, which syncs
  both ways under `~/cloud/dropbox-app-folder/<account>/`. Its section is

  ```json
  "dropbox_app_folder": {"client_id": "<App folder app key>", "client_secret": "<App folder app secret>"}
  ```

  (`admin integrations set --provider dropbox_app_folder`, or the level's row
  under Dropbox in Palvelinintegraatiot). Without it the level is shown greyed
  out and refers people to the administrator.

The level an account shows is read from what it was granted: the token
response's scopes, which rclone's config keeps beside the token
(`habitat_grant`), and the application the sign-in used. A level change that
stops a two-way sync, or moves to another root, first runs one more two-way
pass with the old login, so nothing made locally is left behind; if that pass
fails, nothing changes and the new login is revoked. After a level change, and
after any other new sign-in, the daemon revokes the replaced login at Dropbox.
A level change to another root leaves the old directory in place, no longer
synced; so does replacing the App folder application, whose accounts then
sync a directory of their own (`~/cloud/dropbox-app-folder/<account>.<id>/`)
after signing in again. A pair a critical abort set aside cannot run that last
two-way pass, so a level change away from it is refused until it is recovered.

### Google app registration

Add this section to `/opt/open-habitat/integrations.json` beside `tools`:

```json
"google": {
  "client_id": "<installed Google OAuth client ID>",
  "client_secret": "<installed Google OAuth client secret>"
}
```

Agents use gog through the absolute path the generated personal-data skill
names. Use an **installed/Desktop** OAuth client; no redirect URI is registered, the
daemon uses `http://localhost` (no port) and the person pastes it back. Tick
**Use this client for an AI-powered agent** when creating it: only agents use
this client, the flag grants nothing extra, and some Google MCP endpoints accept
only a client marked as an agent. Enable these APIs in its Google Cloud
project; one link enables them all:
<https://console.cloud.google.com/apis/enableflow?apiid=gmail.googleapis.com,calendar-json.googleapis.com,drive.googleapis.com,people.googleapis.com,sheets.googleapis.com,docs.googleapis.com,slides.googleapis.com>
(add `&project=<project number>`, the client ID's leading digits, to open it in
the right project; once the client is saved, Settings → Palvelimen ylläpito →
Palvelinintegraatiot → Google → Tunnukset → Ota API:t käyttöön Google Cloudissa opens it
filled in).

| API | Used for |
| --- | --- |
| [Gmail API](https://console.cloud.google.com/apis/library/gmail.googleapis.com) | `gog gmail` |
| [Google Calendar API](https://console.cloud.google.com/apis/library/calendar-json.googleapis.com) | `gog calendar` |
| [Google Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com) | Drive sync and `gog drive` |
| [People API](https://console.cloud.google.com/apis/library/people.googleapis.com) | `gog contacts` |
| [Google Sheets API](https://console.cloud.google.com/apis/library/sheets.googleapis.com) | `gog sheets` |
| [Google Docs API](https://console.cloud.google.com/apis/library/docs.googleapis.com) | `gog docs` |
| [Google Slides API](https://console.cloud.google.com/apis/library/slides.googleapis.com) | `gog slides` |

The Drive scope already reaches Sheets, Docs and Slides; their APIs only need
enabling. Until an API is enabled, Google answers its calls with "… API has not
been used in project N before or it is disabled" (gog reports it as not enabled
for the OAuth project), however the person signed in; the personal-data skill
tells agents to report it as this administrator action. The requested permissions are `openid`, `email`,
`https://www.googleapis.com/auth/drive`,
`https://www.googleapis.com/auth/gmail.modify`,
`https://www.googleapis.com/auth/calendar`, and
`https://www.googleapis.com/auth/contacts`. No Gmail settings/sharing or
Workspace domain-wide delegation is requested. A person may leave services
out on Google's consent page: the account connects with what was granted, and
the connect dialog and the account card show the rest as not granted. A person
who stops on Google's consent page comes back with an address carrying
`error=access_denied`; the browser keeps the sign-in open, and the daemon ends
such an attempt as `cancelled` rather than as a rejected address. No incoming
port, shared localhost listener, public callback or gateway credential
handling is involved.

#### Whose accounts can connect: Internal or External

The browser guide's first step asks whose Google accounts may connect, and the
rest of the guide follows the answer. Habitat stores neither the answer nor
any of Google's state: the installation's Google app is only a client ID and
secret. For an existing client, Palvelinintegraatiot → Google → Tunnukset →
Kenen tilit… walks through the same choice without asking for a new secret.

- **Internal** (organisation accounts only) requires Google Workspace and a
  Cloud organisation. Only the organisation's accounts can connect; others
  get Google's `org_internal`. There is no warning and no user cap, and
  Google's verification is not needed.
- **External, In production** (personal accounts too) lets any Google
  account connect, including personal `@gmail.com` accounts, and the project
  needs no organisation. Publishing (Google Auth platform → Audience →
  Publishing status → Publish app) is not Google's verification: Gmail
  (`gmail.modify`, `gmail.readonly`) and Drive are restricted scopes and
  Calendar and Contacts sensitive ones, so an unverified app is limited to
  **100 new users over the project's whole lifetime** (Audience → OAuth user
  cap shows the count; removing connections or replacing the client does not
  reset it), and Google warns each person that it has not verified the app
  before the permissions. Its documented English path onward is
  Advanced → Go to … (unsafe); the identifier shown and the wording in other
  languages are not confirmed. Narrower scopes do not remove the warning or
  the cap. This suits a small, known group such as a family or a small
  company, not a public service. Use a separate project for a test server,
  because the cap is per project. In **Testing**, only listed test users (at
  most 100) can connect and their refresh tokens for these scopes expire
  after seven days, so publish before people rely on it.

An External app still needs what Google's branding page asks for: a monitored
support email, developer contact, home page, privacy-policy and
terms-of-service links, and an authorized domain you own (verified in Search
Console; `localhost` is not one). The privacy policy is required even without
verification and must say what agents read, where data is stored and to whom
it passes, such as a language-model provider. Habitat does not check any of
this before saving the credentials; it is the operator's responsibility.

Another organisation's administrator may block an unverified app for its work
accounts; passing the warning does not help then. That administrator can
trust the app in the Admin console (Security → Access and data control → API
controls → Manage App Access → Configure new app, search by the exact client
ID, Trusted); the browser guide prepares that message with the client ID after
saving. Trusted applies to that organisation only and is not verification;
whether it also removes the warning for its people is likely but not stated
by Google.

Changing an existing project from Internal to External (Make external, then
publish) keeps the same client and secret; do not create a new client or
remove people's connections for it. Google does not promise that grants made
while Internal survive the change, so afterwards ask an agent to read Gmail on
an account connected before the change and connect a new personal account;
reconnect only accounts that fail. Grants made in Testing still expire and
need a new sign-in after publishing. Returning to Internal excludes personal
accounts from new sign-ins.

Each person connects their own accounts in Settings → Data for agents. Ordinary
**My Drive files** sync to `~/cloud/google-drive/<lowercase-email>/`; the first
choice imports the whole My Drive file tree, subject to the home quota. Shared
Drives are not selected. Google-native documents and shortcuts are deliberately
excluded from filesystem sync: exported Office copies are not editable native
Google documents, and shortcut aliases are not independent files. Agents use
`gog drive` online for those documents, and gog for Gmail, Calendar and Contacts.
The personal-data skill supplies the account, executable, native home and
file-keyring environment. Its fixed file-keyring password is not a secret:
Unix home permissions protect tokens, just as they protect rclone's token
files. No desktop keyring service or additional operator password is needed.

Both tools keep their own refresh token in the person's home, and refresh
independently. Normal sync runs about a minute apart; all Dropbox bisync
safeguards and explicit initial-union/recovery rules above apply to Drive too.
Removing an account removes
both tools' native tokens; local files remain unless Trash is selected. Removal
does not revoke Google's app grant; that is available in the person's Google
Account security settings. A failed renewal can leave an existing account in
need of another renewal; no automatic write retries are made.

#### Google account levels

A person chooses **Täysi** (the scopes above) or **Vain luku** when
connecting, and *Vaihda taso…* changes it later. Both use the one client
above, so the operator registers nothing more: Vain luku asks for
`drive.readonly`, `gmail.readonly`, `calendar.readonly` and
`contacts.readonly` (each under `https://www.googleapis.com/auth/`). Add them
to the consent screen's data access beside the full set; an External app's
verification covers them as restricted scopes too. The drafts level is shown
greyed out as one Google does not offer, because Gmail's drafts scope also
sends. A read grant's Drive is a one-way mirror (`rclone sync`, rclone's own
`scope = drive.readonly`), chosen and backed up like the Dropbox mirror.

The level is read from the grant gog keeps. Google's revocation of any token
ends the person's whole grant to the client, so a level change revokes the
old grant at Google *before* the new sign-in starts, after one more two-way
Drive pass where Drive stops syncing both ways; if either fails nothing
changes (`final_sync_failed`, `revoke_failed`). A sign-in the person then
abandons leaves the account signed out until a renewal. A renewal at the same
level revokes nothing.

Before relying on a live account, verify browser consent, initial sync,
local-file upload, cloud-file download, daemon restart, all three gog services,
a second account and removal. Synthetic tests do not establish provider consent
or live synchronization. Keep the test installation's actual app values in its
operator secret management, never in this repository or command arguments.

### Microsoft app registration

Microsoft 365 uses one **single-tenant public client** registered in the
organisation's own Microsoft Entra tenant. Only that organisation's work
accounts can connect; personal Microsoft accounts (Outlook.com, OneDrive
Personal) and other organisations cannot. A single-tenant app cannot sign in
through `common` or `organizations`, so the daemon, the root broker and the
native adapter accept only the tenant's GUID.

An administrator normally sets it in the browser: Asetukset › Palvelimen
ylläpito › Palvelinintegraatiot › Microsoft 365 › *Aseta tunnukset…* walks through the
Entra admin center (`https://entra.microsoft.com`, App registrations) step by
step. By hand, in the Entra admin center:

1. *Entra ID › App registrations › New registration*: any name, *Supported
   account types: Single tenant only*, no redirect URI, *Register*.
2. *Authentication (Preview) › Add Redirect URI › Mobile and desktop
   applications*: select `https://login.microsoftonline.com/common/oauth2/nativeclient`.
   If that platform is missing in Preview, use *Authentication › Add a platform*.
   In Preview, use *Settings › Allow public client flows › Enabled* for device code.
   No secret or certificate is needed for this app.
3. In *App registrations*, open *API permissions › Add a permission › Microsoft
   Graph › Delegated permissions*: `openid`, `profile`, `User.Read`, `offline_access`,
   `Files.ReadWrite.All`, `Sites.ReadWrite.All`, `Mail.ReadWrite`,
   `Mail.Send`, `Calendars.ReadWrite`, `Contacts.ReadWrite`,
   `Team.ReadBasic.All` and `Channel.ReadBasic.All`. The last two only list
   the person's teams and channels by name; earlier releases used them to
   offer Teams libraries for sync, and nothing reads them now.
4. To restrict sign-in to assigned users, go to the same app under *Enterprise
   applications › Properties › Assignment required?*, then assign those users.
   Back under *App registrations › API permissions*, select *Grant admin consent
   for <organisation>* (Cloud Application Administrator, Application Administrator
   or Privileged Role Administrator).
   A sign-in asks for what the tenant consented to the application (Graph's
   `.default`), so an organisation that consents to less, for example
   `Mail.ReadWrite` without `Mail.Send`, still connects: the page shows each
   service's level and what was not granted, and the Outlook tool is started
   with only the granted permissions. `User.Read` is required.

The application's *Overview* shows both values. `admin integrations set
--provider microsoft --client-id <Application (client) ID> --tenant-id
<Directory (tenant) ID>` writes them through the broker; by hand the section
of `/opt/open-habitat/integrations.json` beside `tools` is:

```json
"microsoft": {
  "client_id": "<Application (client) ID>",
  "tenant_id": "<Directory (tenant) ID>"
}
```

Files sync through rclone; abraunegg/onedrive is not used. The MCP tool and
adapter run on the profile's own Node and modules, never `npx`, a global
install or ambient `node`.

The page shows **one device code** for the combined file/Outlook scopes.
After approval, the adapter redeems the grant's refresh token through MSAL and
writes only the MCP tool's native encrypted cache in an unpublished staging
directory. rclone receives its own native token configuration. No host cache or
credential copy is retained. Every native refresh uses the tenant as its
authority. The MCP cache is private to that account, uses the native
headless file-encryption backend, and is pinned by Microsoft's immutable
`homeAccountId`, never by a user name. Each connection's stores are named
`<address>~<tenant ID>` (for example
`~/.config/ms-365-mcp-server/open-habitat/<address>~<tenant ID>/`); the
upgrade that introduced this renames earlier connections' stores in place
at the daemon's next start, without a new sign-in, and leaves synced
directories and fetched files where they are. Pi's own
`~/.pi/agent/mcp.json` holds the server entry; no host connection registry exists.
New agent conversations discover it and the generated personal-data skill;
existing conversations may need a reload.

With a files or sites grant, the same server lets agents search OneDrive,
SharePoint and shared files the person can open, browse folders, and fetch
single files into `~/cloud/microsoft-fetched/<account>/`. The actual grant
controls whether the files area also offers write tools; see
[Microsoft account levels](#microsoft-account-levels). The profile build
rewrites the pinned server's tool metadata to use the delegated `Files.*.All`
and `Sites.*.All` scopes and refuses to build if the upstream metadata changes.

If consent is missing, Habitat shows a link for the tenant administrator:

```text
https://login.microsoftonline.com/<TENANT_ID>/v2.0/adminconsent?client_id=<APP_CLIENT_ID>&redirect_uri=https%3A%2F%2Flogin.microsoftonline.com%2Fcommon%2Foauth2%2Fnativeclient&scope=openid%20profile%20User.Read%20offline_access%20Files.ReadWrite.All%20Sites.ReadWrite.All%20Mail.ReadWrite%20Mail.Send%20Calendars.ReadWrite%20Contacts.ReadWrite%20Team.ReadBasic.All%20Channel.ReadBasic.All
```

Microsoft may show “Unverified” if the publisher hasn’t verified its identity
with Microsoft for this app. Before approving, compare the link’s `client_id`
with the Application (client) ID in Entra or confirm it separately with the
site operator. If the ID or requested permissions don’t match the chosen
access level, stop.

After approval, Microsoft's `nativeclient` page can say “This is not the right
page” and show a phishing warning. That's expected after this redirect; close
it without sharing its address. Check the grant in Entra's *API permissions*.

A Conditional Access policy blocking device code is a different failure; an
administrator must decide whether that flow is allowed. Do not bypass policy.

Each person's daemon runs at most one Microsoft MCP server process, whatever
the number of conversations and accounts. Pi reaches it through area
entries per account in `~/.pi/agent/mcp.json` (`ms-mail`, `ms-calendar`,
`ms-contacts`, `ms-files`, `ms-admin`, `ms-teams`, as the grant permits;
`ms2-…` for a second account), each
running `open-habitat mcp-relay` from the installation's launch selector, and
the relays connect to a socket under the person's
`~/.local/state/open-habitat/mcp/` that only their own Unix user can reach.
An upgrade rewrites an earlier release's single entry into area entries at
the next check, without a new sign-in. Before an agent deletes, sends or
shares a calendar through these tools, the person's browser asks them.
There is nothing to configure.

Keep `bin/open-habitat-mcp-relay` with the product executable. The public
`open-habitat mcp-relay` command replaces itself with this small transport
process, resolved beside the real executable (not through `PATH`). `host apply`
and `host upgrade` stage both into the same generation. A manually maintained
installation must likewise keep both files together, root-owned and mode 0755;
copying only `open-habitat` makes Microsoft tools unavailable. External package
inspectors must accept and verify the additional executable and map its
installed manifest path `open-habitat-mcp-relay` to the archive path
`bin/open-habitat-mcp-relay`, just as they do for the main executable.

The release also carries `bin/iron-proxy`, the pinned, unpatched upstream
iron-proxy that Habitat runs for API keys agents use (ADR 0044; first the
[web search key](#web-search-key-and-iron-proxy)), with its licence, notice and
third-party notices under `licenses/iron-proxy/`. `host apply` and `host
upgrade` stage it into the generation beside the product executable and
authenticate it like the relay; it is run only from
`/opt/open-habitat/current/iron-proxy`, root-owned and not writable by anyone
else, never from a copy elsewhere. A manually maintained installation keeps it
with the other two files, root-owned and mode 0755, and package inspectors map
its manifest path `iron-proxy` to `bin/iron-proxy`.

Connecting offers no choice of folders and copies no files: agents reach
Microsoft 365 files by search and fetch only what they need, as above. A new
account therefore has no `~/cloud/onedrive` or `~/cloud/sharepoint`
directory and runs no rclone sync.

Accounts that an earlier release left syncing OneDrive or SharePoint
libraries keep syncing them. A renewal keeps exactly the libraries whose
first pass ran, under the same local directories and bisync listings, with
the new token; it neither looks for new libraries nor resyncs a healthy
pair. Libraries the earlier folder step offered but nobody chose are dropped
from the account's rclone config at the renewal; local files are never
removed. A level change that turns a synced library to the other direction
(two-way to mirror or back) syncs it both ways once more with the old grant
where needed and then runs its first pass in the new direction. OneDrive
syncs under `~/cloud/onedrive/<account>/`; SharePoint under
`~/cloud/sharepoint/<organisation>--<account>/<site>/<library>/`. Native
listings determine readiness; ordinary sync never starts a new first pass
implicitly. Removal deletes
the native login and Pi entry; files remain unless the person selects Trash,
and the Entra app grant is not revoked.

After deployment, verify with a consenting person: the device code, a file
search and fetch, Outlook drafts, calendar/contacts reads, a second account,
daemon restart, and removal. Also
verify the consent-required link before admin consent and any applicable
device policy. Synthetic tests cannot establish real tenant consent or token
refresh.

#### Optional shared Outlook mailbox reads

Leave `Mail.Read.Shared` off applications intended for personal-mail access
only. The standard setup and consent links do not request it. To enable it,
add **Microsoft Graph → Delegated permissions → `Mail.Read.Shared`** to the
Entra app used by the connection's level. Grant consent in the organisation
where the person connects (for a shared multitenant app, each organisation
that wants this feature must consent separately). Do not add a Graph
application permission, `Mail.ReadWrite.Shared`, or `Mail.Send.Shared`.
The delegated grant is attached to the app's consent, not to one mailbox;
Exchange still decides which mailboxes and folders each signed-in person can
open. The person must already have the appropriate Exchange access.

Reconnect the Microsoft account under **Settings → Data for agents** to use the
new grant, and start a fresh conversation if the current one still shows the
old tool list. Ask for the mailbox by its Microsoft 365 address, for example
`dispatch@example.test`, and name the folder if known. The mail area can list
root folders and children, find messages in a folder, and read a selected
message. These reads do not mark messages read. No shared-mail attachments
as separate tools, drafts, changes, or sending are offered. Files-only guest
connections remain files-only for Outlook. Root or parent folder listings may
be denied if Exchange shared only a specific folder. A known folder ID
(for example `inbox`) can be used to list its messages directly. The pinned
message-read tool uses the mailbox-level message-by-ID endpoint; do not assume
folder-only delegation is sufficient for that endpoint. On denial, check the
address, folder and Exchange access in Outlook; Habitat does not search
personal mail instead. To remove the capability, remove the delegated consent in Entra and
reconnect with the reduced grant.

#### Microsoft account levels

A person chooses a level when connecting, and *Vaihda taso…* changes it later
with a new sign-in. Every token of an Entra application carries all the
permissions consented to that application, whatever a sign-in asks, so each
level is its **own application**, registered exactly as above (single tenant,
public client, the same redirect URI, admin consent) but with the level's
delegated permissions:

| Level | Section | Delegated permissions besides `openid`, `profile`, `User.Read`, `offline_access` |
|---|---|---|
| Täysi (full) | `microsoft` | `Files.ReadWrite.All`, `Sites.ReadWrite.All`, `Mail.ReadWrite`, `Mail.Send`, `Calendars.ReadWrite`, `Contacts.ReadWrite`, `ChatMessage.Send`, `ChannelMessage.Send` |
| Kaikki paitsi viestien lähetys (nosend) | `microsoft_nosend` | `Files.ReadWrite.All`, `Sites.ReadWrite.All`, `Mail.ReadWrite`, `Calendars.ReadWrite`, `Contacts.ReadWrite` |
| Luonnokset, muu vain luku (drafts) | `microsoft_drafts` | `Files.Read.All`, `Sites.Read.All`, `Mail.ReadWrite`, `Calendars.Read`, `Contacts.Read` |
| Vain luku (read) | `microsoft_read` | `Files.Read.All`, `Sites.Read.All`, `Mail.Read`, `Calendars.Read`, `Contacts.Read` |

Every level's application also has `Team.ReadBasic.All`,
`Channel.ReadBasic.All`, `Chat.Read` and `ChannelMessage.Read.All`, beside
`openid`, `profile`, `offline_access` and `User.Read`: the agent finds the
person's teams and channels and reads their Teams chats and the channel
messages of the teams they belong to, delegated, so only what that person
sees. `ChannelMessage.Read.All` always needs an administrator's consent; its
delegated display name is *Read user channel messages* (*Read all channel
messages* is the application permission, which Habitat never requests). The
full level's `ChatMessage.Send` and `ChannelMessage.Send` send into an
existing chat or channel as the person, and each send asks the person in the
browser first.

**Adding Teams to existing applications.** An application created before
Teams messages keeps working with what was consented: sign-ins ask for
Graph's `.default`, which grants what the tenant consented, so nothing breaks
and the cards show Teams as not approved. To bring Teams, add the permissions
above to each level's application and grant admin consent again, in the
operator's own organisation and in every client organisation (the
Organisations dialog's approval links carry the new permissions). People's
connections then gain Teams at their next status check, without signing in
again. A client that will not let agents read Teams approves the links
generated with *Pyydä myös Teams-viestien lukuoikeus* unticked: mail and files
connect, and Teams stays not approved.

The nosend level omits mail and Teams sends, but can still change calendars
(including events that send invitations) and share files. At drafts, only
mail is writable. At read, no service is writable.

For Microsoft files, the following assumes the tenant granted the level's
listed permissions. Graph still enforces the person's access to each item.

| Level | What the `ms-files` tools can do |
|---|---|
| `full` | Search, browse and download; upload, create folders, move, rename, copy, delete and share. |
| `nosend` | Same file access as `full`, including sharing. |
| `drafts` | Search, browse and download only. |
| `read` | Search, browse and download only. |

`upload-file-content` replaces the contents of an existing item;
`create-upload-session` opens a session for a separate upload. The other
write tools are `create-onedrive-folder`, `move-rename-onedrive-item` and
`copy-drive-item`. `delete-onedrive-file`, `share-drive-item` and
`create-drive-item-share-link` require approval in the person's browser
conversation; calls outside an approval-capable conversation are refused.
Editing a fetched local copy does not upload the change.

A level section has the same two fields as `microsoft`
(`admin integrations set --provider microsoft_nosend|microsoft_drafts|microsoft_read`,
or Microsoft 365's guided setup in Palvelinintegraatiot, which walks the
levels still missing one application at a time and saves each at its end);
the tenant is normally the same for all four. You do not need a Full
application: for a read-only deployment, register just `microsoft_read` or
`microsoft_shared_read` with its allowed organisations. Check the saved
sections with `admin integrations list --json`, compare the effective ceiling
with `admin rules list --json`, and check the offered levels under Settings ›
Server integrations. The per-organisation choices distinguish missing apps
from levels blocked by the site. Neither registration nor the site limit
proves Entra consent; the consent link names the exact application and
permissions, and sign-in checks the actual grant.

The level an account shows is read from its grant (the tenant's answer to
each status check), never from what was chosen: an organisation that
consented to less shows what it granted, and a grant matching no level shows
its services one by one. An account keeps using the application its native
configs name; if the operator replaces that application with another one
of the same tenant the account asks to sign in again (`app_changed`). A
connection stays in the tenant it was signed in at: if no section names
that tenant any more, its card says so (`tenant_removed`), its tools stop,
and nothing is redeemed at the new tenant; people connect again there, and
setting the old tenant back resumes the old connections without a sign-in. Read-only files (drafts and
read) are a one-way mirror (`rclone sync`) of the chosen roots: local changes
never reach Microsoft and the next pass overwrites them. A level change that
stops a two-way sync ordinarily runs one more two-way pass with the old
login; if it fails, nothing changes. If a site rule pauses the old grant,
there is no final two-way pass. The new read-only mirror uses its normal
first-pass backup for local differences. Microsoft cannot revoke a single refresh token, so
the replaced login is deleted from the home but stays valid at Microsoft until
it expires or the person signs out of all sessions in their Microsoft account.
The level for files in selected folders only (`Files.SelectedOperations.Selected`)
is not offered.

### Microsoft 365 for several organisations

One server can serve its operator's own organisation and client
organisations with **shared (multi-tenant) applications** registered once in
the operator's own Entra. Each level is again its own application, registered
as above except *Supported account types: Multiple Entra ID tenants*
(*Accounts in any organizational directory* in Entra's older view), not
personal accounts. Its sections have the same two fields; `tenant_id` is the
tenant that owns the registration:

```json
"microsoft_shared":      {"client_id": "<Application (client) ID>", "tenant_id": "<owning Directory (tenant) ID>"},
"microsoft_shared_read": {"client_id": "<another level's client ID>", "tenant_id": "<owning Directory (tenant) ID>"},
"microsoft_tenants": {
  "<own Directory (tenant) ID>":    "Own Ltd",
  "<client Directory (tenant) ID>": "Client One"
}
```

`microsoft_tenants` is the **allowed list**: the organisations the shared
applications serve, by tenant GUID, with the name people see (1–64 printable
characters, at most 32 organisations). The owning tenant is served only if it
is listed. An organisation with a single-tenant section of its own keeps it
for that level; the shared application fills its other levels. An
installation with only the single-tenant sections behaves as before. A
domain name, `common`, `organizations` or `consumers` is never accepted
anywhere; a list the daemons cannot read whole is ignored whole, and
`admin integrations list` reports it as `tenants_invalid`.

The broker writes these as it writes the other sections:
`admin integrations set --provider microsoft_shared[_nosend|_drafts|_read]`,
`admin integrations tenants list|add --tenant-id <GUID> --label <text>|remove
--tenant-id <GUID>` (each with `--dry-run`), and `admin integrations
consent-link --tenant-id <GUID>`, which computes each configured level's
admin-consent link for that organisation's administrator and changes
nothing. While `integrations.browser_setup` is on, a browser administrator
manages the same list from Palvelinintegraatiot › Microsoft 365 ›
Organisaatiot, which also shows each organisation's message and links for
its administrator, and creates the shared applications from Microsoft 365 ›
Tasot › *Useita organisaatioita*: the same guided walk as the single-tenant
one, which saves each level's `microsoft_shared*` section and adds the own
tenant to the list under the name the administrator gives. An operator whose
single-tenant applications are its own may instead switch them to
multi-tenant in Entra (Authentication › Supported accounts) and save the
same client ids in the shared sections, which the guide offers; existing
connections keep their client id and go on without a sign-in, the
single-tenant sections stay, and the switch widens who can approve and use
those applications. Neither the guide nor the broker can see Entra, so a
switch not made there shows only when a client's first person signs in.
The server cannot see whether a client approved: the first person's
sign-in is the test. Approving creates an enterprise application in the
client's Entra, which its administrator can restrict (*Assignment required*)
or remove at any time.

People choose the organisation when connecting; the same address can be
connected in several, each its own connection with its own Pi entries, whose
descriptions and skill name the organisation. Removing an organisation from
the list stops its connections on this server at their next use
(`tenant_removed`); nothing is deleted from homes or revoked at Microsoft,
and adding it back resumes them. Every label is readable by every person on
the server.

**The list is not a security boundary.** A sign-in with a shared application
yields a refresh token bound to the person and the application, not to one
organisation. A program running as that person can use it against any
organisation that approved the same application and where the person has an
account, including one this server does not list or has removed. The list
governs what Habitat's own connect, refresh and tool paths do; it is not a
promise to a client that its data cannot be reached from this server. All of
one person's connections and fetched files live in that person's one Unix
account, where their agent can read and combine them; a client that needs
its data kept apart needs a separate account or server. The application is
a public client: once a client's administrator has approved it, anyone can
start a sign-in for it against that client's users, so the client's own
*Assignment required* and Conditional Access are what limit this. A client
that cannot accept a shared application registers its own single-tenant one
as above. Device code sign-in is often blocked by Conditional Access; a
client that blocks it cannot connect until it allows it.

## Agent telemetry and updates

Open Habitat does not send product telemetry. In browser conversations, the
shipped Pi has no telemetry exporter and runs in RPC mode with
`PI_SKIP_VERSION_CHECK=1`, not `PI_OFFLINE`. Habitat sets
`DISABLE_TELEMETRY=1` for the Claude bridge, sign-in/status, and the
subscription usage helper. The bridge and sign-in/status also set
`CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1`; the usage helper instead sets
`DISABLE_AUTOUPDATER=1` and `DISABLE_ERROR_REPORTING=1` because the broader
environment setting would also block the explicit `/usage` quota fetch.
These settings do not make a conversation offline: providers still receive
model requests, and sign-in, model discovery, and tools still use the network.
Commands and extensions that users run themselves have their own behavior.

When a release brings a newer model in the same family on the same Claude
subscription, no operator migration is needed. The person's daemon can update
only an account default Habitat set at sign-in and still recognizes as its own.
The newer model must appear in both the bundled catalog and the native Claude
Code catalog for that subscription. Opening Habitat or the model picker does
not wait for the subscription check, and a conversation starts with the saved
default. When the bundled catalog contains a possible successor, the daemon
checks the subscription in the background. The open page picks up the result
without a reload. If availability is unconfirmed, the default stays put.
Unmarked defaults, including ones saved before the distinction existed, are
only offered the newer model. The browser shows an automatic change and lets
the person restore the previous model as their own choice. Existing
conversations, workspace defaults and pinned schedule choices stay as they
are. A schedule set to inherit the default still resolves it at launch.

## Agent command search path

Users install optional agent executables in their own `~/.local/bin`. The administrator installs shared tools in `/usr/local/bin` and verifies that `/usr/local` and `/usr/local/bin` are root-owned and not writable by any mapped user or group (for example, `stat -c '%U:%G %a' /usr/local /usr/local/bin` should show `root:root 755` for both). Debian installations may default to group-writable `root:staff 2775`; restrict that access before mapping users. Review provenance and updates because shared programs run with each invoking user's credentials. Browser-started Pi and its children search `$HOME/.local/bin:$HOME/.cargo/bin:/usr/local/bin:/usr/bin:/bin`, then the release's own directories (Claude Code and the core runtime's Taskfleet, workmux and `pi`), with the account's own directories taking precedence. The daemon takes HOME from its verified Unix account binding, not browser input. Configure each user's SSH login shell to use the same ordering if it does not already; systemd does not source shell profiles. Host-managed `gh` and `git` actions still use fixed `/usr/bin` executables and restricted environments, never a user's override. The separately pinned Pi runtime does not come from this PATH.

Before starting the broker, install the tmpfiles policy and establish the base
`/run/open-habitat` (`root:gateway 0750`) and `/run/open-habitat/users`
(`root:gateway 0710`) directories. Systemd tmpfiles restores these after reboot.
The shipped broker and both listener templates require the storage guard.
Both listeners additionally require `open-habitat-binding@<name>.service`,
which takes the broker's ledger lock, refuses incomplete/revoked/unbound state,
and verifies native account, binding config and (with per-user limits) quota
before reconstructing an
**absent** per-user runtime directory with exact named search ACLs. Existing
partial/foreign ACL state is refused, not repaired. `DirectoryMode=0710` is a
fallback, not authorization. After proving the installed boot ordering, enable
`open-habitat-broker.socket open-habitat-broker.service` together; the service
restores committed admitted accounts without waiting for browser login. The
broker reports ready to systemd only after its startup verification, and the
binding gate is ordered after it, so starting the broker and a daemon in one
`systemctl start` works. Leave individual socket instances under broker
control and never enable them: an enabled instance closes an ordering cycle
at boot (instance socket, binding gate, broker, `basic.target`,
`sockets.target`), which systemd breaks by dropping `sockets.target`. Restore and preflight
`open-habitat-daemon@<name>.socket`, `open-habitat-agent@<name>.socket` and
`open-habitat-guest@<name>.socket` for every admitted account: `daemon.sock`
and `guest.sock` stay owner:gateway 0660, while `agent.sock` is owner:owner
0600, all in the same root-owned, non-owner-writable parent. All three units
must be active before starting the daemon service, whichever listener triggers
it; all three named descriptors (`daemon`, `agent` and `guest`) are required.
The agent and guest units explicitly target `open-habitat-daemon@<name>.service`.
`guest.sock` is how other people on the server reach a person's shared
conversations, through the gateway only; the daemon serves it from its own
default-deny route table. A deployment that installs its units itself must
install the guest socket template too, with the same directory and named ACL as
`daemon.sock`, or this release's daemon cannot start.

Each admitted person also gets a secrets companion (ADR 0040): a system
account `<name>-secrets` that the broker creates with `useradd --system`
(own group, no members or supplementary groups, home `/nonexistent`, shell
`/usr/sbin/nologin`) and records in the binding, and the units
`open-habitat-secrets@<name>.socket` and `open-habitat-secrets@<name>.service`.
The socket is `secrets.sock` in the same runtime directory,
`<name>-secrets:open-habitat-gateway` 0660, and its root `ExecStartPre`
(`open-habitat secrets-activation-check <name>`) refuses to bind unless the
binding, the recorded companion account and both units verify. The service
runs as the companion with `ProtectHome=yes`, no capabilities and private
state in `/var/lib/oh-secrets/<name>` (0700, created by systemd at the first
start). The parent `/var/lib/oh-secrets` (root 0755) comes from the shipped
tmpfiles policy and is in the broker's `ReadWritePaths`, because the broker
deletes a person's companion state with them; the companion cannot traverse
the per-user runtime directory and relies on its root activation check for
the socket's owner, mode and directories. It starts only when the gateway
connects. The broker creates missing companions after it has
restored every person's own sockets and after a sign-in; a companion it
cannot create or verify is logged as `broker_guard` with reason
`companion_unavailable` (or `companion_unrecorded` when the ledger could not
be written) and `broker_companion_start` with outcome `rejected`, and the
person's login is unaffected. An existing account of the companion's name
that the ledger does not record is never adopted: if a crash left one between
`useradd` and the ledger write, remove it (`userdel <name>-secrets`) once
nothing runs as it, and the broker creates a new one at its next start. A
deployment that installs its units itself must install both companion
templates and the updated broker unit and tmpfiles policy, allow
`<name>-secrets` system accounts and the `/var/lib/oh-secrets` state tree, and expect the extra socket in each
per-user runtime directory. Person names ending in `-secrets` need an
operator-approved alternative. Names longer than 24 bytes have no companion;
ordinary login remains available.

For the use-directory provisioning upgrade, use `host plan`, `host upgrade` and
`host check`. A declarative installation must stop the old companion service
and socket instances before switching, install the current companion templates
and broker unit, install and apply `tmpfiles.d/open-habitat.conf` before broker
startup (`systemd-tmpfiles --create /etc/tmpfiles.d/open-habitat.conf`), and
reload systemd. The broker write allowlist now includes `/run/oh-egress`.
The parent is `root:root` 0711, with no named or default ACL. Do not pre-create
per-person entries: the root activation gate makes `/run/oh-egress/<name>`
`<name>-secrets:<name>` 2750, and a root:root 0600 `<name>.uid` file containing
only the UID from the committed binding for the service's `EnvironmentFile=`.
No extra groups, ACL grants, control socket changes, ingress, certificate
trust or credential cutover are part of this upgrade.

An earlier unreleased build shipped a Microsoft use socket template
(`open-habitat-secrets-use@.socket`) and a protected Microsoft and web search
key storage that this release removes. Upgrading needs no step: nothing starts
or checks them, the upgrade accepts the retired template in a predecessor
generation, and `host check` does not look for it. An operator who ran that
build may delete `/etc/systemd/system/open-habitat-secrets-use@.socket` once no
`open-habitat-secrets-use@*.socket` instance is active (stopping a person's
companion control socket stops theirs), and,
for each person who tried it, the directories `microsoft` and `egress` in
`/var/lib/oh-secrets/<name>/` once the companion is stopped. A Microsoft
connection moved there is gone: connect it again in Settings. The experimental
switches "Microsoft connection in protected storage" and "Web search key in
protected storage" no longer exist; a saved value for them is ignored. Leftover
`microsoft.sock`, `proxy.sock` or `egress.json` in a person's use directory are
tolerated and removed with it. A web search key that was stored there is not
read back; save it again in Settings.

Verify that the gateway can read status after boot without a Settings visit
and that the mapped user cannot write in the use directory or read the pin or
companion state. Withdrawal/removal stops the companion units before retiring
the use paths; the companion's own `messaging.sock` is removed with the
directory, while any other entry or a foreign path blocks retirement, not
ordinary login.

While it runs, the companion creates the person's messaging use socket
`/run/oh-egress/<name>/messaging.sock` (`<name>-secrets:<name>` 0660, ADR
0043) and admits only the person's kernel UID on it. Its service template
therefore carries `ReadWritePaths=-/run/oh-egress/%i`; a deployment that
installs its units itself must install the updated
`open-habitat-secrets@.service` and restart running companions. A missing
use directory leaves the agent's messaging tools unavailable and the
companion otherwise running. No messaging app is offered unless the operator
installs one, as described for Signal below; until then Settings shows no
messaging tile, and no operator action, package or network access is
needed. Inspect
rejected companion starts and unexpected paths with the units stopped; do not
chmod/chown them into apparent compliance or delete live socket paths. Do not
back up `/run/oh-egress`.

Personal companion status uses the existing app origin and gateway-only socket;
this status change adds no installation steps beyond deploying the release. A
trusted Settings client can POST `/api/v1/account/secrets/status` with the
ordinary Settings session, app Origin and CSRF header, and no query or body.
`ready` means the companion is up, not that any provider connection is isolated.
There is no site status route or credential operation in this release.

A trusted client that already holds its own Settings session can feed the JSON
object `{"session":"<session cookie value>","csrf":"<session CSRF value>"}` directly
to `open-habitat secrets status --origin https://app.example.org --json` on
stdin. Verify the origin before sending a session. Neither the browser profile
nor this CLI/client may run under the managed agent account. Do not copy a
session into a shell command, clipboards shared with agents, logs, or files.
This command does not log in, bypass an ingress access policy, or issue or save
credentials. Use the trusted browser client when ingress requires browser-only
credentials in addition to the Habitat session.

Verify a cold request on each listener, including the first queued request,
after boot and after an upgrade. Run `open-habitat agent environment show --json`
as the mapped user to prove native quota reads under the installed confinement;
`quota.state: unavailable` is not evidence of working quota observation.
Without per-user limits it reports `quota.state: not_in_use` from the installed
storage policy. Installing
templates alone cannot establish a complete multi-user installation; test the
effective gates and both native user managers on the customer host.

Withdrawing a person (Settings › Käyttäjät ja pääsy, the person's Poista… ›
Vain pääsy, or
`open-habitat admin access remove --github-id <id> [--keep-account]`) ends
everything the person's agents could still do without a browser. Once the
withdrawal is accepted:

- their sessions, view addresses and shares end, and the gateway has iron stop
  honouring their proxy token (the model and search keys behind it are not
  usable by anything they left running); the token and any key they saved
  stay on file, so a restore brings back the same ones;
- the broker stops `open-habitat-daemon@<name>.service`, which ends the Pi
  conversations the browser started, and both sockets, and the broker journal
  logs `broker_withdrawal_stop`;
- unless `--keep-account` (the browser's "Jätä Unix-tili käyttöön") is given,
  the broker also locks the Unix account as the removal below does: it
  expires the account (which refuses SSH key logins), disables lingering,
  stops `user@<uid>.service`, terminates the person's sessions and kills
  whatever still runs as the UID, which ends their terminal tmux, Taskfleet
  workers, editor units and cron-started processes, and the journal logs
  `broker_withdrawal_account`. Their crontab and files are not touched, so
  scheduled jobs only start again after a restore.

The home, credentials and files stay either way. Locking is the default
because a withdrawn person otherwise keeps every background route into the
server and its paid provider keys; keep the account only when the person
still needs SSH or their own background work, and know that their agents
then continue without a browser. A withdrawal that cannot complete a step
(daemon stop, account lock, or iron's reload) has already withdrawn access
and stays so, but the reply is `outcome_uncertain` and the journal says
`units_running` or `account_locked_failed`; run `admin access remove` again,
which repeats only the failed steps (the broker also retries the listener
stop each time it starts, before it serves).

Restoring the person (Palauta, or `admin access add --github-id <id>`)
unlocks the account, makes iron honour their token again and lifts the deny.
Lingering and the sockets return with the person's next sign-in. Only an
expiry the withdrawal itself set is lifted: an account an operator expired
for another reason stays expired. A person root re-admits through
`site.json` is unlocked and resumed at their next sign-in instead.

Removing a person from `site.json`'s `identities.admission` and running
`host apply` stops the same units in the same way (it does not lock the
account), once the broker has
observed the reduced admission, unless a browser admission or a listed team
still admits the person. Apply asks the broker, on every run, to stop
everyone root revoked this way or a withdrawal withdrew. Losing a team's
admission (the person left, the team was removed or their record forgotten)
stops nothing. The same run has the gateway suspend the iron token of every
person the broker no longer names in any source; a person a listed team's
admission still names keeps theirs, and so does one who also has a record of
having left a listed team, whom `admin access remove` withdraws completely. If a stop fails, the revocation is
already in force and the person's sessions are gone, but apply fails with
`revoked_listeners_running` and keeps entries closed; read the broker
journal's `broker_withdrawal_stop` and continue the same approved input,
which repeats only the stop (the broker also retries it each time it starts).
Adding the person back to `site.json`, applying, and then their next sign-in
bring the sockets back. An installation gate that refuses socket starts while
a revoked person's socket is active therefore needs no manual cleanup after a
withdrawal or a revocation.

Removing a person (Settings › Käyttäjät ja pääsy, the person's Poista… ›
Henkilö kokonaan, or
`open-habitat admin access remove-person --github-id <id> --login <login>
[--now]`) is a final action beyond withdrawal; the login must name
the id, and neither the administrator themselves nor a person or
administrator `site.json` declares can be removed this way. The gateway ends
access and the person's sessions, view addresses and shares as on
withdrawal (their iron token stops working at once; the token and keys are deleted when the data stage completes), and asks the person's own daemon to disconnect their services:
it revokes Google and Dropbox grants and GitLab tokens with the person's own
tokens, removes Microsoft, mail and calendar, Gitea and other entries
locally, logs their own Tailscale node out of their tailnet, and leaves `gh`'s
token, which goes with the home. The access list shows what it answered as
counts per provider, never account names. The broker then withdraws access as
above and closes the person out of the host at once: it expires the account (which also refuses SSH key logins),
disables lingering, stops `user@<uid>.service`, terminates the person's
sessions and kills whatever still runs as the UID. The home is untouched
until the due time, 14 days later or at once when the administrator chose
immediate removal; until then the administrator may cancel (Peru poisto, or
`admin access cancel-removal --github-id <id>`), which unexpires the account
and leaves access withdrawn and their iron token suspended until they are
admitted again (the unexpired account is usable again meanwhile; run `admin
access remove` again to lock it); disconnected services stay disconnected. At the due time the broker itself,
without another request, deletes the person's crontab, at jobs, mail spool,
user journal files, the files the UID owns on `/tmp` and `/var/tmp` and the
person's persistent agent `/var/tmp` (`/var/lib/open-habitat-tmp/<name>`,
deleted by descriptor like the home), deletes the home by descriptor (it is first renamed to
`/home/.open-habitat-removing-<uid>`, never following a link or crossing a
mount), proves under user quotas that the kernel charges the UID nothing on
the home filesystem and clears its quota record, removes the socket
directory, named ACL entries and `daemon-<name>.json`, runs `userdel`
(without `-r`) and drops the binding. Only then may the UID be given to a
new account, and only while the kernel still charges it nothing. The
gateway then forgets the subject's onboarding receipt, administrator
designation, site key copy and deny, so a person admitted again later gets a
new, empty account and a new onboarding. `admin access list --state
removing` lists removals that are scheduled or under way; the storage view
counts each by usage rather than its limit.

The broker journal logs every stage as `broker_removal` with the subject,
username, stage, outcome and, when held, a fixed reason. A held removal is
retried each hour and when the broker starts, and the access list shows it
as interrupted with the reason:

- `close_failed`: something of the person still runs or the account could
  not be expired; look at `user@<uid>.service` and the UID's processes.
- `admitted`: the person is admitted again; cancel the removal or end that
  admission. `host apply` itself refuses to add a person whose removal is
  scheduled (`admission_removal_pending`, nothing is published): cancel the
  removal first or leave the id out of `identities.admission`.
- `home_unsafe`: the home is not a directory of the committed UID on
  `/home`'s filesystem, or a mount (such as a stale FUSE mount) is inside
  it; unmount it or inspect the home.
- `files_remain`: the kernel still charges the UID blocks or inodes on the
  home filesystem after the deletion; find them with
  `find / -xdev -uid <uid>` on that filesystem and remove them.
- `step_failed`: a deletion or account step failed; the journal's stage
  names which.

While a host upgrade holds its fence (`/etc/open-habitat/upgrade-closed`),
the broker starts no removal and advances none: a removal falling due then,
or one interrupted earlier, waits, and the journal logs `broker_guard` with
`removal_upgrade_deferred`. A removal request reaching the broker meanwhile
is refused. The upgrade requires the people and admission it recorded at its
stop to be unchanged until its acceptance, and a removal changes exactly
those. Removals resume on their usual hourly check after the upgrade has
been accepted and its fence removed.

The broker's unit therefore sees the host's `/tmp` and `/var/tmp` and may
write the cron, mail and journal spools and the agents' persistent
`/var/tmp` parent (`ReadWritePaths` in `open-habitat-broker.service`); a
deployment that installs its own units must keep those paths, and the
tmpfiles policy that creates `/var/lib/open-habitat-tmp` so it exists when
the broker starts. Shared memory under `/dev/shm` is removed by logind
when the person's last session ends. Crash reports under `/var/crash`
(written by the host's crash handler, not the product) are not removed;
delete files there owned by a removed UID if the host collects them.

### Protected Microsoft connections (experimental, off by default)

A person can connect Microsoft 365 so that their agents never hold the
sign-in: it stays with the person's secrets companion, and the person chooses
in Settings what the agents may do. In this release that is finding files in
SharePoint and downloading them, reading and searching the person's own mail,
writing drafts, and reading events and availability on the person's primary
Outlook calendar, including private events. Agents cannot change calendar
events or send, share, move or delete anything.
It is separate from the Microsoft accounts and levels above, which keep
working as they are; nothing is moved between the two.

It takes two switches. Root approves an organisation, and each person turns on
*Protected Microsoft connection* in Settings › Experimental features.

**1. Register the application** in the organisation's own Entra admin center.
Do not reuse an application of the account levels: this one has a certificate
and its own redirect.

1. App registrations › New registration. *Supported account types*: this
   organization only. Redirect URI: platform **Web**, exactly
   `https://<your Habitat address>/auth/microsoft/callback`.
2. Leave *Allow public client flows* at **No**.
3. API permissions › Microsoft Graph › **Delegated**: `User.Read`,
   `Sites.Read.All`, `Files.Read.All`, `Mail.ReadWrite` and `Calendars.Read`.
   Then *Grant admin consent*; to begin with one person, first read *Start with
   one person* below. Use `Mail.Read` instead to allow reading mail without
   drafts, or neither to leave mail out. Never add `Mail.Send`. An administrator
   who wants to avoid a second consent round for eventual calendar changes may
   grant `Calendars.ReadWrite` instead of `Calendars.Read`; Habitat still only
   reads the calendar. With neither calendar permission, files and mail keep
   working under their existing grants and the calendar switch stays locked.
   For an existing installation, add the calendar permission and grant admin
   consent again in each organisation where it is wanted. If the calendar still
   shows as not granted in Habitat, ask the person to press *Sign in again* in
   the protected connection's window. Calendar reading starts off even after
   consent or an upgrade; only the person turns it on.
4. Make a certificate on the server, as root, where nobody else can read it:

   ```sh
   umask 077; d=$(mktemp -d /root/microsoft-app.XXXXXX); cd "$d"
   openssl req -x509 -newkey rsa:3072 -sha256 -nodes -days 365 \
     -subj "/CN=open-habitat-microsoft" -keyout key.pem -out cert.pem
   ```

   In *App registrations › Certificates & secrets › Certificates*, upload the
   public certificate (`cert.pem`), never `key.pem`. If handing it to the Entra
   administrator by email, zip only the public certificate.

**2. Approve it on the server.** Continue in the same shell, with the two
values from the application's Overview page in lowercase:

```sh
tenant="<Directory (tenant) ID>" client="<Application (client) ID>" label="Example Ltd"
jq -n --arg t "$tenant" --arg c "$client" --arg l "$label" \
  --rawfile cert cert.pem --rawfile key key.pem \
  '{version: 1, apps: [{tenant_id: $t, label: $l, client_id: $c, certificate: $cert, private_key: $key}]}' > apps.json
state=/var/lib/open-habitat-gateway
install -o open-habitat-gateway -g open-habitat-gateway -m 0600 apps.json "$state/microsoft-apps.json.new"
mv "$state/microsoft-apps.json.new" "$state/microsoft-apps.json"
```

The gateway reads the file at every use, so nothing is restarted. For another
organisation add an entry to `apps`, at most one per tenant. The gateway
refuses the whole file, and people see that no organisation is approved, when
it has another owner or a wider mode, an unknown field, an uppercase or
repeated ID, or a label that is empty or over 64 characters. When it can be
read but an organisation's certificate has expired, is not RSA of 2048 bits or
more, or does not match its key, that organisation's sign-ins and renewals
fail and the gateway log says `invalid_certificate`. Remove the working
directory once people can sign in.

**Changing things later.** To renew a certificate, upload the new one to Entra
beside the old, replace the file, and delete the old one from Entra a day
later. To withdraw an organisation, remove its entry: the next call from any
agent is refused, and people are asked to disconnect. To remove a person's
access at Microsoft as well, revoke their sessions in Entra; disconnecting in
Habitat deletes the sign-in from the server but does not tell Microsoft.

**Start with one person.** Before granting consent in *App registrations*,
find the same app under *Enterprise applications › Properties* and set
*Assignment required?* to **Yes**. Assign that person under *Users and groups*.
Microsoft refuses the sign-in of everyone else, with one exception it
documents: a Global Administrator does not need an assignment. Add people there
one at a time. In Habitat every person still has their own switch, off until
they turn it on.

**Stop everything at once.** As root:

```sh
mv /var/lib/open-habitat-gateway/microsoft-apps.json{,.stopped}
```

The next call of every agent is refused, on every connection. Move the file
back to continue. The site rule `experiments` without `microsoft-protected`
does the same and tells agents that the administrator has paused it. To close
Microsoft's side as well, set *Enabled for users to sign-in?* to **No** in the
application's Properties, and revoke the consent under *Permissions* and the
people's sessions under *Users*. A token Microsoft has already given can live
for an hour or more, and only the first command stops its use here at once.

A person's sign-in is in `/var/lib/oh-secrets/<name>/microsoft`, readable only
by their companion. Leave it, and `microsoft-apps.json`, out of ordinary
backups: restoring an old copy brings back a sign-in that has since been
renewed, and the person signs in again anyway. A stopped gateway also stops
these connections for agents.

### Signal linked devices (experimental, off by default)

People can link their own Signal account to their secrets companion as a
linked device (ADR 0043). After that, their agent can read new plain text in
the chats they pick in Settings and send a text to those chats as them.
Signal is offered only once the operator installs the pinned signal-cli, and
only on amd64: upstream ships no Linux arm64 build of it.

Before offering it, review Signal's terms of service, the privacy
consequences and the account risk with the people who will use it, and
decide explicitly to allow it. signal-cli is an unofficial client. Signal's
terms restrict unauthorized and automated use, and a linked device can read
and send beyond the chats a person picks if it is misused. The opt-in and the
risk text in Settings do not replace that review. Open Habitat has qualified
the adapter offline only. It has not been tested against Signal's service.

Open Habitat does not ship signal-cli. It is GPL-3.0 software and its native
build bundles libsignal (AGPL-3.0). Running the unmodified upstream binary
as a separate program does not oblige the operator to anything, but anyone
who redistributes it, for example inside an image, takes on the
corresponding-source and notice obligations for the whole binary. The pin is
recorded in `operator-pins/signal-cli/pin.json`. To install it, as root on the
host:

```sh
v=0.14.11
base=https://github.com/AsamK/signal-cli/releases/download/v$v
work=$(mktemp -d) && cd "$work"
curl -fLO "$base/signal-cli-$v-Linux-native.tar.gz"
curl -fLO "$base/signal-cli-$v-Linux-native.tar.gz.asc"
gpg --recv-keys FA10826A74907F9EC6BBB7FC2BA2CD21B5B09570
gpg --verify "signal-cli-$v-Linux-native.tar.gz.asc" "signal-cli-$v-Linux-native.tar.gz"
echo "ec27e647a24fc308fa538bdedc5e47bb3029d4736993f3a067e5ffa3b834310a  signal-cli-$v-Linux-native.tar.gz" | sha256sum -c
tar -xzf "signal-cli-$v-Linux-native.tar.gz" signal-cli
echo "0094acf1621948c083079c88bc58c418483c345f3dec6b29cb956c7cb76d8759  signal-cli" | sha256sum -c
install -d -o root -g root -m 0755 /usr/local/lib/open-habitat /usr/local/lib/open-habitat/signal-cli
install -o root -g root -m 0755 signal-cli "/usr/local/lib/open-habitat/signal-cli/signal-cli-$v"
systemctl try-restart 'open-habitat-secrets@*.service'
```

Creating `/usr/local/lib/open-habitat/signal-cli` is what offers Signal. A
companion checks at start that every directory from `/` down and the binary
belong to root and are writable by no one else, and that the binary has the
pinned size and SHA-256; the adapter checks again before each start. If
anything fails, Signal shows "operator action required" in Settings and
nothing runs. Sign-in and the companion's other connections are unaffected.
Companions read the install only when they start, hence the restart.

What the installation must also provide:

- Outbound HTTPS from the host to Signal's service for the companion
  accounts (the companion unit already allows IP sockets). No inbound port,
  unit, socket, account, group or package is added.
- Memory and CPU for one signal-cli process per person with a linked device
  while their companion runs, and briefly one more during a link attempt.
- Backups must leave out `/var/lib/oh-secrets/*/messaging/`. It holds the
  device's keys, and a person recovers by linking again, not by restoring.

Each companion runs signal-cli as its own account, in
`/var/lib/oh-secrets/<name>/messaging/signal/`. Linking uses the QR code in
Settings and never registers a number or takes over the phone. The session
downloads no attachments, stories, avatars or stickers and sends no read
receipts. When a person disconnects, the local state is deleted at once, and
Settings tells them to also remove "Open Habitat" from the phone's Linked
devices list; the adapter cannot unlink the device on the provider's side.
If the phone removes the device first, the person sees "relink required".

Upgrades: an Open Habitat release accepts exactly one signal-cli version. A
release that raises the pin names the new version in its notes and in
`operator-pins/signal-cli/pin.json`. Install the new binary beside the old one
before upgrading; the upgraded companions then use it, and the old file can
be removed. Until the new file is installed, Signal shows operator action
required, and linked devices and picks are kept. signal-cli releases older
than about three months may stop working when Signal's servers change, so an
installation that does not upgrade Open Habitat for longer than that may
find Signal unavailable. Never install an older signal-cli in place of a
newer one: signal-cli migrates its state forward only, and a device last
opened by a newer version asks to be linked again. For an emergency stop,
remove the directory and restart the companions. Signal then disappears
from Settings and the agents' tools, and the devices stay on disk until the
directory is reinstalled or the people disconnect.

## Start and prove first use

After successful apply, inspect the selected version and administrative readback:

```sh
/opt/open-habitat/current/open-habitat version --json
/opt/open-habitat/current/open-habitat admin settings show --json
/opt/open-habitat/current/open-habitat admin users list --json
```

Apply has already set the declared nonzero quota (per-user limits only) and
started the units. Keep
those values in the site if using declarative convergence. Optionally set the
unmanaged displayed name with `admin settings update --name <name> --json`.
Check the real HTTPS ingress with certificate validation, then sign in as an
admitted identity and inspect the new account, quota, home and daemon socket.
A deferred administrator holds the role from that first sign-in. The person's
native Pi/provider authorization remains a separate first-use step. A redirect
from `/auth/github/start` alone proves neither callback nor sign-in.

### SSH login into a Habitat account

Unless the site declares otherwise, the broker gives each Habitat account
`/usr/sbin/nologin`. This refuses shell sessions and commands, not SSH
authentication. On stock Ubuntu 24.04 OpenSSH with `UsePAM yes`, a locked
password does not prevent public-key authentication. The person or their
agent can write their own `~/.ssh/authorized_keys`, and `ssh -N` can forward
ports without starting a shell.

For browser-only access, set an explicit `AllowUsers` allowlist in the
system's `sshd_config` (or an included drop-in) containing only the Unix
accounts that should have SSH access. Do not list Habitat accounts unless
you intend to grant them SSH access. Check the effective rules, including
existing drop-ins and `Match` blocks: multiple `AllowUsers` directives add
patterns, so a broad existing entry must also be tightened. Keep your
current admin session open, run `sshd -t` before reloading, and verify in
new connections that an allowed operator can still sign in and a Habitat
account is rejected at authentication. Close any existing connections for
accounts whose access you removed; the allowlist applies to new logins.

To permit interactive SSH for a specific Habitat account, allow that Unix
user in `sshd` and declare the subject's interactive shell in the site:

```json
"identities": {
  "admission": ["123456"],
  "login_shell": {"shell": "/bin/bash", "subjects": ["123456"]}
}
```

Each subject must also be in `identities.admission`, so that removing
someone's admission in the same file also removes their shell. The shell
must be listed in `/etc/shells` and be a root-owned executable. Host apply
publishes the declaration to the broker and then changes existing accounts
with `usermod`: a newly named person's account gets the shell, and an
account whose subject is removed goes back to `nologin`. That holds once
apply has completed: an apply that fails or is interrupted on the way may
leave a removed person's shell in place, so rerun it until it succeeds.
Remove that Unix account from the SSH allowlist separately; neither a shell
change nor removing Habitat admission revokes SSH access. A person who signs
in for the first time afterwards is created with the shell their entry
says. The broker accepts exactly the declared shell for a named account and
`nologin` for every other; a shell changed by hand, or by `chsh`, is account
drift that stops broker startup until apply or root puts it back.

The product sets only the shell. SSH policy and `sudo` are operator
responsibilities outside Open Habitat. Grant `sudo` with a rule that
names the user in `/etc/sudoers.d/`, not by adding the account to the
`sudo` group: the broker refuses any Habitat account with a supplementary
group, and such an account stops broker startup. Browser sessions, the
browser shell and every agent run as that same Unix user. If it can use
`sudo`, anyone or anything that reaches it through the browser can become
root just as an SSH session could. Grant `sudo` only if you trust that
person's browser access with root.

A release upgrade publishes no declaration. Change `login_shell` with host
apply, before or after the upgrade; an upgrade plan whose site declares a
change that apply has not published reports `upgrade.login_shell` as
`login_shell_not_applied`. An operator binary older than this field refuses
a site that contains it, so upgrade first and add the field afterwards.

`/healthz` shows a responding service, not a fully functional installation. `/readyz`, `admin readiness show` and `doctor --component gateway|daemon --json` do not prove provider access, quota enforcement or user isolation. Do not treat their foundation responses as deployment approval.

## Daily operation and recovery

- **Version and upgrade:** identify the running binary with `version --json`
  and `readlink -f /opt/open-habitat/current`. Ordinary apply is not a release
  upgrade and never silently switches a predecessor. Use the explicit named-release upgrade above; it accounts for native work,
  not just the gateway. The `current` selector and the broker ledger change
  only through it and through apply; what to do when either stops is in
  [When a host operation stops](#when-a-host-operation-stops). The older
  `maintenance enter` command is only an unrelated marker; it is not the
  installer HTTP fence or a request drain.

- **Recovered browser load failures:** `journalctl -u open-habitat-gateway.service -o cat --since today | grep '"event":"client_load_failed"'` selects browser reports. `phase` distinguishes a first-load landing from a retained stale view; `read` and `reason` identify the first failed read in that episode (session, snapshot, onboarding, or identity pairing; network, HTTP, invalid reply, deadline, or identity mismatch). `status` is the observed HTTP status when available, otherwise 0. `read_duration_ms` is elapsed time in the failing load attempt, `episode_duration_ms` is time from entering the failure state to a validated recovery, and `attempts` counts that failed attempt and subsequent load attempts. Durations saturate at one day and attempts at 10,000. `online` is the browser's hint at failure, not evidence that the host was reachable. Reports are untrusted client observations, not server diagnoses. `user` is the authenticated account when reporting, not proof of the identity at failure; `request_id` joins the reporting POST, not the failed read. The browser keeps only one volatile episode and sends once after a matching session/snapshot pair succeeds. Closing/reloading the tab, a login requirement, a lost report, or rate limiting can leave no event. No anonymous reports are accepted. The gateway budget allows a burst of 20 and refills one report every three seconds across the installation; it returns 429 when exhausted. Nothing is retried and no UI changes depend on delivery.
- **Logs and failures:** `journalctl -u open-habitat-gateway.service -u open-habitat-broker.service --since today` and `journalctl -u 'open-habitat-daemon@<username>.service' --since today` read classified JSONL stderr diagnostics. Mutating, failed, refused (4xx with Habitat's own error reply) and slow (≥250 ms) requests appear as `http_request` records; `slow: true` marks those over 1 s, and a gateway and daemon record with the same `request_id` belong to one browser request (for example `journalctl -u open-habitat-gateway.service -u 'open-habitat-daemon@*' -o cat | grep '"request_id":"<id>"'`). A refusal or failure carries its fixed error code in `reason` (for example `slack_excess_scopes`), and a Slack scope refusal also carries the bounded `excess_scopes` names; routes name Habitat's fixed places and mask only identifiers. To find why a request was refused, select its `request_id` across the gateway and daemon journals where both have a line, or list one person's refusals in a time window with `journalctl -u open-habitat-gateway.service -o cat --since '<start>' --until '<end>' | jq -c 'select(.event == "http_request" and .user == "<username>" and .reason != null)'`; the same query on `open-habitat-daemon@<username>.service` shows the refusals that reached the daemon, carrying the same code as the gateway's line. Restrict journal access and retention. For failures, inspect `systemctl status` of the corresponding socket/service, `journalctl`, socket owner/mode and parent ACLs, quota enforcement and free space, config owner/parent paths, OAuth callback/HTTPS and pinned Pi selector. Broker startup refuses pending or drifted ledger, shared ACL/parent or quota state; investigate it rather than deleting state or blindly restarting. One account whose own home (anything but owner-owned `0700`), runtime sockets or units do not verify is instead left out while another account verifies (or, when none does, only if every failure is in a home or socket the person owns): the broker serves everyone else and gives the left-out person no companion, logs a `broker_guard` record with `outcome: skipped` and that account's `user`, and `host check` lists it as a `binding_unverified` warning. That person cannot sign in until the drift is repaired and the broker restarted; the broker never loosens or repairs a person's home itself. A broken administrator state stops gateway startup; invalid session state may discard sessions and require login. These are troubleshooting records, not the gateway security audit described below.
- **OS updates and service restarts:** keep Ubuntu's unattended upgrades on.
  After a library update, needrestart restarts the services still using the
  old library, and a restarted `open-habitat-daemon@<username>.service` ends
  every turn that person has running. Apply and upgrade therefore install
  `/etc/needrestart/conf.d/open-habitat.conf`, which has needrestart list the
  `open-habitat-*` services as needing a restart but never restart them
  itself; apply puts the file back if it is changed or removed. The update
  still reaches people's agents: the daemon stops a conversation's Pi after
  ten minutes idle, and the next turn starts a new one with the updated
  libraries. The product binary is statically linked, so the gateway, the
  broker and the daemon process itself have no shared library to refresh.
  Other long-running programs in a person's daemon, such as integration sync
  clients or a browser shell or editor of someone without a lingering user
  manager, keep the old library until that daemon restarts. That happens at
  the next named-release upgrade or reboot, or when you restart it yourself:
  `needrestart -r l` lists the waiting services, and
  `systemctl restart open-habitat-daemon@<username>.service` restarts one
  person's daemon. Choose a moment when that person has nothing running,
  because the restart ends their turns. Programs in a person's own user
  manager (SSH sessions, a lingering person's shells and editors) are never
  restarted automatically by Ubuntu; they pick up the update when they are
  restarted or at reboot.
- **Per-person resource limits:** the person's PAM login sessions and
  lingering user manager run in `user-<uid>.slice` (shells,
  tmux, editors, Taskfleet workers) and their Open Habitat daemon
  `open-habitat-daemon@<user>.service` with every Pi conversation and every
  build, test or server its tools start. The broker writes the daemon's
  `Slice=` drop-in when it binds the person and removes it with them; for
  people bound earlier, apply, upgrade and every broker start add it, and
  the daemon restart that follows moves them. One drop-in therefore bounds each person separately,
  for example `/etc/systemd/system/user-.slice.d/50-budget.conf`:

  ```ini
  [Slice]
  MemoryMax=8G
  MemorySwapMax=0
  TasksMax=4096
  CPUWeight=100
  ```

  followed by `systemctl daemon-reload`; a running slice takes the new values
  at once. Choose values that leave the gateway, broker and system services
  room. When a person reaches `MemoryMax=`, the kernel OOM killer chooses
  among that person's processes only, normally the largest build or test; the
  daemon stays up and other conversations continue, and if the daemon itself
  is chosen systemd restarts it, ending that person's turns. Without such a
  drop-in nothing is limited, as before. Do not put limits on the daemon unit
  itself: apply and the broker refuse any other drop-in on product units.
- **Cloud instance metadata:** the broker denies `169.254.169.254`,
  `fd00:ec2::254` and `fd20:ce::254` in each bound person's
  `user-<uid>.slice`, including on a normal upgrade for existing bindings.
  This is an exact list, not discovery of every cloud's metadata service. It covers the daemon and the workloads it launches
  (including the page reader's own proxy and headless browser), the user
  manager and login sessions in the slice. Keep administrator drop-ins
  separate. Do not set `IPAddressAllow` for a range that contains a metadata
  endpoint on those units or their parent slices: the allow wins. `host
  check` distinguishes an installed file, a loaded policy, an overlapping
  allow, and missing, unsupported or unobservable cgroup BPF attachments.
  Seeing a BPF attachment is not a packet test; the check never sends
  requests to metadata. Use controlled endpoints on a disposable VM for
  traffic qualification. Do not override iron's default metadata deny or
  configure an unrestricted upstream proxy for iron.

  On a host that uses the metadata address for DNS, enable `systemd-resolved`
  and point `/etc/resolv.conf` to `/run/systemd/resolve/stub-resolv.conf`.
  Clients query `127.0.0.53`; the system resolver contacts the upstream from
  outside the slice. Do not use the flat upstream resolver file or allow the
  metadata address as an exception. For rootless containers, configure and
  test the runtime's DNS forwarding separately: its resolver must reach a
  host stub or trusted DNS forwarder from the container namespace, not copy
  the blocked upstream address into the container. Restrict any extra stub
  listener to the intended container network; do not expose a recursive DNS
  listener to the public network.

  This is protection for sockets created by workloads in the slice, not a
  boundary around the account. System cron and `at`, services or proxies
  outside the slice, and sockets handed in from outside it are not covered.
  Do not attach a cloud role to this host whose credentials people must not
  be able to use. Withdrawing web access with `--keep-account` leaves the
  block in place; full removal clears the block before the broker releases
  the UID.
- **Free space without per-user limits:** nothing stops one home from filling
  the shared filesystem. Watch `df -h /home` (the administrator storage page
  shows the same figures) and act before it is full: a full disk makes every
  person's writes fail with "no space left", and on a single filesystem it can
  also stop journald, the broker's and gateway's state writes and package
  updates. The product does not reserve space or clean anything up for you.
- **Backups:** back up `/home` with ownership, ACLs and user credentials
  protected; `/var/lib/open-habitat/broker` as **one consistent snapshot**
  including its monotonic head and an independently retained high-water
  record; `/var/lib/open-habitat-gateway`; each `/var/lib/oh-secrets/<name>`
  companion state directory with ownership and permissions preserved and
  credentials protected, **excluding `/var/lib/oh-secrets/*/messaging/`**;
  the protected gateway configuration/TLS secrets; the UID-pool and
  quota/boot policy; and the selected release and Pi runtime provenance.
  Keep backup keys separate from the server. Do not back up `/run` as
  persistent authority. Test a restore offline and reestablish UID/GID,
  quotas, ACLs and socket activation before reopening ingress. A stale broker
  ledger can reassign another person's UID: if the snapshot's high-water
  cannot be proved current, do not restore it onto a host with newer
  identities. There is no supported one-command recovery or rollback operator
  for arbitrary installations. Removing a person deletes their home for good
  (see removing a person above): the product hands nobody a copy, so only a
  backup taken before removal can recover the home. Keeping, protecting and
  expiring that backup is the operator's responsibility. Lost session state
  requires new browser login; lost native home/history or credentials cannot
  be recreated from the release archive.

Local automation invokes the shipped host operator. Its lock, qualification
and broker transactions are what keep two changes from interleaving and a
UID from being allocated twice, and a script that edits the same state
directly has none of them.

### Gateway security audit

Run `sudo open-habitat host audit show --json` on the host. The result
contains `data.events` (ordered by recorded time) and `data.public_reads` (one
count per UTC day and non-secret link ID). A browser administrator role alone
cannot read this host-level data. Treat the output as private: it contains
account identifiers, IP addresses and browser-supplied User-Agent strings.

Security records cover sign-in refusals and successes, created and ended
browser sessions, passkey enrollment through a sign-in link, device-link
mint/cancel/redeem, browser administrator writes, and root gateway-control changes. Browser events use the same
trusted-proxy address resolver as sign-in throttling, but keep the resolved
IPv6 address rather than its rate-limit prefix. An identifier is omitted when
unknown; `attempted_subject` is an unverified passkey claim, not proof of
identity. Root control operations and automatic expiry cleanup have no browser
address or User-Agent. Expiry is recorded when the gateway removes the ended
session, not by a scheduled timer. Unmatched anonymous refusals are sampled
(burst 32, one more per second). Device link mint and cancel auditing is
limited to eight per account per UTC minute; cancellation with nothing to
cancel is not recorded. A refused operation can still have partial
effects; inspect the related operation and diagnostics before retrying it.

A public read is a successful GET on published content, including an offer
page, file, or asset. It is not a unique visitor or a completed download.
Redirects, HEAD requests, and failures do not count. The public stream holds
only the UTC day and non-secret link ID, with no reader or owner identity,
IP address, User-Agent, path, or link token.

The gateway appends separate 0600 JSONL streams under
`/var/lib/open-habitat-gateway`: `audit-security.jsonl` for attributed events,
`audit-unattributed.jsonl` for attempts without a verified subject, and
`audit-public-reads.jsonl` for counts. Each keeps an active and one previous
segment (`.1`), up to 8 MiB each (48 MiB total). Unattributed traffic and
public reads cannot rotate out attributed events. There is no guaranteed
number of days; the oldest UTC day's read counts can be partial. A nonzero
`data.skipped_records` signals damaged lines omitted from the report. Export
securely before rotation if you need longer retention, and set a deletion
policy for exports.
Writes are queued and best-effort, not a tamper-proof ledger. A restart can
lose queued records, and a saturated queue or storage outage can lose new
records without blocking requests. Look for
`security_audit_write_failed` in the gateway journal and check the state
filesystem's space and permissions if records stop appearing.

### Account names

A person's first sign-in creates their Linux account, named after their
GitHub login in lower case (or `gh<numeric id>` when the login is not a
valid account name). When that name is already in use on the server, most
often because it is the installer's own SSH account, give the person
another name before they sign in:

```json
"identities": {
  "admission": ["123456"],
  "account_names": {"123456": "habitat_admin"}
}
```

The subject must also be listed in `identities.admission`; a person
admitted only from the browser or through a team gets the login-derived
name. A name is 1 to 32 characters from `[a-z0-9_-]`, starting with a
letter, unique in the site, and must not end in `-secrets`, which names
secrets companions. `host check` and `host plan` report
`identities.account_names` as `account_name_occupied` while a local user,
group or home of that name exists, and apply does not start until the name
is free. An existing account is never taken over or renamed: once the
person has an account, their entry may only keep that name, so apply
refuses a different name (`account_name_bound`) or removing the entry while
the person stays listed in `identities.admission` (taking them out of that
list takes the entry with it; their account keeps its name), and refuses another person's account name or
companion (`account_name_taken`). The declared name is what appears in
`/home`, in SSH logins and in the administrator's lists; the person's
GitHub profile name is unchanged.

### First sign-in refused: account name taken

An admitted person's first sign-in creates their Linux account, named after
their GitHub login in lower case (or `gh<numeric id>` when the login is not a
valid account name). When that name is already in use, the broker refuses and
never takes over the existing account: it may be an administrator's SSH
account, a service account or another person's. The person is told that the
server could not create their account because the name is taken, and that
the server's log tells you what to do; they are not told the name. The gateway journal names it:

```text
"event":"oauth_callback","outcome":"rejected","reason":"broker_denied",
"broker_operation":"ensure","broker_reason":"name_collision",
"user":"<account name>","next_step":"declare_identities_account_names"
```

The broker's line for the same attempt says where the name is taken:
`broker_guard` with `reason=name_occupied` (a local user or group of that
name exists, or a home, daemon configuration or socket directory under it), `name_bound` (another Habitat
person has that account name or it is that person's secrets companion), or
`name_reserved_suffix` (the login ends in `-secrets`, which is reserved for
companions).

Give the person another account name in `identities.account_names` (see
[Account names](#account-names)), run `host plan` and apply it, and ask the
person to sign in again. The refused name in `user` is usually their GitHub
login in lower case; `admin access lookup --login LOGIN` gives their numeric
id. A person admitted only from the browser or by a team is added to
`identities.admission` as well, since only that list can carry a name. Do not edit the broker's state by hand:
the next apply replaces it with the site's declaration.

A refusal with `broker_reason=uids_exhausted` and the broker's
`reason=no_available_binding` is different: every UID in the site's pool
(`identities.uid_min` to `identities.uid_max`) is used or still charged on
the home filesystem, so no new account fits. The person is told the server
could not create their account. Removing people who no longer use the server
frees UIDs once their removal has finished.

### When a host operation stops

`host prepare`, `host apply` and `host upgrade` record each operation in
root's journal, `/var/lib/open-habitat/host`, and from the moment one starts
stopping things, any failure leaves HTTP entry closed (`entry_closure` in the
result says whether that closure was verified). The fence keeps people out of
a half-changed host. The journal, its receipts and the upgrade proof record
what was intended and what the host held beforehand, so that the same
operation can be finished and checked. While an operation is unfinished,
`host check` reports `operation.fence / recovery_required`; that only says
the fence is held.

Being fenced is an outage: nobody can sign in, and running agents were
stopped. The way out is forward, by finishing the operation that holds the
fence. There is no force, reset or supersede command, because none of them
could know which half-finished state it was declaring good, and deleting a
fence or a journal opens the host without that knowledge. So read the
operation first (`host operation show <id> --json`; a phase there is durable
intent, not proof the step completed), find what stopped it, repair that
condition on the host, and continue:

- a prepare at `session_restarting`:
  [Continuing a preparation stopped at session restart](#continuing-a-preparation-stopped-at-session-restart);
- an apply, with the same inputs and its original approval, or by one of the
  two corrected-release routes below;
- an upgrade:
  [Continuing a stopped upgrade](#continuing-a-stopped-upgrade).

Whatever the repair, a few things have to be true afterwards, and they are
the reason for every refusal in this area. Each person still has their own
account, UID, home and data; the broker ledger is what ties them together,
which is why it is never edited, reseeded or restored from an older copy to
get past a check. Sign-in, the separation between Unix users and TLS
validation work as before. The installed bytes are the ones the release
manifest authenticates. A refusal that still stands after its cause is
understood, with no supported route past it, is a product defect, and the
closed host is an outage for as long as that lasts: report it, and tell the
administrator at once what is down and what the options are. A repair
outside the supported commands is theirs to decide;
[Continuing a stopped upgrade](#continuing-a-stopped-upgrade) says what has
to be verified and kept aside before one.

### Rootless container session prerequisites

The container profile needs kernel user namespaces, disjoint subordinate UID/GID
ranges for every mapped account, `newuidmap`/`newgidmap`, cgroup v2 and a native
systemd user manager with linger. Set per-tenant budgets on `user-<uid>.slice`;
container memory controls must run inside a delegated user service/scope. A
setuid child of the gateway alone is not a delegated session. Supply each user
`XDG_RUNTIME_DIR=/run/user/<uid>` (owned by that UID, mode 0700) and their own
user bus. Never supply another user's runtime directory or a rootful socket.

The authenticated container profile includes its session initializer and user
unit. Apply publishes `runtime/` at the immutable profile path
`/opt/open-habitat/profiles/containers` and installs its authenticated
`open-habitat-containers.service` in the system user-unit directory.
Each mapped user enables/starts it in their own manager **before their first
container**: `systemctl --user enable --now open-habitat-containers.service`.
The enabled user unit then runs after each boot; apply never starts it as root
or enables it for unrelated local accounts.
The profile's compose provider reruns the idempotent initializer before each
invocation, including after a native pause-process loss/reset/migration. Before
direct `podman run` after such an event, rerun `bin/initialize-netns` in that
user's manager. An active oneshot alone cannot attest the native pause process. A
nonempty, uninitialized namespace directory is refused, not forcibly cleaned.

The initializer pre-binds the namespace parent in Podman's persistent rootless
mount namespace. Podman 4.9's `keep-id` path otherwise binds a child before
initializing that parent and can duplicate mounts at teardown. This does not
suppress cleanup errors or mount/unmount anything as host root. The profile's
`bin/podman-compose` is the qualified provider; the old Ubuntu 1.0.6 provider
does not remove networks on `down` and is not installed by this profile. Use the
explicit provider path (or its selected profile PATH) rather than assuming any
ambient `podman compose` provider is equivalent. Customer OCI images, Moodle
application dependencies, database contents and credentials remain separate
inputs, not part of the tool profile.

The qualified provider defaults to `--in-pod=false`: Podman 4.9 rejects per-service
`userns_mode: keep-id` combined with compose 1.5's default pod grouping. Ordinary
Compose containers retain their separate namespaces. An explicit later
`--in-pod=true` overrides that default but is not the qualified keep-id workflow.


### Continuing an activated apply after gateway config_io

If a running apply stopped at `converging` because `/etc/open-habitat` was
root:root 0700 without ACLs, keep ingress closed and use the independently
verified corrected product package. Inspect `stat`/`getfacl` first, then as
root run only `chmod 0711 /etc/open-habitat`. Keep site, secret source files,
runtime pins and installed generation unchanged: the directory mode is the
whole defect, and everything else the apply wrote is still what its journal
says.

Inspect the original journal with `host operation show <id> --json`, then use
the new product's `host check --site /etc/open-habitat/site.json --json`.
The parent error must disappear; `operation.fence / recovery_required` and
unready gateway/control checks remain expected until continuation. This route
continues with the original approval, not a new plan ID. Invoke:

```sh
"$oh" host apply --site /etc/open-habitat/site.json \
  --approved-plan <ORIGINAL_APPLY_APPROVAL> --output=jsonl
```

The successor may finish only late apply phases (`converging`, `verifying`,
`verified`) with matching durable receipt/fence and original approval. It
reconstructs the original protected-input binding using the trusted installed
executable's digest; changed site values or protected secret-file
identity still refuse. An apply interrupted under a product that still bound
the release key cannot be continued by one that does not.
It does not publish the successor binary or rerun apt/initialization/activation:
it verifies installed config/generation, closes HTTP entry, applies only the
bounded gateway unit policy repair described below, verifies units, clears
the two failed gateway/revoke unit start limits, starts their fixed units,
converges settings and verifies native postconditions before reopening entry.
The same operation ID/approval must complete with a higher sequence; an exact
retry verifies completion without restarting services. Split or unknown state,
earlier phases and changed inputs remain fenced. The installed service binary
stays the original approved product; the corrected operator is used for future
maintenance. An installed product replacement requires a separately qualified
successor upgrade, not this repair.

Require successful terminal `applied` (or verified `no_change` on repeat),
completed operation, `host check`, active broker/gateway/revoke units and
CA-validating public `/healthz` before the normal reboot/post-boot checks.
The reboot comes after that result, not before it. Browser OAuth and provider
authorization are not shown by this recovery; they still need the admitted person's browser.


### Continuing an apply stopped before publication

Releases up to `v0.1.0-pilot.8` staged generations under `/var/lib/open-habitat`
and failed with `host_observation_unavailable` (EXDEV) where `/var` is a
separate filesystem, leaving a running apply fenced at `staging` with entry
closed. Such an apply, or any apply fenced at `started`, `quiescing` or
`staging`, has published nothing that a fresh apply would not repeat: it closed
HTTP entry, may have installed Ubuntu minimum versions and removed its private
stage. A corrected release continues that same operation under a new approval.

Keep ingress closed. Deliver the successor release and product package as for
a fresh installation, change only `site.release` to the successor and run its
operator:

```sh
"$oh" host apply --site /etc/open-habitat/site.json --dry-run --json
"$oh" host apply --site /etc/open-habitat/site.json \
  --approved-plan <NEW_APPLY_PLAN_ID> --output=jsonl
```

The preview reports `operation.fence: pass /
apply_prepublication_continuation_verified` and names the fenced operation
under `plan.continuation`. Approve that new plan ID; the original approval
refuses with the new product. The plan binds the exact journal record, so any
change to the operation makes it stale. Under the lock the operator observes
the plan again, requires that nothing was published or initialized (no
generation, selector, profile link, Pi or editor selector, broker state,
installation identity or gateway configuration, and no staged journal file),
then records the new approval and input binding on the same operation ID with
a higher sequence and runs the whole apply. The result is `applied` with the
original operation ID; `host operation show` shows the successor target. An
interruption is continued with the same new approval.

Any later phase, a published generation or link, broker state or a split
journal stays fenced for diagnosis. Preparation is not repeated: the
successor's preparation policies must match what `host prepare` installed,
otherwise the plan stays blocked at `storage.boot_policy`. The empty
`/var/lib/open-habitat/staging` left by the earlier release is no longer used.
The journal and fence stay as they are: the continuation binds that exact
journal record.

### Gateway listen ports and low-port recovery

The declared gateway TCP port supports 1–65535, on a local address or wildcard
(`0.0.0.0`/`[::]`). Check/plan resolve the address and verify it belongs to this
host; low ports additionally require systemd PID 1's permitted and bounding sets to
include `CAP_NET_BIND_SERVICE`. Unavailable observations block before mutation.
If the customer's `ip_unprivileged_port_start` is raised above 1024, a
high port below that threshold is rejected too: high-port policy stays
capability-free and the product never changes the sysctl.
These are point-in-time checks, not port reservations: keep the declared port
free of other services and keep the address configured through activation.

The gateway currently binds TCP directly; its inherited socket is the private
Unix administration listener, not a public TCP listener. The installer therefore
renders `AmbientCapabilities=CAP_NET_BIND_SERVICE` and
`CapabilityBoundingSet=CAP_NET_BIND_SERVICE` **only for ports below 1024**.
At higher ports both sets are empty. The service remains non-root with
`NoNewPrivileges=yes`; no file capability, sysctl relaxation, reverse proxy or
operator drop-in is needed or permitted.

For an already activated apply stopped at `converging` with `listen_failed`
on port 443, use this corrected operator and the **original approval** exactly
as in the activated-apply continuation above. Keep runtime, protected inputs,
selectors, generation, and installed executable unchanged; do not prepare again,
reset a journal, or obtain a replacement approval. Under the operation lock the
operator recognizes only the exact prior product unit (or its already repaired
bytes), installs the declared-port capability policy, reloads systemd, clears
the gateway/revoke start limits, starts broker/revoke and restarts the gateway
before converging and
reading back quota/administrator settings. Foreign unit bytes or overrides
remain blockers. Interrupted policy publication/reload can be retried with the
same approval. Immutable generation snapshots remain unchanged; a later upgrade
recognizes this exact repaired live gateway policy when qualifying its predecessor.
For that upgrade, pin the installed generation's release and executable digest,
not the version of the maintenance operator used to repair it.

Require the same operation ID to complete at a higher sequence, successful host
check, active gateway/broker/revoke, and external CA-validating `/healthz` after
HTTP entry reopens. Until then HTTP stays fenced; an active process or private
control success alone is not public HTTPS acceptance. Only then perform the
normal reboot and repeat the checks. No human OAuth/provider consent is implied.

### Cold-boot session-policy observation

Ubuntu may leave its static, D-Bus-activated polkit service inactive until the
first authorization request. Host check accepts only loaded/inactive/dead with
MainPID=0 and the exact configured proc exemption group; it does not start the
service as a side effect. A running polkit or logind process must have that group
in its actual kernel status, and logind must be running. Failed, masked or
misconfigured services still block. Do not add a customer boot unit or manually
start polkit merely to obtain a passing read-only check.
