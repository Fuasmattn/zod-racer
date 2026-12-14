---
id: t3-the-whole-race
tier: 3
topic: advanced
title: The whole race in one schema
targetType: type Entry = { callsign: string; craft: { kind: "pod"; thrusters: number } | { kind: "speeder"; repulsors: number }; laps: number; boostLap: number }
note: The lowercased callsign and the defaulted laps are graded on the output — two fixtures assert the parsed value.
api:
  - z.strictObject
  - z.discriminatedUnion
  - z.coerce.number
  - z.coerce.number().default
  - z.string().transform
  - z.object().refine
  - z.int
docs:
  - label: Strict objects
    url: https://zod.dev/api#zstrictobject
  - label: Discriminated unions
    url: https://zod.dev/api#discriminated-unions
  - label: Coercion
    url: https://zod.dev/api#coercion
  - label: Defaults
    url: https://zod.dev/api#defaults
  - label: Transform
    url: https://zod.dev/api#transform
  - label: Refine
    url: https://zod.dev/api#refine
---

## Brief

Day 100. A race entry arrives at the gate: a callsign, stored lowercase; a
craft that is one of two kinds, each with its own requirement; a lap count
that may arrive as text and falls back to 3; and a boost lap that must happen
during the race. One object, no unknown keys, everything you have learned.

## Accepts

- A callsign of at least one character — lowercased on the way through.
- A craft that is either a pod with an integer thrusters count of at least 2, or a speeder with an integer repulsors count of at least 1.
- laps as a number or numeric string, an integer from 1 to 5; a missing laps becomes 3.
- A boostLap integer from 1 up to the lap count.

## Rejects

- Any unknown key on the entry.
- An unknown craft kind, or a craft below its own floor.
- laps outside 1 to 5, or not numeric at all.
- A boostLap beyond the final lap.
- An empty callsign.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  {
    input: { callsign: 'ZR-1', craft: { kind: 'pod', thrusters: 4 }, laps: '5', boostLap: 2 },
    expect: 'valid',
    output: { callsign: 'zr-1', craft: { kind: 'pod', thrusters: 4 }, laps: 5, boostLap: 2 },
    description: 'laps arrives as text; the callsign comes out lowercase',
  },
  {
    input: { callsign: 'Dustrunner', craft: { kind: 'speeder', repulsors: 2 }, boostLap: 3 },
    expect: 'valid',
    output: { callsign: 'dustrunner', craft: { kind: 'speeder', repulsors: 2 }, laps: 3, boostLap: 3 },
    description: 'no laps given — the schema fills in 3',
  },
  {
    input: {
      callsign: 'zr-1',
      craft: { kind: 'pod', thrusters: 2 },
      laps: 2,
      boostLap: 1,
      sponsor: 'MegaCorp',
    },
    expect: 'invalid',
    description: 'no stowaway keys at this gate',
  },
  {
    input: { callsign: 'zr-1', craft: { kind: 'zodracer', thrusters: 4 }, laps: 2, boostLap: 1 },
    expect: 'invalid',
    description: 'no such craft in this league',
  },
  {
    input: { callsign: 'zr-1', craft: { kind: 'pod', thrusters: 1 }, laps: 2, boostLap: 1 },
    expect: 'invalid',
    description: 'a pod needs at least two thrusters',
  },
  {
    input: { callsign: 'zr-1', craft: { kind: 'speeder', repulsors: 1 }, laps: '2', boostLap: 4 },
    expect: 'invalid',
    description: 'the boost lap must happen during the race',
  },
  {
    input: { callsign: 'zr-1', craft: { kind: 'pod', thrusters: 4 }, laps: '12', boostLap: 1 },
    expect: 'invalid',
    description: 'five laps is the longest race we run',
  },
  {
    input: { callsign: '', craft: { kind: 'pod', thrusters: 4 }, laps: 3, boostLap: 1 },
    expect: 'invalid',
    description: 'a racer needs a name',
  },
]
```

## Hints

1. Lay the pieces out before wiring them: a sealed object, a tagged pair of craft shapes, a number that arrives as text with a fallback, a name that gets normalised, and one rule that reads two fields at once.
2. z.strictObject for the shell, z.discriminatedUnion for the craft, z.coerce.number with int, bounds and a default for laps, a transform on the callsign, and one refine over the whole object comparing boostLap to laps.
3. z.strictObject({ callsign: z.string().min(1).transform((s) => s.toLowerCase()), craft: z.discriminatedUnion("kind", [z.strictObject({ kind: z.literal("pod"), thrusters: z.int().min(2) }), z.strictObject({ kind: z.literal("speeder"), repulsors: z.int().min(1) })]), laps: z.coerce.number().int().min(1).max(5).default(3), boostLap: z.int().min(1) }).refine((e) => e.boostLap <= e.laps)

## Solution

```ts
import { z } from "zod"

const Craft = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("pod"), thrusters: z.int().min(2) }),
  z.strictObject({ kind: z.literal("speeder"), repulsors: z.int().min(1) }),
])

export const schema = z
  .strictObject({
    callsign: z.string().min(1).transform((s) => s.toLowerCase()),
    craft: Craft,
    laps: z.coerce.number().int().min(1).max(5).default(3),
    boostLap: z.int().min(1),
  })
  .refine((entry) => entry.boostLap <= entry.laps, {
    error: "the boost lap must fall within the race",
    path: ["boostLap"],
  })
```
