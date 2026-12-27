import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'

const magic = Buffer.from('c61fbc03c103191f', 'hex')
const footerLength = 20

/**
 * Whether a bundle is Hermes bytecode exactly as the compiler wrote it: it ends with the SHA-1 of
 * everything before. Hermes stores strings overlapping one another, so replacing one in the
 * compiled file can change an unrelated one. An update once shipped with `ff` turned into `0f`:
 * every hexadecimal color was drawn at 6 %.
 */
export const isIntactBytecode = bundle => {
  if (!bundle.subarray(0, magic.length).equals(magic)) return false
  const footer = bundle.subarray(-footerLength)
  return createHash('sha1').update(bundle.subarray(0, -footerLength)).digest().equals(footer)
}
