---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: testing
priority: high
provenance: other
provenance_detail: installed-product trial on a disposable test host
source_ref: taskfleet:01majs51zpwatcfp01ef3rdxh1/tester-finding:storage-kills-agent
originating_run: 01majs51zpwatcfp01ef3rdxh1
originating_run_kind: spinoff
---

# Opening Settings › Storage can kill a working agent

## Description

## What happens

A person's working agent can be killed outright when Settings › Storage is opened or asked to measure again. The conversation then reports that the agent crashed and that its unfinished work was cut off.

## Steps

1. Let a few conversations run a long command.
2. Open Settings › Storage, or press the button that measures again, several times.

Seen on a disposable test host: roughly one forced measurement in four killed one Pi, a few tens of milliseconds after the request. The daemon log says the Pi was killed by SIGKILL without Habitat closing its input, and there is no out-of-memory kill.

## Cause

The storage measurement locks its goroutine to an OS thread to lower that thread's CPU and I/O priority, and lets the thread end with the goroutine. Pi is started with `Pdeathsig: SIGKILL`, and Linux delivers that signal when the *thread* that started the child ends, not only when the daemon dies. If the measuring thread had earlier started a Pi, that Pi is killed.

The same holds for every other child started with a parent-death signal (editor, terminal, server browser, sign-in helpers, integration tools) and for any future goroutine that ends while locked to its thread.

## Wanted

No thread that can end may be the one that started a process that must outlive it, while a dead daemon still leaves no orphan. A test forces the measurement many times while agents run and fails on the present code.
