import type { DeltaStatic } from '../StudiesDOM/quill-types'

/** Writes in the Study on screen (web); none is ever beside another page in the application. */
export const useInsertInStudy = (): ((ops: DeltaStatic['ops']) => void) | undefined => undefined
