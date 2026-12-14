---
id: t2-narrowing-choices
tier: 2
topic: unions
title: Only the settled ones
targetType: type Settled = "done" | "failed"
api:
  - z.enum
docs:
  - label: Enums
    url: https://zod.dev/api#enums
---

## Brief

A job runs through four states, but this endpoint only archives jobs that are
finished — well or badly. The full list already exists in the starter; the
answer is a subset of it, carved out rather than retyped.

## Accepts

- "done".
- "failed".

## Rejects

- The in-flight states "queued" and "running".
- Different casing, such as "Done".
- Anything that is not one of the four states, strings or otherwise.

## Starter

```ts
import { z } from "zod"

const status = z.enum(["queued", "running", "done", "failed"])

export const schema = status
```

## Fixtures

```ts
const fixtures = [
  { input: 'done', expect: 'valid' },
  { input: 'failed', expect: 'valid' },
  { input: 'queued', expect: 'invalid', description: 'a real state, but not a settled one' },
  { input: 'running', expect: 'invalid' },
  { input: 'Done', expect: 'invalid' },
  { input: 'archived', expect: 'invalid' },
  { input: 42, expect: 'invalid' },
]
```

## Hints

1. The full list is right there — narrow it instead of writing a second list that can drift out of sync.
2. An enum schema can make a smaller enum: extract keeps the values you name, exclude removes them.
3. status.extract(["done", "failed"]) — or equivalently status.exclude(["queued", "running"])

## Solution

```ts
import { z } from "zod"

const status = z.enum(["queued", "running", "done", "failed"])

export const schema = status.extract(["done", "failed"])
```
