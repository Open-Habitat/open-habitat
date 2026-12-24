---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: in-progress
priority: normal
provenance: chat
source_ref: taskfleet:01mam10zfczeb79akzvgvghe9t/slack-read-only-token-refused
originating_run: 01mam10zfczeb79akzvgvghe9t
originating_run_kind: spinoff
related: ['@slack-integration']
preparation: ready
---

# Slack Settings refuses a read-only User OAuth Token

## Description

## Problem

A pilot installation created an internal Slack app from `docs/slack-app-manifest.json` with exactly its 14 user scopes. Settings refused the installed app’s User OAuth Token as `slack_excess_scopes`.

## Expected behavior

Accept read-only tokens while still refusing any extra actual permissions. Name safely reportable extra scopes on refusal without printing the token.

## Likely cause

Slack can report `identify` in `X-OAuth-Scopes` even when the app did not request it. This is inferred from Slack’s identify documentation and similar reports in PostHog/hedge#582 and crissmoldovan/agent-communications#21, not observed in the pilot response. Keep `identify` out of the manifest and read permissions. Target: v0.1.26.
