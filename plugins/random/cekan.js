// Adaptasi dari xorizn-bot src/plugins/fun/cekan.js (ISC) — Stage 3 Batch B, 2026-11-29.
// Perubahan: kontrak xorizn -> handler wabot-aq; getTargets/userOf dari lib/utils diganti
// m.mentionedJid / m.quoted.sender / m.sender (pola plugins/random/hug.js).
// PENTING — DIPANGKAS: sumber punya 49 sifat (deskripsinya bilang 50), tapi 30 di antaranya
// sudah dipakai plugin asing richbot yang AKTIF (plugins-foreign/richbot/plugins/cek/,
// config name/alias + handler, dimuat compat loader; cek-engine.js ada). Yang dipasang di sini
// hanya 19 sifat yang MASIH BEBAS + cekprofil + daftarcek. 30 yang TIDAK dipasang:
// cekganteng, cekcantik, cekpintar, cekkaya, cekbucin, cekbaper, cekkepo, cekrajin, ceksabar,
// ceklucu, cekkeren, ceksetia, cekromantis, cekpelit, cekalay, cekcerewet, ceksombong, cekbijak,
// cekhoki, ceksial, cekngantuk, ceksultan, cekimut, cekwibu, cekpenakut, cekpemberani, cekjenius,
// cekgamer, cekdermawan, cekramah — tetap dilayani plugin richbot, jangan diduplikasi.
// PROFILE juga disesuaikan ke sifat yang terpasang saja.

// [kata kunci perintah, label, kata sifat, emoji]
// Alias pendek Fase 3 (per kata cmd) — dipakai regex command + pencocokan trait.
const TRAIT_ALIAS = {
  jomblo: 'cekj', galau: 'cekg', mager: 'ck', pemalu: 'cekp', ceria: 'cekc',
  polos: 'ckp', boros: 'cekb', gaul: 'ckg', kutubuku: 'cekk', panik: 'ckpn',
  ceroboh: 'ckc', disiplin: 'ckd', kreatif: 'ckk', santuy: 'ceks', receh: 'cekr',
  kalem: 'ckkl', garang: 'ckgr', ambis: 'ckm', cuek: 'ckck'
}
const TRAITS = [
  ['jomblo', 'Kejombloan', 'jomblo', '💔'], ['galau', 'Kegalauan', 'galau', '😢'],
  ['mager', 'Kemageran', 'mager', '🛋️'], ['pemalu', 'Kepemaluan', 'pemalu', '🙈'],
  ['ceria', 'Keceriaan', 'ceria', '😄'], ['polos', 'Kepolosan', 'polos', '😇'],
  ['boros', 'Keborosan', 'boros', '💸'], ['gaul', 'Kegaulan', 'gaul', '🕺'],
  ['kutubuku', 'Kekutubukuan', 'kutu buku', '📚'], ['panik', 'Kepanikan', 'panik', '😰'],
  ['ceroboh', 'Keceroboan', 'ceroboh', '🤦'], ['disiplin', 'Kedisiplinan', 'disiplin', '⏰'],
  ['kreatif', 'Kekreatifan', 'kreatif', '🎨'], ['santuy', 'Kesantuyan', 'santuy', '😌'],
  ['receh', 'Kerecehan', 'receh', '🪙'], ['kalem', 'Kekalemam', 'kalem', '🍃'],
  ['garang', 'Kegarangan', 'garang', '🐯'], ['ambis', 'Keambisan', 'ambis', '🎯'],
  ['cuek', 'Kecuekan', 'cuek', '😐']
].map(([key, label, adj, emoji]) => ({ key, cmd: `cek${key}`, alias: TRAIT_ALIAS[key], label, adj, emoji }))

const TIERS = [
  [20, ['Hampir nol besar, {adj}-nya belum kelihatan 😅', 'Belum ada tanda-tanda {adj}, tapi tenang, masih ada hari esok.']],
  [40, ['Level {adj}-nya masih pemula, terus semangat!', 'Ada sedikit {adj}-nya, tipis tapi nyata.']],
  [60, ['Lumayan {adj}, ya standar manusia normal lah.', 'Tingkat {adj}-nya pas-pasan, nggak kurang nggak lebih.']],
  [80, ['Wah, {adj}-nya di atas rata-rata!', 'Cukup {adj}, banyak yang diam-diam iri nih.']],
  [100, ['Legenda {adj}! Levelnya sudah dewa 👑', 'Sulit dipercaya, {adj}-nya maksimal!']]
]

