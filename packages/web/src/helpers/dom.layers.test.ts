// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'

import { onLayerAbove } from './dom'

const layer = (text: string) => {
  const el = document.createElement('div')
  el.className = 'menu floating'
  el.textContent = text
  document.body.append(el)
  return el
}

describe('onLayerAbove', () => {
  afterEach(() => document.body.replaceChildren())

  it('sees a list opened on top of a menu, and clicks inside it', () => {
    const menu = layer('filter')
    expect(onLayerAbove(menu)).toBe(false)
    const list = layer('stages')
    const option = document.createElement('button')
    list.append(option)
    expect(onLayerAbove(menu)).toBe(true)
    expect(onLayerAbove(menu, option)).toBe(true)
    expect(onLayerAbove(list, option)).toBe(false)
  })

  it('does not count the page or the menu itself as above', () => {
    const outside = document.createElement('p')
    document.body.append(outside)
    const menu = layer('filter')
    expect(onLayerAbove(menu, outside)).toBe(false)
    expect(onLayerAbove(menu, menu)).toBe(false)
  })
})
