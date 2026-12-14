import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { loadSeenIntro, saveSeenIntro } from '../game/persistence'
import StartScreen from '../components/StartScreen'

export type TitleProps = {
  /** held by the shell, because the course band outlives this screen */
  solvedIds: ReadonlySet<string>
}

/**
 * The root path. Always the title — the wordmark leads back here, so it has to
 * be somewhere you can return to rather than a screen that burns on first use.
 * It is only the sheet: the course and the ZR-1 under it belong to the shell,
 * which is what lets walking into a challenge leave them where they are.
 * Read once per mount: a player who clears the intro from here should not watch
 * the buttons change under their own click.
 */
export default function Title({ solvedIds }: TitleProps) {
  const navigate = useNavigate()
  const returning = useMemo(() => loadSeenIntro(), [])

  return (
    <StartScreen
      solvedIds={solvedIds}
      returning={returning}
      onStart={() => navigate('/practice')}
      onSkip={() => {
        saveSeenIntro()
        navigate('/practice')
      }}
    />
  )
}
