#!/usr/bin/env bash
set -euo pipefail
repo=$(cd "$(dirname "$0")/.." && pwd)
clean=false;json=false;no_reuse=false;cleanup_only=false;dry_run=false
while (($#));do case "$1" in
--clean)clean=true;shift;;--json)json=true;shift;;--no-reuse)no_reuse=true;shift;;
--cleanup)cleanup_only=true;shift;;--dry-run)dry_run=true;shift;;
--help)echo 'Usage: ci-local.sh [--clean] [--no-reuse] [--json] | --cleanup [--dry-run] [--json]
--clean removes checkout-local caches as well as build outputs on exit.
--cleanup removes finished gate outputs and private caches, preserving receipts and failure evidence.
Do not run other builds in this checkout concurrently. Shared caches are never removed.';exit 0;;
*)echo "error: unknown argument $1" >&2;exit 1;;esac;done
if { $cleanup_only && { $clean || $no_reuse; }; } || { $dry_run && ! $cleanup_only; };then
  echo 'error: --cleanup cannot combine with --clean/--no-reuse; --dry-run requires --cleanup' >&2;exit 1
fi
cd "$repo"
umask 077
# `git bisect run` and hooks export GIT_DIR; a fixture's `git init` inheriting
# it rewrites this repository (bare, from a linked worktree), not its scratch.
unset $(git rev-parse --local-env-vars)
# A checkout's installed dependencies and outputs cannot be cleaned while another
# gate uses them. Linked worktrees have separate git dirs and separate outputs.
git_dir=$(git rev-parse --absolute-git-dir)
gate_python=$(command -v python3)
exec {gate_lock}>"$git_dir/open-habitat-gate.lock"
flock -n "$gate_lock" || { echo 'error: a gate or cleanup is already using this checkout' >&2;exit 1; }
if $cleanup_only;then
  args=()
  if $json;then args+=(--json);fi
  if $dry_run;then args+=(--dry-run);fi
  exec python3 scripts/gate-storage.py "${args[@]}"
