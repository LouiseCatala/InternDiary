import test from 'node:test'
import assert from 'node:assert/strict'
import { isAdmin } from '../api/admin.js'

test('admin requires a confirmed exact email', () => {
  assert.equal(isAdmin({ email: 'boss@example.com', email_confirmed_at: '2026-01-01' }, 'BOSS@example.com'), true)
  assert.equal(isAdmin({ email: 'boss@example.com' }, 'boss@example.com'), false)
  assert.equal(isAdmin({ email: 'other@example.com', email_confirmed_at: '2026-01-01' }, 'boss@example.com'), false)
})
