import test from 'node:test'
import assert from 'node:assert/strict'
import { parseAvatar } from '../api/profile.js'

test('profile accepts only a bounded JPEG image', () => {
  assert.equal(parseAvatar('data:text/html;base64,PHNjcmlwdD4='), false)
  assert.equal(parseAvatar('data:image/jpeg;base64,AAAA'), false)
  const bytes = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(100), Buffer.from([0xff, 0xd9])])
  assert.deepEqual(parseAvatar(`data:image/jpeg;base64,${bytes.toString('base64')}`), bytes)
})
