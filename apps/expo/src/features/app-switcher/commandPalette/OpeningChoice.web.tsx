import { useTranslation } from 'react-i18next'
import { FeatherIcon } from '~common/ui/Icon'

/** Where what is chosen opens; Shift and Enter go the other way, this once. */
export default function OpeningChoice({
  opensBeside,
  onChange,
}: {
  opensBeside: boolean
  onChange: (opensBeside: boolean) => void
}) {
  const { t } = useTranslation()
  const choices = [
    { isBeside: false, icon: 'plus', label: t('tabs.new') },
    { isBeside: true, icon: 'columns', label: t('commandPalette.beside') },
  ] as const
  return (
    <div className="bs-command-opening" role="radiogroup" data-beside={opensBeside || undefined}>
      {choices.map(({ isBeside, icon, label }) => {
        const isChosen = isBeside === opensBeside
        return (
          <button
            key={icon}
            type="button"
            role="radio"
            aria-checked={isChosen}
            // The field keeps the keyboard
            onMouseDown={event => event.preventDefault()}
            onKeyDown={event => event.stopPropagation()}
            onClick={() => onChange(isBeside)}
          >
            <FeatherIcon name={icon} size={13} color={isChosen ? 'primary' : 'tertiary'} />
            {label}
            <span className="bs-command-opening-key">{isChosen ? '↵' : '⇧ ↵'}</span>
          </button>
        )
      })}
    </div>
  )
}
