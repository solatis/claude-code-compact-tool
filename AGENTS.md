# compact-tool

A Claude Code plugin. Its hooks module registers the `compact` tool, which
replaces the conversation with a handover prompt that Claude writes, and
starts the next turn from that handover.

## Layout

| Path                              | What it holds                                                              |
| --------------------------------- | -------------------------------------------------------------------------- |
| `.claude-plugin/plugin.json`      | the plugin manifest                                                        |
| `.claude-plugin/marketplace.json` | the marketplace manifest; this repository is its own marketplace           |
| `hooks/hooks.json`                | names the hooks module                                                     |
| `hooks/mod/handover.ts`           | the decisions: the running main turn, refuse or store a call, when to swap |
| `hooks/mod/register.ts`           | the hooks and the module state; the only file that calls Claude Code       |
| `hooks/mod/handover.test.ts`      | the unit tests of `handover.ts`                                            |

## Commands

- `claude plugin validate --strict .` checks the manifests and type-checks
  the module against the declarations built into Claude Code.
- `claude plugin test .` runs every `*.test.ts` under the plugin.
- `claude --plugin-dir .` runs a session with the plugin loaded from this
  checkout.

The repository tracks no `package.json` and no `tsconfig.json`. The validator
type-checks the module itself, and the `tsconfig.json` and
`.claude-plugin/types/` that it writes stay out of git.

## Conventions

- A hooks module passes `$` only to functions declared at the top of its
  file. The validator enforces this.
- Decisions are pure functions in `handover.ts`, and `register.ts` only
  passes events to them, keeps the state and calls Claude Code.

## Why

The tool bypasses Claude Code's own compaction: it neither summarizes nor
calls `/compact`. Claude writes the handover, and the handover is all that
the next turn reads. Claude Code swaps a conversation only between turns, so
the tool ends its own turn with `$.turn.abort`, and the `turn.complete` hook
loads an empty conversation and submits the handover. Claude Code lets a
plugin swap the conversation only in a session that the terminal draws, so
the tool is offered only there.

The unit tests cover only the decisions. `claude plugin test` runs no engine
beneath the plugin, so the abort, the load and the submit are checked in a
live session.

## Documentation strategy

- A reason about one line is a comment at that line, and the approach of a
  function is the walkthrough at the top of its body.
- What holds across the files of this repository goes into this file.
- How to install and use the tool goes into `README.md`.
