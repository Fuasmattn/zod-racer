import { chromium } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * Renders the PWA icon set from the ZR monogram (src/components/Wordmark.tsx
 * holds the canonical letter paths — keep them in sync). PNG icons cannot
 * follow the browser theme, so they are fixed in the dark palette: a navy
 * tile with paper lines is the one that actually reads as a blueprint on a
 * home screen. The adaptive icon is public/favicon.svg.
 *
 * Run: npm run icons
 */

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public')

const DARK = { tile: '#102a3d', ink: '#dae7f0', pass: '#81bbdf' }

const Z = 'M3 5H12V8.5L8.1 19.5H12V23H3V19.5L6.9 8.5H3Z'
const R_BODY = 'M15 5H22.5L25 7.5V11.5L22.5 14H18.5V23H15Z'
const R_COUNTER = 'M18.5 8.5H21.5V10.5H18.5Z'
const R_LEG = 'M19.5 14H22.5L25.7 23H22.7Z'
const HATCH = Array.from({ length: 11 }, (_, i) => `M${-8 + i * 3.2} 26l15 -15`).join('')

type Palette = typeof DARK

/**
 * The full drawing on a 64-grid tile. `scale` sets the artwork's share of the
 * tile: 1.8 is the standard crop, 1.44 keeps everything inside the maskable
 * safe zone (80% of the tile).
 */
function iconSvg(size: number, { tile, ink, pass }: Palette, scale: number): string {
  const offset = (64 - 28 * scale) / 2
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">
  <defs>
    <clipPath id="zr"><path d="${Z}"/><path d="${R_BODY}"/><path d="${R_LEG}"/></clipPath>
  </defs>
  <rect width="64" height="64" fill="${tile}"/>
  <g transform="translate(${offset - 0.6 * scale} ${offset}) scale(${scale})">
    <g fill="none" stroke="${pass}" stroke-width="0.7" opacity="0.7">
      <path d="M-2 14H30" stroke-dasharray="3 1.6 0.9 1.6"/>
      <path d="M24.9 2.6H28M26.4 1V4.2M0 25.4H3.1M1.6 23.8V27"/>
    </g>
    <g clip-path="url(#zr)">
      <path d="${HATCH}" fill="none" stroke="${ink}" stroke-width="0.6" opacity="0.55"/>
    </g>
    <g fill="none" stroke="${ink}" stroke-width="1">
      <path d="${Z}"/><path d="${R_BODY}"/><path d="${R_COUNTER}"/><path d="${R_LEG}"/>
    </g>
  </g>
</svg>`
}

/** 32px favicon fallback: letters and hatch only, apparatus would be noise. */
function smallSvg(size: number, { tile, ink }: Palette): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">
  <defs>
    <clipPath id="zr"><path d="${Z}"/><path d="${R_BODY}"/><path d="${R_LEG}"/></clipPath>
  </defs>
  <rect width="64" height="64" fill="${tile}"/>
  <g transform="translate(6.2 6.8) scale(1.8)">
    <g clip-path="url(#zr)">
      <path d="${HATCH}" fill="none" stroke="${ink}" stroke-width="0.6" opacity="0.55"/>
    </g>
    <g fill="none" stroke="${ink}" stroke-width="1.3">
      <path d="${Z}"/><path d="${R_BODY}"/><path d="${R_COUNTER}"/><path d="${R_LEG}"/>
    </g>
  </g>
</svg>`
}

const TARGETS: { file: string; size: number; svg: string }[] = [
  { file: 'icon-192.png', size: 192, svg: iconSvg(192, DARK, 1.8) },
  { file: 'icon-512.png', size: 512, svg: iconSvg(512, DARK, 1.8) },
  { file: 'icon-maskable-512.png', size: 512, svg: iconSvg(512, DARK, 1.44) },
  { file: 'apple-touch-icon.png', size: 180, svg: iconSvg(180, DARK, 1.8) },
  { file: 'favicon-32.png', size: 32, svg: smallSvg(32, DARK) },
]

const browser = await chromium.launch()
for (const { file, size, svg } of TARGETS) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(`<!doctype html><style>html,body{margin:0}svg{display:block}</style>${svg}`)
  await writeFile(path.join(PUBLIC, file), await page.screenshot())
  await page.close()
  console.log(`${file} (${size}x${size})`)
}
await browser.close()
