import { Fragment, useEffect, useRef, useState } from 'react'
import { KEY_HELP, keySeparator, renderParts } from '../shortcuts'
import { formatTime } from '../race/rules'
import { REPORT_URL } from '../site'
import { COURSE_UPDATED, ZOD_VERSION } from '../generated/site-info'
import {
  clearDailyHistory,
  clearDrafts,
  clearZodraceBest,
  clearPreferences,
  clearProgress,
  countDailies,
  countDrafts,
  eraseAll,
  loadZodraceBest,
  loadStreak,
} from '../game/persistence'

export type UserMenuProps = {
  onClose: () => void
  solvedCount: number
  courseTotal: number
  /** the solved set lives in App state; a reset here must clear it there too */
  onProgressCleared: () => void
  /** clearing daily history makes today unsolved again, so the pip returns */
  onDailyCleared: () => void
}

/**
 * The sheet's prose is written in ASD-STE100 Simplified Technical English:
 * approved words, articles, active voice, one idea per sentence. The rest of
 * the game speaks in lowercase fragments; this sheet is the manual, and a
 * manual that reads the same to a tired player at midnight and to somebody
 * reading it in a second language is worth the change of register. The one
 * exception is the zod race line, which is a joke and kept.
 */

const TABS = [
  { id: 'keys', label: 'Keys' },
  { id: 'data', label: 'Data' },
  { id: 'about', label: 'About' },
] as const

type TabId = (typeof TABS)[number]['id']

/**
 * A delete action that confirms in place: the quiet word arms it, and armed
 * it asks once, in the correction colour. No browser confirm() — the sheet
 * keeps its own voice.
 *
 * `word` is the short visible text; `label` is the full accessible name
 * ("Delete the course progress"), which must contain the word (WCAG 2.5.3),
 * and keeps the rows apart for a screen reader where four rows all say
 * "delete".
 */
function Forget({
  word,
  label,
  onConfirm,
}: {
  word: string
  label: string
  onConfirm: () => void
}) {
  const [armed, setArmed] = useState(false)

  if (!armed) {
    return (
      <button type="button" className="record-act" aria-label={label} onClick={() => setArmed(true)}>
        {word}
      </button>
    )
  }
  return (
    <span className="record-confirm" role="group" aria-label={`${label}. Are you sure?`}>
      Are you sure?
      <button
        type="button"
        className="record-act is-armed"
        aria-label={`Yes, ${label.charAt(0).toLowerCase()}${label.slice(1)}`}
        onClick={() => {
          setArmed(false)
          onConfirm()
        }}
      >
        yes
      </button>
      <button
        type="button"
        className="record-act"
        aria-label="No, keep the data"
        onClick={() => setArmed(false)}
      >
        no
      </button>
    </span>
  )
}

/**
 * One question from the About tab. Native `<details>`, because the keyboard
 * behaviour and the announced expanded state come free and hand-built
 * disclosure gets both wrong. They share a `name`, so opening one closes the
 * last: the tab can never grow past the height the sheet is holding for it.
 */
function Question({ q, children }: { q: string; children: React.ReactNode }) {
  return (
    <details className="faq" name="about">
      <summary>{q}</summary>
      <div className="faq-answer">{children}</div>
    </details>
  )
}

