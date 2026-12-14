---
id: t1-starts-and-ends
tier: 1
topic: strings
title: Fixed at both ends
targetType: type Answer = string
api:
  - z.string().startsWith
  - z.string().endsWith
docs:
  - label: Strings
    url: https://zod.dev/api#strings
---

## Brief

Every avatar the game serves lives under /images/ and is a PNG. Accept only
paths that keep both promises.

## Accepts

- A string that starts with /images/ and ends with .png.
- Anything in between, including subdirectories.

## Rejects

- The right file in the wrong directory.
- The right directory with the wrong extension.
- A path missing its leading slash.
- Anything that is not a string.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: '/images/zr1.png', expect: 'valid' },
  { input: '/images/cars/zr1-blueprint.png', expect: 'valid', description: 'subdirectories are fine' },
  { input: '/assets/zr1.png', expect: 'invalid' },
  { input: '/images/zr1.jpg', expect: 'invalid' },
  { input: 'images/zr1.png', expect: 'invalid', description: 'the leading slash is part of the prefix' },
  { input: 42, expect: 'invalid' },
]
```

## Hints

1. Two separate promises: one about how the string begins, one about how it ends.
2. Strings have a chainable check for each end — one for the prefix, one for the suffix.
3. z.string().startsWith("/images/").endsWith(".png")

## Solution

```ts
import { z } from "zod"

export const schema = z.string().startsWith("/images/").endsWith(".png")
```