fi
# Refuse unsafe output paths before any tools write through them.
python3 scripts/gate-storage.py --dry-run --success >/dev/null
# Every checkout and worker shares the common config; a test that rewrites its
# core section breaks all of them, so the gate fails on any change. Branch and
# worktree entries are left out: parallel workers add them legitimately.
shared_config="$(git rev-parse --path-format=absolute --git-common-dir)/config"
shared_core(){ git config --file "$shared_config" --get-regexp '^core\.' || true; }
shared_core_before=$(shared_core)
shared_core_reported=false
shared_core_unchanged(){
  local now
  now=$(shared_core)
  [[ $now == "$shared_core_before" ]] && return 0
  if ! $shared_core_reported;then
    printf 'error: the gate changed the shared repository config %s\nbefore:\n%s\nafter:\n%s\n' "$shared_config" "$shared_core_before" "$now" >&2
    shared_core_reported=true
  fi
  return 1
}
# Diagnostic only: never kill another run's processes as part of a gate.
python3 scripts/browser-hosts.py --json >&2
if $clean && [[ -n $(git status --short) ]];then echo 'error: --clean requires a clean tree at entry' >&2;exit 1;fi
source_commit=''
if $clean;then source_commit=$(git rev-parse HEAD);fi
# A prior complete gate on the identical committed tree is local evidence for
# unchanged phase inputs. The full tree is the conservative input hash: no
# narrower list can safely omit fixtures, scripts or package metadata.
reuse_phases=false
if $clean && ! $no_reuse && python3 scripts/gate-receipt.py check >/dev/null 2>&1;then reuse_phases=true;fi
# Build caches, npm installs and test children must not exhaust the /tmp tmpfs.
# Test children's TMPDIR is this run's own directory, so whatever a killed child
# leaves behind goes with it. Go tests need it short; scratch.sh says where.
source "$repo/scripts/scratch.sh"
oh_short_scratch_dir tmp ohc
trap 'rm -rf "$tmp"' EXIT
export TMPDIR=$tmp
export OH_GATE_SCRATCH
OH_GATE_SCRATCH=$(realpath -e -- "$tmp")
export OH_GATE_PODMAN
OH_GATE_PODMAN=$(type -P podman || :)
# Only packaging needs Podman; a pinned Iron cache hit never calls it.
mkdir "$tmp/gate-podman"
ln -s "$repo/scripts/gate-podman.sh" "$tmp/gate-podman/podman"
# Non-clean development runs retain checkout-local caches for reuse. A clean
# release gate removes them at exit: disposable clones must not each keep GBs.
# Caller/shared caches outside the checkout are never cleanup targets.
export HOME="$tmp/home" GOCACHE="$repo/.cache/ci-local/go-build" GOMODCACHE="$repo/.cache/ci-local/go-mod" NPM_CONFIG_CACHE="$repo/.cache/ci-local/npm" PLAYWRIGHT_BROWSERS_PATH="$repo/.cache/ms-playwright"
# Do not let inherited XDG paths send synthetic tools into the person's home.
export XDG_CACHE_HOME="$HOME/.cache" XDG_CONFIG_HOME="$HOME/.config" XDG_DATA_HOME="$HOME/.local/share" XDG_STATE_HOME="$HOME/.local/state"
export CI=1 PYTHONDONTWRITEBYTECODE=1
# Bound concurrent native phases; respect caller/backend budgets.
# The browser suites run side by side, ordinary with OH_BROWSER_WORKERS and lab
# with OH_LAB_WORKERS; 6 + 3 kept an 8-core test host just short of saturation, where
# timing-sensitive cases start to fail.
export GOMAXPROCS="${GOMAXPROCS:-4}" OH_BROWSER_WORKERS="${OH_BROWSER_WORKERS:-6}" OH_LAB_WORKERS="${OH_LAB_WORKERS:-3}" OH_WEB_WORKERS="${OH_WEB_WORKERS:-4}" tmp
export NPM_CONFIG_CACHE="${npm_config_cache:-${NPM_CONFIG_CACHE:-$tmp/npm}}"
# Go's default module cache is read-only; worktree teardown must be able to remove it.
export GOFLAGS="${GOFLAGS:+$GOFLAGS }-modcacherw -p=4"
mkdir -p "$HOME" "$GOCACHE" "$GOMODCACHE" "$NPM_CONFIG_CACHE" "$PLAYWRIGHT_BROWSERS_PATH" "$tmp/bin"
heavy_failed=false
phase_name=setup
phase_start=$(date +%s)
phase(){
  local now
  now=$(date +%s)
  printf 'ci-local phase %s: %ss\n' "$phase_name" "$((now-phase_start))" >&2
  local phase_rc=0
  if [[ $phase_name == browser-go-contracts-and-packaging ]] && $heavy_failed;then phase_rc=1;fi
  printf '%s\n' "$phase_rc" >"$tmp/$phase_name.exit"
  phase_name=$1
  phase_start=$now
}
# Keep foreground failures too (npm/check/build), not just background phase logs.
exec 3>&1 4>&2
exec > >(trap '' INT TERM; exec tee "$tmp/gate.stdout.log"); stdout_log_pid=$!
exec 2> >(trap '' INT TERM; exec tee "$tmp/gate.stderr.log" >&4); stderr_log_pid=$!
cleanup(){
  local rc=$1 now
  now=$(date +%s)
  printf 'ci-local phase %s: %ss (exit %s)\n' "$phase_name" "$((now-phase_start))" "$rc" >&2
  # On an early web/setup failure, do not abandon the independent Go checks.
  if [[ -n ${go_pid-} ]]; then
    wait "$go_pid" || true
    cat "$tmp/go-and-contracts.log"
  fi
  if [[ -n ${packaging_pid-} ]]; then
    wait "$packaging_pid" || true
    cat "$tmp/packaging.log"
  fi
  if [[ -n ${browser_pid-} ]]; then
    wait "$browser_pid" || true
  fi
  if [[ ! -f $tmp/$phase_name.exit ]];then printf '%s\n' "$rc" >"$tmp/$phase_name.exit";fi
  shared_core_unchanged || rc=1
  local cleanup_rc=0 podman_cleanup_rc=0
  scripts/gate-podman.sh cleanup >&2 || podman_cleanup_rc=$?
  if ((podman_cleanup_rc));then
    echo "error: gate Podman cleanup failed (exit $podman_cleanup_rc); scratch retained: $tmp" >&2
    cleanup_rc=$podman_cleanup_rc
  fi
  local args=()
  if ! $clean;then args+=(--keep-caches);fi
  if ((rc == 0 && cleanup_rc == 0));then args+=(--success);fi
  "$gate_python" scripts/gate-storage.py "${args[@]}" >&2 || cleanup_rc=$?
  printf '%s\n' "$cleanup_rc" >"$tmp/cleanup.exit"
  if ((cleanup_rc && rc == 0));then rc=1;fi
  # Close tee's writers before waiting and copying the completed logs. Keep only
  # the latest failed run in this checkout; receipts live in a separate directory.
  exec 1>&3 2>&4
  wait "$stdout_log_pid" "$stderr_log_pid" || { if ((rc == 0));then rc=1;fi; }
  if ((rc != 0));then
    local logs="$git_dir/open-habitat-gate-failure"
    mkdir -p "$logs"
    for log in "$logs"/*.log "$logs"/*.json "$logs"/*.jsonl "$logs"/*.exit "$logs"/*.steps;do
      if [[ -f $log ]];then rm -- "$log";fi
    done
    for log in "$tmp"/*.log "$tmp"/*.json "$tmp"/*.jsonl "$tmp"/*.exit "$tmp"/*.steps;do
      [[ -f $log ]] && cp "$log" "$logs/"
    done
    printf 'exit=%s phase=%s\n' "$rc" "$phase_name" >"$logs/status"
    echo "ci-local failure logs: $logs" >&2
    local failure_receipt=''
    if $clean;then
      failure_receipt=$("$gate_python" scripts/gate-receipt.py record-failure \
        --source-commit "$source_commit" --evidence-dir "$logs") || failure_receipt=''
      if [[ -n $failure_receipt ]];then echo "ci-local failure receipt: $failure_receipt" >&2;fi
    fi
    if $json;then
      "$gate_python" - "$clean" "$failure_receipt" "$rc" <<'PY'
import json, sys
print(json.dumps({'schema_version': 1, 'data': {'status': 'failed',
    'clean': sys.argv[1] == 'true', 'failure_receipt': sys.argv[2] or None,
    'exit_code': int(sys.argv[3])}, 'warnings': []}))
PY
    fi
  fi
  if ((podman_cleanup_rc == 0));then
    chmod -R u+w "$tmp" 2>/dev/null || true
    if ! rm -rf --one-file-system -- "$tmp";then
      echo "error: could not remove gate scratch: $tmp" >&2
      if ((rc == 0));then rc=1;fi
    fi
  fi
  return "$rc"
}
trap 'rc=$?; trap - EXIT; cleanup "$rc"; exit $?' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
# Every non-system tool is fetched into disposable storage and checksum/version checked.
# CI requires the pinned issuectl even when a newer machine CLI is present.
# Never install into a persistent machine path.
# The gate runs on either supported architecture.
case $(uname -m) in
x86_64)issue_triple=x86_64-unknown-linux-musl issue_sha=8c4f24749ff6a688193fc92a329df12e8f4ba2d48290b8d15d06a9509b551828;;
aarch64)issue_triple=aarch64-unknown-linux-musl issue_sha=a66b2c4f2707f30fe35f1c19de3e570eef34d7013715ec0892933c70ee0c21ac;;
*)echo "error: unsupported gate host architecture $(uname -m)" >&2;exit 1;;esac
# The archive is kept by its checksum and verified on every use.
issue_archive="$repo/.cache/ci-local/issuectl-$issue_sha.tar.xz"
if ! echo "$issue_sha  $issue_archive" | sha256sum -c - >/dev/null 2>&1;then
  curl -fsSL --retry 3 --retry-all-errors "https://github.com/jarimustonen/issuectl/releases/download/v0.21.0/issuectl-$issue_triple.tar.xz" -o "$tmp/issuectl.tar.xz"
  mv "$tmp/issuectl.tar.xz" "$issue_archive"
fi
echo "$issue_sha  $issue_archive" | sha256sum -c -
tar -xJf "$issue_archive" -C "$tmp"
cp "$tmp/issuectl-$issue_triple/issuectl" "$tmp/bin/issuectl"
export PATH="$tmp/bin:$PATH"
source "$repo/scripts/ci-python.sh"
oh_ci_venv "$tmp/venv"
export PYTHON="$tmp/venv/bin/python"
# Go fixture subprocesses also invoke python3 directly, not only $PYTHON.
export PATH="$tmp/venv/bin:$PATH"
go version
node --version
npm --version
issuectl --version | grep -Fx 'issuectl 0.21.0'
phase dependencies
go mod download
export GOPROXY=off
npm ci --prefix web --prefer-offline --no-audit --no-fund
# The mapped-UID Pi helper runs the pinned native SDK against a network-trapped synthetic provider.
npm ci --prefix internal/daemon/pi-device-test --ignore-scripts --prefer-offline --no-audit --no-fund
# Browser checks launch Chromium from this gate's private cache.
npm exec --prefix web playwright install chromium chromium-headless-shell
node --test internal/daemon/pi-device-test/*.test.mjs
if ! $reuse_phases; then
  # The rewriting steps run before anything reads the tree beside them: the
  # web checks, the build and packaging read these sources, and contractgen
  # truncates its outputs on every run.
  go fmt ./...
  go generate ./internal/contracts
  ./scripts/check-generated.sh
  # -failfast=false: an inherited GOFLAGS must not skip the tests after a
  # failed one, or the events would show a run that ended in order.
  go_race(){
    local packages package
    local -a other_packages=()
    packages=$(go list -race ./...) || return
    while IFS= read -r package; do
      case "$package" in
        ''|github.com/open-habitat/open-habitat/internal/daemon) ;;
        *) other_packages+=("$package");;
      esac
    done <<<"$packages"
    # Without a package argument, go test would silently test only cwd.
    if ((${#other_packages[@]} == 0)); then
      echo 'error: no non-daemon Go packages listed' >&2
      return 1
    fi
    go test -json -race -failfast=false -timeout 20m "${other_packages[@]}" | tee "$tmp/go-race.jsonl"
  }
  # An earlier gate spent almost 18 minutes in daemon; the same completed
  # tests in a later run took 1.8x as long before the 20m alarm. Allow 40m
  # (~32m extrapolated plus headroom) without changing the other packages'
  # watchdogs or deadlines inside daemon tests.
  go_daemon_race(){ go test -json -race -failfast=false -timeout 40m ./internal/daemon | tee "$tmp/go-daemon-race.jsonl"; }
  # Built without the race detector only: 40 MiB of JSON is too slow under it.
  go_large_session(){ go test -json -failfast=false ./internal/daemon -run '^TestLargeSession' | tee "$tmp/go-large-session.jsonl"; }
  # The one list of the phase's steps. A `go test` step is named after its
  # go-<name>.jsonl, which is how the failed receipt finds its events.
  go_and_contracts_steps(){
    step storybook npm run build-storybook --prefix web
    step go-vet go vet ./...
    step go-race go_race
    step go-daemon-race go_daemon_race
    step go-large-session go_large_session
    step ui-reference "$PYTHON" scripts/test-ui-reference.py
    step validate-contracts "$PYTHON" scripts/validate-contracts.py
    step validate-project-view "$PYTHON" scripts/validate-project-view.py
    step project-scripts "$PYTHON" scripts/test-project-scripts.py
    step check-licenses "$PYTHON" scripts/check-licenses.py
    step gate-receipt "$PYTHON" scripts/test-gate-receipt.py
    step gate-storage "$PYTHON" scripts/test-gate-storage.py
    step issue-doctor "$PYTHON" scripts/test-issue-doctor.py
    step browser-hosts "$PYTHON" scripts/test-browser-hosts.py
    step test-focused "$PYTHON" scripts/test-test-focused.py
    step ci-python "$PYTHON" scripts/test-ci-python.py
    step cloud-qualify "$PYTHON" scripts/test-cloud-qualify.py
    step profile-runtime-build "$PYTHON" scripts/test-profile-runtime-build.py
    step prepare-release "$PYTHON" scripts/test-prepare-release.py
    step prepare-release-closure "$PYTHON" scripts/test-prepare-release-closure.py
    step screenshots-to-avif "$PYTHON" scripts/test-screenshots-to-avif.py
    step vm-self-test ./scripts/vm-test.sh self-test --json
  }
  (
    start=$SECONDS
    trap 'rc=$?; printf "%s\n" "$rc" >"$tmp/go-and-contracts.exit"; echo "ci-local phase go-and-contracts: $((SECONDS-start))s"' EXIT
    # Every step runs whatever the earlier ones did, and the phase fails at
    # its end: a failed receipt can then say that everything except one
    # failed test passed, which a phase that stopped at the failure cannot.
    # The planned list is written first and each outcome as its step ends, so
    # a step without an outcome is one that did not run.
    step(){ printf '%s\n' "$1"; }
    go_and_contracts_steps >"$tmp/go-and-contracts-planned.steps"
    : >"$tmp/go-and-contracts.steps"
    failed_steps=0
    step(){
      local name=$1 began=$SECONDS rc=0
      shift
      "$@" || rc=$?
      printf '%s %s\n' "$name" "$rc" >>"$tmp/go-and-contracts.steps"
      echo "ci-local step $name: $((SECONDS-began))s (exit $rc)"
      if ((rc));then failed_steps=$((failed_steps+1));fi
    }
    go_and_contracts_steps
    if ((failed_steps));then echo "error: $failed_steps Go/contracts step(s) failed" >&2;exit 1;fi
  ) >"$tmp/go-and-contracts.log" 2>&1 & go_pid=$!
fi
phase web-checks
npm run check --prefix web
npm run typecheck --prefix web
npm test --prefix web
# Build once before Playwright: the same fresh production assets are served by
# the synthetic host and later packaged. Standalone Playwright still builds.
npm run build --prefix web
if grep -R -E 'Synthetic-lab-fixture|Deterministinen testi: daemon' web/dist/assets;then
  echo 'error: test fixture content leaked into production bundle' >&2;exit 1
fi
# Packaging reads only the built web assets and the committed Go sources, and
# its checks are about a minute and a half of one or two cores: it runs beside
# the browser and Go phase, which leaves a part of the machine idle.
(
  set -e
  trap 'rc=$?; printf "%s\n" "$rc" >"$tmp/packaging.exit"' EXIT
  step=$SECONDS
  ./scripts/native-fixture.sh create --output "$tmp/native-fixture"
  test "$(wc -l < "$tmp/native-fixture/home/.pi/agent/sessions/fixture.jsonl")" -eq 2500
  echo "ci-local phase native-fixture: $((SECONDS-step))s"; step=$SECONDS
  # The pinned iron-proxy is built once per pin, in rootless Podman with network,
  # and shared by every worktree; the packager checks its bytes against the pin.
  iron_build=$(PATH="$tmp/gate-podman:$PATH" ./scripts/iron-build.sh "$(git rev-parse --path-format=absolute --git-common-dir)/oh-iron-build")
  echo "ci-local phase iron-build: $((SECONDS-step))s"; step=$SECONDS
  rm -rf dist;mkdir -p dist/one dist/two
  # Vite hashes need not contain a pair whose order differs between locales.
  # Include a known pair so the comparison catches a locale-sensitive sort.
  package_web="$tmp/package-web"
  cp -a web/dist "$package_web"
  touch "$package_web/Z-locale-probe.txt" "$package_web/a-locale-probe.txt"
  probe=$(printf '%s\n' Z-locale-probe.txt a-locale-probe.txt)
  package_locale=C
  while IFS= read -r candidate; do
    if sorted=$(LC_ALL="$candidate" sort <<<"$probe") && [[ $sorted != "$probe" ]]; then
      package_locale=$candidate; break
    fi
  done < <(locale -a)
  if [[ $package_locale == C ]]; then
    echo 'skip: no installed locale sorts the package probes differently from C; comparing two C builds instead'
  else
    echo "Comparing release archives built under C and $package_locale"
  fi
  LC_ALL=C ./scripts/package-release.sh --version 0.0.0-test --target linux-amd64 --web-dir "$package_web" --output dist/one --iron-build "$iron_build"
  LC_ALL="$package_locale" ./scripts/package-release.sh --version 0.0.0-test --target linux-amd64 --web-dir "$package_web" --output dist/two --iron-build "$iron_build"
  cmp dist/one/open-habitat-0.0.0-test-linux-amd64.tar.gz dist/two/open-habitat-0.0.0-test-linux-amd64.tar.gz
  ./scripts/verify-release.sh --archive dist/one/open-habitat-0.0.0-test-linux-amd64.tar.gz --json
  bash scripts/test-package-socket.sh dist/one/open-habitat-0.0.0-test-linux-amd64.tar.gz
  bash scripts/test-package-fixture-guard.sh dist/one/open-habitat-0.0.0-test-linux-amd64.tar.gz
  mkdir -p "$tmp/relocated";cp dist/one/open-habitat-0.0.0-test-linux-amd64.tar.gz* "$tmp/relocated/"
  ./scripts/verify-release.sh --archive "$tmp/relocated/open-habitat-0.0.0-test-linux-amd64.tar.gz" --json
  printf 'tampered' >> "$tmp/relocated/open-habitat-0.0.0-test-linux-amd64.tar.gz"
  if ./scripts/verify-release.sh --archive "$tmp/relocated/open-habitat-0.0.0-test-linux-amd64.tar.gz" --json >/dev/null 2>&1;then echo 'error: tampered relocated archive verified' >&2;exit 1;fi
  # The arm64 package is cross-built from the same tree and must be as reproducible.
  mkdir -p dist/arm64-one dist/arm64-two
  ./scripts/package-release.sh --version 0.0.0-test --target linux-arm64 --web-dir web/dist --output dist/arm64-one --iron-build "$iron_build"
  ./scripts/package-release.sh --version 0.0.0-test --target linux-arm64 --web-dir web/dist --output dist/arm64-two --iron-build "$iron_build"
  cmp dist/arm64-one/open-habitat-0.0.0-test-linux-arm64.tar.gz dist/arm64-two/open-habitat-0.0.0-test-linux-arm64.tar.gz
  bash scripts/test-package-socket.sh dist/arm64-one/open-habitat-0.0.0-test-linux-arm64.tar.gz
  for build in one two arm64-one arm64-two; do
    cmp docs/operations.md "dist/$build/operations.md"
  done
  echo "ci-local phase packaging: $((SECONDS-step))s"
) >"$tmp/packaging.log" 2>&1 & packaging_pid=$!
# Browser and Go/contracts read the same built assets but write separate outputs.
# Keep separate logs so failures in either child are reported even when both fail.
phase browser-go-contracts-and-packaging
if ! $reuse_phases;then
  # Same-UID browser hosts, editors and agents share the kernel inotify budget.
  # This snapshot is diagnostic only: /proc can hide FDs, and dup/fork can make
  # multiple descriptors refer to one instance. Never use it to waive a test.
  python3 - <<'PY' >&2 || printf 'ci-local resources: snapshot unavailable\n' >&2
import glob, os, resource
fds = inotify = 0
for proc in glob.glob('/proc/[0-9]*'):
    try:
        if os.stat(proc).st_uid != os.getuid():
            continue
        for fd in glob.glob(proc + '/fd/*'):
            try:
                target = os.readlink(fd)
            except OSError:
                continue
            fds += 1
            inotify += target == 'anon_inode:inotify'
    except OSError:
        continue
try:
    with open('/proc/sys/fs/inotify/max_user_instances') as f:
        limit = f.read().strip()
except OSError:
    limit = 'unavailable'
print(f'ci-local resources: inotify_max_user_instances={limit} visible_uid_inotify_fds={inotify} visible_uid_fds={fds} nofile={resource.getrlimit(resource.RLIMIT_NOFILE)} loadavg={os.getloadavg()}')
PY
  (
    start=$SECONDS
    trap 'rc=$?; printf "%s\n" "$rc" >"$tmp/browser.exit"; echo "ci-local phase browser: $((SECONDS-start))s"' EXIT
    # Both suites run under one hold of the host-wide whole-suite lock. Its
    # waiting message goes to the gate's stderr (fd 9), not the buffered log.
    # The ordinary and lab suites run side by side: each is a few minutes of
    # mostly Chromium CPU, and one after the other left cores idle. The lab
    # suite listens 100 ports up, since ordinary specs start lab-mode hosts
    # too, and writes test-results-lab. The host binary is built once here,
    # not under the other suite's running hosts. Traces are off: recording
    # every case cost about a quarter of the suite's CPU; rerun a failed spec
    # with --trace on (TESTING.md). The suites run at a lower priority than
    # the Go tests beside them: those mostly wait on subprocesses and use under
    # a core (249 s alone), but starved behind the browsers took 596 s.
    go build -o .cache/browser-host ./test/browser-host
    nice -n 5 python3 scripts/browser-suite-lock.py --label "$repo (ci-local)" --status-fd 9 -- bash -c '
      export OH_WEB_PREBUILT=1 OH_BROWSER_HOST_PREBUILT=1
      suite(){
        local name=$1 start=$SECONDS rc=0; shift
        (cd web && PLAYWRIGHT_JSON_OUTPUT_FILE="$tmp/browser-$name.json" "$@" --reporter=line,json) >"$tmp/browser-$name.log" 2>&1 || rc=$?
        printf "%s\n" "$rc" >"$tmp/browser-$name.exit"
        echo "ci-local phase browser-$name: $((SECONDS-start))s (exit $rc)" >>"$tmp/browser-$name.log"
        return "$rc"
      }
      suite ordinary npx playwright test --trace off & ordinary=$!
      OH_PORT_BASE=$((${OH_PORT_BASE:-4174} + 100)) OH_BROWSER_WORKERS=$OH_LAB_WORKERS \
        suite lab npx playwright test --config playwright.lab.config.ts --trace off & lab=$!
      ordinary_rc=0; lab_rc=0
      wait "$ordinary" || ordinary_rc=$?
      wait "$lab" || lab_rc=$?
      cat "$tmp/browser-ordinary.log" "$tmp/browser-lab.log"
      echo "ci-local browser exits: ordinary=$ordinary_rc lab=$lab_rc"
      ((ordinary_rc == 0 && lab_rc == 0))'
  ) 9>&2 >"$tmp/browser.log" 2>&1 & browser_pid=$!
  browser_rc=0; go_rc=0
  wait "$browser_pid" || browser_rc=$?
  wait "$go_pid" || go_rc=$?
  unset go_pid
  cat "$tmp/browser.log" "$tmp/go-and-contracts.log"
  if ((browser_rc || go_rc));then
    echo "error: browser exit=$browser_rc; Go/contracts exit=$go_rc" >&2
    heavy_failed=true
  fi
else
  printf 'reused\n' | tee "$tmp/browser.exit" >"$tmp/go-and-contracts.exit"
  echo 'ci-local phase browser and go-and-contracts: reused from passed receipt for identical committed tree' >&2
fi
packaging_rc=0
wait "$packaging_pid" || packaging_rc=$?
unset packaging_pid
cat "$tmp/packaging.log"
if ((packaging_rc));then echo "error: packaging exit=$packaging_rc" >&2;exit 1;fi
phase final-checks
bash scripts/issue-doctor.sh
git diff --check
if $clean && [[ -n $(git status --short) ]];then git status --short >&2;echo 'error: green gate changed the clean tree' >&2;exit 1;fi
shared_core_unchanged || exit 1
printf '0\n' >"$tmp/final-checks.exit"
if $heavy_failed;then echo 'error: gate failed; no passing receipt written' >&2;exit 1;fi
# Cleanup must succeed before publishing a passing receipt or JSON result.
trap - EXIT
cleanup 0
if $clean;then
  receipt_args=()
  if $reuse_phases;then receipt_args+=(--reused-phase browser --reused-phase go-and-contracts);fi
  "$gate_python" scripts/gate-receipt.py record "${receipt_args[@]}" >&2
fi
if $json;then
  reused_json='[]'
  if $reuse_phases;then reused_json='["browser","go-and-contracts"]';fi
  printf '{"schema_version":1,"data":{"status":"passed","clean":%s,"reused_phases":%s},"warnings":[]}\n' "$clean" "$reused_json"
else echo 'CI-local gate passed';fi
