// Migrated from plugins-foreign/rara-rewrite/rara-gameB-truthordarev2.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameB-truthordarev2.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameB-truthordarev2.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/game/truthordarev2.js — Truth or Dare: API truthordarebot (path baru /api/ tanpa v1 — path lama v1 404 saat dicek dari VPS), fallback daftar lokal berbahasa Indonesia (ditulis baru).

const LOCAL_TRUTH = [
  'Apa rahasia yang belum pernah kamu ceritakan ke siapapun?',
  'Siapa crush kamu sekarang?',
  'Apa hal paling memalukan yang pernah kamu lakukan?',
  'Kapan terakhir kali kamu bohong dan apa yang kamu bohongi?',
  'Apa ketakutan terbesar kamu?',
  'Apa makanan yang paling kamu benci?',
  'Pernahkah kamu pura-pura sakit supaya tidak masuk sekolah?',
  'Apa hal paling aneh yang pernah kamu lakukan sendirian?',
  'Siapa orang yang paling kamu kagumi dan kenapa?',
  'Apa kebiasaan burukmu yang paling sulit diubah?'
]
const LOCAL_DARE = [
  'Kirim voice note menyanyikan lagu favoritmu',
  'Telepon kontak acak dan bilang "aku kangen kamu"',
  'Bilang "aku suka kamu" ke crush kamu sekarang',
  'Kirim 3 fakta random tentang dirimu yang tidak ada yang tahu',
  'Chat nomor acak: "hai, kamu lagi apa?" dan screenshot balasannya',
  'Bilang ke 3 kontak: "maaf, aku salah chat" dan lihat reaksinya',
  'Ganti foto profilmu dengan foto konyol selama 1 jam',
  'Kirim stiker paling aneh yang kamu punya ke grup',
  'Tiru suara hewan favoritmu dalam voice note',
  'Ketik "aku cinta bot ini" di grup'
]
async function fetchTODAPI(type, rating) {
  const url = `https://api.truthordarebot.xyz/api/${type}?rating=${rating || 'pg'}`
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) })
  if (!res.ok) return null
  const data = await res.json()
  return data?.question || data?.translations?.id || data?.translations?.en || null
}
async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim().toLowerCase()
  const args = text ? text.split(/\s+/) : []
  const type = args[0] || ''
  const rating = args[1] || 'pg'
  try {
    if (!type || !['truth', 'dare'].includes(type)) {
      return m.reply(`🎲 *Truth or Dare v2*\n\n${p}truthordarev2 truth — pertanyaan jujur\n${p}truthordarev2 dare — tantangan\n${p}truthordarev2 truth pg — rating pg\n${p}truthordarev2 dare pg13 — rating pg13`)
    }
    let q = null
    try { q = await fetchTODAPI(type, rating) } catch {}
    if (!q) q = pick(type === 'truth' ? LOCAL_TRUTH : LOCAL_DARE)
    return m.reply(`${type === 'truth' ? '🤔 *TRUTH*' : '😈 *DARE*'}\n\n${q}`)
  } catch (e) { await m.reply('❌ Terjadi error: ' + String(e?.message || e).slice(0, 120)) }
}

const config = {
  name: 'truthordarev2',
  alias: ['tru'],
  category: 'rpg',
  description: 'truthordarev2 <truth|dare> [rating] — truth or dare',
  usage: 'truthordarev2 <truth|dare> [rating] — truth or dare',
  isOwner: false
}


handler.command = ["truthordarev2", "tru"]
handler.help = ['truthordarev2 <truth|dare> [rating] — truth or dare']
handler.tags = ['rpg']

module.exports = handler