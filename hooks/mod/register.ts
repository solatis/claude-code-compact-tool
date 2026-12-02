// The hooks module of compact-tool: registers the compact tool and carries
// out its calls. The decisions live in handover.ts.

import type { EngineInterface, Register } from 'claude-code'
import { handoverToSwap, readHandover, runningTurnAfterEnd, runningTurnAfterStart, type Handover, type PendingHandover } from './handover'

/** What the model reads when it decides whether to call the tool. */
const DESCRIPTION = [
  'Compacts the conversation: replaces the whole conversation with the handover you write, and the next turn starts from the handover.',
  'Write into the handover everything the next turn needs, and the step it runs next.',
  'Call this tool alone, as the last action of your response, because the call ends the turn.',
  'It works only in the main conversation, not in a subagent.',
].join(' ')

/** The input of the tool: one required string, the handover. */
const INPUT_SCHEMA = {
  type: 'object',
  properties: {
    handover: {
      type: 'string',
      description: 'The prompt that replaces the conversation and starts the next turn.',
    },
  },
  required: ['handover'],
}

// Claude Code runs one instance of this module per session process, so the
// state of the session lives here. The store of Claude Code would keep it
// across processes, where a handover for a turn that no longer runs must not
// survive.
// The full name of the tool, set at session start for the whole session.
let toolName: string | null = null
// The running main turn, from its start to its end.
let runningTurnId: string | null = null
// The handover of a call, from the call to the end of its turn.
let pendingHandover: PendingHandover | null = null

/**
 * Puts the handover in the prompt box, so the person can send it, and says
 * in a toast why the next turn did not start.
 */
async function handBackToPerson($: EngineInterface, h: Handover, reason: string): Promise<void> {
  // A toast cuts long text and goes away after a few seconds, so the
  // handover itself goes into the prompt box, which keeps all of it.
  await $.prompt.fill({ text: h.text })
  await $.ui.toast(`compact-tool could not start the next turn (${reason}). The handover is in the prompt box.`)
}

/**
 * Replaces the conversation with the handover and submits the handover as
 * the next prompt. When either step does not happen, it hands the handover
 * back to the person instead.
 */
async function swapToHandover($: EngineInterface, h: Handover): Promise<void> {
  // We empty the conversation and then submit the handover, so the next turn
  // starts from the handover.
  //
  // 1. We load an empty conversation. Another plugin's hook may veto the load,
  //    and then the old conversation stays, so we do not submit.
  // 2. We submit the handover as the next prompt. Claude Code drops a prompt
  //    of a plugin while it holds the input for the person, as after the
  //    person stopped the session, and nothing tells the plugin when that
  //    ends, so we do not retry.

  // 1. load an empty conversation
  try {
    const l = await $.session.load({ messages: [] })
    if (l.skip !== undefined) return handBackToPerson($, h, `the swap was vetoed: ${l.skip}`)
  } catch (err) {
    return handBackToPerson($, h, String(err))
  }

  // 2. submit the handover
  try {
    const r = await $.prompt.submit({ text: h.text })
    if (r.drop !== undefined) return handBackToPerson($, h, `the prompt was dropped: ${String(r.drop)}`)
  } catch (err) {
    return handBackToPerson($, h, String(err))
  }
}

/** Registers the compact tool and the hooks that carry out its calls. */
export const register: Register = (on) => {
  on('session.start', async ($, e, next) => {
    const r = await next(e)
    // Claude Code swaps the conversation only for a session that the terminal
    // draws, so the tool is not offered in `claude -p` or in an app alone.
    if ((await $.session.surfaces()).includes('terminal')) {
      // Registering rejects until the session binds, which it has after next().
      const t = await $.tool.register({ name: 'compact', description: DESCRIPTION, inputSchema: INPUT_SCHEMA })
      toolName = t.tool
    }
    return r
  })

  on('turn.start', async (_$, e, next) => {
    runningTurnId = runningTurnAfterStart(e, runningTurnId)
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    if (e.tool !== toolName) return next(e)
    const d = readHandover(e, runningTurnId, pendingHandover)
    if ('deny' in d) return d
    // The handover is stored before the abort, so the turn.complete hook that
    // the abort brings finds it.
    pendingHandover = d
    try {
      await $.turn.abort({ turnId: d.turnId })
    } catch (err) {
      // Without the abort the turn goes on, so the stored handover would
      // replace the conversation at a turn end that the model did not ask for.
      pendingHandover = null
      return { deny: `The compact tool could not end this turn: ${String(err)}` }
    }
    // The abort stops the turn, so the model may never read this result.
    return { result: 'The handover is stored. This turn ends now, and the handover replaces the conversation.' }
  })

  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    const h = handoverToSwap(pendingHandover, e)
    runningTurnId = runningTurnAfterEnd(e, runningTurnId)
    if (h !== null) {
      pendingHandover = null
      // Not awaited: the submit resolves only once the next turn has started,
      // and that turn starts after this hook returns. A failure to hand the
      // handover back still reaches the person as a toast.
      void swapToHandover($, h).catch((err) => $.ui.toast(`compact-tool lost the handover: ${String(err)}`))
    }
    return r
  })
}
