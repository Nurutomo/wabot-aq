// Migrated from plugins-foreign/rara-rewrite/rara-gameB-narrator.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameB-narrator.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameB-narrator.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/rpg/narratorrpg.js — Satu baris narasi acak (kalimat narasi ditulis baru, bukan salinan).

const pick = (a) => a[Math.floor(Math.random() * a.length)]
const NARRATIONS = [
  'Langkahmu baru saja dimulai. Dunia menantimu.',
  'Angin membawa bisik dari hutan kabut — sesuatu sedang bergerak di sana.',
  'Di kejauhan, menara kastil tua tampak berkilau diterpa cahaya senja.',
  'Seorang pedagang keliling lewat sambil bersiul, keranjangnya penuh barang aneh.',
  'Langit mendung, tapi semangatmu tidak. Petualangan tidak menunggu.',
  'Kamu mendengar denting logam dari arah pandai besi. Seseorang sedang menempa.',
  'Jejak kaki di tanah basah mengarah ke kuil kuno. Siapa yang lewat sebelum kamu?',
  'Malam turun perlahan. Bintang-bintang mulai menyusun peta mereka sendiri.'
]
async function handler(m, ctx = {}) {
  try {
    return m.reply(`🎙️ *Narator Berbisik...*\n\n"${pick(NARRATIONS)}"`)
  } catch (e) { await m.reply('❌ Terjadi error: ' + String(e?.message || e).slice(0, 120)) }
}

const config = {
  name: 'narrator',
  alias: [, 'nar', 'narr'],
  category: 'rpg',
  description: 'narrator — narasi acak dunia RPG',
  usage: 'narrator — narasi acak dunia RPG',
  isOwner: false
}


handler.command = ["narrator", "narratorrpg", "nar", "narr"]
handler.help = ['narrator — narasi acak dunia RPG']
handler.tags = ['rpg']

module.exports = handler