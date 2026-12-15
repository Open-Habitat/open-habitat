---
title: "Knowing which of your agents needs you"
description: "With agents running workers and background jobs, a finished reply no longer means it is your turn. In Open Habitat the agent decides whether it needs you."
date: 2026-12-15
draft: false
video:
  live: /blog/whose-turn/whose-turn-live.html
  poster: /blog/whose-turn/whose-turn-poster.webp
  posterDark: /blog/whose-turn/whose-turn-poster-dark.webp
  alt: "An Open Habitat conversation stays in Running while its workers run, rises to Your turn when the agent asks, and again when the work is done."
  length: 35
  placement: end
  chapters:
    - label: Running while work runs
      start: 0
    - label: The agent asks for you
      start: 11.5
    - label: Back to Running
      start: 20
    - label: "Done: your turn"
      start: 27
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

<figure><svg class="oh-sm" viewBox="0 0 720 400" role="img" aria-labelledby="oh-sm-t"><title id="oh-sm-t">State machine: the agent at work is Running; it moves to Your turn when the agent asks for you or all work is done; your answer moves it back to Running; Not now moves Your turn to Quiet; when only a timer is left it is Quiet, and the timer wakes it back to Running.</title><style>.oh-sm{width:100%;height:auto;margin:1.5rem 0;color:var(--ah-ink,currentColor);font-family:inherit}
.oh-sm .s{fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
.oh-sm .fill{stroke:none}.oh-sm .run{fill:var(--ah-surface,transparent)}
.oh-sm .you{fill:var(--ah-accent-soft,transparent)}.oh-sm .quiet{fill:var(--ah-surface,transparent);opacity:.7}
.oh-sm .t{font-size:21px;font-weight:600;text-anchor:middle;fill:currentColor}
.oh-sm .u{font-size:13px;text-anchor:middle;fill:currentColor;opacity:.7}
.oh-sm .v{font-size:12px;font-style:italic}.oh-sm .l{font-size:14px;fill:currentColor;font-style:italic}</style><path class="fill run" d="M59.43626484746612 148.8827173565584 L250.48299031372753 148.63179611733614 L250.1148224137814 219.57020453412028 L58.58559655927906 220.02379434620613 Z"/><path class="s" d="M58.6 148.7 Q152.2 149.6 249.8 151.0"/><path class="s" d="M60.4 151.4 Q152.7 148.3 250.2 149.7"/><path class="s" d="M251.1 149.3 Q252.9 182.3 248.9 218.8"/><path class="s" d="M249.0 150.3 Q248.9 186.9 250.4 219.6"/><path class="s" d="M248.6 219.1 Q155.3 217.4 60.6 219.8"/><path class="s" d="M249.9 219.4 Q153.9 220.5 60.9 220.6"/><path class="s" d="M60.1 221.2 Q58.5 185.4 60.7 149.3"/><path class="s" d="M59.7 220.8 Q62.9 182.7 58.9 150.0"/><text class="t" x="155.0" y="192.0">Running</text><path class="fill you" d="M464.5254632225518 140.53829074091007 L680.846626771881 140.23368300888762 L681.2015289978589 243.40399204111392 L466.6249451720757 244.30198360673606 Z"/><path class="s" d="M467.1 141.4 Q573.5 139.7 679.9 140.5"/><path class="s" d="M466.5 141.6 Q570.4 141.2 681.0 139.3"/><path class="s" d="M678.5 139.9 Q679.3 193.0 678.9 242.8"/><path class="s" d="M678.8 139.2 Q677.4 193.6 679.7 245.2"/><path class="s" d="M680.2 245.2 Q570.5 243.7 467.0 245.2"/><path class="s" d="M679.5 245.2 Q571.7 243.5 467.5 242.9"/><path class="s" d="M465.1 244.0 Q464.1 190.4 466.3 139.2"/><path class="s" d="M465.6 244.2 Q463.0 191.5 467.4 140.6"/><text class="t" x="573.0" y="167.0">Your turn</text><text class="u" x="573.0" y="187.0">it needs you</text><text class="u v" x="573.0" y="203.0">its own loop has stopped;</text><text class="u v" x="573.0" y="219.0">background work may</text><text class="u v" x="573.0" y="235.0">or may not still run</text><path class="fill quiet" d="M265.04957258582647 305.3762967981092 L455.5638402638384 303.57277725831614 L456.27850563218544 369.8959023702594 L266.1984421892303 369.953193987829 Z"/><path class="s" d="M263.7 305.4 Q359.4 304.4 453.6 303.6"/><path class="s" d="M264.5 303.6 Q358.3 303.0 453.4 303.9"/><path class="s" d="M453.5 306.2 Q452.6 336.2 455.4 367.9"/><path class="s" d="M454.6 303.8 Q453.5 336.1 456.1 370.6"/><path class="s" d="M453.7 367.7 Q359.8 368.9 264.5 368.2"/><path class="s" d="M453.5 370.4 Q362.0 367.0 265.1 367.9"/><path class="s" d="M265.1 370.5 Q265.3 334.2 266.2 305.6"/><path class="s" d="M263.9 369.9 Q263.6 336.2 265.1 305.9"/><text class="t" x="360.0" y="336.0">Quiet</text><text class="u" x="360.0" y="356.0">set aside for now</text><path class="s" d="M154.5 77.1 Q122.5 115.9 151.1 147.0"/><path class="s" d="M156.0 78.8 Q117.8 112.1 149.5 144.5"/><path class="s" d="M150.0 146.0 L136.7 141.6"/><path class="s" d="M150.0 146.0 L147.2 133.6"/><text class="l" x="40" y="26" text-anchor="start">the agent is at work:</text><text class="l" x="40" y="43" text-anchor="start">• its own agentic loop</text><text class="l" x="40" y="60" text-anchor="start">• a worker</text><text class="l" x="40" y="77" text-anchor="start">• a process it waits for</text><path class="s" d="M251.5 164.8 Q363.5 103.9 467.5 164.6"/><path class="s" d="M249.1 164.1 Q357.6 97.6 466.4 166.3"/><path class="s" d="M466.0 165.0 L453.7 164.8"/><path class="s" d="M466.0 165.0 L460.3 154.1"/><text class="l" x="285" y="64" text-anchor="start">• the agent triggers</text><text class="l" x="285" y="81" text-anchor="start">   the transition itself</text><text class="l" x="285" y="98" text-anchor="start">• all work is done</text><path class="s" d="M460.7 212.5 Q363.3 250.3 252.8 209.9"/><path class="s" d="M461.0 212.9 Q358.7 250.4 253.5 209.7"/><path class="s" d="M252.0 210.0 L264.5 208.3"/><path class="s" d="M252.0 210.0 L260.7 219.4"/><text class="l" x="292" y="252" text-anchor="start">• you answer</text><text class="l" x="292" y="269" text-anchor="start">• a worker, process or timer</text><text class="l" x="292" y="286" text-anchor="start">   wakes the agent</text><path class="s" d="M558.8 246.9 Q563.2 324.5 458.9 339.0"/><path class="s" d="M561.5 248.5 Q558.8 322.4 458.8 336.4"/><path class="s" d="M460.0 338.0 L470.9 329.9"/><path class="s" d="M460.0 338.0 L472.1 343.7"/><text class="l" x="572" y="300" text-anchor="start">you: Not now</text><path class="s" d="M129.8 225.2 Q152.6 327.7 259.2 339.3"/><path class="s" d="M129.2 224.3 Q148.1 329.4 258.8 341.3"/><path class="s" d="M260.0 340.0 L248.0 345.6"/><path class="s" d="M260.0 340.0 L249.7 333.1"/><text class="l" x="40" y="300" text-anchor="start">only a timer</text><text class="l" x="40" y="317" text-anchor="start">is left</text><path class="s" d="M274.7 305.3 Q225.0 262.3 215.1 224.5"/><path class="s" d="M274.8 303.0 Q221.0 264.4 214.0 225.9"/><path class="s" d="M215.0 226.0 L224.9 235.1"/><path class="s" d="M215.0 226.0 L211.2 238.6"/><text class="l" x="170" y="268" text-anchor="start">the timer</text><text class="l" x="170" y="285" text-anchor="start">wakes it</text></svg></figure>

When I built and tested this, sensible defaults turned out to be the most
important thing to get it to work. If the defaults were in any way or form
unintuitive to the agents, they just forgot to call the right operation from
time to time.

Open Habitat is an open-source managed environment for your agents, and it runs on your own Linux server.
[Try it](/docs/try/) or [read the source on GitHub](https://github.com/Open-Habitat/open-habitat).
