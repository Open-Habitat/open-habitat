---
title: "Real Agents Don't Use MCP"
description: "Agents work best when they can write programs and run them. The command line settled how a tool is handed to its user long before there were agents."
date: 2026-12-27
draft: false
share:
  image: /blog/real-agents-dont-use-mcp/share.png
  alt: "The best interface for computer programs is the CLI, as God intended."
---

Back in the good old days, that is, two years ago, an AI was a chat
window. Then AI got tools and became an agent, and somebody had to decide
how a tool is handed to an agent. A lot of new things were invented
for that.

A good rule for agentic work is to use agents as little as possible.
Instead, the agent should offload the work to processes that have a
deterministic outcome. In other words, to a computer program.

There is a trend where we are now discovering old tools that are more than
capable of replacing newer, fancier alternatives. For example, PowerPoint is
being replaced by pure HTML. The way agents display coding prowess, they
will be coding in assembly in no time.

Another thing that is being rediscovered is running computer programs. It
turns out that agents work best if they can both write computer programs
and execute computer programs. And it turns out that the best interface for
computer programs is the CLI, as God intended.

Real agents don't need newly invented solutions such as MCP. They
need CLI programs.

Here are some advantages CLI has over MCP:

- CLI programs can provide the agent with information when it is needed.
  A properly implemented `--help` flag can provide information in a
  drill-down fashion when it is needed. By comparison, Microsoft's Azure
  server has about 800 tools. MCP servers are trying to figure out how to do
  this, while handling this with a CLI tool would be more than simple.
- CLI programs have versioning, patches, release notes, and whatnot. In
  short, there is a full set of processes and practices for distributing
  CLI software.
- CLI programs do arithmetic. I'm not trying to be obtuse here, but when
  spelling out the benefits of CLI over MCP, this is somehow not obvious.
- CLI supports pipes. I mean,
  `gh issue list --json labels --jq '.[].labels[].name' | sort | uniq -c`
  is a thing, and it's a brilliant thing that it is. It makes your agent
  way more powerful.
- CLI programs have had access control since the seventies: users, groups
  and file permissions. Also, you can come up with your own thing. Just
  check `gh` for an example.
- CLI programs are software. They have exit codes, tests, logs,
  configuration files, etc.

I could go on and on, but you get the point: all of these are trivialities,
because when we use CLI programs we are building on top of over fifty years
of software development in which all kinds of problems have been solved. That
is also how agents should get their tools.
