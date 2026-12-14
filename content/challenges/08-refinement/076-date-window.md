---
id: t3-date-window
tier: 3
topic: refinement
title: A window that opens before it closes
targetType: type Answer = { start: Date; end: Date }
api:
  - z.object
  - z.date
  - z.object().refine
docs:
  - label: Dates
    url: https://zod.dev/api#dates
  - label: Refinements
    url: https://zod.dev/api#refine
---

## Brief

An event window: start and end are real Date instances, and the window must open strictly before it closes. When it doesn't, the complaint belongs on end, reading: Must come after start.

## Accepts

- An object of two Dates where start is strictly before end — even by a second.

## Rejects

- An end at or before the start, with the error landing on end: Must come after start.
- An ISO string where a Date should be — day 16 was about text, day 26 about instances.
- A missing field.
- Anything that is not an object.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: { start: new Date('2026-03-01'), end: new Date('2026-03-08') }, expect: 'valid' },
  { input: { start: new Date('2026-03-01T09:00:00Z'), end: new Date('2026-03-01T09:00:01Z') }, expect: 'valid', description: 'a second is enough' },
  { input: { start: new Date('2026-03-08'), end: new Date('2026-03-01') }, expect: 'invalid', errorContains: 'end: Must come after start' },
  { input: { start: new Date('2026-03-01'), end: new Date('2026-03-01') }, expect: 'invalid', errorContains: 'end: Must come after start', description: 'a window of zero length never opens' },
  { input: { start: '2026-03-01', end: new Date('2026-03-08') }, expect: 'invalid', description: 'an ISO string is not a Date' },
  { input: { start: new Date('2026-03-01') }, expect: 'invalid' },
  { input: 'march', expect: 'invalid' },
]
```

## Hints

1. Each field can prove it is a date; only the pair can prove the order.
2. An object-level refine sees both Dates — compare them, and give the issue an error and a path so it lands on end.
3. z.object({ start: z.date(), end: z.date() }).refine((v) => v.start < v.end, { error: "Must come after start", path: ["end"] })

## Solution

```ts
import { z } from "zod"

export const schema = z
  .object({
    start: z.date(),
    end: z.date(),
  })
  .refine((v) => v.start < v.end, { error: "Must come after start", path: ["end"] })
```
