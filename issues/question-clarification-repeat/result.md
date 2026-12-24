The successful tool response now tells the agent that the reply is already visible and not to repeat it in assistant text. This applies when the question is open and when it closed before the reply arrived.

The extension regression failed on the old success text and passes on both paths. The original observation covered two model suppliers; this replay verifies the tool result, not whether models follow it in a new turn.

## Decisions for later review

Tell the agent at the point of success rather than terminate the turn. The agent may still have separate work to do after answering.
