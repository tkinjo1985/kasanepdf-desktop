import { describe, it, expect } from 'vitest'
import { useConfirm } from '../src/state/confirm'

describe('confirm store', () => {
  it('confirm() opens dialog and returns a promise', async () => {
    const store = useConfirm.getState()
    expect(store.open).toBe(false)

    const promise = store.confirm('Delete all?')
    expect(useConfirm.getState().open).toBe(true)
    expect(useConfirm.getState().message).toBe('Delete all?')

    useConfirm.getState().respond(true)
    const result = await promise
    expect(result).toBe(true)
    expect(useConfirm.getState().open).toBe(false)
  })

  it('respond(false) resolves with false', async () => {
    const promise = useConfirm.getState().confirm('Are you sure?')
    useConfirm.getState().respond(false)
    const result = await promise
    expect(result).toBe(false)
    expect(useConfirm.getState().open).toBe(false)
  })

  it('sequential confirms work correctly', async () => {
    const p1 = useConfirm.getState().confirm('First?')
    useConfirm.getState().respond(true)
    expect(await p1).toBe(true)

    const p2 = useConfirm.getState().confirm('Second?')
    expect(useConfirm.getState().message).toBe('Second?')
    useConfirm.getState().respond(false)
    expect(await p2).toBe(false)
  })
})
