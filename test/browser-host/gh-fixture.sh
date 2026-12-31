#!/bin/sh
# Browser fixture only; no network or real credentials.
set -eu
umask 077
dir="$HOME/.config/gh"
connect() {
  mkdir -p "$dir"
  printf '%s\n' 'version: 1' > "$dir/config.yml"
  printf '%s\n' 'github.com:' '  user: fixture-octo' '  oauth_token: fixture' '  users:' '    fixture-octo:' '      oauth_token: fixture' > "$dir/hosts.yml"
}
case "$*" in
  'auth login') connect ;;
  'auth login --hostname github.com --web --git-protocol https')
    if [ -f "$HOME/.github-fixture-mode" ]; then
      case "$(cat "$HOME/.github-fixture-mode")" in
        slow)
          for _ in $(seq 1 300); do
            [ -f "$HOME/.github-fixture-mode" ] || break
            sleep 0.1
          done
          [ ! -f "$HOME/.github-fixture-mode" ]
          ;;
        input) printf '%s\n' 'Waiting for input' >&2; read -r answer || exit 1 ;;
        silent) exec sleep 120 ;;
      esac
    fi
    printf '%s\n' '! First copy your one-time code: B4K7-QX2M' 'Open this URL to continue in your web browser: https://github.com/login/device' >&2
    for _ in $(seq 1 300); do
      [ ! -f "$HOME/.github-fixture-approved" ] || break
      sleep 0.1
    done
    [ -f "$HOME/.github-fixture-approved" ]
    rm "$HOME/.github-fixture-approved"
    printf '%s\n' '✓ Authentication complete.' >&2
    connect
    printf '%s\n' '✓ Logged in as fixture-octo' >&2
    ;;
  'api --hostname github.com /user --jq {id: .id, login: .login}')
    [ -f "$dir/hosts.yml" ]
    printf '%s\n' '{"id":1234,"login":"fixture-octo"}'
    ;;
  'api --hostname github.com --method GET /user/repos?affiliation=owner%2Ccollaborator%2Corganization_member&per_page=100&page=1&sort=pushed&direction=desc')
    [ -f "$dir/hosts.yml" ]
    printf '%s\n' '[{"name":"personal","full_name":"fixture-octo/personal","private":true,"html_url":"https://github.com/fixture-octo/personal","size":1,"owner":{"login":"fixture-octo","type":"User"}},{"name":"team-tools","full_name":"fixture-org/team-tools","private":true,"html_url":"https://github.com/fixture-org/team-tools","size":1,"owner":{"login":"fixture-org","type":"Organization"}}]'
    ;;
  'api --hostname github.com --method GET /repos/fixture-org/team-tools')
    [ -f "$dir/hosts.yml" ]
    printf '%s\n' '{"name":"team-tools","full_name":"fixture-org/team-tools","private":true,"html_url":"https://github.com/fixture-org/team-tools","clone_url":"https://github.com/fixture-org/team-tools.git","size":1,"owner":{"login":"fixture-org","type":"Organization"}}'
    ;;
  'auth git-credential get')
    [ -f "$dir/hosts.yml" ]
    input=$(cat)
    printf '%s\n' "$input" | grep -Fxq 'host=github.com'
    printf 'username=fixture-octo\npassword=fixture\n'
    ;;
  'auth logout --hostname github.com --user fixture-octo')
    rm "$dir/hosts.yml"
    ;;
  *) exit 1 ;;
esac
