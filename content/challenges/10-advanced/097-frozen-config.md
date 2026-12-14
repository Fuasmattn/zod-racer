---
id: t3-frozen-config
tier: 3
topic: advanced
title: A config set in stone
targetType: type Answer = Readonly<{ host: string; port: number }>
note: The freeze is visible to your code — Object.isFrozen on the parsed value is true — not to the grader, which only checks the shape.
api:
  - z.object
  - z.int
  - z.object().readonly
docs:
  - label: Readonly
    url: https://zod.dev/api#readonly
---

## Brief

A server config: a string host and an integer port. Once parsed, it should be
locked — frozen at runtime, unwritable at the type level — so nothing
downstream can quietly change it.

## Accepts

- An object with a string host and an integer port.

## Rejects

- A missing field, or a field of the wrong type.
- Anything that is not an object.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: { host: 'localhost', port: 8080 }, expect: 'valid' },
  { input: { host: 'race.example', port: 443 }, expect: 'valid' },
  { input: { host: 'localhost', port: '8080' }, expect: 'invalid', description: 'no coercion at this gate' },
  { input: { host: 'localhost' }, expect: 'invalid' },
  { input: { host: 42, port: 8080 }, expect: 'invalid' },
  { input: 'localhost:8080', expect: 'invalid' },
]
```

## Hints

1. Parsing already returns a fresh object — the question is what Zod does to that object before handing it back.
2. One chained call freezes the output with Object.freeze and marks every inferred property readonly.
3. z.object({ host: z.string(), port: z.int() }).readonly()

## Solution

```ts
import { z } from "zod"

export const schema = z.object({ host: z.string(), port: z.int() }).readonly()
```
