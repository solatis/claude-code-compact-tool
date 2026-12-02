// The hooks module of compact-tool: registers the compact tool and carries
// out its calls. The decisions live in handover.ts.

import type { Register } from 'claude-code'
import { mainTurnId, readHandover, type PendingHandover } from './handover'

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

// The state lives from the start of a main turn, or from a call of the tool,
// to the end of that turn, in the process of this one session.
let toolName: string | null = null
let runningTurnId: string | null = null
let pendingHandover: PendingHandover | null = null

/** Registers the compact tool and the hooks that carry out its calls. */
export const register: Register = (on) => {
  on('session.start', async ($, e, next) => {
    const r = await next(e)
    // A session without a surface, such as `claude -p`, cannot swap its
    // conversation, so the tool is not offered there.
    if ((await $.session.surface()) !== null) {
      // Registering rejects until the session binds, which it has after next().
      const t = await $.tool.register({ name: 'compact', description: DESCRIPTION, inputSchema: INPUT_SCHEMA })
      toolName = t.tool
    }
    return r
  })

  on('turn.start', async (_$, e, next) => {
    runningTurnId = mainTurnId(e) ?? runningTurnId
    return next(e)
  })

  on('tool.call', async (_$, e, next) => {
    if (e.tool !== toolName) return next(e)
    const d = readHandover(e, runningTurnId)
    if ('deny' in d) return d
    pendingHandover = d
    return { result: 'The handover is stored. This turn ends now, and the handover replaces the conversation.' }
  })
}
