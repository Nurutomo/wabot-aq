// plugins/tools/pdf2img.js — Port xorizn-bot pdf2img.js (ISC).
// Perintah: pdf2img, pdftoimg, pdf2image. Render halaman PDF jadi gambar.
// Adaptasi target:
// - mupdf TIDAK terpasang -> diganti Ghostscript (gs, terpasang di VPS):
//   gs -sDEVICE=png16m -r144 -dFirstPage=N -dLastPage=M. Render per halaman
//   (maks 20) lalu kirim satu-satu (tanpa album rumit sumber yang butuh
//   generateWAMessageFromContent + relayMessage).
// - download PDF via m.quoted.download()/m.download() atau URL argumen.
// - m.react -> helper raw sock; branding/persona 'Ai' sumber dirapikan.
'use strict'

const fs = require('fs')
const os = require('os')
const path = require('path')
const { execFile } = require('child_process')

const MAX_PAGES = 20

function parseRange(str, total) {
  if (!str) return [1, Math.min(total, MAX_PAGES)]
  const match = str.match(/^(\d+)-(\d+)$/)
  if (match) {
    let start = parseInt(match[1])
    let end = parseInt(match[2])
    if (start < 1) start = 1
    if (end > total) end = total
    if (start > end) [start, end] = [end, start]
    if (end - start + 1 > MAX_PAGES) end = start + MAX_PAGES - 1
    return [start, end]
  }
  const single = parseInt(str)
  if (!isNaN(single)) {
    const page = Math.min(Math.max(single, 1), total)
    return [page, page]
  }
  return [1, Math.min(total, MAX_PAGES)]
}

function run(cmd, args, timeout = 120000) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout }, (e, stdout, stderr) => {
      if (e) reject(new Error((stderr || e.message || '').trim()))
      else resolve(stdout)
    })
  })
}

async function react(conn, m, emoji) {
  try {
    const raw = (conn && conn.sock) || conn
    await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } }).catch(() => null)
  } catch {}
}

async function getPdfBuffer(m, text) {
  const q = m.quoted ? m.quoted : m
  if (typeof q.download === 'function') {
    const buf = await q.download().catch(() => null)
    if (buf && buf.length && buf.slice(0, 4).toString() === '%PDF') return buf
  }
  const arg = String(text || '').trim().split(/\s+/)[0]
  if (arg && arg.startsWith('http')) {
    const res = await fetch(arg, { signal: AbortSignal.timeout(30000) })
    if (!res.ok) throw new Error(`Gagal unduh PDF (HTTP ${res.status})`)
    return Buffer.from(await res.arrayBuffer())
  }
  return null
}

function countPages(buf) {
  const raw = buf.toString('latin1')
  const pageMatches = raw.match(/\/Type\s*\/Page\b(?!s)/g) || []
  const countMatch = raw.match(/\/Count\s+(\d+)/)
  return Math.max(pageMatches.length, countMatch ? Number(countMatch[1]) : 1)
}

const handler = async (m, { conn, text, usedPrefix }) => {
  const pdfBuffer = await getPdfBuffer(m, text).catch(() => null)
  if (!pdfBuffer) {
    return m.reply(
      '『 📄 ᴘᴅꜰ ᴛᴏ ɪᴍᴀɢᴇ 』\n\n' +
      '╭┈┈⬡\n' +
      '┃ Reply ke file PDF ya~\n' +
      '┃ Bisa tambah range halaman\n' +
      '┃ 📖 contoh: 1-10\n' +
      '╰┈┈⬡\n\n' +
      '💖 *Cara pakai:*\n' +
      `\`${usedPrefix}pdf2img 1-10\` (reply PDF)`
    )
  }

  await react(conn, m, '🕕')

  const totalPages = countPages(pdfBuffer)
  const args = String(text || '').trim().split(/\s+/)
  const rangeArg = args.find((a) => /^\d+(-\d+)?$/.test(a))
  const [start, end] = parseRange(rangeArg, totalPages)

  await m.reply(
    '『 ⏳ ᴍᴇʀᴇɴᴅᴇʀ 』\n\n' +
    `📄 Total halaman: *${totalPages}*\n` +
    `🖼️ Merender halaman: *${start}-${end}*`
  )

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wabot-pdf2img-'))
  try {
    const inPath = path.join(dir, 'in.pdf')
    fs.writeFileSync(inPath, pdfBuffer)
    let sent = 0
    for (let i = start; i <= end; i++) {
      const outPattern = path.join(dir, `p${i}.png`)
      await run('gs', [
        '-dBATCH', '-dNOPAUSE', '-sDEVICE=png16m', '-r144',
        `-dFirstPage=${i}`, `-dLastPage=${i}`,
        `-sOutputFile=${outPattern}`, inPath
      ])
      if (!fs.existsSync(outPattern)) continue
      const png = fs.readFileSync(outPattern)
      await conn.sendFile(m.chat, png, `halaman-${i}.png`, `📑 Halaman ${i}/${totalPages}`, m)
      sent++
    }
    if (!sent) {
      await react(conn, m, '❌')
      return m.reply('『 ❌ ɢᴀɢᴀʟ 』\n\nTidak berhasil merender halamannya 😢\nCoba lagi ya~')
    }
    await react(conn, m, '✅')
    return m.reply(
      '『 ✅ sᴇʟᴇsᴀɪ 』\n\n' +
      `📄 Total: *${sent}* halaman\n` +
      `📑 Range: *${start}-${end}*`
    )
  } catch (err) {
    console.error('[PDF2Img] Error:', err.message)
    await react(conn, m, '❌')
    return m.reply('『 ❌ ᴇʀʀᴏʀ 』\n\n' + (err.message || err))
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }) } catch {}
  }
}

handler.help = ['pdf2img (reply PDF) [range]']
handler.tags = ['tools']
handler.command = ['pdf2img', 'pdftoimg', 'pdf2image', 'pdf2', 'pdft', 'pde']
handler.limit = true

module.exports = handler
