/// <reference types="vite/client" />

/**
 * True only in a build that ran on Vercel. Defined in vite.config.ts from the
 * VERCEL environment variable, so it folds to a literal at build time and the
 * analytics component drops out of every other build entirely.
 */
declare const __ON_VERCEL__: boolean
