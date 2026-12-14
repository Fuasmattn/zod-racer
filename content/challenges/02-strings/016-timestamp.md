---
id: t1-timestamp
tier: 1
topic: strings
title: A moment, written down
targetType: type Answer = string
api:
  - z.iso.datetime
docs:
  - label: ISO datetimes
    url: https://zod.dev/api#iso-datetimes
---

## Brief

Accept a full ISO 8601 timestamp: a date, the letter T, a time, and a Z that
pins it to UTC.

## Accepts

- YYYY-MM-DDTHH:MM:SSZ, fractional seconds welcome.

## Rejects

- A timestamp with no timezone at all.
- A numeric offset like +02:00 instead of the Z.
- A bare date with no time.
- Anything that is not a string.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: '2026-12-08T09:30:00Z', expect: 'valid' },
  { input: '2020-02-29T23:59:59.999Z', expect: 'valid', description: 'fractional seconds are welcome' },
  { input: '2026-12-08T09:30:00', expect: 'invalid', description: 'no timezone, no deal' },
  { input: '2026-12-08T09:30:00+02:00', expect: 'invalid', description: 'offsets need an option — the default wants Z' },
  { input: '2026-12-08', expect: 'invalid', description: 'a date is not a moment' },
  { input: 'yesterday at nine', expect: 'invalid' },
  { input: 1733650200000, expect: 'invalid', description: 'epoch millis are a number, not an ISO string' },
]
```

## Hints

1. A moment in time needs a date, a time, and something that says which timezone.
2. Same ISO namespace as the calendar date, one level more precise.
3. z.iso.datetime()

## Solution

```ts
import { z } from "zod"

export const schema = z.iso.datetime()
```
