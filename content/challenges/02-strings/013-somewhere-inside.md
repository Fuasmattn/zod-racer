---
id: t1-somewhere-inside
tier: 1
topic: strings
title: A needle in the string
targetType: type Answer = string
api:
  - z.string().includes
  - z.string().min
  - z.string().max
docs:
  - label: Strings
    url: https://zod.dev/api#strings
---

## Brief

A mail-merge template is useless without its placeholder. Accept a template
that mentions {name} somewhere and stays between 8 and 120 characters.

## Accepts

- Any string containing {name}, 8 to 120 characters long.
- The placeholder may sit anywhere — start, middle, or end.

## Rejects

- A template that never mentions {name}.
- One too short or too long, even with the placeholder in place.
- Anything that is not a string.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 'Hi {name}!', expect: 'valid' },
  { input: 'Welcome back, {name} — good to see you.', expect: 'valid' },
  { input: '{name}, your lap times are in.', expect: 'valid', description: 'the placeholder may lead' },
  { input: 'Hi Bob, welcome!', expect: 'invalid', description: 'a name is not the placeholder' },
  { input: '{name}', expect: 'invalid', description: 'the placeholder alone is too short' },
  {
    input: 'Dear {name}, thank you for subscribing to our newsletter about newsletters; we will write to you about writing to you every single week.',
    expect: 'invalid',
    description: 'has the placeholder, blows the ceiling',
  },
  { input: null, expect: 'invalid' },
]
```

## Hints

1. Three rules ride together: a floor, a ceiling, and a required substring.
2. The length bounds you know from leg 1 chain with a check that searches inside the string.
3. z.string().min(8).max(120).includes("{name}")

## Solution

```ts
import { z } from "zod"

export const schema = z.string().min(8).max(120).includes("{name}")
```
