import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { isIntactBytecode } from '../lib/hermesBytecode.mjs'

const compiled = text => {
  const content = Buffer.concat([Buffer.from('c61fbc03c103191f', 'hex'), Buffer.from(text)])
  return Buffer.concat([content, createHash('sha1').update(content).digest()])
}

test('accepts bytecode as the compiler wrote it', () => {
  assert.equal(isIntactBytecode(compiled('ff5c.html')), true)
})

test('refuses bytecode rewritten after the compilation', () => {
  const bundle = compiled('ff5c.html')
  bundle.write('0f5c.html', 8)
  assert.equal(isIntactBytecode(bundle), false)
})

test('refuses a bundle left as JavaScript', () => {
  assert.equal(isIntactBytecode(Buffer.from('var __BUNDLE_START_TIME__=0;'.repeat(4))), false)
})
