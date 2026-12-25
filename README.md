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
  <strong>Coding agents on a server for everyone on your team. No terminal required.</strong><br/>
  Open Habitat gives everyone on your team a real coding agent with its own Linux account, in a browser tab.<br/>
  One person sets up one server. Everyone else signs in and gets to work, with nothing to install.
</p>

<h3 align="center"><a href="#install"><ins>Install on your server</ins></a></h3>

<p align="center">
  <img src="docs/assets/readme/hero.png" alt="A conversation with an agent in Open Habitat on a desktop browser, with running and waiting conversations in the sidebar, and the same conversation on a phone" width="960" />
</p>

<p align="center">
  <strong>See Open Habitat in motion</strong><br/>
  <a href="https://open-habitat.ai/#f-workers"><img src="website/public/landing/demo/01-parallel-agents-poster.webp" alt="Watch: parallel agents in Git worktrees" width="260" /></a>
  <a href="https://open-habitat.ai/#f-server"><img src="website/public/landing/demo/03-while-away-poster.webp" alt="Watch: agents keep working after you close the tab" width="260" /></a>
</p>

## Why

The agents that programmers use are the most capable AI tools there are,
because they run on a real computer. They have a shell, a
filesystem, Git and every command-line tool there is, and they add the ones
they are missing. That is what lets them finish work instead of describing
it: read a folder of spreadsheets, build the report, fix the website.

Almost nobody outside engineering gets to use one, because it starts with a
terminal. Open Habitat removes that step. The agent keeps its full Linux
account, and the person gets a browser interface that is simple and pleasant
to use.

**It is a starting point, and you are in control.** This is your Linux
server, not somebody's platform. The agents can write code, so whatever your
team needs next, they can build it right there: a script, a scheduled job,
an internal tool, a service of your own that every agent on the server can
use. Go wild with it. Your team still just opens a browser.

## Features

<table>
<tr>
<td width="50%" valign="middle">

### A real agent, not a chatbot

Each person's agent works in their own Linux account on your server, with a
shell, files, Git and the command line. It does the work and shows you the
result.

</td>
<td width="50%">
  <img src="docs/assets/readme/agent-at-work.png" alt="An agent running commands and editing files in a conversation, with its progress shown step by step" width="100%" />
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Nothing to install

Open the address, sign in, and talk to your agent. It works the same on a
laptop and on a phone. No terminal, no SSH key, no setup on your own
computer.

</td>
<td width="50%">
  <img src="docs/assets/readme/first-use.png" alt="Getting started in the browser: sign in, choose repositories, connect an AI account" width="100%" />
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Close the tab, the work goes on

Agents run on the server, not in your browser. Come back later from any
device: the sidebar shows what is still running and what is waiting for your
answer.

</td>
<td width="50%">
  <img src="docs/assets/readme/your-turn.png" alt="The sidebar with conversations under Your turn and Running" width="100%" />
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Steer it while it works

Add an instruction in the middle of the work, queue the next message, answer
the agent's questions or stop it. You do not have to wait for it to finish
to change its direction.

</td>
<td width="50%">
  <img src="docs/assets/readme/steer.png" alt="A steering message and a queued follow-up above the message field while the agent works" width="100%" />
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Workers, out of the box

The worker infrastructure is built in. Hand over a big task and the agent
splits it between workers, each in its own Git worktree, and brings their
results back. You follow every worker from the same sidebar.

</td>
<td width="50%">
  <img src="docs/assets/readme/workers.png" alt="A main agent with three workers, each showing its own Git branch and state" width="100%" />
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Your mail, calendar and files

Connect Google, Microsoft 365, Dropbox or an ordinary mail account, and the
agent works with your own mail, calendars, contacts and documents.

</td>
<td width="50%">
  <img src="docs/assets/readme/connections.png" alt="Data connections in settings, with a Google and a Microsoft 365 account connected" width="100%" />
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Results you can open

Agents hand back reports, charts and small web pages as views you open
beside the conversation, and files you download with one click.

</td>
<td width="50%">
  <img src="docs/assets/readme/view.png" alt="An HTML report the agent made, open in a panel beside the conversation" width="100%" />
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Build your own on top

It is an ordinary Linux server that you run. Add your own tools and
services for the agents, or have the agents build them. Nothing about the
server is closed to you.

</td>
<td width="50%">
  <img src="docs/assets/readme/build-on-top.png" alt="An agent building and starting a small internal service on the server" width="100%" />
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Everyone has their own

Every person is a separate Linux user with their own files, credentials and
agents. The operating system keeps people apart, not rules inside a web app.

</td>
<td width="50%">
  <img src="docs/assets/readme/people.png" alt="One server with a separate home for each of three people" width="100%" />
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Bring your own AI subscription

Each person connects their own ChatGPT or Claude subscription or an API key,
or the server provides a key for everyone. Nobody shares a personal login.

</td>
<td width="50%">
  <img src="docs/assets/readme/ai-account.png" alt="Connecting an AI account in the browser with a sign-in link and a code" width="100%" />
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Nothing hidden from the technical

