---
id: t1-uuid
tier: 1
topic: strings
title: An identifier
targetType: type Answer = string
api:
  - z.uuid
docs:
  - label: UUIDs
    url: https://zod.dev/api#uuids
---

## Brief

Accept a UUID in its canonical written form — and nothing that merely
resembles one.

## Accepts

- Five hyphen-separated groups of hex digits: 8-4-4-4-12.

## Rejects

- The same digits with the hyphens removed.
- A longer string that merely contains a UUID.
- The empty string, and anything that is not a string.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: '7f3a1c2e-4b5d-4e6f-8a9b-0c1d2e3f4a5b', expect: 'valid' },
  { input: 'c0a80101-0000-4000-8000-000000000000', expect: 'valid' },
  { input: 'not-a-uuid', expect: 'invalid' },
  { input: '7f3a1c2e4b5d4e6f8a9b0c1d2e3f4a5b', expect: 'invalid', description: 'hyphens required' },
  {
    input: 'id: 7f3a1c2e-4b5d-4e6f-8a9b-0c1d2e3f4a5b',
    expect: 'invalid',
    description: 'catches an unanchored regex',
  },
  { input: '', expect: 'invalid' },
  { input: 42, expect: 'invalid' },
]
```

## Hints

1. Zod knows about more string formats than you might expect.
2. There is a top-level built-in for this one — you do not need to write the regex.
3. z.uuid()

## Solution

```ts
import { z } from "zod"

export const schema = z.uuid()
```
