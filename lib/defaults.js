// lib/defaults.js
// Satu sumber kebenaran untuk skema default user/chat/setting.
// Dipakai handler.js untuk mengisi field yang hilang pada data lama maupun baru.
// Nilai default, jenis pemeriksaan, dan URUTAN field di sini HARUS sama dengan
// yang dulu tertulis tiga kali di handler.js — bila ada field baru, tambahkan
// di sini saja, jangan duplikasi di handler.js.
//
// Tiap entri spec: [namaField, nilaiDefault, jenisCek]
// jenisCek:
//   'number'              — isi default bila nilai sekarang bukan angka
//   'present'             — isi default bila field belum ada di objek
//   'falsy'               — isi default bila nilai sekarang falsy
//   'unregistered-number' — seperti 'number', tapi hanya bila !obj.registered
//   'unregistered-name'   — seperti 'present', tapi hanya bila !obj.registered;
//                           nilainya dari getName() (dipanggil malas, hanya
//                           bila benar-benar dibutuhkan)
//
// Item 4 review: `chat.delete` default = false (anti-delete opt-in, dulu true).

const isNumber = x => typeof x === 'number' && !isNaN(x)

const USER_DEFAULTS = [
  ['exp', 0, 'number'],
  ['limit', 10, 'number'],
  ['lastclaim', 0, 'number'],
  ['registered', false, 'present'],
  ['name', null, 'unregistered-name'],
  ['age', -1, 'unregistered-number'],
  ['regTime', -1, 'unregistered-number'],
  ['afk', -1, 'number'],
  ['afkReason', '', 'present'],
  ['banned', false, 'present'],
  ['pc', 0, 'number'],
  ['level', 0, 'number'],
  ['role', 'Beginner', 'falsy'],
  ['autolevelup', false, 'present'],
  ['money', 0, 'number'],
  ['healt', 100, 'number'],
  ['potion', 0, 'number'],
  ['diamond', 0, 'number'],
  ['common', 0, 'number'],
  ['uncommon', 0, 'number'],
  ['mythic', 0, 'number'],
  ['legendary', 0, 'number'],
  ['pet', 0, 'number'],
  ['sampah', 0, 'number'],
  ['armor', 0, 'number'],
  ['kucing', 0, 'number'],
  ['kuda', 0, 'number'],
  ['rubah', 0, 'number'],
  ['anakkucing', 0, 'number'],
  ['anakkuda', 0, 'number'],
  ['anakrubah', 0, 'number'],
  ['makananpet', 0, 'number'],
  ['kucinglastclaim', 0, 'number'],
  ['kudalastclaim', 0, 'number'],
  ['rubahlastclaim', 0, 'number'],
  ['lastadventure', 0, 'number'],
  ['lastweekly', 0, 'number'],
  ['lastmonthly', 0, 'number'],
  ['warn', 0, 'number'],
]

const CHAT_DEFAULTS = [
  ['isBanned', false, 'present'],
  ['welcome', false, 'present'],
  ['detect', false, 'present'],
  ['sWelcome', '', 'present'],
  ['sBye', '', 'present'],
  ['sPromote', '', 'present'],
  ['sDemote', '', 'present'],
  ['delete', false, 'present'],
  ['antiLink', false, 'present'],
  ['antiSticker', false, 'present'],
  ['getmsg', false, 'present'],
  ['simi', false, 'present'],
  ['viewonce', false, 'present'],
]

const SETTING_DEFAULTS = [
  ['anticall', false, 'present'],
  ['autoread', false, 'present'],
  ['nyimak', false, 'present'],
  ['restrict', false, 'present'],
  ['self', false, 'present'],
  ['pconly', false, 'present'],
  ['gconly', false, 'present'],
  ['jadibot', false, 'present'],
]

function applyDefaults(obj, spec, getName) {
  for (const [field, value, check] of spec) {
    if (check === 'number') {
      if (!isNumber(obj[field])) obj[field] = value
    } else if (check === 'present') {
      if (!(field in obj)) obj[field] = value
    } else if (check === 'falsy') {
      if (!obj[field]) obj[field] = value
    } else if (check === 'unregistered-number') {
      if (!obj.registered && !isNumber(obj[field])) obj[field] = value
    } else if (check === 'unregistered-name') {
      if (!obj.registered && !(field in obj)) obj[field] = typeof getName === 'function' ? getName() : ''
    }
  }
  return obj
}

// Isi default user. Bila `user` bukan objek (user baru), mulai dari {}.
// `getName` hanya dipanggil bila user belum terdaftar dan field name belum ada.
function ensureUser(user, getName) {
  if (typeof user !== 'object' || user === null) user = {}
  return applyDefaults(user, USER_DEFAULTS, getName)
}

// Isi default chat (termasuk delete=false, anti-delete opt-in).
function ensureChat(chat) {
  if (typeof chat !== 'object' || chat === null) chat = {}
  return applyDefaults(chat, CHAT_DEFAULTS)
}

// Isi default setting bot.
function ensureSetting(setting) {
  if (typeof setting !== 'object' || setting === null) setting = {}
  return applyDefaults(setting, SETTING_DEFAULTS)
}

// Objek default utuh (untuk tes + pemakaian lain): user/chat/setting baru.
function createUser(getName) { return ensureUser({}, getName) }
function createChat() { return ensureChat({}) }
function createSetting() { return ensureSetting({}) }

module.exports = {
  isNumber,
  USER_DEFAULTS,
  CHAT_DEFAULTS,
  SETTING_DEFAULTS,
  applyDefaults,
  ensureUser,
  ensureChat,
  ensureSetting,
  createUser,
  createChat,
  createSetting,
}
