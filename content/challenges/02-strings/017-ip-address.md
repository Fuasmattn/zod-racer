---
id: t1-ip-address
tier: 1
topic: strings
title: Four numbers and three dots
targetType: type Answer = string
note: The colon-riddled kind has its own format, z.ipv6().
api:
  - z.ipv4
docs:
  - label: IP addresses
    url: https://zod.dev/api#ip-addresses
---

## Brief

Accept an IPv4 address: four numbers from 0 to 255, joined by dots.

## Accepts

- Four dot-separated octets, each between 0 and 255.

## Rejects

- An octet above 255.
- Too few or too many octets.
- An IPv6 address.
- Anything that is not a string.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: '192.168.0.1', expect: 'valid' },
  { input: '8.8.8.8', expect: 'valid' },
  { input: '255.255.255.255', expect: 'valid', description: 'the very top of the range' },
  { input: '256.1.1.1', expect: 'invalid', description: '255 is the ceiling per octet' },
  { input: '192.168.0', expect: 'invalid' },
  { input: '192.168.0.1.5', expect: 'invalid' },
  { input: '2001:db8::1', expect: 'invalid', description: 'the other kind — see the note' },
  { input: 42, expect: 'invalid' },
]
```

## Hints

1. Four small numbers, three dots, a hard ceiling — a format, not a length check.
2. Network formats are top-level too; this one is named after the protocol version.
3. z.ipv4()

## Solution

```ts
import { z } from "zod"

export const schema = z.ipv4()
```
