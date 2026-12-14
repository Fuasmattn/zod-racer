---
id: t1-hello-string
tier: 1
topic: first-steps
title: A gate that only lets text through
targetType: type Answer = string
api:
  - z.string
docs:
  - label: Primitives
    url: https://zod.dev/api#primitives
  - label: Parsing data
    url: https://zod.dev/basics#parsing-data
---

## Brief

A schema is a gatekeeper: you describe what may pass, and the gate does the
checking for you. This gate should let any string through — and nothing that
only resembles one. The starter guards the wrong thing; fix it.

## Accepts

- Any string, long or short.
- The empty string — it is still a string.
- The string "42" — digits in quotes are text.

## Rejects

- Numbers, booleans, null and undefined — nothing gets converted.

## Starter

```ts
import { z } from "zod"

export const schema = z.number()
```

## Fixtures

```ts
const fixtures = [
  { input: 'hello', expect: 'valid' },
  { input: '', expect: 'valid', description: 'empty, but still a string' },
  { input: '42', expect: 'valid', description: 'digits in quotes are text' },
  { input: 42, expect: 'invalid' },
  { input: true, expect: 'invalid' },
  { input: null, expect: 'invalid' },
  { input: undefined, expect: 'invalid' },
]
```

## Hints

1. Run the fixtures against the starter and watch who it waves through — it is guarding the wrong kind of value.
2. Zod has one schema per primitive type, each named after the type it accepts; swap in the one for text.
3. z.string()

## Solution

```ts
import { z } from "zod"

export const schema = z.string()
```
