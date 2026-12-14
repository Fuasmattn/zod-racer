---
id: t1-real-date
tier: 1
topic: numbers
title: A date that is actually a Date
targetType: type Answer = Date
note: No parsing of text here — the input must already be a Date instance.
api:
  - z.date
  - z.date().min
  - z.date().max
docs:
  - label: Dates
    url: https://zod.dev/api#dates
---

## Brief

A launch window for the 2026 season. On day 16 the timestamp arrived as text;
this one is the real thing — a Date object, already constructed — and it has
to fall inside the year. Text that merely looks like a date stays outside.

## Accepts

- A Date instance from January 1st, 2026 up to December 31st, 2026.
- Both boundary dates exactly.

## Rejects

- Date instances before or after the window.
- An Invalid Date — a Date object that holds no date at all.
- Date-shaped strings and epoch numbers — close, but not Dates.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: new Date('2026-06-15'), expect: 'valid' },
  { input: new Date('2026-01-01'), expect: 'valid', description: 'the window opens here' },
  { input: new Date('2026-12-31'), expect: 'valid', description: 'and closes here' },
  { input: new Date('2025-12-31'), expect: 'invalid', description: 'one day early' },
  { input: new Date('2027-02-01'), expect: 'invalid' },
  { input: '2026-06-15', expect: 'invalid', description: 'text about a date is still text' },
  { input: new Date('not a date'), expect: 'invalid', description: 'an Invalid Date holds nothing' },
]
```

## Hints

1. Day 16 validated the written form of a moment; this challenge validates the object itself — a different input type entirely.
2. Zod has a schema for Date instances, and its min and max take Date objects as bounds, the same way string bounds took numbers.
3. z.date().min(new Date("2026-01-01")).max(new Date("2026-12-31"))

## Solution

```ts
import { z } from "zod"

export const schema = z
  .date()
  .min(new Date("2026-01-01"))
  .max(new Date("2026-12-31"))
```
