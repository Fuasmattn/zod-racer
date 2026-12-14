import type * as monaco from 'monaco-editor'

/**
 * The editor is the one surface that cannot read the CSS custom properties, so
 * the sheet tokens are repeated here. These must stay in step with
 * `src/index.css` — if a token moves there, move it here too.
 */
const LIGHT = {
  surface: '#FBFDFE',
  ink: '#123A5A',
  inkMid: '#52799A',
  inkDim: '#90ACC2',
  pass: '#15618F',
  rule: '#AFC4D2',
  ruleSp: '#CAD9E4',
  // Three hues the blueprint world already owns: the umber of annotation ink,
  // the verdigris of oxidised copper, and the blue of the print itself. Red is
  // not among them — on this sheet red means a fixture failed.
  keyword: '#9A5B23',
  literal: '#1C7363',
  callee: '#15618F',
}

const DARK = {
  surface: '#0A1E2D',
  ink: '#DAE7F0',
  inkMid: '#8AAAC2',
  inkDim: '#5B7E99',
  pass: '#5BA8D8',
  rule: '#2A5876',
  ruleSp: '#1E445F',
  keyword: '#E0A463',
  literal: '#67C7AE',
  callee: '#79C0E8',
}

export const LIGHT_THEME = 'zodrace-light'
export const DARK_THEME = 'zodrace-dark'

/** The app's theme, not Monaco's. Lives here (a type-only monaco import, so no
 *  runtime cost) to keep callers off the Monaco bundle. */
export type ThemeName = 'light' | 'dark'

function build(t: typeof LIGHT, base: 'vs' | 'vs-dark'): monaco.editor.IStandaloneThemeData {
  return {
    base,
    inherit: false,
    // Three jobs get three colours — the words TypeScript reserves, the values
    // the player typed, and the names they are calling. Everything else is ink.
    // No rainbow, and nothing red: red is the ledger's word for a failure.
    rules: [
      { token: '', foreground: t.ink.slice(1) },
      { token: 'keyword', foreground: t.keyword.slice(1) },
      { token: 'keyword.operator', foreground: t.inkMid.slice(1) },
      { token: 'string', foreground: t.literal.slice(1) },
      { token: 'string.escape', foreground: t.literal.slice(1) },
      { token: 'regexp', foreground: t.literal.slice(1) },
      { token: 'number', foreground: t.literal.slice(1) },
      { token: 'comment', foreground: t.inkDim.slice(1), fontStyle: 'italic' },
      { token: 'delimiter', foreground: t.inkMid.slice(1) },
      { token: 'identifier', foreground: t.ink.slice(1) },
      { token: 'type.identifier', foreground: t.callee.slice(1) },
    ],
    colors: {
      'editor.background': t.surface,
      'editor.foreground': t.ink,
      'editorCursor.foreground': t.pass,
      'editorLineNumber.foreground': t.ruleSp,
      'editorLineNumber.activeForeground': t.inkDim,
      'editor.lineHighlightBackground': '#00000000',
      'editor.lineHighlightBorder': '#00000000',
      'editor.selectionBackground': `${t.pass}33`,
      'editorIndentGuide.background1': t.ruleSp,
      'editorIndentGuide.activeBackground1': t.rule,
      'editorWidget.background': t.surface,
      'editorWidget.border': t.rule,
      'editorSuggestWidget.background': t.surface,
      'editorSuggestWidget.border': t.rule,
      'editorSuggestWidget.selectedBackground': `${t.pass}22`,
      // Bracket-pair colourisation is switched off in the editor options, but
      // these are set too: it is the one Monaco default that ignores the token
      // rules, and a rainbow in here would undo the whole palette.
      'editorBracketHighlight.foreground1': t.inkMid,
      'editorBracketHighlight.foreground2': t.inkMid,
      'editorBracketHighlight.foreground3': t.inkMid,
      'editorBracketHighlight.foreground4': t.inkMid,
      'editorBracketHighlight.foreground5': t.inkMid,
      'editorBracketHighlight.foreground6': t.inkMid,
      'editorBracketHighlight.unexpectedBracket.foreground': t.inkMid,
      'editorBracketMatch.background': '#00000000',
      'editorBracketMatch.border': t.inkDim,
      'scrollbarSlider.background': `${t.inkDim}55`,
      'scrollbarSlider.hoverBackground': `${t.inkDim}88`,
      'scrollbarSlider.activeBackground': `${t.inkMid}88`,
    },
  }
}

export const LIGHT_THEME_DATA = build(LIGHT, 'vs')
export const DARK_THEME_DATA = build(DARK, 'vs-dark')
