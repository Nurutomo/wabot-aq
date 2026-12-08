// Migrated from plugins-foreign/rara-rewrite/rara-otherFun-quran.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherFun-quran.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherFun-quran.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: quranv2/quranv4 (surat & ayat via equran.id), quranv3
// (surat & audio via alquran.cloud), dailyayat (ayat harian), audioquran
// (audio murottal via mp3quran.net API v3). Semua API publik tanpa key dan
// sudah dicek live dari VPS 2026-11-29.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function fetchJson(url, { timeoutMs = 20000, retries = 1 } = {}) {
  let last = null
  for (let a = 0; a <= retries; a++) {
    try {
      const c = new AbortController()
      const t = setTimeout(() => c.abort(), timeoutMs)
      const res = await fetch(url, { signal: c.signal, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; wabot/1.0)' } })
      clearTimeout(t)
      if (res.status === 429 || res.status === 402) { last = new Error('RATE_LIMIT'); await sleep(1500 * (a + 1)); continue }
      if (!res.ok) throw new Error('HTTP ' + res.status)
      return await res.json()
    } catch (e) { last = e; await sleep(500 * (a + 1)) }
  }
  throw last || new Error('fetch gagal')
}
async function findSuratEquran(q) {
  const list = await fetchJson('https://equran.id/api/v2/surat')
  const arr = list?.data || []
  return arr.find((s) => String(s.nomor) === String(q).trim() || s.namaLatin.toLowerCase() === String(q).trim().toLowerCase() || s.namaLatin.toLowerCase().includes(String(q).trim().toLowerCase()))
}

