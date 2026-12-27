import { useRef, type ComponentPropsWithoutRef, type FC, type ReactNode } from 'react'
import { motion, useScroll, useTransform, type MotionValue } from 'motion/react'

import { cn } from '@/src/lib/utils'

export interface TextRevealProps extends ComponentPropsWithoutRef<'span'> {
  children: string
}

export const TextReveal: FC<TextRevealProps> = ({ children, className, ...props }) => {
  const sectionRef = useRef<HTMLSpanElement | null>(null)
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start 78%', 'start 32%'],
  })

  if (typeof children !== 'string') {
    throw new Error('TextReveal: children must be a string')
  }

  // Each sentence starts a line of its own, and breaks where its lines come out even.
  const sentences = (children.match(/[^.]+\.?/g) ?? [children]).map(sentence =>
    sentence.trim().split(/\s+/)
  )
  const wordCount = sentences.flat().length
  let wordIndex = 0

  return (
    <span
      ref={sectionRef}
      className={cn('text-reveal', className)}
      {...props}
    >
      {/* The sentence is read once, whole; its words appearing one by one are for the eye. */}
      <span className="sr-only">{children}</span>
      {sentences.map((words, sentenceIndex) => (
        <span key={sentenceIndex} className="text-reveal__sentence">
          {words.map((word, index) => {
            const start = wordIndex / wordCount
            wordIndex += 1

            return (
              <span key={`${index}-${word}`}>
                <Word progress={scrollYProgress} range={[start, start + 1 / wordCount]}>
                  {word}
                </Word>
                {index < words.length - 1 ? ' ' : null}
              </span>
            )
          })}
        </span>
      ))}
    </span>
  )
}

interface WordProps {
  children: ReactNode
  progress: MotionValue<number>
  range: [number, number]
}

const Word: FC<WordProps> = ({ children, progress, range }) => {
  const opacity = useTransform(progress, range, [0, 1])
  return (
    <span
      className="text-reveal__word"
      aria-hidden="true"
      data-word={typeof children === 'string' ? children : undefined}
    >
      <motion.span style={{ opacity }} className="text-reveal__word-visible">
        {children}
      </motion.span>
    </span>
  )
}
