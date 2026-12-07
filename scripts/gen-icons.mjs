import { readFileSync } from 'node:fs'
import sharp from 'sharp'

const icon = readFileSync('public/icons/icon.svg')

async function render(outPath, size) {
  await sharp(icon, { density: 400 }).resize(size, size).png().toFile(outPath)
  console.log(`✓ ${outPath}`)
}

await render('public/icons/icon-192.png', 192)
await render('public/icons/icon-512.png', 512)
// Misma arte con zona segura amplia: válida como maskable.
await render('public/icons/icon-maskable-512.png', 512)
