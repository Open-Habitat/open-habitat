# Sourced by entry scripts: the pinned Python from requirements-ci.txt.
# Schema tests must not depend on the host's installed Python packages.

oh_ci_venv(){
  python3 -m venv "$1" || return 1
  PIP_CACHE_DIR="$repo/.cache/ci-local/pip" "$1/bin/python" -m pip install --disable-pip-version-check --no-input --quiet -r "$repo/requirements-ci.txt"
}

oh_ci_python_key(){
  python3 -c '
import hashlib, json, os, platform, sys, sysconfig
identity = ["venv-generations-v1", os.path.realpath(sys.executable),
            platform.machine(), sysconfig.get_platform(),
            sys.implementation.name, sys.version, sys.implementation.cache_tag,
            sysconfig.get_config_var("SOABI"), sysconfig.get_config_var("EXT_SUFFIX")]
h = hashlib.sha256(json.dumps(identity).encode())
with open(sys.argv[1], "rb") as lock:
    h.update(lock.read())
print(h.hexdigest())
' "$repo/requirements-ci.txt"
}

oh_ci_python_check(){
  [[ -f $1/.complete ]] && "$1/bin/python" -I -c \
    'import attrs, jsonschema, jsonschema_specifications, referencing, rpds.rpds' >/dev/null 2>&1
}

# A per-key lock serializes validation/publication. Each caller gets a physical
# generation path: replacing the symlink cannot disturb a running interpreter.
# Retain old generations (and old-format keys), since other runs may use them.
oh_ci_python_cached() (
  local common key cache final build link generation lock_fd
  common=$(git -C "$repo" rev-parse --path-format=absolute --git-common-dir) || exit 1
  key=$(oh_ci_python_key) || exit 1
  cache="$common/oh-ci-python"
  final="$cache/$key"
  mkdir -p "$cache" || exit 1
  exec {lock_fd}>"$final.lock" || exit 1
  flock -x "$lock_fd" || exit 1
  if oh_ci_python_check "$final"; then
    generation=$(readlink -f "$final") || exit 1
  else
    build=$(mktemp -d "$cache/.venv.XXXXXX") || exit 1
    link="$build.link"
    trap 'rm -f "$link"; if [[ -n $build ]]; then rm -rf "$build"; fi' EXIT
    if ! oh_ci_venv "$build" >&2 || ! touch "$build/.complete" || ! oh_ci_python_check "$build"; then
      echo "error: could not build a working pinned Python venv from requirements-ci.txt" >&2
      exit 1
    fi
    ln -s "$build" "$link" || exit 1
    mv -Tf "$link" "$final" || exit 1
    generation=$build
    build=
  fi
  printf '%s/bin/python\n' "$generation"
)

# oh_ci_python VAR: store the validated interpreter path in VAR.
oh_ci_python(){
  local interpreter
  interpreter=$(oh_ci_python_cached) || return 1
  printf -v "$1" '%s' "$interpreter"
}
