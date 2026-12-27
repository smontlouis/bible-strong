const LETTERS = [...'Kids']

/** The name of the section: the four letters that dance after the name of the application. */
export default function KidsLogo({ className = '' }: { className?: string }) {
  return (
    <span className={`kids-logo ${className}`} aria-hidden="true">
      <span className="kids-logo__name">Bible Strong</span>
      <span className="kids-logo__letters">
        {LETTERS.map(letter => (
          <span key={letter}>{letter}</span>
        ))}
      </span>
    </span>
  )
}
