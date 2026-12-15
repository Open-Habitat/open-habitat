---
title: "Knowing which of your agents needs you"
description: "With agents running workers and background jobs, a finished reply no longer means it is your turn. In Open Habitat the agent decides whether it needs you."
date: 2026-12-15
draft: false
video:
  live: /blog/whose-turn/whose-turn-live.html
  poster: /blog/whose-turn/whose-turn-poster.webp
  posterDark: /blog/whose-turn/whose-turn-poster-dark.webp
  alt: An agent conversation in Open Habitat moving between Running and Your turn in the sidebar while three workers run.
  length: 36.5
  chapters:
    - label: The rail
      start: 0
      desc: See what needs you and what’s still running.
    - label: A progress reply
      start: 5.5
      desc: The agent gives you an update and stays in Running.
    - label: A question
      start: 12.55
      desc: Returns moves to Your turn when the agent needs an answer.
    - label: You answer
      start: 19.65
      desc: You reply, and Returns moves back to Running.
    - label: The report
      start: 25.4
      desc: The report is ready for you to review in Your turn.
    - label: Not now
      start: 30.15
      desc: Move the receipts conversation to Quiet when it can wait.
---

The core problem that a good agent runtime environment should help to solve is
making you spend your time on what is important. Of course, this means that you
need to make the agent ask only questions that are relevant, and make it
autonomous enough to sort out all the trivial questions independently.

Another problem is knowing which agents require your attention. Preferably, you
want to have a clear queue of agents that require your attention.

The typical attention state machine comes from the chat-based user interface of
LLMs: it's your turn when the agentic loop finishes. Now that agents have
subagents, background processes and timers, that is not enough. To make this
more complicated, agents might have their background processes running and just
wait for them, or they might want something from you.

First I tried to solve this programmatically, but the basic fact is that there
is no way to determine from the outside whether an agent needs attention or not.
The clearest solution is that the agent determines the state itself.

In Open Habitat, the agent interacts with the environment through a CLI tool,
so the CLI tool now enables the agent to set its own state. If it needs
something from you, it will call:

```sh
open-habitat agent section update --current --section yours
```

The basic state machine is that if there is anything going on, the agent is
running or a background process is running, the conversation goes to the
Running section. It goes to the Your turn section if all processes are over or
the agent pushes itself there. (There is a distinction between a task that
the agent fires and forgets, and something the agent will be notified about.
Only the latter automatically keeps the conversation in Running.)

When I built and tested this, sensible defaults turned out to be the most
important thing to get it to work. If the defaults were in any way or form
unintuitive to the agents, they just forgot to call the right operation from
time to time.

Open Habitat is an open-source managed environment for your agents, and it runs on your own Linux server.
[Try it](/docs/try/) or [read the source on GitHub](https://github.com/Open-Habitat/open-habitat).
