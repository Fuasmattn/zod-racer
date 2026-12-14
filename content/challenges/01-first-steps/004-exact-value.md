---
id: t1-exact-value
tier: 1
topic: first-steps
title: The only acceptable answer
targetType: type Answer = "v2"
api:
  - z.literal
docs:
  - label: Literals
    url: https://zod.dev/api#literals
---

## Brief

A client announces its protocol version in a handshake, and this server speaks
exactly one: "v2". A schema can demand more than a kind of value — it can
demand one exact value.

## Accepts

- The string "v2" and nothing else.

## Rejects

- Any other string, including "v1" and the uppercase "V2".
- "v2" with stray whitespace around it.
- The number 2 — the version is a string.
- null and undefined.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 'v2', expect: 'valid' },
  { input: 'v1', expect: 'invalid', description: 'a string, but not the string' },
  { input: 'V2', expect: 'invalid', description: 'case counts' },
  { input: ' v2', expect: 'invalid' },
  { input: 'v2.0', expect: 'invalid' },
  { input: 2, expect: 'invalid', description: 'the version is a string' },
  { input: null, expect: 'invalid' },
]
```

## Hints

1. The guest list has one name on it — not a kind of value, one particular value.
2. Zod has a schema that takes the exact value itself as its argument and accepts only that.
3. z.literal("v2")

## Solution

```ts
import { z } from "zod"

export const schema = z.literal("v2")
```
