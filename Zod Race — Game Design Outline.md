Zod Racer — Game Design Outline
The pitch
A browser game where you're shown a TypeScript type or a behavioral spec, and you race to write a Zod schema that matches. Fast, focused, and genuinely useful — every round you play makes you better at a tool you actually use.
Core loop
Thirty seconds to two minutes per round, depending on difficulty. Read the challenge, write the schema, hit Run, get instant feedback. Pass → next challenge. Fail → see which test cases broke and why, try again. The dopamine comes from the moment your schema goes green on the first try.
What a challenge looks like
A challenge has three parts the player sees and one they don't.
Visible: a prompt (the TS type, or a plain-English spec, or both), a code editor pre-seeded with import { z } from "zod"; export const schema = z., and a test panel that's empty until they hit Run.
Hidden: a fixture set — an array of inputs paired with expected parse outcomes (valid/invalid, and for valid ones, the expected parsed value). This is the source of truth. The player's schema is correct if and only if it agrees with the fixtures on every case.
This matters because it sidesteps the "is z.string().min(1) the same as z.string().nonempty()" problem. Both behave identically, both pass. Style doesn't get punished.
Game modes
Practice — pick a topic (objects, unions, refinements, transforms, recursive, codecs), work through challenges at your own pace, no timer. This is the bulk of the content and where most playtime lives.
Daily — one challenge per day, same for everyone globally, shareable result like Wordle (Zod Racer #142 — solved in 0:47, 2 attempts ⚡). This is the growth engine; people share scores, friends click in.
Sprint — five challenges, timer running, ranked by total time. Mistakes add penalty seconds. Leaderboard for the day/week.
Survival — challenges get progressively harder, one life, see how far you get. Good for streamers and casual replay.
Difficulty tiers
Tier 1 — Primitives. string, number, boolean, optional, nullable, defaults, basic constraints (min/max/length/regex). Teaches the basic vocabulary.
Tier 2 — Composition. Objects, arrays, tuples, records, unions, intersections, enums. Most real-world schemas live here.
Tier 3 — Behavior. refine, superRefine, transform, custom error messages. The first tier where the prompt has to be behavioral, not just structural — "accept any string that's a valid ISO date and parse it to a Date object."
Tier 4 — Advanced. Recursive types (z.lazy), discriminated unions, pipe, branded types, codec (Zod 4.1). This is where the game stops being trivia and starts being a real exercise.
Tier 5 — Real-world puzzles. Reproduce the validation for a real API surface — a Stripe webhook payload, a GitHub issue event, an OAuth token response. Multi-step, longer-form, hand-crafted.
Feedback design — the part that decides if this is fun
When the player runs their schema, they see a test grid: each fixture as a row, green check or red X. For failures, expand to show the input, what their schema did (parsed to X / rejected with error Y), and what was expected. No vague "wrong, try again."
A second panel shows the inferred type of their schema next to the target type, with a structural diff. This is for guidance, not grading — they can ignore it — but for type-driven challenges it's how you nudge someone whose behavior is right but shape is subtly off.
After three failed attempts, a hint button appears. Hints are tiered: first hint nudges the approach ("you'll want a discriminated union here"), second points at the failing concept (".refine runs after parsing — you need .transform to change the value"), third reveals a partial solution. Using hints reduces score but never blocks progress.
The daily challenge mechanic
Same puzzle, same fixtures, same starter code for every player on a given UTC day. Result string is shareable and parseable — the share emoji line encodes attempts and time without revealing the solution. Day-over-day streaks tracked locally, optionally synced if the player makes an account. This is the lowest-effort, highest-leverage social feature.
Progression and meta-game
XP per challenge, levels unlock cosmetic editor themes and a profile badge. Topic mastery tracked separately — "Refinements: 12/15 solved" — so players can see what they're weak at. A weekly "weakness drill" surfaces challenges from their lowest-mastery topic. None of this is paywalled; the whole game is free.
What makes a challenge good
Three rules I'd hold the content to:
One, the fixture set has to be airtight — at least one fixture should fail every plausible "almost right" schema. If a player can pass with the wrong answer, the challenge is broken.
Two, the prompt should be unambiguous. If two reasonable readings give different schemas, the challenge fails. For behavioral prompts this means being explicit about edge cases ("empty strings: rejected").
Three, every challenge should teach something. Not "memorize this API" — more "huh, I didn't realize you could do that." If a challenge is just rote, cut it.
Anti-features
No accounts required to play. No ads. No daily energy/lives nonsense. No leaderboard for practice mode (it would corrupt the learning loop). No AI-generated challenges in the main bank — they'd dilute quality. (Maybe a separate "infinite mode" pulling from generated content, clearly labeled.)
Tone
The game should feel like a friendly drill sergeant who actually wants you to get good. Tight UI, monospace everywhere it makes sense, a little bit of celebration when you nail something hard, no corporate gamification language. Think Advent of Code crossed with Wordle, not Duolingo.