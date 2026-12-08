---
created: 2026-12-08
updated: 2026-12-08
type: feature
reporter: jarimustonen
status: untriaged
priority: normal
provenance: chat
---

# Company knowledge repository built in a first-session interview

## Description

A small business or a sole operator who starts using Habitat has no place
where their agents can learn what the company is: its customers, the services
it uses (mail, calendar, files), its working practices and its vocabulary.
Every conversation starts from nothing, and the person has to repeat the same
context.

The proposal is a company knowledge repository ("company brain") that an
agent builds with the person in their first session:

- A template for a local Git repository under `~/src`: a root `AGENTS.md`
  describing the company and pointing to the rest, and a small folder
  structure (for example customers, contracts, operations), each with its own
  short instructions.
- A shipped skill that interviews the person (what the company does, which
  mail, calendar and file services they use, which model subscriptions they
  have, what the agents should know and what they must not touch) and writes
  the repository from the answers as the person's own files.
- It works with a plain local Git repository. GitHub is needed only for
  sign-in, so a single-person server with host backups needs no code host;
  pushing the repository to GitHub, Gitea or GitLab later stays optional.

The interview is meant to run in a short guided onboarding call where an
operator sits beside the person, but it must also work unaided.

Open questions: whether this lives next to the start-page skill or replaces
part of it, and how much structure the template should impose before the
person has any material.
