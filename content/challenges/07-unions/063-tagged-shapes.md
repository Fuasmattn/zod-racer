---
id: t2-tagged-shapes
tier: 2
topic: unions
title: A payment result
targetType: type Result = { status: "ok"; amount: number } | { status: "failed"; reason: string }
api:
  - z.discriminatedUnion
  - z.literal
  - z.object
  - z.int().min
docs:
  - label: Discriminated unions
    url: https://zod.dev/api#discriminated-unions
  - label: Objects
    url: https://zod.dev/api#objects
note: The other branch's field is dropped, not kept — { status "ok", amount, reason } parses to just status and amount.
---

## Brief

A payment result where one field — status — names which shape the rest of the
object takes. Yesterday the schema tried every door; today it reads the sign
on the door first, so a failure can say exactly which field is wrong.

## Accepts

- status "ok" with an amount: a whole number of pence, one or more.
- status "failed" with a non-empty reason.
- A branch carrying the other branch's field on top of its own — the extra is dropped.

## Rejects

- A branch carrying only the other branch's field instead of its own.
- Any status beyond those two.
- An amount of zero or less.
- An object with no status at all.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: { status: 'ok', amount: 500 }, expect: 'valid' },
  { input: { status: 'failed', reason: 'card declined' }, expect: 'valid' },
  {
    input: { status: 'ok', amount: 500, reason: 'card declined' },
    expect: 'valid',
    description: 'the wrong branch’s field is dropped, not kept',
  },
  { input: { status: 'ok', reason: 'card declined' }, expect: 'invalid' },
  { input: { status: 'failed', amount: 500 }, expect: 'invalid' },
  { input: { status: 'pending', amount: 500 }, expect: 'invalid' },
  { input: { status: 'ok', amount: 0 }, expect: 'invalid' },
  { input: { amount: 500 }, expect: 'invalid', description: 'no status, no way to pick a branch' },
]
```

## Hints

1. One field tells you which shape the rest of the object has — make the schema read that field first.
2. z.discriminatedUnion names the deciding field, then lists the object schemas it chooses between; each branch pins the field with a literal.
3. z.discriminatedUnion("status", [z.object({ status: z.literal("ok"), amount: z.int().min(1) }), z.object({ status: z.literal("failed"), reason: z.string().min(1) })])

## Solution

```ts
import { z } from "zod"

export const schema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("ok"), amount: z.int().min(1) }),
  z.object({ status: z.literal("failed"), reason: z.string().min(1) }),
])
```
