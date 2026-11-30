// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/tools/sniffslop.js -> plugins/tools/sniffslop.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 13 Batch B 2026-11-29] sniffslop — richbot plugins/tools/sniffslop.js; ElysiaRuntime.reactTo DIGANTI helper lokal via raw sock (reactTo shim bridge target memanggil sendMessage 2-arg {react} lewat LegacyClient yang justru mengirim teks kosong); reply dari ctx -> shim lokal; sniffslop.com/api/scan terverifikasi live (POST 200 JSON score/verdict).
/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const axios = require('axios')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
    name: "sniffslop",
    alias: ["snf"],
    category: "tools",
    description: "sniffslop",
    usage: ".sniffslop",
    example: ".sniffslop",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  async function scanWebsite(url) {
      const { data } = await axios.post('https://www.sniffslop.com/api/scan', { url }, {
          headers: {
              accept: '*/*',
              'content-type': 'application/json',
              origin: 'https://www.sniffslop.com',
              referer: 'https://www.sniffslop.com/',
              'user-agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Mobile Safari/537.36'
          },
          timeout: 120000
      })
      return data
  }

  function flatten(value, label = '', depth = 0, out = []) {
      if (value === null || value === undefined || value === '') return out
      if (Array.isArray(value)) {
          if (!value.length) return out
          if (value.every(v => typeof v !== 'object')) out.push(`${label}: ${value.join(', ')}`)
          else value.slice(0, 8).forEach((v, i) => flatten(v, `${label} ${i + 1}`.trim(), depth + 1, out))
      } else if (typeof value === 'object') {
          if (depth >= 3) return out
          for (const [k, v] of Object.entries(value)) flatten(v, label ? `${label} › ${k}` : k, depth + 1, out)
      } else {
          out.push(`${label}: ${String(value)}`)
      }
      return out
  }

  async function handler(m, { sock, text, prefix, command }) {
      const reply = (...a) => m.reply(...a)
      const reactTo = async (_sock, _m, emoji) => { try { const raw = (_sock && _sock.sock) || _sock; await raw.sendMessage(_m.chat, { react: { text: emoji, key: _m.key } }); } catch {} };
      let url = String(text || m.quoted?.text || '').trim().split(/\s+/)[0]
      if (!url) return reply(`Masukkan link website.\n\nContoh:\n${prefix}${command} https://contoh.com`)
      if (!/^https?:\/\//i.test(url)) url = `https://${url}`
      try {
          new URL(url)
      } catch {
          return reply('❌ Link tidak valid.')
      }

      try {
          await reactTo(sock, m, '⏳')
          const data = await scanWebsite(url)
          const lines = flatten(data)
          if (!lines.length) throw new Error('Hasil scan kosong.')
          await reply(`*🕵️ SNIFFSLOP SCAN*\n${url}\n\n${lines.join('\n').slice(0, 3500)}`)
          await reactTo(sock, m, '✅')
      } catch (e) {
          await reactTo(sock, m, '❌')
          const d = e.response?.data
          reply(`❌ Gagal scan website: ${d?.message || (typeof d === 'string' ? d.slice(0, 200) : e.message)}`)
      }
  }
module.exports = wrapRichbot(pluginConfig, handler)