A browser terminal on the same tmux sessions, a VS Code editor running as
you, and plain SSH. A conversation is the agent's own session file in your
home directory, so the browser and the terminal show the same work.

</td>
<td width="50%">
  <img src="docs/assets/readme/terminal-editor.png" alt="The VS Code editor and the browser terminal side by side" width="100%" />
</td>
</tr>
</table>

**Also in the box:**

- **Dictation**: talk instead of typing.
- **Recaps**: a short summary of where a conversation stands, made when you
  ask or after the work has been quiet for a while.
- **GitHub, Gitea and GitLab**: clone repositories into workspaces and let
  the agent work with them as you.
- **Your own machines**: connect your own computers for the agent over
  Tailscale.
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

- a server: Ubuntu 24.04 LTS, amd64 or arm64. Start with **4 vCPU, 8 GB RAM and about 160 GB SSD**, for example a Hetzner CPX32 or a similar machine at any provider. See “Server sizing” in the guide for the release you install;
- a DNS name and a TLS certificate for it;
- a way to sign in: use local passkeys for a first trial (no external identity
  provider), or set up a GitHub OAuth app for GitHub sign-in;
- model access, separate from Habitat sign-in: each person can connect their
  own subscription or API key, or the administrator can supply a site key.

Choose a tag on [GitHub Releases](https://github.com/Open-Habitat/open-habitat/releases)
and follow “Quickstart: fresh Ubuntu 24.04 to first sign-in” in that release's
`operations.md` for the verified downloads, site file, and exact prepare and
apply commands.
Each dry run only previews its plan. The quickstart shows the separate live
commands that install the host after approval. For passkeys, the administrator
opens a private, one-time setup link to create the owner. Sign in, connect a
model provider, and get one agent reply before sharing the address with your
team.

> [!TIP]
> **Let your agent do it.** Ask your coding agent to install Open Habitat
> on your server and give it the operator guide for the release you chose:
>
> `https://github.com/Open-Habitat/open-habitat/releases/download/vX.Y.Z/operations.md`
>
> Replace `vX.Y.Z` with the full tag. For GitHub's latest stable release, use
> [operations.md](https://github.com/Open-Habitat/open-habitat/releases/latest/download/operations.md).
> GitHub's `latest` link excludes prereleases; use the exact tag for those.
> If an older release has no guide asset, read `docs/operations.md` at that
> tag. If the server cannot reach GitHub, give the agent a local copy of the
> selected release's guide and follow its “Using a release mirror” section.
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

- **One server, one agent.** Ubuntu 24.04 only, and browser conversations
  drive Pi. Other agents run in the terminal.
- **An agent acts as its owner.** Linux accounts separate people from each
  other. They do not sandbox an agent from the person it works for: it has
  that person's files and credentials.
- **No product telemetry.** Habitat and the agents it launches for browser
  conversations do not send product telemetry or check for their own updates.
  Model requests and tool traffic still go to the services you use. See
  [Agent telemetry and updates](docs/operations.md#agent-telemetry-and-updates).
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

If it’s useful to you, give it a star on GitHub. For new versions, choose **Watch → Custom → Releases** or subscribe to the [releases feed](https://github.com/Open-Habitat/open-habitat/releases.atom).

- **Questions and ideas:** [Discussions](https://github.com/Open-Habitat/open-habitat/discussions).
- **Bugs:** [Issues](https://github.com/Open-Habitat/open-habitat/issues).
  Describe the steps that reproduce the problem; do not post logs,
  screenshots or names from a real installation.
- **Do you read Chinese or Japanese?** AI drafted our Chinese and Japanese
  interfaces, and they are still Beta, so we would love native readers to
  check them: open
  [简体中文](https://open-habitat.ai/translate/zh-CN.html),
  [繁體中文](https://open-habitat.ai/translate/zh-TW.html) or
  [日本語](https://open-habitat.ai/translate/ja.html). The page sends your
  corrections by email to <jari.mustonen@iki.fi>; no account is needed, and
  nothing you write is posted publicly. The first parts matter most, and ten
  minutes help.<br/>
  <span lang="zh-CN">中文界面由AI起草，仍是Beta，欢迎母语读者[帮忙检查](https://open-habitat.ai/translate/zh-CN.html)：页面会通过邮件把修改发到 jari.mustonen@iki.fi，不需要账号，内容也不会公开。前面的部分最重要，花十分钟就很有帮助。</span><br/>
  <span lang="zh-TW">中文介面由AI起草，仍是Beta，歡迎母語讀者[幫忙檢查](https://open-habitat.ai/translate/zh-TW.html)：頁面會透過電子郵件把修改寄到 jari.mustonen@iki.fi，不需要帳號，內容也不會公開。前面的部分最重要，花十分鐘就很有幫助。</span><br/>
  <span lang="ja">日本語の翻訳はAIが下書きしたもので、現在はBetaと表示しています。日本語を母語とする方の[確認](https://open-habitat.ai/translate/ja.html)を歓迎します。ページから jari.mustonen@iki.fi 宛てにメールで修正案を送れます。アカウントは不要で、内容が公開されることもありません。最初のほうが最も重要で、10分だけでも助かります。</span>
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
