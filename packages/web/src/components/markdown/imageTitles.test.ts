import { describe, expect, it } from 'vitest'

import { fillImageTitles } from './imageTitles'

describe('fillImageTitles', () => {
  it('gives untitled images an empty title, deep in the tree, and keeps real ones', () => {
    const tree = {
      type: 'root',
      children: [
        { type: 'paragraph', children: [{ type: 'image', url: 'a.png', title: null }] },
        { type: 'image-block', url: 'b.png' },
        { type: 'image', url: 'c.png', title: 'Cover' },
      ],
    }
    fillImageTitles(tree)
    expect(tree.children.map((n) => ('children' in n ? n.children?.[0]?.title : n.title))).toEqual(['', '', 'Cover'])
  })
})
