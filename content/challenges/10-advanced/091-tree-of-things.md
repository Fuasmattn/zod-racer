---
id: t3-tree-of-things
tier: 3
topic: advanced
title: A tree that contains itself
targetType: type Answer = { name: string; children: Answer[] }
api:
  - z.lazy
  - z.object
  - z.array
docs:
  - label: Recursive objects
    url: https://zod.dev/api#recursive-objects
---

## Brief

A category has a name and a list of child categories — each of which has a
name and a list of child categories. The schema must describe itself, however
deep the nesting goes.

## Accepts

- An object with a string name and a children array of categories, at any depth.
- A childless category — children is the empty array.

## Rejects

- A node anywhere in the tree missing its children array.
- A child that is not a category, however deep it hides.
- Anything that is not an object.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  {
    input: {
      name: 'vehicles',
      children: [
        { name: 'pods', children: [{ name: 'racing pods', children: [] }] },
        { name: 'speeders', children: [] },
      ],
    },
    expect: 'valid',
    description: 'three levels deep, same shape at every level',
  },
  { input: { name: 'solo', children: [] }, expect: 'valid' },
  {
    input: { name: 'vehicles', children: [{ name: 'pods' }] },
    expect: 'invalid',
    description: 'a child is a category too — it needs its children',
  },
  {
    input: { name: 'vehicles', children: [{ name: 'pods', children: [42] }] },
    expect: 'invalid',
    description: 'a grandchild that is not a category',
  },
  { input: { name: 'vehicles', children: 'none' }, expect: 'invalid' },
  { input: 'vehicles', expect: 'invalid' },
]
```

## Hints

1. You cannot mention the schema inside its own definition — the constant does not exist yet on that line.
2. Hand Zod a function instead of a schema, so the self-reference is looked up at parse time: z.lazy does this; in v4 a getter in the shape (get children() { ... }) works too.
3. const Category = z.object({ name: z.string(), children: z.lazy(() => z.array(Category)) })

## Solution

```ts
import { z } from "zod"

type Category = { name: string; children: Category[] }

const Category: z.ZodType<Category> = z.object({
  name: z.string(),
  children: z.lazy(() => z.array(Category)),
})

export const schema = Category
```
