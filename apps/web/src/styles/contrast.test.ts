import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

type Rgb = [number, number, number]

const css = readFileSync(resolve(import.meta.dirname, 'tokens.css'), 'utf8')
const tokens = new Map(
  [...css.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((match) => [match[1] ?? '', match[2] ?? '']),
)

/** Resolves the only formats tokens.css uses: hex, var() and color-mix() in srgb. */
function toRgb(value: string): Rgb {
  if (value === 'black') return [0, 0, 0]
  if (value === 'white') return [255, 255, 255]

  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(value)
  if (hex) return [hex[1], hex[2], hex[3]].map((part) => parseInt(part ?? '', 16)) as Rgb

  const reference = /^var\((--[\w-]+)\)$/.exec(value)
  if (reference) return token(reference[1] ?? '')

  const mix = /^color-mix\(in srgb, (.+) (\d+)%, (.+)\)$/.exec(value)
  if (mix) {
    const [first, second] = [toRgb(mix[1] ?? ''), toRgb(mix[3] ?? '')]
    const share = Number(mix[2]) / 100
    return first.map((part, i) => part * share + (second[i] ?? 0) * (1 - share)) as Rgb
  }
  throw new Error(`Unsupported color: ${value}`)
}

function token(name: string): Rgb {
  const value = tokens.get(name)
  if (value === undefined) throw new Error(`Unknown token: ${name}`)
  return toRgb(value)
}

function luminance(color: Rgb): number {
  const [r, g, b] = color.map((part) => {
    const channel = part / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  }) as Rgb
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(first: string, second: string): number {
  const [a, b] = [luminance(token(first)), luminance(token(second))]
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

describe('text reaches 4.5:1', () => {
  it.each([
    ['--color-text-on-dark', '--color-bg-action'],
    ['--color-text-on-dark', '--color-bg-action-hover'],
    ['--color-text-on-dark', '--color-bg-action-active'],
    ['--color-text-on-dark', '--color-bg-danger'],
    ['--color-text-on-dark', '--color-bg-danger-hover'],
    ['--color-text-on-dark', '--color-bg-danger-active'],
    ['--color-text-on-dark', '--color-bg-header'],
    ['--color-text-on-dark', '--color-bg-header-hover'],
    ['--color-text-primary', '--color-bg-notice'],
    ['--color-text-primary', '--color-bg-page'],
    ['--color-text-secondary', '--color-bg-page'],
    ['--color-text-link', '--color-bg-page'],
    ['--color-text-link-hover', '--color-bg-page'],
    ['--color-text-link-hover', '--color-bg-surface'],
  ])('%s on %s', (text, background) => {
    expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5)
  })
})

describe('control borders and focus rings reach 3:1', () => {
  it.each([
    ['--color-border-control', '--color-bg-surface'],
    ['--color-border-control', '--color-bg-page'],
    ['--color-border-control-hover', '--color-bg-surface'],
    ['--color-border-control-hover', '--color-bg-page'],
    ['--color-border-on-dark', '--color-bg-header'],
    ['--color-focus-ring', '--color-bg-surface'],
    ['--color-focus-ring', '--color-bg-page'],
    ['--color-focus-ring-on-dark', '--color-bg-header'],
  ])('%s on %s', (border, background) => {
    expect(contrast(border, background)).toBeGreaterThanOrEqual(3)
  })
})
