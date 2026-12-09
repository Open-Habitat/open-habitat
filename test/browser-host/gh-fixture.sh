#!/bin/sh
# Browser fixture only; no network or real credentials.
set -eu
umask 077
dir="$HOME/.config/gh"
case "$*" in
  'auth login --hostname github.com --web --git-protocol https')
    printf '%s\n' '! First copy your one-time code: B4K7-QX2M' 'Open this URL to continue in your web browser: https://github.com/login/device' >&2
    for _ in $(seq 1 300); do
      [ ! -f "$HOME/.github-fixture-approved" ] || break
      sleep 0.1
    done
    [ -f "$HOME/.github-fixture-approved" ]
    rm "$HOME/.github-fixture-approved"
    printf '%s\n' '✓ Authentication complete.' >&2
    mkdir -p "$dir"
    printf '%s\n' 'version: 1' > "$dir/config.yml"
    printf '%s\n' 'github.com:' '  user: fixture-octo' '  oauth_token: fixture' '  users:' '    fixture-octo:' '      oauth_token: fixture' > "$dir/hosts.yml"
    printf '%s\n' '✓ Logged in as fixture-octo' >&2
    ;;
  'api --hostname github.com /user --jq {id: .id, login: .login}')
    [ -f "$dir/hosts.yml" ]
    printf '%s\n' '{"id":1234,"login":"fixture-octo"}'
    ;;
  'auth logout --hostname github.com --user fixture-octo')
    rm "$dir/hosts.yml"
    ;;
  *) exit 1 ;;
esac
