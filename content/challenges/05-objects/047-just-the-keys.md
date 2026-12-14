---
id: t2-just-the-keys
tier: 2
topic: objects
title: A name that must be a real setting
targetType: type Answer = "theme" | "volume" | "locale"
note: The answer validates strings, not objects — the object schema is only the source of the key names.
api:
  - z.object().keyof
  - z.keyof
docs:
  - label: Keyof
    url: https://zod.dev/api#keyof
  - label: Objects
    url: https://zod.dev/api#objects
---

## Brief

The settings schema has three keys. An API call says which single setting to
reset — as a string. Like day 4, only exact values pass; but the exact values
should come from the settings schema itself, so a renamed key can never drift
out of sync.

## Accepts

- Exactly the strings theme, volume and locale.

## Rejects

- Any other string, including a differently-cased key or an empty string.
- A whole settings object — this schema checks a key name, not the settings.
- Anything that is not a string.

## Starter

```ts
import { z } from "zod"

const settings = z.object({
  theme: z.string().min(1),
  volume: z.int().min(0).max(10),
  locale: z.string().min(1),
})

export const schema = settings
```

## Fixtures

```ts
const fixtures = [
  { input: 'theme', expect: 'valid' },
  { input: 'volume', expect: 'valid' },
  { input: 'locale', expect: 'valid' },
  { input: 'Theme', expect: 'invalid', description: 'keys are case-sensitive' },
  { input: 'speed', expect: 'invalid' },
  { input: '', expect: 'invalid' },
  { input: { theme: 'dark' }, expect: 'invalid', description: 'a key name, not the settings object' },
  { input: 3, expect: 'invalid' },
]
```

## Hints

1. Day 4 demanded one exact value; this demands one of three — and the three are already written down in the settings schema.
2. An object schema can hand you a schema of its own key names, an enum derived from its shape.
3. settings.keyof()

## Solution

```ts
import { z } from "zod"

const settings = z.object({
  theme: z.string().min(1),
  volume: z.int().min(0).max(10),
  locale: z.string().min(1),
})

export const schema = settings.keyof()
```
