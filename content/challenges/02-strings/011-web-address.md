---
id: t1-web-address
tier: 1
topic: strings
title: An address on the web
targetType: type Answer = string
note: z.httpUrl() is the stricter sibling — same idea, but the scheme must be http or https.
api:
  - z.url
  - z.httpUrl
docs:
  - label: URLs
    url: https://zod.dev/api#urls
---

## Brief

Accept an absolute URL — something a browser's address bar would take whole,
scheme and all.

## Accepts

- An absolute URL with a scheme: https, http, even ftp.
- Localhost with a port, paths, query strings.

## Rejects

- A bare domain with no scheme.
- Plain words, the empty string.
- Anything that is not a string.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 'https://zod.dev', expect: 'valid' },
  { input: 'http://localhost:3000/race?lap=2', expect: 'valid' },
  { input: 'ftp://files.example.com/zod.tgz', expect: 'valid', description: 'any scheme passes — see the note' },
  { input: 'zod.dev/api', expect: 'invalid', description: 'no scheme, no URL' },
  { input: 'just words', expect: 'invalid' },
  { input: '', expect: 'invalid' },
  { input: 7, expect: 'invalid' },
]
```

## Hints

1. The address bar is the judge — would it accept this string whole, without guessing a prefix?
2. There is a top-level format for whole URLs, right next to the one for emails.
3. z.url()

## Solution

```ts
import { z } from "zod"

export const schema = z.url()
```
