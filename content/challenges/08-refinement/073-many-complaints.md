---
id: t3-many-complaints
tier: 3
topic: refinement
title: Every complaint at once
targetType: type Answer = string
note: The grader reads the first error — push the length complaint before the alphabet complaint.
api:
  - z.string
  - z.string().check
docs:
  - label: Checks
    url: https://zod.dev/api#check
---

## Brief

A username: at least 4 characters, lowercase letters only. One look at the value, every problem reported — a value that breaks both rules owes you both complaints, not just the first.

## Accepts

- A string of 4 or more lowercase letters.

## Rejects

- Fewer than 4 characters, with the error: At least 4 characters.
- Anything outside lowercase a to z, with the error: Lowercase letters only.
- A value breaking both rules reports both; the length complaint comes first.
- Anything that is not a string.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 'mira', expect: 'valid' },
  { input: 'zodracer', expect: 'valid' },
  { input: 'abc', expect: 'invalid', errorContains: 'At least 4 characters' },
  { input: 'MARTIN', expect: 'invalid', errorContains: 'Lowercase letters only' },
  { input: 'Ab', expect: 'invalid', errorContains: 'At least 4 characters', description: 'breaks both rules; the length complaint is pushed first' },
  { input: 42, expect: 'invalid' },
]
```

## Hints

1. A rule that returns false files exactly one complaint — here one function must be able to file several.
2. Chain .check on the schema; its callback gets a ctx, and you push issues like { code: "custom", message: "...", input: ctx.value } onto ctx.issues (.superRefine is the legacy spelling).
3. z.string().check((ctx) => { if (ctx.value.length < 4) ctx.issues.push({ code: "custom", message: "At least 4 characters", input: ctx.value }); if (!/^[a-z]*$/.test(ctx.value)) ctx.issues.push({ code: "custom", message: "Lowercase letters only", input: ctx.value }) })

## Solution

```ts
import { z } from "zod"

export const schema = z.string().check((ctx) => {
  if (ctx.value.length < 4) {
    ctx.issues.push({ code: "custom", message: "At least 4 characters", input: ctx.value })
  }
  if (!/^[a-z]*$/.test(ctx.value)) {
    ctx.issues.push({ code: "custom", message: "Lowercase letters only", input: ctx.value })
  }
})
```
