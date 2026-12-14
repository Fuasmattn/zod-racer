---
id: t2-event-stream
tier: 2
topic: unions
title: Events off the wire
targetType: type Event = { type: "lap"; at: string; lap: number } | { type: "pit"; at: string; reason: string }
api:
  - z.discriminatedUnion
  - z.strictObject
  - z.literal
  - z.iso.datetime
  - z.int().positive
  - z.string().min
docs:
  - label: Discriminated unions
    url: https://zod.dev/api#discriminated-unions
  - label: ISO datetimes
    url: https://zod.dev/api#iso-datetimes
  - label: Strict objects
    url: https://zod.dev/api#zstrictobject
---

## Brief

The race car streams telemetry. A lap event carries the lap number it just
completed; a pit event carries the reason for the stop; every event is
stamped with a full ISO timestamp — date and time, not just the date. The
wire is noisy: an event with fields that do not belong is corruption, not
data, and must be dropped whole.

## Accepts

- type "lap" with a full ISO timestamp and a lap number of 1 or more.
- type "pit" with a full ISO timestamp and a non-empty reason.

## Rejects

- A timestamp that is only a date — no time, no event.
- Any field beyond the variant's own, even a harmless-looking one.
- A lap number of zero or less, or a pit stop with an empty reason.
- An event type the stream does not define, or no type at all.
- Anything that is not an object.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: { type: 'lap', at: '2026-12-08T14:03:00Z', lap: 12 }, expect: 'valid' },
  { input: { type: 'pit', at: '2026-12-08T14:05:30Z', reason: 'tyres' }, expect: 'valid' },
  {
    input: { type: 'lap', at: '2026-12-08', lap: 12 },
    expect: 'invalid',
    description: 'a date is not a timestamp',
  },
  {
    input: { type: 'lap', at: '2026-12-08T14:03:00Z', lap: 12, debug: true },
    expect: 'invalid',
    description: 'a stowaway field is corruption',
  },
  { input: { type: 'pit', at: '2026-12-08T14:05:30Z', reason: '' }, expect: 'invalid' },
  { input: { type: 'boost', at: '2026-12-08T14:03:00Z' }, expect: 'invalid' },
  { input: { type: 'lap', at: '2026-12-08T14:03:00Z', lap: 0 }, expect: 'invalid' },
  { input: 'lap', expect: 'invalid', description: 'the word is not the event' },
]
```

## Hints

1. One field picks the variant, each variant is sealed against extra fields, and the timestamp is a format you met on day 16.
2. z.discriminatedUnion on the type field, with z.strictObject for each variant so unknown keys are rejected, and z.iso.datetime for the stamp.
3. z.discriminatedUnion("type", [z.strictObject({ type: z.literal("lap"), at: z.iso.datetime(), lap: z.int().positive() }), z.strictObject({ type: z.literal("pit"), at: z.iso.datetime(), reason: z.string().min(1) })])

## Solution

```ts
import { z } from "zod"

export const schema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("lap"),
    at: z.iso.datetime(),
    lap: z.int().positive(),
  }),
  z.strictObject({
    type: z.literal("pit"),
    at: z.iso.datetime(),
    reason: z.string().min(1),
  }),
])
```
