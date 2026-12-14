---
id: t2-open-door
tier: 2
topic: objects
title: Let the extras through
targetType: type Answer = { event: string; ts: number } & Record<string, unknown>
note: Plain z.object() would also accept these payloads — but it would strip the extras. The output fixtures catch that.
api:
  - z.looseObject
  - z.string().min
  - z.int().positive
docs:
  - label: Loose objects
    url: https://zod.dev/api#zlooseobject
  - label: Strict objects
    url: https://zod.dev/api#zstrictobject
---

## Brief

A webhook payload: you only care that event and ts are right, but the sender
attaches whatever else it likes — and downstream code still wants those extras.
Check the keys you know; let the rest walk through untouched.

## Accepts

- An object with a non-empty event string and a positive integer ts.
- Any extra keys — and they must survive into the parsed output, not be stripped.

## Rejects

- A missing or empty event, or a ts that is not a positive integer.
- Anything that is not an object.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  {
    input: { event: 'push', ts: 1733650000 },
    expect: 'valid',
    output: { event: 'push', ts: 1733650000 },
  },
  {
    input: { event: 'push', ts: 1733650000, repo: 'zod-race' },
    expect: 'valid',
    output: { event: 'push', ts: 1733650000, repo: 'zod-race' },
    description: 'the extra key survives into the output',
  },
  {
    input: { event: 'deploy', ts: 1, meta: { region: 'eu', retries: 0 } },
    expect: 'valid',
    output: { event: 'deploy', ts: 1, meta: { region: 'eu', retries: 0 } },
    description: 'even a whole extra object rides along',
  },
  { input: { event: '', ts: 1733650000 }, expect: 'invalid' },
  { input: { event: 'push', ts: 'yesterday' }, expect: 'invalid' },
  { input: { ts: 1733650000, repo: 'zod-race' }, expect: 'invalid', description: 'the known keys are still required' },
  { input: 'push', expect: 'invalid' },
]
```

## Hints

1. Day 40 slammed the door on unknown keys; this schema holds it open — and keeps what comes through.
2. The permissive sibling of z.object() is also a top-level function; the default object would drop the extras on the way out.
3. z.looseObject({ event: z.string().min(1), ts: z.int().positive() })

## Solution

```ts
import { z } from "zod"

export const schema = z.looseObject({
  event: z.string().min(1),
  ts: z.int().positive(),
})
```
