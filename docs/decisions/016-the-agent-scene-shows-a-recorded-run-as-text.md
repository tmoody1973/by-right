# 016: The agent scene shows a recorded run, set as text

- **Decision** — The video's AI agent scene shows one real run of an agent against the graph, copied from the run's record and set as readable text, instead of a screen recording of a terminal.

- **Why this came up** — The first cut of the agent scene showed only a score: 8 of 8 questions right with the graph, 1 of 8 without. Tarik asked whether the video shows the agent working. A score is a claim; the contest rules say an entry with no running Relate integration will not be considered. If the scene looked staged, it would undercut the one place where an AI model and the database meet.

- **Options**
  1. *Keep the score only.* Shortest. Cost: the viewer never sees the agent do anything.
  2. *Screen-record a terminal while the agent runs.* The most literal proof. Cost: the tool prints its work as long lines of machine-readable text that scroll past in small type; at video size nobody could read the question, the queries or the answer.
  3. *Run it for real, keep the record, set the words as text (chosen).* The agent was run once on Dec 10, 2026 with the same command the test suite uses, limited to two read-only tools served by Relate over MCP (a standard way for an AI model to call outside tools). The question, the queries it wrote and its answer are copied from that record into the scene. Cost: what the viewer sees is typeset, not live, so they are trusting the record.

- **What we chose and why** — Option 3. Claude's call, for Tarik to overrule. The record is committed at `video/capture/agent-run.json` and the scene names the date, the model, the number of calls and the time, so anyone can compare. The score stays, with the path of the script that reproduces it.

- **What we gave up** — The feeling of watching it happen live. Completeness: the agent wrote three queries and the scene shows two, with "2 of 3" on screen, because the third (a listing of every section and use) did not fit. The comparison run without the graph is not shown as text, because that run produced no answer line to quote.

- **How we'll know if this was right** — Someone who clones the repo can run `cookbook/agent-eval/run.py` and get a run that looks like the one in the video: queries written by the model, an answer that cites a section.

- **What actually happened** —
