---
id: t3-password-rules
tier: 3
topic: refinement
title: A password with standards
targetType: type Answer = string
note: The grader reads the first error; the rules are checked in the order listed under Rejects.
api:
  - z.string
  - z.string().refine
docs:
  - label: Refinements
    url: https://zod.dev/api#refine
  - label: Customizing errors
    url: https://zod.dev/error-customization
---

## Brief

A password with three house rules: at least 10 characters, at least one digit, at least one capital letter. Each broken rule must say which rule it is.

## Accepts

- Any string satisfying all three rules.

## Rejects

- Fewer than 10 characters, with the error: At least 10 characters.
- No digit, with the error: At least one digit.
- No capital letter, with the error: At least one capital letter.
- Several broken rules report several errors, in that order.
- Anything that is not a string.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 'Tr0ub4dor&Three', expect: 'valid' },
  { input: 'CorrectHorse9', expect: 'valid' },
  { input: 'Short1', expect: 'invalid', errorContains: 'At least 10 characters' },
  { input: 'nodigitsatall', expect: 'invalid', errorContains: 'At least one digit', description: 'no capital either; the digit rule speaks first' },
  { input: 'longenough99', expect: 'invalid', errorContains: 'At least one capital letter' },
  { input: 'abc', expect: 'invalid', errorContains: 'At least 10 characters', description: 'breaks everything; the first rule speaks first' },
  { input: 42, expect: 'invalid' },
]
```

## Hints

1. One rule, one message — and nothing stops you stacking several; they all get their say.
2. Chain .refine calls, each with its own { error } — or one .check pushing several issues, as on day 73.
3. z.string().refine((s) => s.length >= 10, { error: "At least 10 characters" }).refine((s) => /[0-9]/.test(s), { error: "At least one digit" }).refine((s) => /[A-Z]/.test(s), { error: "At least one capital letter" })

## Solution

```ts
import { z } from "zod"

export const schema = z
  .string()
  .refine((s) => s.length >= 10, { error: "At least 10 characters" })
  .refine((s) => /[0-9]/.test(s), { error: "At least one digit" })
  .refine((s) => /[A-Z]/.test(s), { error: "At least one capital letter" })
```