/** `2026-12-09` as `9 December 2026`, read in UTC so the date cannot slip a day. */
function readableDate(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${iso}T00:00:00Z`))
}

/**
 * The sheet behind the header's ? — three registers that are not the same
 * kind of thing, so they are three tabs rather than one column of everything:
 * the keys you can press, the data this device holds, and the questions about
 * the game itself.
 *
 * Tabs, not sections, because the sheet must never scroll. Stacked, the three
 * ran past the bottom of a laptop screen, and a dialog you have to scroll is
 * a dialog that has stopped answering the question you opened it with. The
 * panel holds one height for all three, so switching does not resize the
 * sheet under the pointer.
 *
 * Reads storage once per opening; a count that moved while the sheet was open
 * would be answering a question nobody asked.
 */
export default function UserMenu({
  onClose,
  solvedCount,
  courseTotal,
  onProgressCleared,
  onDailyCleared,
}: UserMenuProps) {
  const close = useRef<HTMLButtonElement>(null)
  const tabs = useRef<HTMLDivElement>(null)
  const [tab, setTab] = useState<TabId>('keys')
  // platform-fixed for the life of the sheet; it cannot change under a reader
  const separator = keySeparator()

  const [streak, setStreak] = useState(() => loadStreak())
  const [dailies, setDailies] = useState(() => countDailies())
  const [drafts, setDrafts] = useState(() => countDrafts())
  const [zodraceBest, setZodraceBest] = useState(() => loadZodraceBest())
  const [prefsCleared, setPrefsCleared] = useState(false)

  useEffect(() => {
    close.current?.focus()
  }, [])

  /** Arrow keys walk the tabs, which is what a tablist is expected to do. */
  function onTabKey(event: React.KeyboardEvent) {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (step === 0) return
    event.preventDefault()
    const at = TABS.findIndex((t) => t.id === tab)
    const next = TABS[(at + step + TABS.length) % TABS.length]!
    setTab(next.id)
    tabs.current?.querySelector<HTMLButtonElement>(`#menu-tab-${next.id}`)?.focus()
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section
        className="sheet user-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="menu-tabs" role="tablist" aria-label="Menu" ref={tabs} onKeyDown={onTabKey}>
          {TABS.map((t) => (
            <button
              key={t.id}
              id={`menu-tab-${t.id}`}
              type="button"
              role="tab"
              className="menu-tab"
              aria-selected={tab === t.id}
              aria-controls={`menu-panel-${t.id}`}
              tabIndex={tab === t.id ? 0 : -1}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          ref={close}
          type="button"
          className="menu-close"
          aria-label="Close the menu"
          onClick={onClose}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M7 7L17 17M17 7L7 17" fill="none" stroke="currentColor" strokeWidth="1.2" />
          </svg>
        </button>

        {tab === 'keys' && (
          <div
            className="menu-panel"
            id="menu-panel-keys"
            role="tabpanel"
            aria-labelledby="menu-tab-keys"
          >
            {KEY_HELP.map((group) => (
              <div className="key-group" key={group.where}>
                <h3>{group.where}</h3>
                <dl>
                  {group.keys.map((key) => (
                    <div key={key.combos.join('+')}>
                      <dt>
                        {key.combos.map((combo, i) => (
                          <span key={combo}>
                            {i > 0 && <span className="key-or">or</span>}
                            <kbd>
                              {renderParts(combo).map((part, at) => (
                                // Fragment, not a wrapper span: the pieces have
                                // to be siblings for the spacing between them
                                // to be a sibling rule.
                                <Fragment key={part.text}>
                                  {at > 0 && separator !== '' && (
                                    <span className="key-join">{separator}</span>
                                  )}
                                  <span className={part.glyph ? 'key-part is-glyph' : 'key-part'}>
                                    {part.text}
                                  </span>
                                </Fragment>
                              ))}
                            </kbd>
                          </span>
                        ))}
                      </dt>
                      <dd>{key.label}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        )}

        {tab === 'data' && (
          <div
            className="menu-panel"
            id="menu-panel-data"
            role="tabpanel"
            aria-labelledby="menu-tab-data"
          >
            <dl className="record">
              <div>
                <dt>Course</dt>
                <dd>
                  {solvedCount === 0
                    ? 'No challenges are complete.'
                    : `${solvedCount} of ${courseTotal} challenges are complete.`}
                </dd>
                {solvedCount > 0 && (
                  <Forget
                    word="delete"
                    label="Delete the course progress"
                    onConfirm={() => {
                      clearProgress()
                      onProgressCleared()
                    }}
                  />
                )}
              </div>
              <div>
                <dt>Daily</dt>
                <dd>
                  {dailies === 0
                    ? 'No daily challenges are complete.'
                    : `Streak ${streak}. ${dailies} ${dailies === 1 ? 'day is' : 'days are'} complete.`}
                </dd>
                {dailies > 0 && (
                  <Forget
                    word="delete"
                    label="Delete the daily challenge record"
                    onConfirm={() => {
                      clearDailyHistory()
                      setStreak(0)
                      setDailies(0)
                      onDailyCleared()
                    }}
                  />
                )}
              </div>
              <div>
                <dt>Drafts</dt>
                <dd>
                  {drafts === 0
                    ? 'No drafts are saved.'
                    : `${drafts} ${drafts === 1 ? 'draft is' : 'drafts are'} saved.`}
                </dd>
                {drafts > 0 && (
                  <Forget
                    word="delete"
                    label="Delete the drafts"
                    onConfirm={() => {
                      clearDrafts()
                      setDrafts(0)
                    }}
                  />
                )}
              </div>
              {zodraceBest && (
                <div>
                  <dt>Zod race</dt>
                  <dd>Your best time is {formatTime(zodraceBest.time)}.</dd>
                  <Forget
                    word="delete"
                    label="Delete the best zod race time"
                    onConfirm={() => {
                      clearZodraceBest()
                      setZodraceBest(null)
                    }}
                  />
                </div>
              )}
              <div>
                <dt>Settings</dt>
                <dd>
                  {prefsCleared
                    ? 'The settings have the default values.'
                    : 'The theme, the name, and the panel sizes.'}
                </dd>
                {!prefsCleared && (
                  <Forget
                    word="reset"
                    label="Reset the settings"
                    onConfirm={() => {
                      clearPreferences()
                      setPrefsCleared(true)
                    }}
                  />
                )}
              </div>
            </dl>

            <div className="menu-foot">
              <div className="record-foot">
                <Forget
                  word="delete all data"
                  label="Delete all data on this device"
                  onConfirm={() => {
                    eraseAll()
                    // In-memory state must not write any of it back; a fresh sheet
                    // is the only honest one.
                    window.location.reload()
                  }}
                />
              </div>

              {!zodraceBest && (
                <p className="record-hint">
                  you can <em>literally</em> do a zodrace run
                </p>
              )}
            </div>
          </div>
        )}

        {tab === 'about' && (
          <div
            className="menu-panel"
            id="menu-panel-about"
            role="tabpanel"
            aria-labelledby="menu-tab-about"
          >
            <Question q="Who wrote the challenges?">
              <p>
                An AI model wrote the challenges and the test cases. A test suite then checks
                every Zod function that a challenge teaches. The challenges are good, but they
                are not always correct.
              </p>
              {REPORT_URL !== null && (
                <p>
                  <a href={REPORT_URL} target="_blank" rel="noreferrer noopener">
                    Report an error
                  </a>{' '}
                  if you find one.
                </p>
              )}
            </Question>

            <Question q="How does the game check my schema?">
              <p>
                The game runs your schema against hidden test cases in your browser. If your
                schema gives the correct result for all the test cases, the challenge is
                complete.
              </p>
            </Question>

            <Question q="Can I play without a network connection?">
              <p>
                Yes. The browser keeps a copy of the game. You can play the full course with no
                network connection.
              </p>
            </Question>

            <Question q="Does the game send my data?">
              <p>
                No. The game keeps all data in the browser on this device. The game sends no
                data to a server.
              </p>
            </Question>

            <p className="colophon menu-foot">
              Zod {ZOD_VERSION}.
              {COURSE_UPDATED !== null && ` The course last changed on ${readableDate(COURSE_UPDATED)}.`}
            </p>
          </div>
        )}
      </section>
    </div>
  )
}
