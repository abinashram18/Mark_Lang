import { useEffect, useState } from 'preact/hooks'
import { useApp } from './context.ts'
import { useSaying } from './mascot/talk.ts'

/** A written line that lights up each word as the voice reaches it. */
export function Spoken({ text }: { text: string }) {
  const { talk } = useApp()
  const mine = useSaying(talk)?.text === text
  const [word, setWord] = useState(-1)
  useEffect(() => {
    if (!mine) return setWord(-1)
    const timer = setInterval(() => setWord(talk.wordAt()), 60)
    return () => clearInterval(timer)
  }, [mine])
  // Plain text when quiet, so the line reads and copies as one piece.
  if (!mine || word < 0) return <>{text}</>
  let at = -1
  return (
    <>
      {text.split(/(\s+)/).map((piece) => {
        if (!piece.trim()) return piece
        at++
        return <span class={at === word ? 'word-now' : undefined}>{piece}</span>
      })}
    </>
  )
}
