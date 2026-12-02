# compact-tool

A Claude Code plugin that lets Claude compact its own conversation at a moment
a workflow chooses. Claude calls the `compact` tool with a handover prompt
that it writes itself. The tool ends the turn, replaces the whole conversation
with nothing, and submits the handover as the next prompt. The next turn
starts at once from the handover, without anyone typing.

Claude Code's own compaction (`/compact` and autocompaction) is not used and
keeps working as before.

## Install

```
/plugin marketplace add solatis/claude-code-compact-tool
/plugin install compact-tool@compact-tool
```

It needs a Claude Code that runs hooks modules. It was checked on Claude Code
2.1.334.

## Use

The tool is `mcp__compact-tool__compact`. It takes one input, `handover`: the
prompt that the next turn starts from. Nothing else of the conversation
survives, so the handover holds everything the next turn needs and says which
step to run next.

A workflow asks for it in its own instructions, for example at the end of a
stage:

> Call the compact tool with a handover that holds the decisions of this
> stage, the paths of the files it wrote, and the instruction to run
> `step.py next` at once.

## Limits

- The tool works only in the main conversation. A call from a subagent is
  refused.
- The tool is offered only in a session that runs in a terminal. Claude Code
  lets a plugin swap the conversation only there, so `claude -p` and a
  session in the desktop app or an IDE alone do not get the tool.
- The handover reaches Claude as a new prompt from the plugin, not as the
  result of the tool call. Context that other plugins add to every prompt is
  added to it too.
- The call ends the turn, so other tool calls in the same response are
  stopped. Claude should call the tool alone, as its last action.
- When the swap fails, a toast shows the reason and the handover, and
  nothing is submitted. Paste the handover to go on.
