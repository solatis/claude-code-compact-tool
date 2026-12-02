// Decides what a call of the compact tool does, from the events the hooks
// module passes in. Nothing here talks to Claude Code.

// No code outside this file can name this symbol, so code elsewhere builds
// a Handover only through readHandover or through a cast.
declare const checked: unique symbol

/**
 * The text that replaces the conversation, which readHandover builds after
 * checking that the text holds more than whitespace.
 */
export type Handover = { readonly text: string } & { readonly [checked]: true }

/** A handover waiting for the end of the main turn it was stored in. */
export type PendingHandover = { readonly handover: Handover; readonly turnId: string }

/** Why a call of the tool is refused, as the model reads it. */
export type Refusal = { readonly deny: string }

/** Checks whether an event comes from a subagent: Claude Code marks those with an agentId. */
function inSubagent(e: { agentId?: string }): boolean {
  return e.agentId !== undefined
}

/**
 * Returns the id of the running main turn after a turn starts: the new turn's
 * id for a main turn, and the id held before for a turn of a subagent.
 */
export function runningTurnAfterStart(e: { turnId: string; agentId?: string }, running: string | null): string | null {
  // A subagent's turn is not the turn that the abort must end.
  return inSubagent(e) ? running : e.turnId
}

/**
 * Returns the id of the running main turn after a turn ends: null when the
 * running main turn ended, and the id held before for any other turn.
 */
export function runningTurnAfterEnd(e: { turnId: string }, running: string | null): string | null {
  return e.turnId === running ? null : running
}

/**
 * Decides a call of the compact tool: the handover to store with the turn it
 * ends, or a refusal. Refuses a call from a subagent, a call while no main
 * turn is known, a second call in a turn that already stored a handover, and
 * a handover with no text.
 */
export function readHandover(
  e: { agentId?: string; handover?: unknown },
  runningTurnId: string | null,
  pending: PendingHandover | null,
): PendingHandover | Refusal {
  // The swap empties the main conversation, so a call from a subagent would
  // discard the conversation of its parent.
  if (inSubagent(e)) {
    return { deny: 'The compact tool works only in the main conversation, not in a subagent.' }
  }
  // The abort names the running turn, and its id is unknown when the plugin
  // loaded after the turn began.
  if (runningTurnId === null) {
    return { deny: 'The compact tool loaded after this turn began, so it cannot end this turn. Call it again in a later turn.' }
  }
  // The first call of a turn already ends it, and a second handover would
  // replace the one the first call reported as stored.
  if (pending !== null && pending.turnId === runningTurnId) {
    return { deny: 'A handover is already stored for this turn, and this turn is ending.' }
  }
  // A blank handover would leave a conversation with nothing in it. The same
  // check refuses a missing handover and one that is not a string.
  if (typeof e.handover !== 'string' || e.handover.trim() === '') {
    return { deny: 'The handover must hold the text that the next turn starts from.' }
  }
  return { handover: { text: e.handover } as Handover, turnId: runningTurnId }
}

/**
 * Returns the handover to swap in when a turn ends, or null when no handover
 * waits for that turn.
 */
export function handoverToSwap(p: PendingHandover | null, e: { turnId: string }): Handover | null {
  // Only the end of the turn that the handover was stored in swaps, so the
  // end of a subagent's turn inside it does not.
  return p !== null && p.turnId === e.turnId ? p.handover : null
}
