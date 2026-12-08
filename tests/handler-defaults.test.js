// tests/handler-defaults.test.js
// Item 4 + 6 review: skema default user/chat/setting di lib/defaults.js harus
// IDENTIK dengan logika lama handler.js (sebelum refactor), dan chat baru
// harus punya delete=false (anti-delete opt-in).
//
// Referensi di bawah ini adalah salinan verbatim logika lama handler.js
// (blok if/else user, chat, setting). Bila lib/defaults.js menyimpang satu
// field saja, tes ini gagal.
const test = require('node:test')
const assert = require('node:assert/strict')
const {
  ensureUser, ensureChat, ensureSetting,
  createUser, createChat, createSetting,
} = require('../lib/defaults')

const isNumberRef = x => typeof x === 'number' && !isNaN(x)

// --- Referensi: logika LAMA handler.js (user) ---
function originalUser(existing, getName) {
  let user = existing
  if (typeof user !== 'object' || user === null || !user) {
    // cabang else handler.js: objek literal penuh (user baru)
    return {
      exp: 0, limit: 10, lastclaim: 0, registered: false,
      name: getName(), age: -1, regTime: -1,
      afk: -1, afkReason: '', banned: false, pc: 0, level: 0,
      role: 'Beginner', autolevelup: false, money: 0, healt: 100,
      potion: 0, diamond: 0, common: 0, uncommon: 0, mythic: 0,
      legendary: 0, pet: 0, sampah: 0, armor: 0, kucing: 0, kuda: 0,
      rubah: 0, anakkucing: 0, anakkuda: 0, anakrubah: 0,
      makananpet: 0, kucinglastclaim: 0, kudalastclaim: 0,
      rubahlastclaim: 0, lastadventure: 0, lastweekly: 0,
      lastmonthly: 0, warn: 0,
    }
  }
  user = { ...user }
  if (!isNumberRef(user.exp)) user.exp = 0
  if (!isNumberRef(user.limit)) user.limit = 10
  if (!isNumberRef(user.lastclaim)) user.lastclaim = 0
  if (!('registered' in user)) user.registered = false
  if (!user.registered) {
    if (!('name' in user)) user.name = getName()
    if (!isNumberRef(user.age)) user.age = -1
    if (!isNumberRef(user.regTime)) user.regTime = -1
  }
  if (!isNumberRef(user.afk)) user.afk = -1
  if (!('afkReason' in user)) user.afkReason = ''
  if (!('banned' in user)) user.banned = false
  if (!isNumberRef(user.pc)) user.pc = 0
  if (!isNumberRef(user.level)) user.level = 0
  if (!user.role) user.role = 'Beginner'
  if (!('autolevelup' in user)) user.autolevelup = false
  if (!isNumberRef(user.money)) user.money = 0
  if (!isNumberRef(user.healt)) user.healt = 100
  if (!isNumberRef(user.potion)) user.potion = 0
  if (!isNumberRef(user.diamond)) user.diamond = 0
  if (!isNumberRef(user.common)) user.common = 0
  if (!isNumberRef(user.uncommon)) user.uncommon = 0
  if (!isNumberRef(user.mythic)) user.mythic = 0
  if (!isNumberRef(user.legendary)) user.legendary = 0
  if (!isNumberRef(user.pet)) user.pet = 0
  if (!isNumberRef(user.sampah)) user.sampah = 0
  if (!isNumberRef(user.armor)) user.armor = 0
  if (!isNumberRef(user.kucing)) user.kucing = 0
  if (!isNumberRef(user.kuda)) user.kuda = 0
  if (!isNumberRef(user.rubah)) user.rubah = 0
  if (!isNumberRef(user.anakkucing)) user.anakkucing = 0
  if (!isNumberRef(user.anakkuda)) user.anakkuda = 0
  if (!isNumberRef(user.anakrubah)) user.anakrubah = 0
  if (!isNumberRef(user.makananpet)) user.makananpet = 0
  if (!isNumberRef(user.kucinglastclaim)) user.kucinglastclaim = 0
  if (!isNumberRef(user.kudalastclaim)) user.kudalastclaim = 0
  if (!isNumberRef(user.rubahlastclaim)) user.rubahlastclaim = 0
  if (!isNumberRef(user.lastadventure)) user.lastadventure = 0
  if (!isNumberRef(user.lastweekly)) user.lastweekly = 0
  if (!isNumberRef(user.lastmonthly)) user.lastmonthly = 0
  if (!isNumberRef(user.warn)) user.warn = 0
  return user
}

// --- Referensi: logika LAMA handler.js (chat) — kecuali delete (item 4) ---
function originalChat(existing) {
  let chat = existing
  if (typeof chat !== 'object' || chat === null || !chat) {
    return {
      isBanned: false, welcome: false, detect: false,
      sWelcome: '', sBye: '', sPromote: '', sDemote: '',
      delete: false, // item 4: dulu true, kini false (satu-satunya perubahan)
      antiLink: false, antiSticker: false, getmsg: false,
      simi: false, viewonce: false,
    }
  }
  chat = { ...chat }
  if (!('isBanned' in chat)) chat.isBanned = false
  if (!('welcome' in chat)) chat.welcome = false
  if (!('detect' in chat)) chat.detect = false
  if (!('sWelcome' in chat)) chat.sWelcome = ''
  if (!('sBye' in chat)) chat.sBye = ''
  if (!('sPromote' in chat)) chat.sPromote = ''
  if (!('sDemote' in chat)) chat.sDemote = ''
  if (!('delete' in chat)) chat.delete = false // item 4
  if (!('antiLink' in chat)) chat.antiLink = false
  if (!('antiSticker' in chat)) chat.antiSticker = false
  if (!('getmsg' in chat)) chat.getmsg = false
  if (!('simi' in chat)) chat.simi = false
  if (!('viewonce' in chat)) chat.viewonce = false
  return chat
}

