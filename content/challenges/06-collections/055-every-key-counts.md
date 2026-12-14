---
id: t2-every-key-counts
tier: 2
topic: collections
title: Every box ticked
targetType: type Answer = Record<"engines" | "steering" | "brakes", boolean>
note: z.partialRecord(key, value) is the relaxed cousin — same keys allowed, none required.
api:
  - z.record
  - z.enum
  - z.boolean
  - z.partialRecord
docs:
  - label: Records
    url: https://zod.dev/api#zrecord
  - label: Partial records
    url: https://zod.dev/api#zpartialrecord
---

## Brief

The pre-flight report covers exactly three systems — engines, steering,
brakes — each marked passed or failed. A report that forgets one is not a
report. A report that invents a fourth is not one either.

## Accepts

- An object with exactly the keys engines, steering, and brakes — all three present.
- Boolean values; a failed check is still a complete report.

## Rejects

- A report missing any of the three keys — when the keys are a fixed set, every one must be present.
- Any key outside the set.
- A value that is not a boolean, including the string "true".
- Anything that is not an object.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: { engines: true, steering: true, brakes: true }, expect: 'valid' },
  { input: { engines: true, steering: false, brakes: true }, expect: 'valid', description: 'failed checks are still complete reports' },
  { input: { engines: true, steering: true }, expect: 'invalid', description: 'brakes went unreported' },
  { input: { engines: true, steering: true, brakes: true, radio: true }, expect: 'invalid', description: 'no fourth system' },
  { input: { engines: 'true', steering: true, brakes: true }, expect: 'invalid' },
  { input: {}, expect: 'invalid' },
  { input: 'all good', expect: 'invalid' },
]
```

## Hints

1. This checklist has a fixed set of lines, and every line must be filled in.
2. Give z.record a z.enum of the key names — a record with enum keys demands all of them; z.partialRecord is the one that does not.
3. z.record(z.enum(["engines", "steering", "brakes"]), z.boolean())

## Solution

```ts
import { z } from "zod"

export const schema = z.record(
  z.enum(["engines", "steering", "brakes"]),
  z.boolean(),
)
```
