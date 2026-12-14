---
id: t1-calendar-date
tier: 1
topic: strings
title: A date without a time
targetType: type Answer = string
api:
  - z.iso.date
docs:
  - label: ISO dates
    url: https://zod.dev/api#iso-dates
---

## Brief

Accept a calendar date written the ISO way: YYYY-MM-DD. A date, not a
moment — no clock, no timezone.

## Accepts

- Four-digit year, two-digit month, two-digit day, hyphen-separated.

## Rejects

- A thirteenth month.
- Missing zero-padding, or another date notation entirely.
- A date with a time attached.
- Anything that is not a string.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: '2026-12-08', expect: 'valid' },
  { input: '1999-01-01', expect: 'valid' },
  { input: '2026-13-01', expect: 'invalid', description: 'there is no thirteenth month' },
  { input: '2026-12-8', expect: 'invalid', description: 'zero-padding is part of the format' },
  { input: '08.12.2026', expect: 'invalid' },
  { input: '2026-12-08T09:30:00Z', expect: 'invalid', description: 'that is a timestamp, not a date' },
  { input: 20261208, expect: 'invalid' },
]
```

## Hints

1. One fixed written form: year, month, day, in that order, zero-padded, hyphen-separated.
2. Zod groups the ISO 8601 formats under their own namespace — this is the date-only one.
3. z.iso.date()

## Solution

```ts
import { z } from "zod"

export const schema = z.iso.date()
```
