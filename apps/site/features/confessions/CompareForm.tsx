import { useNavigate } from '@tanstack/react-router'
import type { FormEvent } from 'react'
import type { ContentLanguage } from '../resources/contentLanguages'
import {
  buildComparePath,
  validateCompareSearch,
  type ComparedTraditions,
} from './confessionsRoutes'
import { CONFESSIONS_MESSAGES } from './messages'

/** The choice of two traditions: a plain form, which works before the script is there. */
export default function CompareForm({
  language,
  traditions,
  selected = {},
}: {
  language: ContentLanguage
  traditions: readonly { id: string; name: string }[]
  selected?: ComparedTraditions
}) {
  const messages = CONFESSIONS_MESSAGES[language]
  const navigate = useNavigate()
  const compare = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const chosen = Object.fromEntries(new FormData(event.currentTarget))
    void navigate({
      to: '/traditions/$language/compare',
      params: { language },
      search: validateCompareSearch(chosen),
    })
  }
  const choice = (name: 'a' | 'b', label: string, initial: string | undefined) => (
    <label>
      <span className="resource-muted">{label}</span>
      <select key={initial} name={name} defaultValue={initial}>
        {traditions.map(tradition => (
          <option key={tradition.id} value={tradition.id}>
            {tradition.name}
          </option>
        ))}
      </select>
    </label>
  )
  const first = selected.a ?? traditions[0]?.id
  return (
    <form
      className="confessions-compare resource-card"
      action={buildComparePath(language)}
      onSubmit={compare}
    >
      {choice('a', messages.firstTradition, first)}
      {choice(
        'b',
        messages.secondTradition,
        selected.b ?? traditions.find(({ id }) => id !== first)?.id
      )}
      <button type="submit" className="resource-cta">
        {messages.compare}
      </button>
    </form>
  )
}
