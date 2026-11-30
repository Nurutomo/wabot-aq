// plugins/tools/claudeshare.js — Port xorizn-bot claudeshare.js (ISC).
// Perintah: claudeshare, claudetxt, cshare, sharecl.
// Salin isi link share claude.ai jadi file .txt.
// Adaptasi target:
// - puppeteer-core + @sparticuz/chromium TIDAK terpasang -> fallback browser
//   diganti puppeteer penuh 25.19.0 (terpasang, Chrome bundled). Cara utama
//   tetap fetch langsung ke API chat_snapshots (tanpa login).
// - sock.sendMessage gaya Baileys 7 -> m.reply / conn.sendFile; handler CJS.
// - claude.ai berstatus live-gated di audit; fetch langsung diverifikasi
//   di smoke test (tanpa link share asli, verifikasi memakai URL contoh
//   tidak dimungkinkan — dicatat belum terverifikasi live).
'use strict'

const SHARE_RE = /https?:\/\/claude\.ai\/share\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'

const apiUrl = (id) => `https://claude.ai/api/chat_snapshots/${id}?rendering_mode=messages&render_all_tools=true`

async function fetchDirect(id) {
  const res = await fetch(apiUrl(id), {
    headers: {
      'User-Agent': UA,
      Accept: 'application/json',
      'Accept-Language': 'en-US,en;q=0.9',
      Referer: `https://claude.ai/share/${id}`
    },
    signal: AbortSignal.timeout(20000)
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return JSON.parse(await res.text())
}

async function fetchViaBrowser(id) {
  const puppeteer = require('puppeteer')
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
  })
  try {
    const page = await browser.newPage()
    await page.setUserAgent(UA)
    await page.goto(`https://claude.ai/share/${id}`, { waitUntil: 'domcontentloaded', timeout: 60000 })
    await new Promise((r) => setTimeout(r, 6000))
    const out = await page.evaluate(async (u) => {
      const r = await fetch(u, { credentials: 'include' })
      return { status: r.status, text: await r.text() }
    }, apiUrl(id))
    if (out.status !== 200) throw new Error(`Browser HTTP ${out.status}`)
    return JSON.parse(out.text)
  } finally {
    await browser.close().catch(() => {})
  }
}

function blockToText(b) {
  if (!b) return ''
  switch (b.type) {
    case 'text':
      return b.text || ''
    case 'thinking':
      return ''
    case 'tool_use':
      return `[Tool: ${b.name || 'unknown'}]${b.input ? '\n' + JSON.stringify(b.input, null, 2) : ''}`
    case 'tool_result': {
      const c = Array.isArray(b.content) ? b.content.map((x) => x.text || '').join('\n') : (b.content || '')
      return c ? `[Hasil Tool]\n${c}` : ''
    }
    default:
      return b.text || ''
  }
}

function snapshotToText(data, url) {
  const msgs = data.chat_messages || data.messages || []
  const title = data.snapshot_name || data.name || 'Percakapan Claude'
  const lines = []
  lines.push(`Judul : ${title}`)
  lines.push(`Sumber: ${url}`)
  lines.push(`Pesan : ${msgs.length}`)
  lines.push('='.repeat(50), '')

  msgs.forEach((msg, i) => {
    const who = msg.sender === 'human' ? 'USER' : 'CLAUDE'
    let body = ''
    if (Array.isArray(msg.content) && msg.content.length) {
      body = msg.content.map(blockToText).filter(Boolean).join('\n\n')
    }
    if (!body) body = msg.text || ''

    lines.push(`[${i + 1}] ${who}`)
    lines.push('-'.repeat(50))
    lines.push(body.trim())

    for (const a of msg.attachments || []) {
      if (a.extracted_content) {
        lines.push('', `[Lampiran: ${a.file_name || 'tanpa nama'}]`, a.extracted_content)
      }
    }
    lines.push('', '')
  })
  return { title, text: lines.join('\n') }
}

const safeName = (s) => (s || 'claude-chat').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_').slice(0, 60) || 'claude-chat'

const handler = async (m, { conn, usedPrefix }) => {
  const src = `${m.text || ''} ${m.quoted ? m.quoted.text || '' : ''}`
  const match = src.match(SHARE_RE)

  if (!match) {
    return m.reply(
      '╭┈┈⬡「 *CLAUDE SHARE* 」\n' +
      '┃ Kirim link share Claude-nya ya~\n' +
      `┃ Contoh: ${usedPrefix}claudeshare https://claude.ai/share/xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx\n` +
      '╰┈┈┈┈┈┈┈⬡'
    )
  }

  const id = match[1]
  const url = match[0]

  await m.reply('⭐ Bentar ya, lagi nyalin isi percakapannya...')

  let data
  try {
    data = await fetchDirect(id)
  } catch (e1) {
    try {
      data = await fetchViaBrowser(id)
    } catch (e2) {
      return m.reply(
        'Gagal ambil percakapan.\n' +
        `• Direct: ${e1.message}\n• Browser: ${e2.message}\n\n` +
        'Pastikan link masih aktif & bisa dibuka tanpa login.'
      )
    }
  }

  const { title, text } = snapshotToText(data, url)
  if (!text.trim()) {
    return m.reply('Percakapan kosong atau formatnya tidak dikenali.')
  }

  const caption =
    '╭┈┈⬡「 *CLAUDE SHARE* 」\n' +
    `┃ Judul: ${title}\n` +
    `┃ Ukuran: ${(Buffer.byteLength(text) / 1024).toFixed(1)} KB\n` +
    '╰┈┈┈┈┈┈┈⬡'

  return conn.sendFile(m.chat, Buffer.from(text, 'utf-8'), `${safeName(title)}.txt`, caption, m)
}

handler.help = ['claudeshare <link claude.ai/share/...>']
handler.tags = ['tools']
handler.command = ['claudeshare', 'claudetxt', 'cshare', 'sharecl', 'cla', 'clau', 'sha']
handler.limit = true

module.exports = handler
