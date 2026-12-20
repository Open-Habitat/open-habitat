# Build inputs. The release ships the unpatched upstream tag as bin/iron-proxy;
# artifacts.sha256 pins the bytes it may ship.
iron_repo=https://github.com/ironsh/iron-proxy.git
iron_tag=v0.65.0
iron_commit=296bde861b9431940d6945ef15b91bd284d97d52
iron_source_sha=da106d022980a23b26c5dd56e53eef242324fdf446e6694e30dfbbdc5463bf7b
go_version=go1.27.4
# Linux toolchain archive SHA-256 from the official Go downloads index.
go_amd64_sha=7226736c2339719cda28fbf3a54d71aa63bcefe376e98cef00034268dab24840
go_arm64_sha=3392582988a273a87ab5043ee1b2c9c17a2c3c00580bf9326c47a2e0aaaeac92
