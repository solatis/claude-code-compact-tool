import { describe, expect, test } from 'claude-code/testing'
import { mainTurnId, readHandover } from './handover'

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
    expect(readHandover({ handover: 'run step 2' }, 't1')).toEqual({ handover: { text: 'run step 2' }, turnId: 't1' })
  })

  const refused = [
    { name: 'a call from a subagent', input: { handover: 'run step 2', agentId: 'a1' }, runningTurnId: 't1' },
    { name: 'a call while no main turn is known', input: { handover: 'run step 2' }, runningTurnId: null },
    { name: 'a missing handover', input: {}, runningTurnId: 't1' },
    { name: 'a handover that is not a string', input: { handover: 42 }, runningTurnId: 't1' },
    { name: 'an empty handover', input: { handover: '' }, runningTurnId: 't1' },
    { name: 'a handover of whitespace', input: { handover: '  \n' }, runningTurnId: 't1' },
  ]
  for (const row of refused) {
    test(`refuses ${row.name}`, () => {
      // Checks that the call is refused, and not the wording of the refusal.
      expect('deny' in readHandover(row.input, row.runningTurnId)).toBe(true)
    })
  }
})
