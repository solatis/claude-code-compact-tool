# claude-code-handover

A Claude Code plugin. Its hooks module, a TypeScript file that Claude Code
loads into a session to hook its events, registers the `handover` tool. The
tool replaces the conversation with a handover prompt that Claude writes, and
starts the next turn from that handover. This replacement is called the swap.

## Layout

| Path                              | What it holds                                                                                                                                                             |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.claude-plugin/plugin.json`      | the plugin manifest                                                                                                                                                       |
| `.claude-plugin/marketplace.json` | the marketplace manifest, which makes this repository its own marketplace                                                                                                 |
| `hooks/hooks.json`                | names the hooks module                                                                                                                                                    |
| `hooks/mod/handover.ts`           | the decisions: the running main turn, refuse or store a call, when to swap                                                                                                |
| `hooks/mod/register.ts`           | the hooks and the module state, and the only file that calls Claude Code: how a call ends the turn, how the conversation is swapped, and what happens when the swap fails |
| `hooks/mod/handover.test.ts`      | the unit tests of `handover.ts`                                                                                                                                           |

## Commands

- `claude plugin validate --strict .` checks the manifests and type-checks the
  module against the declarations built into Claude Code.
- `claude plugin test .` runs every `*.test.ts` under the plugin.
- `claude --plugin-dir .` runs a session with the plugin loaded from this
  checkout.

The repository tracks no `package.json` and no `tsconfig.json`, because the
validator type-checks the module itself. The validator writes two things into
the checkout. Its `tsconfig.json` is listed in the root `.gitignore`. Its
folder `.claude-plugin/types/` holds a `.gitignore` that excludes the whole
folder.

## Conventions

- Each hook gets `$`, the object through which it calls Claude Code. The
  validator lists every call that the module makes on `$`, and it follows `$`
  only into functions declared at the top level of the file. It fails a module
  that passes `$` to any other function.
- Decisions are pure functions in `handover.ts`, and `register.ts` only passes
  events to them, keeps the state and calls Claude Code.

## Why

The tool bypasses Claude Code's own compaction. It neither summarizes nor
calls `/compact`. Claude writes the handover, and the handover is all that the
next turn reads.

The unit tests cover only the decisions. `claude plugin test` loads the plugin
without Claude Code itself running beneath it, so the abort, the load and the
submit are checked by hand before a change merges: run
`claude --plugin-dir .`, tell Claude a word, ask it to call the tool with a
handover that asks for that word, and check that the next turn does not know
it.

## Documentation strategy

- A reason about one line is a comment at that line. A function whose steps
  need explaining opens its body with a comment that lists the steps by
  number, and each step is marked by its number where it begins.
- What holds across the files of this repository goes into this file.
- How to install and use the tool goes into `README.md`.
