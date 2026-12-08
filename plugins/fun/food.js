// Migrated from plugins-foreign/rara-rewrite/rara-otherFun-food.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherFun-food.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherFun-food.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: foodfact (fakta makanan via TheMealDB, tanpa key),
// foodtrivia (kuis trivia makanan, bank soal ditulis ulang).
const MEM = {}
function store() {
  try {
    const db = global.db
    if (db?.data) {
      db.data.raraOtherFun = db.data.raraOtherFun || {}
      db.data.raraOtherFun.food = db.data.raraOtherFun.food || {}
      return db.data.raraOtherFun.food
    }
  } catch {}
  MEM.food = MEM.food || {}
  return MEM.food
}
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function fetchJson(url, { timeoutMs = 15000, retries = 1 } = {}) {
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
const TRIVIA = [
  { q: 'Buah apa yang paling banyak mengandung kalium (potassium)?', opts: ['A. Apel', 'B. Pisang', 'C. Jeruk', 'D. Mangga'], ans: 'b', expl: 'Pisang terkenal sebagai sumber kalium yang baik.' },
  { q: 'Sushi berasal dari negara mana?', opts: ['A. Korea', 'B. Tiongkok', 'C. Jepang', 'D. Thailand'], ans: 'c', expl: 'Sushi adalah makanan tradisional Jepang.' },
  { q: 'Bahan utama guacamole adalah?', opts: ['A. Tomat', 'B. Alpukat', 'C. Cabai', 'D. Jagung'], ans: 'b', expl: 'Guacamole dibuat dari alpukat yang dihaluskan.' },
  { q: 'Rempah termahal di dunia adalah?', opts: ['A. Kayu manis', 'B. Vanili', 'C. Saffron', 'D. Kapulaga'], ans: 'c', expl: 'Saffron dipetik manual dari bunga crocus — harganya bisa jutaan per kilogram.' },
  { q: 'Nasi goreng berasal dari negara mana?', opts: ['A. Indonesia', 'B. Malaysia', 'C. Vietnam', 'D. Filipina'], ans: 'a', expl: 'Nasi goreng adalah ikon kuliner Indonesia.' },
  { q: 'Sayuran apa yang membuat mata berair saat dipotong?', opts: ['A. Wortel', 'B. Bawang merah', 'C. Kentang', 'D. Bayam'], ans: 'b', expl: 'Bawang melepaskan gas yang mengiritasi mata.' },
  { q: 'Minuman tradisional Jepang dari beras fermentasi adalah?', opts: ['A. Soju', 'B. Sake', 'C. Teh hijau', 'D. Bir'], ans: 'b', expl: 'Sake dibuat dari beras yang difermentasi.' },
  { q: 'Cokelat berasal dari biji tanaman apa?', opts: ['A. Kopi', 'B. Kakao', 'C. Vanili', 'D. Teh'], ans: 'b', expl: 'Cokelat dibuat dari biji kakao.' }
]

const COMMANDS = ['foodfact', 'foodtrivia']
const config = { name: 'foodfact', alias: ['foodtrivia', 'foo', 'fd'], category: 'food', description: 'Fakta makanan & trivia kuliner', usage: 'foodfact [nama makanan] · foodtrivia' }

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'fd': 'foodtrivia', 'foo': 'foodfact' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const cmd = String(ctx.command || '').toLowerCase()
  const text = String(ctx.text || '').trim()
  const st = store()

  if (cmd === 'foodfact') {
    try {
      const url = text
        ? 'https://www.themealdb.com/api/json/v1/1/search.php?s=' + encodeURIComponent(text)
        : 'https://www.themealdb.com/api/json/v1/1/random.php'
      const j = await fetchJson(url)
      const meal = j?.meals?.[0]
      if (!meal) { await m.reply(`🍽️ *FOOD FACT*\n\nTidak ditemukan makanan "${text}". Coba kata lain, atau ketik ${p}foodfact tanpa argumen untuk makanan acak.`); return }
      const ingredients = []
      for (let i = 1; i <= 20; i++) {
        const ing = meal['strIngredient' + i]
        const ms = meal['strMeasure' + i]
        if (ing && ing.trim()) ingredients.push(`${ing.trim()}${ms?.trim() ? ` (${ms.trim()})` : ''}`)
      }
      const instr = String(meal.strInstructions || '').replace(/\s+/g, ' ').slice(0, 800)
      await m.reply(`🍽️ *FOOD FACT — ${meal.strMeal}*\n\nKategori: ${meal.strCategory || '-'} · Asal: ${meal.strArea || '-'}\n\n*Bahan:*\n${ingredients.slice(0, 12).map((x) => '• ' + x).join('\n')}\n\n*Cara singkat:*\n${instr || 'Tidak ada instruksi.'}\n\n🔗 ${meal.strSource || meal.strYoutube || ''}`)
    } catch (e) { await m.reply(`❌ Gagal mengambil fakta makanan: ${e?.message || e}`) }
    return
  }

  if (cmd === 'foodtrivia') {
    const key = 'trivia:' + m.chat
    const low = text.toLowerCase()
    if (/^[a-d]$/.test(low) && st[key]) {
      const cur = st[key]
      delete st[key]
      const ok = low === cur.ans
      const letters = ['a', 'b', 'c', 'd']
      await m.reply(ok
        ? `✅ *BENAR!* ${cur.expl}\n\nKetik ${p}foodtrivia untuk soal berikutnya.`
        : `❌ Belum tepat. Jawaban benar: *${cur.ans.toUpperCase()}. ${cur.opts[letters.indexOf(cur.ans)].slice(3)}*\n\n${cur.expl}\n\nKetik ${p}foodtrivia untuk soal berikutnya.`)
      return
    }
    const q = pick(TRIVIA)
    st[key] = q
    await m.reply(`🍜 *FOOD TRIVIA*\n\n${q.q}\n\n${q.opts.join('\n')}\n\n_Jawab dengan ${p}foodtrivia <a/b/c/d>._`)
    return
  }

  await m.reply(`🍽️ *FOOD*\n\n${p}foodfact [nama makanan] — fakta & resep (TheMealDB)\n${p}foodtrivia — kuis trivia makanan`)
}

handler.command = [...COMMANDS, "fd", "foo"]
handler.help = ['foodfact [nama makanan]', 'foodtrivia']
handler.tags = ['food']

module.exports = handler