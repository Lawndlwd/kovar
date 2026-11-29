/** Readable text on a person's colour: dark ink on light swatches, light on dark ones. */
export function textOn(hex: string): string {
  const n = Number.parseInt(hex.slice(1), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#1b1b16' : '#F4F7EC'
}
