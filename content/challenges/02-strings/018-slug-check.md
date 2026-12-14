---
id: t1-slug-check
tier: 1
topic: strings
title: Fit for a URL
targetType: type Answer = string
api:
  - z.string().regex
  - z.string().min
  - z.string().max
docs:
  - label: Strings
    url: https://zod.dev/api#strings
---

## Brief

The blog engine turns post titles into URL slugs: lowercase letters, digits,
and hyphens between the words. Accept a slug of 3 to 50 characters where no
hyphen leads, trails, or doubles up.

## Accepts

- Lowercase letters, digits, and hyphens, 3 to 50 characters.
- Hyphens only between word parts — never first, never last, never doubled.

## Rejects

- Uppercase letters, spaces, or any other character.
- A leading or doubled hyphen.
- Fewer than 3 or more than 50 characters, even when the pattern fits.
- Anything that is not a string.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 'hello-world', expect: 'valid' },
  { input: 'a2z', expect: 'valid', description: 'three characters is exactly enough' },
  { input: 'Hello-World', expect: 'invalid', description: 'slugs are lowercase' },
  { input: '-hello', expect: 'invalid', description: 'a hyphen cannot lead' },
  { input: 'two--hyphens', expect: 'invalid', description: 'hyphens do not double up' },
  { input: 'hi', expect: 'invalid', description: 'pattern fits, length does not' },
  {
    input: 'the-quick-brown-fox-jumps-over-the-lazy-dog-again-and-again',
    expect: 'invalid',
    description: 'the ceiling is fifty',
  },
  { input: 42, expect: 'invalid' },
]
```

## Hints

1. Read the brief as two independent jobs: a character-pattern job and a length job.
2. A regex handles the pattern — anchor it, let hyphens only join groups — and the leg-1 length bounds handle the rest.
3. z.string().min(3).max(50).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)

## Solution

```ts
import { z } from "zod"

export const schema = z
  .string()
  .min(3)
  .max(50)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
```
