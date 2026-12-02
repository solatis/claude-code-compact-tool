import { describe, expect, test } from 'claude-code/testing'
import { handoverToSwap, readHandover, runningTurnAfterEnd, runningTurnAfterStart, type PendingHandover } from './handover'

// A handover stored in turn t1, for the rows that need one waiting.
const stored = readHandover({ handover: 'run step 1' }, 't1', null) as PendingHandover

describe('runningTurnAfterStart', () => {
  const rows = [
    { name: 'takes the id of a main turn', e: { turnId: 't2' }, running: 't1', expected: 't2' },
    { name: 'keeps the id held before for a turn of a subagent', e: { turnId: 't2', agentId: 'a1' }, running: 't1', expected: 't1' },
  ]
  for (const row of rows) {
    test(row.name, () => {
      expect(runningTurnAfterStart(row.e, row.running)).toBe(row.expected)
    })
  }
})

describe('runningTurnAfterEnd', () => {
  const rows = [
    { name: 'clears the id when the running main turn ends', turnId: 't1', running: 't1', expected: null },
    { name: 'keeps the id when another turn ends', turnId: 't2', running: 't1', expected: 't1' },
  ]
  for (const row of rows) {
    test(row.name, () => {
      expect(runningTurnAfterEnd({ turnId: row.turnId }, row.running)).toBe(row.expected)
    })
  }
})

describe('readHandover', () => {
  const storedRows = [
    { name: 'stores a handover with the running turn', running: 't1', pending: null, text: 'run step 2' },
    { name: 'stores a handover in a turn after the one a handover was stored in', running: 't2', pending: stored, text: 'run step 3' },
  ]
  for (const row of storedRows) {
    test(row.name, () => {
      const r = readHandover({ handover: row.text }, row.running, row.pending)
      expect(r).toEqual({ handover: { text: row.text }, turnId: row.running })
    })
  }

  const refusedRows = [
    { name: 'a call from a subagent', input: { handover: 'run step 2', agentId: 'a1' }, running: 't1', pending: null },
    { name: 'a call while no main turn is known', input: { handover: 'run step 2' }, running: null, pending: null },
    { name: 'a second call in a turn that stored a handover', input: { handover: 'run step 2' }, running: 't1', pending: stored },
    { name: 'a missing handover', input: {}, running: 't1', pending: null },
    { name: 'a handover that is not a string', input: { handover: 42 }, running: 't1', pending: null },
    { name: 'an empty handover', input: { handover: '' }, running: 't1', pending: null },
    { name: 'a handover of whitespace', input: { handover: '  \n' }, running: 't1', pending: null },
  ]
  for (const row of refusedRows) {
    test(`refuses ${row.name}`, () => {
      // Checks that the call is refused, and not the wording of the refusal.
      expect('deny' in readHandover(row.input, row.running, row.pending)).toBe(true)
    })
  }
})

describe('handoverToSwap', () => {
  const rows = [
    { name: 'returns the handover at the end of the turn it was stored in', pending: stored, turnId: 't1', expected: stored.handover },
    { name: 'returns nothing at the end of another turn', pending: stored, turnId: 't2', expected: null },
    { name: 'returns nothing when no handover waits', pending: null, turnId: 't1', expected: null },
  ]
  for (const row of rows) {
    test(row.name, () => {
      expect(handoverToSwap(row.pending, { turnId: row.turnId })).toEqual(row.expected)
    })
  }
})
