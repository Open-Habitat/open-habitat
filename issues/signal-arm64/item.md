---
created: 2026-12-12
updated: 2026-12-12
type: feature
reporter: jari
status: open
priority: normal
provenance: chat
source_ref: chat:open-habitat-dev/2026-12-12/signal-arm64
lane: messaging-apps
blocked_by: ['@messaging-signal-linked-device']
preparation: ready
---

# Signal on arm64: signal-cli's JVM distribution instead of the amd64-only native binary

## Description

Signal is amd64-only today (`docs/operations.md`: upstream ships no Linux arm64 build). That is true of signal-cli's GraalVM native binary (`signal-cli-<v>-Linux-native.tar.gz`), but signal-cli also ships a JVM distribution (`signal-cli-<v>.tar.gz`), and the libsignal Java client it bundles may already carry a Linux aarch64 JNI library; upstream issues show people running it on ARM64 (e.g. Raspberry Pi). Arm64 installations (and arm64 test guests) cannot use Signal until this is settled.

Find out whether the pinned signal-cli's JVM distribution runs on ubuntu-24.04-arm64 with a pinned JRE (native JNI present or buildable from libsignal's pinned source in the runtime builder), and if so ship it for arm64 with the same operator pin and isolation as amd64; if not, say exactly what is missing upstream so a request can be made there.

## Decisions

### 2026-12-12T09:12:01Z · @jari

(via conductor) 12.12.2026 triage: accepted, after messaging-signal-linked-device.
