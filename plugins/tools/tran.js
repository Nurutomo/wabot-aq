// Diadaptasi dari xorizn-bot src/engine/aurora/plugins/tools/translate.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq; Google Translate endpoint translate.googleapis.com dipertahankan.
// CATATAN: target SUDAH punya plugins/tools/translate.js (command tr/translate, translate-google-api).
// File ini hanya memasang alias BARU tran/ts dari sumber; command translate/tr TIDAK dipasang ulang.
// Nama file dibedakan (tran.js) agar tidak menimpa translate.js target.
// CATATAN: endpoint Google Translate di sini TIDAK boleh dipanggil via axios — dari VPS, axios selalu
// dibalas 429 (fingerprint), sedangkan fetch bawaan Node 22 dan curl mengembalikan 200. Karena itu
// kedua panggilan di bawah memakai fetch global, bukan axios.
const UA = { 'User-Agent': 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36' }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function langList() {
  try {
    const res = await fetch('https://translate.google.com/translate_a/l?client=webapp&sl=auto&tl=en&v=1.0&hl=en&pv=1&tk=&source=bh&ssel=0&tsel=0&kc=1&tk=626515.626515&q=', { headers: UA, signal: AbortSignal.timeout(15000) })
    const data = await res.json()
    return data.tl
  } catch {
    return { id: 'Indonesian', en: 'English', ja: 'Japanese' }
  }
}

async function translate(query, lang) {
  if (!query) return ''
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&dt=t&tl=${lang}&q=${encodeURIComponent(query)}`
  let lastErr
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(15000) })
      if (res.status === 429 && attempt === 0) { await sleep(1500); continue }
      if (!res.ok) throw new Error(`Request failed with status code ${res.status}`)
      const data = await res.json()
      if (data) return [data[0].map((item) => item[0].trim()).join('\n'), data[2]]
      return ''
    } catch (err) {
      lastErr = err
      if (/429/.test(err.message) && attempt === 0) { await sleep(1500); continue }
      throw err
    }
  }
  throw lastErr
}

let handler = async (m, { usedPrefix, command, text, args }) => {
  const prefix = usedPrefix || '.'
  const cmd = command || 'tran'
  let lang, textToTranslate
  try {
    if (m.quoted && (m.quoted.text || m.quoted.caption)) {
      lang = args[0] || 'id'
      textToTranslate = m.quoted.text || m.quoted.caption || ''
      if (!textToTranslate) throw new Error('Pesan yang kamu balas tidak memiliki teks!')
    } else {
      if (!args || args.length < 2) {
        return m.reply(`*Format Salah!* ✨\n\n*Contoh:* \`${prefix + cmd} en halo\`\n*Atau:* Balas pesan dengan \`${prefix + cmd} en\``)
      }
      lang = args[0]
      textToTranslate = args.slice(1).join(' ')
    }
    const lister = await langList()
    const targetLang = String(lang).toLowerCase()
    if (!Object.keys(lister).includes(targetLang)) {
      return m.reply(`*Gomen!* Kode bahasa "${lang}" tidak ada.\n\n*Gunakan:* id, en, ja, ko, ar, zh, fr.\nContoh: \`${prefix + cmd} en apa kabar\``)
    }
    const res = await translate(textToTranslate.trim(), targetLang)
    if (!res || !res[0]) throw new Error('Gagal mendapatkan terjemahan dari Google.')
    const Detect = res[1] ? res[1].toUpperCase() : 'AUTO'
    const ToLang = targetLang.toUpperCase()
    const caption = `╭━━━━━━━〔 🌏 *𝐓𝐑𝐀𝐍𝐒𝐋𝐀𝐓𝐄* 🌏 〕━━━━━━━⬣\n┃\n┃ 📡 *𝐃𝐞𝐭𝐞𝐜𝐭𝐞𝐝:* ${Detect}\n┃ 🎯 *𝐓𝐚𝐫𝐠𝐞𝐭:* ${ToLang}\n┃\n┃ 📝 *𝐑𝐞𝐬𝐮𝐥𝐭:*\n┃ ${res[0].trim()}\n┃\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━⬣`
    await m.reply(caption)
  } catch (e) {
    console.error('[tran]', e.message)
    return m.reply(`*Gomen ne...* 😭\nError: \`${e.message}\``)
  }
}
handler.help = ['tran <lang> <teks>']
handler.tags = ['tools']
handler.command = /^(tran|ts)$/i

module.exports = handler
