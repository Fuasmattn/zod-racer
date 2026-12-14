---
id: t1-sensible-default
tier: 1
topic: optionality
title: Opted in unless told otherwise
targetType: type Answer = boolean
note: No coercion — "true" is a string, not a choice.
api:
  - z.boolean
  - z.boolean().default
docs:
  - label: Defaults
    url: https://zod.dev/api#defaults
  - label: Primitives
    url: https://zod.dev/api#primitives
---

## Brief

The email-notifications setting. true and false are both real choices, and an
account created before the setting existed has neither — which must come out
of the parse as true. A stored false has to survive untouched; only a missing
value gets the stand-in.

## Accepts

- true and false, unchanged. false is a choice, not an absence.
- undefined, which parses to true.

## Rejects

- null. The stand-in covers undefined and nothing else.
- Anything that is not a boolean, including "true" and 1.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: true, expect: 'valid', output: true },
  { input: false, expect: 'valid', output: false, description: 'an explicit false must survive the fallback' },
  { input: undefined, expect: 'valid', output: true, description: 'nothing stored — the fallback becomes the output' },
  { input: null, expect: 'invalid', description: 'null is a value, and not a boolean' },
  { input: 'true', expect: 'invalid' },
  { input: 1, expect: 'invalid' },
]
```

## Hints

1. One fixture puts nothing in and expects true out. The schema itself has to supply that answer.
2. A fallback attaches to the schema and replaces exactly one input — undefined — with your value. null is not covered.
3. z.boolean().default(true)

## Solution

```ts
import { z } from "zod"

export const schema = z.boolean().default(true)
```
