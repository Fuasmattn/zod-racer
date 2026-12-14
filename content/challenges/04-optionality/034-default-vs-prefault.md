---
id: t1-default-vs-prefault
tier: 1
topic: optionality
title: A fallback that plays by the rules
targetType: type Answer = string
note: With .default() the fallback skips parsing and would land untrimmed — the fixtures can tell the difference.
api:
  - z.string
  - z.string().trim
  - z.string().min
  - z.string().prefault
docs:
  - label: Prefaults
    url: https://zod.dev/api#prefaults
  - label: Defaults
    url: https://zod.dev/api#defaults
---

## Brief

Display names get tidied on the way in: surrounding spaces go, and what
remains must not be nothing. A missing name falls back to "  anonymous  " —
fresh from the marketing document, spaces and all — and the fallback has to
come out tidied like any other name would. A stand-in that bypasses the rules
will not do here.

## Accepts

- Any string with something other than spaces in it, which comes out trimmed.
- undefined, which comes out as the fallback after tidying: anonymous, no spaces.

## Rejects

- Strings that are empty, or hold only spaces — there is nothing left after tidying.
- null and everything else that is not a string.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 'ada', expect: 'valid', output: 'ada' },
  { input: '  ada  ', expect: 'valid', output: 'ada', description: 'supplied names get tidied' },
  { input: undefined, expect: 'valid', output: 'anonymous', description: 'the fallback went through the same wash' },
  { input: '   ', expect: 'invalid', description: 'spaces tidy away to nothing' },
  { input: '', expect: 'invalid' },
  { input: null, expect: 'invalid' },
  { input: 7, expect: 'invalid' },
]
```

## Hints

1. Watch the undefined fixture: the fallback itself comes out changed. A stand-in that skips the pipeline would arrive with its spaces still on.
2. Zod has two fallback attachments. One substitutes the output and skips parsing entirely — that is yesterday's .default(). The other substitutes the input, which then gets parsed, trimmed and checked like anything else. You need the second.
3. z.string().trim().min(1).prefault('  anonymous  ')

## Solution

```ts
import { z } from "zod"

export const schema = z.string().trim().min(1).prefault("  anonymous  ")
```
