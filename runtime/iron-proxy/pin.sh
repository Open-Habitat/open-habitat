# Build inputs. The release ships the result as bin/iron-proxy; artifacts.sha256
# pins the bytes it may ship.
iron_repo=https://github.com/ironsh/iron-proxy.git
iron_tag=v0.61.0
iron_commit=0250cd313d24e45a8f244aed14679cab2bf9c6ce
iron_source_sha=949505b9524ab5c20a7ca17c58bf6e305d138b32f3e381bbaaead57c12b38a5e
go_version=go1.27.4
# Linux toolchain archive SHA-256 from the official Go downloads index.
go_amd64_sha=7226736c2339719cda28fbf3a54d71aa63bcefe376e98cef00034268dab24840
go_arm64_sha=3392582988a273a87ab5043ee1b2c9c17a2c3c00580bf9326c47a2e0aaaeac92
patches=(
  patches/0001-unix-listeners.patch
  patches/0002-bind-https-origin.patch
  patches/0003-oauth-context-and-fatal-exit.patch
)
