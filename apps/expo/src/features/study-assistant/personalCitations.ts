/**
 * Strobi cites the reader's own notes and studies as `assistant-source/pN` links. Their numbers
 * hold for one question only, and no message keeps what they point to yet: they read as their
 * words, never as a link (a tap would open a page of the public site that does not exist), and
 * the conversation's memory does not carry them to the next question.
 */
const PERSONAL_CITATION = /\[([^\]]+)\]\(https:\/\/bible-strong\.app\/assistant-source\/p\d+\)/g

export const withoutPersonalCitations = (text: string) => text.replace(PERSONAL_CITATION, '$1')
