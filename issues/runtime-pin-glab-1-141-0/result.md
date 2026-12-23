# glab 1.141.0

The integrations profile carries glab 1.141.0 for both Linux targets. All four archive and executable digests match the research, and the archive digests match upstream's checksum list. The notices were generated from both executables and list the same modules at newer versions.

## Evidence

- `scripts/test-glab-interop.sh` passes with 1.140.0, with 1.141.0 and with the executable in the built profile. glab uses a login Habitat made and keeps it when it rewrites its own file, Habitat reads a login glab made, and a disconnect ends glab's access. `glab api user` JSON is read from the real executable.
- `scripts/test-integrations-runtime.py` passes on the built linux-amd64 profile, and `scripts/test-profile-runtime-build.py` passes.

## Limits

The GitLab server was synthetic. The arm64 archive was downloaded and its digest and notices checked, but it was not run; arm64 is built at release.
