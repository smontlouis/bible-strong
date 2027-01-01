import type { Study } from '~redux/modules/user'

/** Nothing to read yet: the Study opens ready to be written. */
export const isEmptyStudy = (content: Study['content'] | undefined) =>
  !content?.ops?.some(op => {
    const { insert } = op as { insert?: unknown }
    return typeof insert === 'string' ? insert.trim() : insert
  })
