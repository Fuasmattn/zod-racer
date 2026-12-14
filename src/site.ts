/**
 * Where a player sends a challenge that disagrees with Zod.
 *
 * Every surface that offers the link checks this first and leaves its sentence
 * finished without one, so turning the invitation on everywhere is a single
 * string — and an unset address never renders a link that goes nowhere.
 */
export const REPORT_URL: string | null = 'https://github.com/Fuasmattn/zod-racer/issues/new'