// --- Referensi: logika LAMA handler.js (setting) ---
function originalSetting(existing) {
  let setting = existing
  if (typeof setting !== 'object' || setting === null) setting = {}
  else setting = { ...setting }
  if (!('anticall' in setting)) setting.anticall = false
  if (!('autoread' in setting)) setting.autoread = false
  if (!('nyimak' in setting)) setting.nyimak = false
  if (!('restrict' in setting)) setting.restrict = false
  if (!('self' in setting)) setting.self = false
  if (!('pconly' in setting)) setting.pconly = false
  if (!('gconly' in setting)) setting.gconly = false
  if (!('jadibot' in setting)) setting.jadibot = false
  return setting
}

const getName = () => 'Nama Tes'

test('user baru: ensureUser identik dengan literal lama', () => {
  assert.deepEqual(ensureUser(undefined, getName), originalUser(undefined, getName))
  assert.deepEqual(ensureUser(null, getName), originalUser(null, getName))
  assert.deepEqual(ensureUser({}, getName), originalUser({}, getName))
  assert.deepEqual(createUser(getName), originalUser(undefined, getName))
})

test('user lama (sebagian field): ensureUser identik dengan logika lama', () => {
  const cases = [
    { exp: 5, limit: 3 }, // sebagian angka terisi
    { exp: 'rusak', limit: NaN, healt: 'x', role: '' }, // tipe salah / falsy
    { registered: false, name: 'Sudah Ada' }, // belum terdaftar, nama sudah ada
    { registered: true, exp: 99, money: 50 }, // terdaftar: name/age/regTime TIDAK diisi
    { registered: true }, // terdaftar, semua field lain kosong
    { banned: true, level: 7, role: 'Elite', autolevelup: true, warn: 2 }, // boolean + angka terisi
    { afk: 123, afkReason: 'tidur', pc: 4 }, // afk terisi
  ]
  for (const c of cases) {
    assert.deepEqual(ensureUser({ ...c }, getName), originalUser({ ...c }, getName), JSON.stringify(c))
  }
})

test('user terdaftar: getName TIDAK dipanggil (malas)', () => {
  let calls = 0
  ensureUser({ registered: true, exp: 1 }, () => { calls++; return 'X' })
  assert.equal(calls, 0)
})

test('user baru: getName dipanggil tepat sekali', () => {
  let calls = 0
  ensureUser(undefined, () => { calls++; return 'X' })
  assert.equal(calls, 1)
})

test('user belum terdaftar tapi nama sudah ada: getName TIDAK dipanggil', () => {
  let calls = 0
  ensureUser({ registered: false, name: 'Ada' }, () => { calls++; return 'X' })
  assert.equal(calls, 0)
})

test('chat baru: delete=false (item 4, anti-delete opt-in)', () => {
  assert.equal(createChat().delete, false)
  assert.equal(ensureChat({}).delete, false)
  assert.equal(ensureChat(undefined).delete, false)
  assert.deepEqual(createChat(), originalChat(undefined))
  assert.deepEqual(ensureChat({}), originalChat({}))
})

test('chat lama: field yang sudah disetel TIDAK ditimpa (termasuk delete=true)', () => {
  // Chat yang sudah mengaktifkan anti-delete tetap true (opt-in dipertahankan).
  const c = ensureChat({ delete: true, welcome: true, sWelcome: 'halo' })
  assert.equal(c.delete, true)
  assert.equal(c.welcome, true)
  assert.equal(c.sWelcome, 'halo')
  assert.deepEqual(c, originalChat({ delete: true, welcome: true, sWelcome: 'halo' }))
})

test('chat lama (sebagian field): ensureChat identik dengan logika lama', () => {
  const cases = [
    { isBanned: true },
    { antiLink: true, simi: true },
    { delete: false },
    { sBye: 'dadah', viewonce: true },
  ]
  for (const c of cases) {
    assert.deepEqual(ensureChat({ ...c }), originalChat({ ...c }), JSON.stringify(c))
  }
})

test('setting baru: semua false', () => {
  assert.deepEqual(createSetting(), {
    anticall: false, autoread: false, nyimak: false, restrict: false,
    self: false, pconly: false, gconly: false, jadibot: false,
  })
  assert.deepEqual(createSetting(), originalSetting(undefined))
  assert.deepEqual(ensureSetting(null), originalSetting(null))
})

test('setting lama (sebagian field): ensureSetting identik dengan logika lama', () => {
  const cases = [
    { autoread: true },
    { self: true, pconly: true, restrict: true },
    { jadibot: true, nyimak: true },
  ]
  for (const c of cases) {
    assert.deepEqual(ensureSetting({ ...c }), originalSetting({ ...c }), JSON.stringify(c))
  }
})

test('ensure* tidak mengubah objek input bila semua field sudah benar', () => {
  const full = createUser(getName)
  const snapshot = { ...full }
  ensureUser(full, getName)
  assert.deepEqual(full, snapshot)
})
