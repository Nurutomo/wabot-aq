// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/tools/wainspector.js -> plugins/tools/wainspector.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 13 Batch B 2026-11-29] wainspector — richbot plugins/tools/wainspector.js; import ElysiaRuntime DIHAPUS (tidak dipakai); reply dari ctx -> shim lokal; sock.onWhatsApp/fetchStatus (tak ada di LegacyClient) -> raw Baileys sock via sock.sock.
/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
    name: "wainspector",
    alias: ["wai"],
    category: "tools",
    description: "wainspector <nomor>",
    usage: ".wainspector <nomor>",
    example: ".wainspector <nomor>",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

  const MAX_NUMBERS = 10

  function formatPhoneNumber(rawNumber, defaultCountry = '62') {
      let cleaned = String(rawNumber).replace(/[^\d+]/g, '')
      if (!cleaned) return { valid: false, number: rawNumber }
      if (cleaned.startsWith('+')) cleaned = cleaned.substring(1)
      else if (cleaned.startsWith('00')) cleaned = cleaned.substring(2)
      else if (cleaned.startsWith('0')) cleaned = defaultCountry + cleaned.substring(1)
      else if (!cleaned.startsWith(defaultCountry) && cleaned.length <= 12) cleaned = defaultCountry + cleaned
      if (cleaned.length < 8 || cleaned.length > 15) return { valid: false, number: rawNumber }
      return { valid: true, number: '+' + cleaned }
  }

  function checkIsMewah(numberStr) {
      const tail = String(numberStr).replace(/\+/g, '').slice(-6)
      return /(\d)\1{3,}/.test(tail) || /0123|1234|2345|3456|4567|5678|6789|9876|8765|7654/.test(tail) || /(\d\d)\1{2,}/.test(tail)
  }

  function checkIsOldNumber(numberStr) {
      const n = String(numberStr).replace(/\+/g, '')
      if (n.startsWith('62') && ['811', '812', '813', '816', '817', '818', '852', '838'].includes(n.substring(2, 5))) return true
      return n.length <= 11
  }

  const bioOf = (st) => {
      if (!st) return null
      const x = Array.isArray(st) ? st[0] : st
      const v = typeof x?.status === 'string' ? x.status : x?.status?.status
      return v ? String(v) : null
  }

  async function handler(m, { sock, text, prefix, command }) {
      const reply = (...a) => m.reply(...a)
      const rawSock = (sock && sock.sock) || sock;
      const p = prefix || '.'
      const list = String(text || '').split(/[\n,;]+/).map(s => s.trim()).filter(Boolean)
      if (!list.length) {
          return reply(`🔎 *WA Inspector*\n\nContoh:\n• ${p}${command} 081234567890\n• ${p}${command} 0812xxxx, 0813xxxx (maks ${MAX_NUMBERS} nomor)`)
      }
      if (list.length > MAX_NUMBERS) return reply(`⚠️ Maksimal ${MAX_NUMBERS} nomor sekali cek.`)

      const rows = []
      for (const [i, raw] of list.entries()) {
          const f = formatPhoneNumber(raw)
          if (!f.valid) { rows.push(`${i + 1}. ${raw}\n   ❌ Format nomor salah`); continue }

          const clean = f.number.replace(/\+/g, '')
          const kategori = []
          if (checkIsMewah(f.number)) kategori.push('Mewah')
          if (checkIsOldNumber(f.number)) kategori.push('Old')
          if (!kategori.length) kategori.push('Regular')

          let registered = null, bio = null
          try {
              const r = await rawSock.onWhatsApp(`${clean}@s.whatsapp.net`)
              const hit = Array.isArray(r) ? r[0] : null
              registered = !!hit?.exists
              if (registered) bio = bioOf(await rawSock.fetchStatus(hit.jid || `${clean}@s.whatsapp.net`).catch(() => null))
          } catch { registered = null }

          rows.push(
              `${i + 1}. ${f.number}\n` +
              `   📂 Kategori: ${kategori.join(' + ')}\n` +
              `   ${registered === null ? '❓ Status: gagal dicek' : registered ? '✅ Terdaftar di WhatsApp' : '🚫 Tidak terdaftar di WhatsApp'}` +
              (registered ? `\n   💬 Bio: ${bio || '(kosong / disembunyikan)'}\n   🔗 https://wa.me/${clean}` : '')
          )
          if (i < list.length - 1) await new Promise(r => setTimeout(r, 500))
      }
      return reply(`🔎 *WA INSPECTOR*\n\n${rows.join('\n\n')}`)
  }
module.exports = wrapRichbot(pluginConfig, handler)