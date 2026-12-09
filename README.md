<h1 align="center">
  <img src="design-system/favicon.svg" alt="" width="48" valign="middle" /> Open Habitat
</h1>

<p align="center">
<!-- shipshape-readme:badges-start -->
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT" /></a>
  <a href="https://github.com/Open-Habitat/open-habitat/releases"><img src="https://img.shields.io/github/v/release/Open-Habitat/open-habitat?include_prereleases&amp;label=release" alt="Latest release" /></a>
  <img src="https://img.shields.io/badge/server-Ubuntu%2024.04-E95420" alt="Server: Ubuntu 24.04" />
<!-- shipshape-readme:badges-end -->
</p>

<p align="center">
  <strong>Coding agents on a real computer, for everyone on your team</strong><br/>
  Open Habitat runs on a Linux server. Each person signs in from a browser, and their agents work as that person's Linux user with a shell, files, Git and the programs installed on the server.
</p>

<h3 align="center"><a href="#install"><ins>Install on your server</ins></a></h3>

<p align="center">
  <img src="docs/assets/readme/hero.png" alt="A conversation with an agent in Open Habitat on a desktop browser, with running and waiting conversations in the sidebar, and the same conversation on a phone" width="960" />
</p>

<p align="center">
  <strong>Open Habitat demos</strong><br/>
  <a href="https://open-habitat.ai/#f-workers"><img src="website/public/landing/demo/01-parallel-agents-poster.webp" alt="Watch: parallel agents in Git worktrees" width="260" /></a>
  <a href="https://open-habitat.ai/#f-server"><img src="website/public/landing/demo/03-while-away-poster.webp" alt="Watch: agents keep working after you close the tab" width="260" /></a>
</p>

## Why

The agents that programmers use can do more than a chat assistant because
they run on a real computer. They have a shell, files, Git and the
command-line tools installed there, and they can install what is missing. So
they can read a folder of spreadsheets and build the report from it, or fix
the website in its repository.

Most people outside engineering never use one, because it starts in a
terminal. Open Habitat puts these agents on a Linux server and gives each
person a browser interface to them. One person sets up the server, and
everyone else signs in without installing anything. Agents can also write
scripts, schedule jobs or build an internal service on the server that the
other agents can use.

## Features

<table>
<tr>
<td width="50%" valign="middle">

### Agents can use Linux tools

An agent can use installed programs to work with the files in your Linux
account. It can install other programs under that account as needed.

</td>
<td width="50%">
  <img src="docs/assets/readme/agent-at-work.png" alt="An agent running commands and editing files in a conversation, with its progress shown step by step" width="100%" />
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Desktop and mobile browsers

You sign in and talk to your agent in the same interface on a laptop or
phone. You do not need a terminal or an SSH key.

</td>
<td width="50%">
  <img src="docs/assets/readme/first-use.png" alt="Getting started in the browser: sign in, choose repositories, connect an AI account" width="100%" />
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Agents keep working after you close the tab

Agents run on the server, so you can return later from another device. The
sidebar shows what is still running and what is waiting for your answer.

</td>
<td width="50%">
  <img src="docs/assets/readme/your-turn.png" alt="The sidebar with conversations under Your turn and Running" width="100%" />
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Messages during a run

You can send an instruction or answer the agent's questions while it works.
You can also queue a message for when it finishes or stop the run.

</td>
<td width="50%">
  <img src="docs/assets/readme/steer.png" alt="A steering message and a queued follow-up above the message field while the agent works" width="100%" />
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Parallel workers in Git worktrees

An agent can split a task between workers and bring their results back.
Each worker has its own Git worktree and appears in the sidebar.

</td>
<td width="50%">
  <img src="docs/assets/readme/workers.png" alt="A main agent with three workers, each showing its own Git branch and state" width="100%" />
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Connectors for work accounts

The agent can use your Google, Microsoft 365, Dropbox or ordinary mail
account after you connect it. Depending on the account, it can work with
your mail, calendars, contacts and documents.

</td>
<td width="50%">
  <img src="docs/assets/readme/connections.png" alt="Data connections in settings, with a Google and a Microsoft 365 account connected" width="100%" />
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Results you can open

You can open reports and charts beside the conversation. Agents can also
show you small web pages and give you files to download.

</td>
<td width="50%">
  <img src="docs/assets/readme/view.png" alt="An HTML report the agent made, open in a panel beside the conversation" width="100%" />
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Tools and services on the server

You can install tools and run services on the Linux server you administer.
Agents can also build tools and services there.

</td>
<td width="50%">
  <img src="docs/assets/readme/build-on-top.png" alt="An agent building and starting a small internal service on the server" width="100%" />
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### One Linux account per person

Linux accounts separate people on the shared server. Agents run with their
owner's permissions, and the server administrator can read every home directory.

</td>
<td width="50%">
  <img src="docs/assets/readme/people.png" alt="One server with a separate home for each of three people" width="100%" />
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Model accounts and API keys

Each person connects their own ChatGPT or Claude subscription or an API key,
or the server provides a key for everyone. Nobody shares a personal login.

</td>
<td width="50%">
  <img src="docs/assets/readme/ai-account.png" alt="Connecting an AI account in the browser with a sign-in link and a code" width="100%" />
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Terminal and editor access

You can reach the same tmux sessions from SSH or the browser terminal. The
VS Code editor runs under your Linux account. The agent keeps each
conversation in a session file in your home directory, so the browser and
the terminal show the same work.

</td>
<td width="50%">
  <img src="docs/assets/readme/terminal-editor.png" alt="The VS Code editor and the browser terminal side by side" width="100%" />
