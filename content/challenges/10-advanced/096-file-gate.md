---
id: t3-file-gate
tier: 3
topic: advanced
title: An upload that fits through the door
targetType: type Answer = File
api:
  - z.file
  - z.file().mime
  - z.file().max
docs:
  - label: Files
    url: https://zod.dev/api#files
---

## Brief

An avatar upload gate: a real File, declaring image/png or image/jpeg, and at
most 10000 bytes. Everything else bounces.

## Accepts

- A png or jpeg File of 10000 bytes or fewer.

## Rejects

- A File declaring any other mime type.
- A File over the byte limit.
- Anything that is not a File — a filename string, an object of file-ish fields.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: new File(['x'.repeat(100)], 'avatar.png', { type: 'image/png' }), expect: 'valid' },
  { input: new File(['x'.repeat(9000)], 'photo.jpg', { type: 'image/jpeg' }), expect: 'valid' },
  {
    input: new File(['x'.repeat(20000)], 'huge.png', { type: 'image/png' }),
    expect: 'invalid',
    description: 'right type, too many bytes',
  },
  { input: new File(['notes'], 'notes.txt', { type: 'text/plain' }), expect: 'invalid' },
  { input: 'avatar.png', expect: 'invalid', description: 'the name of a file is not a file' },
  { input: { name: 'avatar.png', size: 100, type: 'image/png' }, expect: 'invalid' },
]
```

## Hints

1. Three separate questions, in order: is it a File at all, what does it claim to contain, and how big is it.
2. Zod has a schema for File instances, with chainable checks for the declared mime type and the byte size.
3. z.file().mime(["image/png", "image/jpeg"]).max(10000)

## Solution

```ts
import { z } from "zod"

export const schema = z.file().mime(["image/png", "image/jpeg"]).max(10000)
```
