---
id: t1-email
tier: 1
topic: strings
title: An address that can receive mail
targetType: type Answer = string
api:
  - z.email
docs:
  - label: Emails
    url: https://zod.dev/api#emails
---

## Brief

Accept a well-formed email address: a local part, an @, a domain that could
exist. The starter below is a brave leg-1 attempt — it checks the type and
little else, and lets almost anything through.

## Accepts

- A plain address like ada@example.com.
- Dots and plus signs in the local part.

## Rejects

- A local part with no domain, or a domain with no local part.
- Missing @, spaces where none belong, the empty string.
- Anything that is not a string.

## Starter

```ts
import { z } from "zod"

// a leg-1 attempt — repair it
export const schema = z.string().min(3)
```

## Fixtures

```ts
const fixtures = [
  { input: 'ada@example.com', expect: 'valid' },
  { input: 'race.fan+zod@mail.co', expect: 'valid', description: 'dots and plus signs are fine' },
  { input: 'user@', expect: 'invalid', description: 'a local part alone is not deliverable' },
  { input: '@example.com', expect: 'invalid' },
  { input: 'ada at example.com', expect: 'invalid' },
  { input: '', expect: 'invalid' },
  { input: 42, expect: 'invalid' },
]
```

## Hints

1. Checking the type and the length will never catch what makes an address an address.
2. Zod ships whole-string formats as their own top-level functions — no z.string() prefix.
3. z.email()

## Solution

```ts
import { z } from "zod"

export const schema = z.email()
```
