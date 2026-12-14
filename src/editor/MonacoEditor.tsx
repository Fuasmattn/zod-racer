import { loader, Editor, type OnMount } from '@monaco-editor/react'
import * as monaco from 'monaco-editor'
// monaco 0.58 moved the TypeScript language service off `monaco.languages.typescript`
// (that path is now a deprecation stub) onto a top-level `typescript` export.
import { typescript } from 'monaco-editor'
// Subpaths go through monaco's exports map ("./*" -> "./esm/vs/*.js"), so the
// `esm/vs/` prefix must NOT be repeated here or it resolves to esm/vs/esm/vs/.
import editorWorker from 'monaco-editor/editor/editor.worker?worker'
import tsWorker from 'monaco-editor/languages/features/typescript/ts.worker?worker'
import { useCallback, useRef } from 'react'
import {
  DARK_THEME,
  DARK_THEME_DATA,
  LIGHT_THEME,
  LIGHT_THEME_DATA,
  type ThemeName,
} from './theme'

// Monaco from node_modules rather than the default CDN: this app has to work as
// a plain static bundle, and a CDN fetch at boot is a runtime dependency on
// someone else's uptime.
declare global {
  // eslint-disable-next-line no-var
  var MonacoEnvironment: monaco.Environment | undefined
  interface Window {
    /** Set on mount; the e2e suite writes the buffer through it. */
    zodRaceEditor?: monaco.editor.IStandaloneCodeEditor
  }
}

self.MonacoEnvironment = {
  getWorker(_workerId: string, label: string) {
    return label === 'typescript' || label === 'javascript' ? new tsWorker() : new editorWorker()
  },
}

loader.config({ monaco })

monaco.editor.defineTheme(LIGHT_THEME, LIGHT_THEME_DATA)
monaco.editor.defineTheme(DARK_THEME, DARK_THEME_DATA)

typescript.typescriptDefaults.setCompilerOptions({
  target: typescript.ScriptTarget.ESNext,
  moduleResolution: typescript.ModuleResolutionKind.NodeJs,
  strict: true,
  noEmit: true,
  allowNonTsExtensions: true,
})

// Semantic validation stays OFF until Zod's declarations are registered below.
// Without them every challenge opens with a red squiggle under
// `import { z } from "zod"`, which teaches players to ignore the squiggles —
// and the squiggles are the main reason to have a language service at all.
typescript.typescriptDefaults.setDiagnosticsOptions({
  noSemanticValidation: true,
  noSyntaxValidation: false,
  noSuggestionDiagnostics: true,
})

/**
 * Feed Monaco the same declaration tree the worker uses for `z.infer`, so the
 * editor can offer real completions on `z.` and flag real mistakes. One fetch,
 * shared with the worker through the HTTP cache.
 *
 * Only the zod files are registered: Monaco ships its own lib.*.d.ts and
 * adding a second copy would give every global two declarations.
 */
void (async () => {
  try {
    const response = await fetch('/type-env.json')
    if (!response.ok) return
    const env = (await response.json()) as { files: Record<string, string> }
    for (const [path, contents] of Object.entries(env.files)) {
      if (!path.startsWith('/node_modules/zod/')) continue
      typescript.typescriptDefaults.addExtraLib(contents, `file://${path}`)
    }
    typescript.typescriptDefaults.setDiagnosticsOptions({
      noSemanticValidation: false,
      noSyntaxValidation: false,
      noSuggestionDiagnostics: true,
    })
  } catch {
    // No declarations: the editor stays a syntax-only surface, which is the
    // same place it starts. Nothing to recover.
  }
})()

export type MonacoEditorProps = {
  value: string
  onChange: (value: string) => void
  onRun: () => void
  theme: ThemeName
}

export default function MonacoEditor({ value, onChange, onRun, theme }: MonacoEditorProps) {
  // WCAG 2.3.3: the caret glide and scroll easing are decoration, so they
  // follow the OS motion setting. Read at mount; Monaco options are not worth
  // rebuilding live for a preference that rarely changes mid-session.
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  // Run is bound through a ref so rebinding the command on every keystroke is
  // unnecessary — Monaco keeps the first closure it is given.
  const runRef = useRef(onRun)
  runRef.current = onRun

  const handleMount = useCallback<OnMount>((editor, m) => {
    editor.addCommand(m.KeyMod.CtrlCmd | m.KeyCode.Enter, () => runRef.current())
    // Monaco mounts late on a loaded page; grabbing focus then would yank it
    // away from whatever the player has moved to. Claim it only if unclaimed.
    const active = document.activeElement
    if (!active || active === document.body) editor.focus()
    // The browser smoke tests replace the buffer through this handle. Monaco
    // 0.58 takes input through an EditContext rather than a focusable
    // textarea, so synthetic key events cannot reliably select-all-and-type.
    // Costs nothing: the editor is already in the bundle either way.
    window.zodRaceEditor = editor
  }, [])

  return (
    <Editor
      language="typescript"
      path="challenge.ts"
      value={value}
      onChange={(next) => onChange(next ?? '')}
      onMount={handleMount}
      theme={theme === 'dark' ? DARK_THEME : LIGHT_THEME}
      options={{
        fontFamily: "'Spline Sans Mono', ui-monospace, monospace",
        fontSize: 15,
        lineHeight: 1.7,
        padding: { top: 18, bottom: 18 },
        minimap: { enabled: false },
        // Monaco's rainbow bracket colours ignore the theme's token rules and
        // are the one thing that makes this editor look like somebody else's.
        bracketPairColorization: { enabled: false },
        matchBrackets: 'near',
        lineNumbers: 'off',
        glyphMargin: false,
        folding: false,
        renderLineHighlight: 'none',
        occurrencesHighlight: 'off',
        scrollBeyondLastLine: false,
        overviewRulerLanes: 0,
        hideCursorInOverviewRuler: true,
        scrollbar: { vertical: 'auto', horizontal: 'auto', verticalScrollbarSize: 8 },
        tabSize: 2,
        wordWrap: 'on',
        automaticLayout: true,
        fixedOverflowWidgets: true,
        smoothScrolling: !reduceMotion,
        cursorSmoothCaretAnimation: reduceMotion ? 'off' : 'on',
        cursorBlinking: reduceMotion ? 'solid' : 'smooth',
      }}
    />
  )
}
