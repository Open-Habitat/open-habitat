Question page and list headings now display ordinary inline Markdown as plain text, keep list lines separate, and continue to link recognised web addresses. The agent guide is shorter and asks for one decision per question, with explanations in `details`.

The component regression failed before the change and passed with no visible backticks and separate list lines. The two-width browser scenario also checks the heading's line handling and focus.

## Decisions for later review

Keep the heading a plain title rather than render rich Markdown blocks in it. The agent should use `details` for rich content; the title cleans up common inline syntax defensively and never treats it as HTML.
