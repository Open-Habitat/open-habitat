#!/usr/bin/env bash
# Fast selected evidence; intentionally cannot produce a clean-gate receipt.
set -euo pipefail
repo=$(cd "$(dirname "$0")/.." && pwd)
cd "$repo"
# `git bisect run` and hooks export GIT_DIR; a fixture's `git init` inheriting
# it rewrites this repository (bare, from a linked worktree), not its scratch.
unset $(git rev-parse --local-env-vars)
area='' tag='' package='' regressions=''
browser_args=()
usage(){
  echo 'usage: scripts/test-focused.sh --area web|browser|go|contracts [--spec <spec>]... [--tag <grep>] [--lab] [--go-package ./internal/<name>|./cmd/<name>]' >&2
  echo '       scripts/test-focused.sh --area go --upgrade-regressions all|selector|iron|taskfleet|named-source' >&2
  exit 2
}
while (($#)); do
  case "$1" in
    --lab) browser_args+=("$1"); shift;;
    --upgrade-regressions)
      (($# >= 2)) && [[ -z $regressions ]] || usage
      case "$2" in all|selector|iron|taskfleet|named-source) regressions=$2;; *) usage;; esac
      shift 2;;
    --area|--spec|--tag|--go-package)
      (($# >= 2)) || usage
      case "$1" in --area) area=$2;; --spec) browser_args+=(--spec "$2");; --tag) tag=$2; browser_args+=(--tag "$2");; --go-package) package=$2;; esac
      shift 2;;
    *) usage;;
  esac
done
case "$area" in web|browser|go|contracts) ;; *) usage;; esac
if ((${#browser_args[@]})) && [[ $area != browser ]]; then usage; fi
if [[ -n $package && $area != go ]]; then usage; fi
if [[ -n $tag && $tag == -* ]]; then usage; fi
if [[ -n $package && ! $package =~ ^\./(internal|cmd)/[a-zA-Z0-9_-]+(/[a-zA-Z0-9_-]+)*$ ]]; then usage; fi
if [[ -n $regressions ]]; then
  [[ $area == go && -z $package ]] || usage
  package=./internal/host
fi
umask 077
locks=(--lock-file "${OH_FOCUSED_LOCK:-$(git rev-parse --absolute-git-dir)/focused-test.lock}")
selection=${browser_args[*]}
if [[ $area == go ]]; then
  selection=${package:-./internal/...}${regressions:+ upgrade-regressions:$regressions}
  # Ordinary Go fixtures are isolated across checkouts. Only the opt-in
  # native Chrome cases share the browser CPU budget with Playwright.
  if [[ ( -n ${OH_BROWSER_NATIVE-} && ( -z $package || $package == ./internal/browserhost ) ) ||
        ( -n ${OH_BROWSER_ACTION_CHROME-} && ( -z $package || $package == ./internal/cli ) ) ]]; then
    locks+=(--lock-file "${OH_BROWSER_SUITE_LOCK:-/var/tmp/open-habitat-browser-suite.lock}")
  fi
fi
# Playwright runs acquire the same host-wide suite lock in browser-focused.py.
exec python3 "$repo/scripts/browser-suite-lock.py" "${locks[@]}" \
  --label "$repo: $area${selection:+ $selection}" -- \
  bash "$repo/scripts/test-focused-run.sh" "$area" "$package" "$regressions" "${browser_args[@]}"