const COMMANDS = ['quranv2', 'quranv4', 'quranv3', 'dailyayat', 'audio', 'audioquran']
const config = { name: 'quranv2', alias: [...COMMANDS.slice(1), 'qur', 'qura', 'qrn', 'dlyy', 'audi'], category: 'islami', description: 'Al-Quran: surat, ayat harian & audio murottal', usage: 'quranv2 <surat> [ayat] · quranv3 <surat> · dailyayat · audioquran <surat> [qari]' }

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'audi': 'audioquran', 'dlyy': 'dailyayat', 'qrn': 'quranv3', 'qur': 'quranv2', 'qura': 'quranv4' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const cmd = String(ctx.command || '').toLowerCase()
  const text = String(ctx.text || '').trim()
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn

  if (cmd === 'quranv2' || cmd === 'quranv4') {
    const parts = text.split(/\s+/)
    const q = parts[0] || ''
    const ayatNo = parseInt(parts[1] || '', 10)
    if (!q) {
      await m.reply(`📖 *QURAN*\n\nCara: ${p}${cmd} <nama surat / nomor> [nomor ayat]\nContoh: ${p}${cmd} Al-Fatihah\nContoh: ${p}${cmd} 2 255\n\n_Sumber: equran.id._`)
      return
    }
    try {
      const found = await findSuratEquran(q)
      if (!found) { await m.reply(`❌ Surat "${q}" tidak ditemukan.`); return }
      const det = await fetchJson(`https://equran.id/api/v2/surat/${found.nomor}`)
      const d = det?.data
      let ayat = d?.ayat || []
      if (!isNaN(ayatNo)) ayat = ayat.filter((a) => a.nomorAyat === ayatNo)
      else ayat = ayat.slice(0, 5)
      if (!ayat.length) { await m.reply(`❌ Ayat ${ayatNo} tidak ada di ${d.namaLatin} (${d.jumlahAyat} ayat).`); return }
      await m.reply(`📖 *${d.namaLatin} (${d.nama})* — ${d.jumlahAyat} ayat · ${d.tempatTurun} · ${d.arti}\n\n${ayat.map((a) => `${a.nomorAyat}. ${a.teksArab}\n${a.teksLatin}\n"${a.teksIndonesia}"`).join('\n\n')}${isNaN(ayatNo) && d.jumlahAyat > 5 ? `\n\n_Menampilkan 5 ayat pertama. Minta ayat tertentu: ${p}${cmd} ${d.namaLatin} <nomor>_` : ''}\n\n_Sumber: equran.id._`)
    } catch (e) { await m.reply(`❌ Gagal mengambil surat: ${e?.message || e}`) }
    return
  }

  if (cmd === 'quranv3') {
    if (!text) {
      await m.reply(`📖 *QURAN V3*\n\nCara: ${p}quranv3 <nama surat / nomor>\nContoh: ${p}quranv3 36\n\n_Sumber: api.alquran.cloud._`)
      return
    }
    try {
      const j = await fetchJson('https://api.alquran.cloud/v1/surah/' + encodeURIComponent(text) + '/id.indonesian')
      const d = j?.data
      if (!d) throw new Error('Surat tidak ditemukan')
      const ayahs = (d.ayahs || []).slice(0, 3)
      const audio = ayahs[0] ? `https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/${d.number}.mp3` : ''
      await m.reply(`📖 *${d.englishName} (${d.name})* — ${d.numberOfAyahs} ayat · ${d.revelationType}\n\n${ayahs.map((a) => `${a.numberInSurah}. ${a.text}\n"${(a.translation || '').slice(0, 400)}"`).join('\n\n')}\n\n🔊 Audio surat penuh (Qari Mishary Alafasy):\n${audio}\n\n_Menampilkan 3 ayat pertama. Sumber: api.alquran.cloud._`)
    } catch (e) { await m.reply(`❌ Gagal mengambil surat: ${e?.message || e}`) }
    return
  }

  if (cmd === 'dailyayat') {
    try {
      const now = new Date(Date.now() + 7 * 3600 * 1000)
      const dayOfYear = Math.floor((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - Date.UTC(now.getUTCFullYear(), 0, 0)) / 86400000)
      const ayahNum = ((dayOfYear * 37) % 6236) + 1
      const j = await fetchJson(`https://api.alquran.cloud/v1/ayah/${ayahNum}/id.indonesian`)
      const d = j?.data
      if (!d) throw new Error('Ayat tidak ditemukan')
      const tgl = `${String(now.getUTCDate()).padStart(2, '0')}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${now.getUTCFullYear()}`
      await m.reply(`📖 *DAILY AYAT — ${tgl}*\n\n${d.text}\n\n"${d.translation || d.edition?.name || ''}"\n\n— ${d.surah?.englishName || ''} (${d.surah?.number}:${d.numberInSurah})\n\n_Sumber: api.alquran.cloud._`)
    } catch (e) { await m.reply(`❌ Gagal mengambil ayat harian: ${e?.message || e}`) }
    return
  }

  if (cmd === 'audio' || cmd === 'audioquran') {
    const parts = text.split(/\s+/)
    const suratQ = parts[0] || ''
    if (lowList(text)) {
      try {
        const j = await fetchJson('https://www.mp3quran.net/api/v3/reciters?language=ar')
        const rec = (j?.reciters || []).slice(0, 12)
        if (!rec.length) throw new Error('Daftar qari kosong')
        await m.reply(`🔊 *AUDIO QURAN — DAFTAR QARI*\n\n${rec.map((r) => `• ${r.id}. ${r.name}`).join('\n')}\n\nCara: ${p}audioquran <nomor surat> [id qari]\nContoh: ${p}audioquran 1 7\nContoh: ${p}audioquran 36\n\n_Sumber: mp3quran.net._`)
      } catch (e) { await m.reply(`❌ Gagal mengambil daftar qari: ${e?.message || e}`) }
      return
    }
    if (!suratQ) {
      await m.reply(`🔊 *AUDIO QURAN*\n\nCara: ${p}audioquran <nomor surat / nama> [id qari]\nContoh: ${p}audioquran 1\nContoh: ${p}audioquran 36 7\nLihat qari: ${p}audioquran list\n\n_Sumber: mp3quran.net._`)
      return
    }
    try {
      const found = await findSuratEquran(suratQ)
      const nomor = found ? found.nomor : parseInt(suratQ, 10)
      if (!nomor || nomor < 1 || nomor > 114) { await m.reply(`❌ Surat "${suratQ}" tidak ditemukan (1-114).`); return }
      const qariId = parseInt(parts[1] || '', 10) || 1
      const j = await fetchJson('https://www.mp3quran.net/api/v3/reciters?language=ar')
      const all = j?.reciters || []
      let rec = all.find((r) => r.id === qariId) || all[0]
      if (!rec) throw new Error('Qari tidak ditemukan')
      // Cari moshaf qari ini yang memuat surat; tiap qari bisa punya beberapa
      // moshaf (sebagian hanya berisi surat pilihan).
      const hasSurah = (moshaf) => {
        const list = String(moshaf.surah_list || '')
        return list.split(',').map((s) => s.trim()).some((s) => {
          const range = s.match(/^(\d+)-(\d+)$/)
          if (range) return nomor >= +range[1] && nomor <= +range[2]
          return parseInt(s, 10) === nomor
        })
      }
      let moshaf = (rec.moshaf || []).find(hasSurah)
      if (!moshaf) {
        // Fallback: qari pertama yang punya rekaman surat ini.
        const alt = all.find((r) => (r.moshaf || []).some(hasSurah))
        if (!alt) throw new Error(`Tidak ada qari yang memiliki rekaman surat ${nomor}`)
        rec = alt
        moshaf = (rec.moshaf || []).find(hasSurah)
      }
      const server = moshaf.server
      const audioUrl = `${server}${String(nomor).padStart(3, '0')}.mp3`
      const head = await fetch(audioUrl, { method: 'HEAD' })
      if (!head.ok) throw new Error('File audio tidak ditemukan (HTTP ' + head.status + ')')
      const size = head.headers.get('content-length')
      await sock.sendMessage(m.chat, { audio: { url: audioUrl }, mimetype: 'audio/mpeg', ptt: false, fileName: `surat-${nomor}.mp3` })
      await m.reply(`🔊 *AUDIO QURAN*\n\nSurat: ${found ? found.namaLatin : nomor} · Qari: ${rec.name}\nUkuran: ${size ? (parseInt(size, 10) / 1048576).toFixed(1) + ' MB' : 'tidak diketahui'}\n\n_Sumber: mp3quran.net._`)
    } catch (e) { await m.reply(`❌ Gagal mengambil audio: ${e?.message || e}`) }
    return
  }

  await m.reply(`📖 *QURAN*\n\n${p}quranv2 <surat> [ayat] — surat & ayat (equran.id)\n${p}quranv3 <surat> — surat + audio (alquran.cloud)\n${p}dailyayat — ayat harian\n${p}audioquran <surat> [qari] — audio murottal (mp3quran.net)`)
}

function lowList(t) {
  const l = String(t || '').trim().toLowerCase()
  return l === 'list' || l === 'qari' || l === 'daftar'
}

handler.command = [...COMMANDS, "audi", "dlyy", "qrn", "qur", "qura"]
handler.help = ['quranv2 <surat> [ayat]', 'quranv3 <surat>', 'dailyayat', 'audioquran <surat> [qari]']
handler.tags = ['islami']

module.exports = handler