// FNV-1a 32-bit: hasil sama untuk orang + perintah + tanggal (WIB) yang sama
function hash(s) {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h
}
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())
const bar = (p) => '▰'.repeat(Math.round(p / 10)) + '▱'.repeat(10 - Math.round(p / 10))
const score = (key, trait, day = today()) => hash(`${trait}|${key}|${day}`) % 101

function comment(t, p, key) {
  const tier = TIERS.find(([max]) => p <= max)[1]
  return tier[hash(`${t.key}!${key}`) % tier.length].replace(/\{adj\}/g, t.adj)
}

const PROFILE = ['mager', 'ceria', 'polos', 'gaul', 'kreatif', 'santuy', 'kalem', 'garang', 'ambis', 'cuek']

let handler = async (m, { conn, args, command, usedPrefix }) => {
  const target = (m.mentionedJid && m.mentionedJid[0]) || (m.quoted && m.quoted.sender) || null
  const nameArg = !target && args.length ? args.join(' ').slice(0, 40) : ''
  const who = target || m.sender
  const key = nameArg ? nameArg.toLowerCase() : who
  const label = nameArg ? `*${nameArg}*` : `@${who.split('@')[0]}`
  const mentions = nameArg ? [] : [who]
  const send = (text) => conn.sendMessage(m.chat, { text, mentions }, { quoted: m })

  if (command === 'daftarcek' || command === 'dak') {
    const rows = TRAITS.map((t) => `${t.emoji} ${usedPrefix}${t.cmd}`)
    return m.reply(['> ―――《 ❝ DAFTAR CEK-CEKAN ❞ 》―――', '', `> [ 🎲 *${TRAITS.length} JENIS* ]`, ...rows.map((r) => `> ➥ ${r}`), '', '> ──────────────────────', `> 💡 Pakai: ${usedPrefix}cekjomblo  /  ${usedPrefix}cekjomblo @user  /  ${usedPrefix}cekprofil`].join('\n'))
  }

  if (command === 'cekprofil' || command === 'ckpr') {
    const rows = PROFILE.map((k) => TRAITS.find((t) => t.key === k)).map((t) => ({ t, p: score(key, t.key) }))
    const top = [...rows].sort((a, b) => b.p - a.p)[0]
    return send(
      [
        '> ―――《 ❝ CEK PROFIL ❞ 》―――',
        `> 👤 ${label}`,
        '',
        '> [ 📊 *HASIL HARI INI* ]',
        ...rows.map(({ t, p }) => `> ➥ ${t.emoji} ${t.key.padEnd(8)} ${bar(p)} ${p}%`),
        '',
        '> ──────────────────────',
        `> 🏆 Paling menonjol : ${top.t.emoji} ${top.t.adj} (${top.p}%)`,
        `> 🎲 Hanya hiburan. Hasil berubah tiap hari. Coba ${usedPrefix}cek<sifat> lain!`
      ].join('\n')
    )
  }

  const t = TRAITS.find((x) => x.cmd === command || x.alias === command)
  const p = score(key, t.key)
  await send(
    [
      `> ―――《 ❝ CEK ${t.key.toUpperCase()} ❞ 》―――`,
      `> 👤 ${label}`,
      '',
      `> ${t.emoji} ${t.label} : ${bar(p)} *${p}%*`,
      `> 💬 ${comment(t, p, key)}`,
      '',
      '> ──────────────────────',
      '> 🎲 Hanya hiburan. Hasil berubah tiap hari.'
    ].join('\n')
  )
}
handler.help = ['cek<sifat> [@user]', 'cekprofil', 'daftarcek']
handler.tags = ['fun']
handler.command = new RegExp('^(' + [...TRAITS.flatMap((t) => [t.cmd, t.alias]), 'cekprofil', 'daftarcek', 'ckpr', 'dak'].join('|') + ')$', 'i')

module.exports = handler
