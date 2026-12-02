import { describe, expect, test } from 'claude-code/testing'
import { handoverToSwap, mainTurnId, readHandover, type PendingHandover } from './handover'

describe('mainTurnId', () => {
  test('keeps the id of a main turn', () => {
    expect(mainTurnId({ turnId: 't1' })).toBe('t1')
  })

  test('skips a turn of a subagent', () => {
    expect(mainTurnId({ turnId: 't2', agentId: 'a1' })).toBe(null)
  })
})

describe('readHandover', () => {
  test('stores a handover with the running turn', () => {
    expect(readHandover({ handover: 'run step 2' }, 't1', null)).toEqual({ handover: { text: 'run step 2' }, turnId: 't1' })
  })

  const stored = readHandover({ handover: 'run step 1' }, 't1', null) as PendingHandover
  const refused = [
    { name: 'a call from a subagent', input: { handover: 'run step 2', agentId: 'a1' }, runningTurnId: 't1' },
    { name: 'a call while no main turn is known', input: { handover: 'run step 2' }, runningTurnId: null },
    { name: 'a second call in a turn that stored a handover', input: { handover: 'run step 2' }, runningTurnId: 't1', pending: stored },
    { name: 'a missing handover', input: {}, runningTurnId: 't1' },
    { name: 'a handover that is not a string', input: { handover: 42 }, runningTurnId: 't1' },
    { name: 'an empty handover', input: { handover: '' }, runningTurnId: 't1' },
    { name: 'a handover of whitespace', input: { handover: '  \n' }, runningTurnId: 't1' },
  ]
  for (const row of refused) {
    test(`refuses ${row.name}`, () => {
      // Checks that the call is refused, and not the wording of the refusal.
      expect('deny' in readHandover(row.input, row.runningTurnId, row.pending ?? null)).toBe(true)
    })
  }
})

describe('handoverToSwap', () => {
  const p = readHandover({ handover: 'run step 2' }, 't1', null) as PendingHandover

  test('returns the handover at the end of the turn it was stored in', () => {
    expect(handoverToSwap(p, { turnId: 't1' })).toEqual({ text: 'run step 2' })
  })

  test('stores a handover in a turn after the one a handover was stored in', () => {
    expect(readHandover({ handover: 'run step 3' }, 't2', p)).toEqual({ handover: { text: 'run step 3' }, turnId: 't2' })
  })

  test('returns nothing at the end of another turn', () => {
    expect(handoverToSwap(p, { turnId: 't2' })).toBe(null)
  })

  test('returns nothing when no handover waits', () => {
    expect(handoverToSwap(null, { turnId: 't1' })).toBe(null)
  })
})
