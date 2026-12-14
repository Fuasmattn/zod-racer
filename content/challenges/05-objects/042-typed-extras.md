---
id: t2-typed-extras
tier: 2
topic: objects
title: Extras welcome, if they behave
targetType: type Answer = { name: string } & Record<string, boolean>
api:
  - z.object().catchall
  - z.boolean
  - z.string().min
docs:
  - label: Catchall
    url: https://zod.dev/api#catchall
  - label: Objects
    url: https://zod.dev/api#objects
---

## Brief

A feature-flag bundle: a name you declare, plus any number of flags you cannot
name in advance. Day 40 rejected unknown keys, day 41 waved them through
unchecked — this is the middle road: unknown keys are fine, but every one of
them must be a boolean.

## Accepts

- An object with a non-empty name and no flags at all.
- Any extra keys, as long as each value is a boolean — and they stay in the output.

## Rejects

- An extra key whose value is not a boolean. Allowed is not the same as unchecked.
- A missing name, or a name that is not a non-empty string.
- Anything that is not an object.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: { name: 'launch-flags' }, expect: 'valid' },
  {
    input: { name: 'launch-flags', darkMode: true, beta: false },
    expect: 'valid',
    output: { name: 'launch-flags', darkMode: true, beta: false },
    description: 'unknown keys are kept, because they passed their check',
  },
  {
    input: { name: 'launch-flags', darkMode: 'yes' },
    expect: 'invalid',
    description: 'an unknown key still has to be a boolean',
  },
  { input: { name: 'launch-flags', beta: 1 }, expect: 'invalid' },
  { input: { darkMode: true }, expect: 'invalid', description: 'the declared key is still required' },
  { input: { name: '', darkMode: true }, expect: 'invalid' },
  { input: true, expect: 'invalid' },
]
```

## Hints

1. Neither strict nor loose: the unknown keys need a rule of their own.
2. An object schema can carry one extra schema that catches every undeclared key; declared keys keep their own.
3. z.object({ name: z.string().min(1) }).catchall(z.boolean())

## Solution

```ts
import { z } from "zod"

export const schema = z.object({
  name: z.string().min(1),
}).catchall(z.boolean())
```