</td>
</tr>
</table>

Other features:

- **Dictation**: You can speak your message instead of typing it.
- **Recaps**: a short summary of where a conversation stands, made when you
  ask or after the work has been quiet for a while.
- **Git hosting**: You can clone repositories from GitHub, Gitea or GitLab
  into workspaces where your agent can work on them.
- **Tailscale**: You can connect devices you already use so your agent can
  reach them.
- **English and Finnish**, in light, dark and high-contrast themes.
- **Self-hosted**: there is no Open Habitat account, cloud or relay. The
  browser talks to your server.

The agent is [Pi](https://github.com/earendil-works/pi).
[Goal and user journeys](docs/product.md) describes everything the product
is meant to do.

---

## Install
<!-- shipshape-readme:install-start -->
Releases are on the
[GitHub Releases page](https://github.com/Open-Habitat/open-habitat/releases):
a product package and a runtime release for Linux x86_64 and Linux arm64.
<!-- shipshape-readme:install-end -->

Your team needs one person who administers a Linux server. That person
brings:

- a server: Ubuntu 24.04 LTS, amd64 or arm64. Start with **4 vCPU, 8 GB RAM and about 160 GB SSD**, for example a Hetzner CPX32 or a similar machine at any provider. See [server sizing](docs/operations.md#server-sizing);
- a DNS name and a TLS certificate for it;
- a way to sign in: use local passkeys for a first trial (no external identity
  provider), or set up a GitHub OAuth app for GitHub sign-in;
- model access, separate from Habitat sign-in: each person can connect their
  own subscription or API key, or the administrator can supply a site key.

Follow the [fresh-server quickstart](docs/operations.md#quickstart-fresh-ubuntu-2404-to-first-sign-in)
for the verified downloads, site file, and exact prepare and apply commands.
Each dry run only previews its plan. The quickstart shows the separate live
commands that install the host after approval. For passkeys, the administrator
opens a private, one-time setup link to create the owner. Sign in, connect a
model provider, and get one agent reply before sharing the address with your
team.

> [!TIP]
> **Let your agent do it.** The [operator guide](docs/operations.md) is
> written for an AI agent to read. Give your coding agent this link and ask
> it to install Open Habitat on your server:
>
> `https://raw.githubusercontent.com/Open-Habitat/open-habitat/main/docs/operations.md`
>
> It asks you for what only you can supply and shows you each plan before it
> changes anything.

This is a server installation, not a one-line script: the guide has every
step, including first-time preparation, the storage choice you cannot change
later, upgrades and recovery.

---

## Good to know

> [!WARNING]
> Open Habitat is an early pre-release (0.1.x). It runs on real multi-person
> servers, but formats and interfaces still change between releases. Install
> a named release, and read its release notes before you upgrade.

- **Ubuntu and Pi.** The server runs Ubuntu 24.04, and browser conversations
  use Pi. Other agents run in the terminal.
- **An agent acts as its owner.** Linux accounts separate people from each
  other. They do not sandbox an agent from the person it works for: it has
  that person's files and credentials.
- **Root is root.** Whoever administers the server can read every home on
  it, as on any Linux machine.

<details>
<summary><strong>How the separation works</strong></summary>

Three components hold separate authority, so that a bug in one does not have
the reach of the others. Anything that lets one person reach another's home,
credentials or agents is a product defect.

| Component | Runs as | What it may do |
| --- | --- | --- |
| gateway | its own service account | Authenticates the browser with GitHub and maps the person to their Linux user. |
| daemon | the person | Runs that person's agents and tools. It trusts no identity claim from the browser or the gateway: who it serves is decided by which user it runs as. |
| broker | root | Creates the account on a person's first admitted sign-in, and little else. |

</details>

---

## Who is behind Open Habitat?

Jari Mustonen makes Open Habitat in Finland. He built it so a team can use
coding agents in a browser while keeping files, repositories and conversations
in the native tools' own formats. Open Habitat runs daily on real servers
with multiple users. Jari directs and reviews the work, and coding agents
write much of the code. Open Habitat is MIT-licensed and will stay that way.

## Community &amp; Support

GitHub can notify you of new versions under **Watch → Custom → Releases**. New versions also appear in the [releases feed](https://github.com/Open-Habitat/open-habitat/releases.atom).

- **Questions and ideas:** [Discussions](https://github.com/Open-Habitat/open-habitat/discussions).
- **Bugs:** [Issues](https://github.com/Open-Habitat/open-habitat/issues).
  Describe the steps that reproduce the problem; do not post logs,
  screenshots or names from a real installation.
- **Vulnerabilities:** GitHub's
  [private vulnerability reporting](https://github.com/Open-Habitat/open-habitat/security/advisories/new),
  never a public issue. [SECURITY.md](SECURITY.md) says what counts.
- **What changed:** [CHANGELOG.md](CHANGELOG.md).

## Developing

Bug fixes and documentation fixes are welcome as pull requests. A change to
architecture (which component holds which authority, the security model, the
browser/host contract in `contracts/v1/`, or a major dependency) starts as an
issue or a Discussion before code is written.
[CONTRIBUTING.md](CONTRIBUTING.md) has the details, [AGENTS.md](AGENTS.md)
holds the project's rules for people and agents alike, and
[TESTING.md](TESTING.md) says which checks prove what.

## License
<!-- shipshape-readme:license-start -->
Open Habitat is free and open source under the [MIT License](LICENSE).
<!-- shipshape-readme:license-end -->
