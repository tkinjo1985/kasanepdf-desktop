import { describe, it, expect } from 'vitest'
import { usePasswordPrompt } from '../src/state/passwordPrompt'

describe('passwordPrompt store', () => {
  it('initial state is closed', () => {
    const state = usePasswordPrompt.getState()
    expect(state.open).toBe(false)
    expect(state.filename).toBe('')
    expect(state.isRetry).toBe(false)
    expect(state.resolve).toBeNull()
  })

  it('prompt opens dialog and respond resolves with password', async () => {
    const promise = usePasswordPrompt.getState().prompt('test.pdf', false)
    const state = usePasswordPrompt.getState()
    expect(state.open).toBe(true)
    expect(state.filename).toBe('test.pdf')
    expect(state.isRetry).toBe(false)

    usePasswordPrompt.getState().respond('secret123')
    const result = await promise
    expect(result).toBe('secret123')

    const after = usePasswordPrompt.getState()
    expect(after.open).toBe(false)
    expect(after.resolve).toBeNull()
  })

  it('respond with null indicates cancellation', async () => {
    const promise = usePasswordPrompt.getState().prompt('locked.pdf', true)
    const state = usePasswordPrompt.getState()
    expect(state.isRetry).toBe(true)

    usePasswordPrompt.getState().respond(null)
    const result = await promise
    expect(result).toBeNull()
  })
})
