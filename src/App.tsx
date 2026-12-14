import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import Practice from './routes/practice'
import Daily from './routes/daily'
import Title from './routes/title'

// The racer bench pulls in three.js; nobody playing should pay for that download.
const Lab = lazy(() => import('./routes/lab'))
import { createRunner, spawnRunnerWorker } from './game/runner.client'
import { utcDayKey } from './game/daily'
import { loadDaily } from './game/persistence'
import { challenges } from './challenges/index'
import { loadSolved, saveSolved } from './game/persistence'
import CourseBand from './components/CourseBand'
import RacerLane from './components/RacerLane'
import TitleBackdrop from './components/TitleBackdrop'
import { useTheme } from './useTheme'
import UserMenu from './components/UserMenu'
import MenuIcon from './components/MenuIcon'
import Wordmark from './components/Wordmark'
import ThemeIcon from './components/ThemeIcon'
import OfflineReady from './components/OfflineReady'
import { Analytics } from '@vercel/analytics/react'
import { ShortcutProvider, useShortcuts, type Shortcut } from './shortcuts'
import { ZodraceProvider } from './race/Zodrace'

export default function App() {
  return (
    <ShortcutProvider>
      <Sheet />
      {/*
       * Pageviews only, and no cookies. It sits outside the game tree because
       * it is not part of the game: nothing below reads it, and nothing it
       * does should be able to fail a render.
       *
       * Offline it is a no-op by construction — the beacon is a fetch that
       * rejects and is swallowed. It is deliberately not precached, and
       * /_vercel/ is excluded from the SPA rewrite in vercel.json, which would
       * otherwise hand its script tag an index.html.
       *
       * Mounted only in a build that ran on Vercel: its script lives at a path
       * the platform serves, so anywhere else it is a guaranteed 404 in the
       * console and nothing more.
       */}
      {__ON_VERCEL__ && <Analytics />}
    </ShortcutProvider>
  )
}

function Sheet() {
  const [theme, toggleTheme] = useTheme()
  const [keysOpen, setKeysOpen] = useState(false)
  const navigate = useNavigate()
  const { pathname } = useLocation()

  // The course belongs to the shell, so the position in it outlives any one
  // screen: the band and the ZR-1 are drawn here and never torn down, and
  // walking from the title into a challenge moves the sheet above them, not
  // them. Which means the state they read has to live here too.
  const [solved, setSolved] = useState<ReadonlySet<string>>(() => loadSolved())
  const [index, setIndex] = useState(() => {
    // Open on the first thing not yet cleared, so returning lands you where
    // you left off rather than at the beginning.
    const already = loadSolved()
    const next = challenges.findIndex((c) => !already.has(c.id))
    return next === -1 ? 0 : next
  })

  const markSolved = useCallback((id: string) => {
    setSolved((current) => {
      if (current.has(id)) return current
      const next = new Set(current)
      next.add(id)
      saveSolved(next)
      return next
    })
  }, [])

  // Picking a day from the band opens it, wherever you picked it from. On the
  // title screen that is the way in; in practice it is the way back.
  const select = useCallback(
    (id: string) => {
      const at = challenges.findIndex((c) => c.id === id)
      if (at === -1) return
      setIndex(at)
      if (pathname !== '/practice') navigate('/practice')
    },
    [navigate, pathname],
  )

  // The band is the course, so it shows where the course is the subject. The
  // daily is one schema out of the calendar and the lab is a workbench;
  // neither is a position in the hundred. It stays mounted all the same — the
  // ship's scene is expensive to build and cheap to hide.
  const courseShown = pathname === '/' || pathname === '/practice'
  // The bench brings its own ZR-1, so the shell's stands down there.
  const laneShown = pathname !== '/lab'

  // Read once per mount — a pip that appears mid-session would be noise. It
  // may still clear mid-session: solving the daily beside a red "not solved
  // today" would contradict the screen it sits over.
  const [dailyUnsolved, setDailyUnsolved] = useState(
    () => loadDaily(utcDayKey(new Date())) === null,
  )

  // One runner for the life of the app. Spawned here and warmed immediately, so
  // the worker chunk is parsed and the type environment fetched long before
  // anyone presses Run.
  const runner = useMemo(() => createRunner(spawnRunnerWorker), [])
  useEffect(() => {
    runner.prewarm()
    return () => runner.dispose()
  }, [runner])

  useShortcuts(
    useMemo<Shortcut[]>(
      () => [
        { combo: '?', label: 'menu', run: () => setKeysOpen(true) },
        // F1 reaches the sheet from inside the editor, where `?` rightly
        // types a question mark instead.
        { combo: 'F1', label: 'menu', run: () => setKeysOpen(true) },
        { combo: 'Escape', label: 'close', run: () => setKeysOpen(false) },
      ],
      [],
    ),
  )

  return (
    <ZodraceProvider theme={theme}>
      <div className="app" data-screen={pathname === '/' ? 'title' : 'sheet'}>
      <TitleBackdrop shown={pathname === '/'} />
      {/* The provider draws no element of its own: the lane lands here, as a
          child of the sheet it is pinned to. */}
      <RacerLane theme={theme} shown={laneShown}>
      <header className="masthead">
        <h1 className="wordmark">
          {/* the mark is the way home: the title screen is a place, not a
              one-time splash */}
          <Link to="/" aria-label="zod.racer() — title screen">
            <Wordmark />
          </Link>
        </h1>
        <nav className="modes">
          <NavLink to="/practice">practice</NavLink>
          <NavLink to="/daily">
            daily
            {dailyUnsolved && <i className="pip" aria-label="not solved today" />}
          </NavLink>
        </nav>
        {/* routes portal their own controls in here (the practice picker), so
            the header is the one chrome band instead of stacking sub-bars */}
        <div className="masthead-slot" id="masthead-slot" />
        <div className="tools">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? 'Switch to dark' : 'Switch to light'}
            title={theme === 'light' ? 'Switch to dark' : 'Switch to light'}
          >
            <ThemeIcon to={theme === 'light' ? 'dark' : 'light'} />
          </button>
          <button type="button" onClick={() => setKeysOpen(true)} aria-label="Menu" title="Menu">
            <MenuIcon />
          </button>
        </div>
      </header>

      <Routes>
        <Route path="/" element={<Title solvedIds={solved} />} />
        <Route
          path="/practice"
          element={
            <Practice
              runner={runner}
              theme={theme}
              index={index}
              onIndex={setIndex}
              solved={solved}
              onSolved={markSolved}
            />
          }
        />
        <Route
          path="/daily"
          element={
            <Daily runner={runner} theme={theme} onDailySolved={() => setDailyUnsolved(false)} />
          }
        />
        <Route
          path="/lab"
          element={
            <Suspense fallback={<main className="lab" />}>
              <Lab theme={theme} />
            </Suspense>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

        <div className="course-dock" data-shown={courseShown ? 'on' : 'off'}>
          <CourseBand
            solvedIds={solved}
            currentId={pathname === '/practice' ? (challenges[index]?.id ?? null) : null}
            onSelect={select}
          />
        </div>

        {keysOpen && (
          <UserMenu
            onClose={() => setKeysOpen(false)}
            solvedCount={solved.size}
            courseTotal={challenges.length}
            onProgressCleared={() => {
              setSolved(new Set())
              setIndex(0)
            }}
            onDailyCleared={() => setDailyUnsolved(true)}
          />
        )}
        <OfflineReady />
      </RacerLane>
      </div>
    </ZodraceProvider>
  )
}
