---
id: t3-expression-tree
tier: 3
topic: advanced
title: Arithmetic all the way down
targetType: type Expr = { kind: "num"; value: number } | { kind: "add"; left: Expr; right: Expr }
api:
  - z.discriminatedUnion
  - z.lazy
  - z.literal
docs:
  - label: Discriminated unions
    url: https://zod.dev/api#discriminated-unions
  - label: Recursive objects
    url: https://zod.dev/api#recursive-objects
---

## Brief

An arithmetic expression: either a number, or an addition whose two sides are
themselves expressions. The tag on each node says which kind it is — and the
tree goes as deep as the math does.

## Accepts

- A num node with a numeric value.
- An add node whose left and right are valid expressions, nested to any depth.

## Rejects

- A node with an unknown kind, at any depth.
- A leaf anywhere in the tree whose value has the wrong type.
- An add node missing a side.
- A bare number — every expression is a tagged node.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: { kind: 'num', value: 7 }, expect: 'valid' },
  {
    input: { kind: 'add', left: { kind: 'num', value: 1 }, right: { kind: 'num', value: 2 } },
    expect: 'valid',
  },
  {
    input: {
      kind: 'add',
      left: {
        kind: 'add',
        left: { kind: 'num', value: 1 },
        right: { kind: 'num', value: 2 },
      },
      right: { kind: 'num', value: 3 },
    },
    expect: 'valid',
    description: '(1 + 2) + 3',
  },
  {
    input: {
      kind: 'add',
      left: { kind: 'num', value: 1 },
      right: {
        kind: 'add',
        left: { kind: 'num', value: '2' },
        right: { kind: 'num', value: 3 },
      },
    },
    expect: 'invalid',
    description: 'one leaf, three levels down, carries a string',
  },
  {
    input: { kind: 'mul', left: { kind: 'num', value: 2 }, right: { kind: 'num', value: 3 } },
    expect: 'invalid',
    description: 'no such operation in this grammar',
  },
  { input: { kind: 'add', left: { kind: 'num', value: 1 } }, expect: 'invalid' },
  { input: 7, expect: 'invalid', description: 'a bare number is not a num node' },
]
```

## Hints

1. Two shapes, one tag to tell them apart — you built exactly this on day 63; the new wrinkle is that two of the fields are the whole schema again.
2. Split on the tag as usual, and defer each self-reference behind a function, as on day 91, so it resolves at parse time instead of definition time.
3. const Expr = z.discriminatedUnion("kind", [z.object({ kind: z.literal("num"), value: z.number() }), z.object({ kind: z.literal("add"), left: z.lazy(() => Expr), right: z.lazy(() => Expr) })])

## Solution

```ts
import { z } from "zod"

type Expr =
  | { kind: "num"; value: number }
  | { kind: "add"; left: Expr; right: Expr }

const Num = z.object({ kind: z.literal("num"), value: z.number() })
const Add = z.object({
  kind: z.literal("add"),
  left: z.lazy((): z.ZodType<Expr> => Expr),
  right: z.lazy((): z.ZodType<Expr> => Expr),
})

const Expr = z.discriminatedUnion("kind", [Num, Add])

export const schema = Expr
```
