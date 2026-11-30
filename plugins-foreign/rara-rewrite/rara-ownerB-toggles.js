// [Fase 7 Rewrite 2026-11-29] rara-ownerB-toggles.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (Rara-AI plugins/owner/*.js): kumpulan saklar &
// pengaturan owner yang disimpan di database; penegakan otomatisnya hidup
// di middleware/scheduler bot asal — di wabot file ini hanya mengelola
// pengaturannya (pola yang sama dipakai rewrite rara-toolsB-antispamdm):
// .automod addgc/delgc/setrule/addword/delword/on/off/action/rules/list —
//   aturan moderasi per grup (antilink, antispam, antibadword, antisticker,
//   antivoice; action warn/delete/kick).
// .convertoffer on/off — tawaran convert otomatis setelah media terkirim.
// .logmsg on/off — toggle log pesan grup di panel (private tidak pernah di-log).
// .menunav on/off/group on|off|reset/status — tombol navigasi menu.
// .procnotif on/off/status — notifikasi proses (react 🕒/🐣) untuk fitur media/tool.
// .public — ubah mode bot ke public (semua user bisa akses).
// .safemode on/off/status — mode darurat: aktifkan SEMUA proteksi grup
//   sekaligus + self mode (21 proteksi grup + anticall/antispam/antispamdm).
// .togglecpanelinfo dm/group/dmdangroup — tujuan kirim info akun panel.
// .togglejoinreq owner/admin/all on|off/status — notif join request.
// .setjadibot status/mode <all|premium|specific>/add/remove — akses jadibot.
// .sistemdaftar on/off/stats — wajib daftar sebelum pakai command + statistik.
// .onlythisgrup — kunci bot hanya aktif di grup ini (butuh bot admin grup
//   untuk ambil invite link; ketik lagi untuk unlock).
// Penyimpanan: memori proses + cermin global.db (settings & groups) bila
// tersedia. TIDAK menulis config.js, TIDAK mengubah daftar owner.
const MEM = globalThis.__raraOwnerB_mem || (globalThis.__raraOwnerB_mem = new Map())
function clone(v) { try { return v === undefined ? v : JSON.parse(JSON.stringify(v)) } catch { return v } }
function dbData() { try { return globalThis.db?.data || globalThis.global?.db?.data || null } catch { return null } }
function dbSettings() { try { const d = dbData(); return d && d.settings && typeof d.settings === 'object' ? d.settings : null } catch { return null } }
function loadSetting(key, fallback) {
  if (MEM.has(key)) return MEM.get(key)
  const s = dbSettings()
  if (s && s[key] !== undefined) { const v = clone(s[key]); MEM.set(key, v); return v }
  const v = typeof fallback === 'function' ? fallback() : clone(fallback)
  MEM.set(key, v); return v
}
function saveSetting(key, value) { MEM.set(key, value); try { const s = dbSettings(); if (s) s[key] = value } catch {} }
function groupSettings(gid) {
  try {
    const d = dbData()
    if (d) {
      if (!d.chats) d.chats = {}
      if (!d.chats[gid]) d.chats[gid] = {}
      return d.chats[gid]
    }
  } catch {}
  const gk = 'chat:' + gid
  if (!MEM.has(gk)) MEM.set(gk, {})
  return MEM.get(gk)
}
function argText(m, ctx = {}) {
  if (Array.isArray(ctx.args) && ctx.args.length) return ctx.args.map(String).join(' ').trim()
  if (Array.isArray(m.args) && m.args.length) return m.args.map(String).join(' ').trim()
  const t = String(ctx.text ?? '').trim()
  if (t) return t
  const raw = String(m.text || m.body || '').trim()
  const cmd = String(ctx.command || m.command || '')
  let s = raw.replace(/^[!#./\\]/, '')
  if (cmd && s.toLowerCase().startsWith(cmd.toLowerCase())) s = s.slice(cmd.length)
  return s.trim()
}
const argList = (m, ctx) => argText(m, ctx).split(/\s+/).filter(Boolean)
function ownerDenied(m, ctx = {}) {
  const vals = [m.isOwner, m.isROwner, ctx.isOwner, ctx.isROwner]
  return vals.some(v => v === false) && !vals.some(v => v === true)
}
function getSock(ctx = {}) { return ctx.sock || ctx.conn?.sock || ctx.conn || null }

// ── automod ──
const DEFAULT_RULES = { antilink: true, antispam: true, antibadword: false, antisticker: false, antivoice: false }
const DEFAULT_BADWORDS = ['spam', 'scam', ' judi', 'casino', 'porn']
function automodCfg() {
  const c = loadSetting('automodCfg', null)
  if (c && typeof c === 'object') { if (!c.groups) c.groups = {}; if (!c.globalBadwords) c.globalBadwords = [...DEFAULT_BADWORDS]; return c }
  const fresh = { groups: {}, globalBadwords: [...DEFAULT_BADWORDS] }
  saveSetting('automodCfg', fresh); return fresh
}
function ensureAutomodGroup(cfg, gid) {
  if (!cfg.groups[gid]) cfg.groups[gid] = { enabled: false, rules: { ...DEFAULT_RULES }, badwords: [], action: 'warn', warnings: {}, violations: 0 }
  return cfg.groups[gid]
}
async function cmdAutomod(m, ctx, prefix) {
  const args = argList(m, ctx)
  const sub = (args[0] || 'list').toLowerCase()
  const cfg = automodCfg()
  const save = () => saveSetting('automodCfg', cfg)
  if (sub === 'addgc') {
    const gid = args[1]
    if (!gid?.includes('@g.us')) return m.reply(`❌ Format: ${prefix}automod addgc <groupId>`)
    ensureAutomodGroup(cfg, gid); save()
    return m.reply(`✅ Grup ditambah: ${gid.slice(0, 20)}...\nRules: antilink, antispam\nAction: warn`)
  }
  if (sub === 'delgc') {
    const gid = args[1]
    if (cfg.groups[gid]) { delete cfg.groups[gid]; save() }
    return m.reply(`✅ Grup dihapus: ${(gid || '?').slice(0, 20)}...`)
  }
  if (sub === 'setrule') {
    const gid = args[1], rule = (args[2] || '').toLowerCase(), toggle = (args[3] || '').toLowerCase()
    if (!cfg.groups[gid] || !Object.prototype.hasOwnProperty.call(DEFAULT_RULES, rule)) return m.reply(`❌ Grup belum terdaftar atau rule invalid.\nRules: antilink, antispam, antibadword, antisticker, antivoice`)
    cfg.groups[gid].rules[rule] = toggle === 'on'; save()
    return m.reply(`${rule}: ${toggle === 'on' ? 'ON' : 'OFF'}\nGrup: ${gid.slice(0, 20)}...`)
  }
  if (sub === 'addword') {
    const gid = args[1], word = args.slice(2).join(' ').toLowerCase().trim()
    if (!cfg.groups[gid] || !word) return m.reply(`❌ Format: ${prefix}automod addword <groupId> <kata>`)
    cfg.groups[gid].badwords.push(word); save()
    return m.reply(`Badword: ${word} ditambah\nTotal: ${cfg.groups[gid].badwords.length}`)
  }
  if (sub === 'delword') {
    const gid = args[1], word = args.slice(2).join(' ').toLowerCase().trim()
    if (cfg.groups[gid]) { cfg.groups[gid].badwords = cfg.groups[gid].badwords.filter(w => w !== word); save() }
    return m.reply(`Badword dihapus: ${word}`)
  }
  if (sub === 'on' || sub === 'off') {
    const gid = args[1] || (m.isGroup ? m.chat : '')
    if (!gid?.includes('@g.us')) return m.reply(`Gunakan di grup atau: ${prefix}automod ${sub} <groupId>`)
    ensureAutomodGroup(cfg, gid); cfg.groups[gid].enabled = sub === 'on'; save()
    return m.reply(`Status: ${sub === 'on' ? 'ON' : 'OFF'}\nGrup: ${gid.slice(0, 20)}...`)
  }
  if (sub === 'action') {
    const gid = args[1], action = (args[2] || '').toLowerCase()
    if (!cfg.groups[gid] || !['delete', 'warn', 'kick'].includes(action)) return m.reply(`❌ Format: ${prefix}automod action <groupId> delete/warn/kick`)
    cfg.groups[gid].action = action; save()
    return m.reply(`Action: ${action}\nGrup: ${gid.slice(0, 20)}...`)
  }
  if (sub === 'rules') {
    const gid = args[1]
    if (!cfg.groups[gid]) return m.reply(`❌ Grup belum terdaftar.`)
    const g = cfg.groups[gid]
    let text = `*Auto Mod Rules*\n\nGrup: ${gid.slice(0, 25)}...\nStatus: ${g.enabled ? 'ON' : 'OFF'}\nAction: ${g.action}\n\nRules:\n`
    for (const [rule, on] of Object.entries(g.rules)) text += `${on ? '✅ ' : '❌ '}${rule}\n`
    text += `\nBadwords: ${g.badwords.length} | Violations: ${g.violations}`
    return m.reply(text)
  }
  const gids = Object.keys(cfg.groups)
  if (!gids.length) return m.reply(`Belum ada grup terdaftar.\n\n${prefix}automod addgc <groupId>\n${prefix}automod setrule <groupId> antilink on\n${prefix}automod action <groupId> delete/warn/kick\n${prefix}automod addword <groupId> <badword>`)
  let text = `*Auto Mod*\n\nGrup terdaftar: ${gids.length}\n\n`
  gids.forEach((gid, i) => {
    const g = cfg.groups[gid]
    const active = Object.entries(g.rules).filter(([, v]) => v).map(([k]) => k).join(', ')
    text += `${i + 1}. ${gid.slice(0, 20)}...\nRules: ${active || 'none'} | Action: ${g.action}\n\n`
  })
  return m.reply(text.trim())
}

// ── convertoffer ──
async function cmdConvertoffer(m, ctx, prefix) {
  const option = argText(m, ctx).toLowerCase().trim()
  const current = loadSetting('convertOffer', false)
  if (!option) {
    return m.reply(`Toggle tawaran convert otomatis yang muncul setelah media terkirim.\n\nStatus: ${current ? 'Aktif ✅' : 'Nonaktif ❌'}\n\nKetik:\n${prefix}convertoffer on — aktifkan\n${prefix}convertoffer off — matikan\n\nCatatan: walau OFF, command ${prefix}convert <format> tetap bisa dipakai manual sama user.`)
  }
  if (option === 'on') { saveSetting('convertOffer', true); return m.reply(`Tawaran convert otomatis udah diaktifkan ✅`) }
  if (option === 'off') { saveSetting('convertOffer', false); return m.reply(`Tawaran convert otomatis udah dimatikan ❌\n\nCommand ${prefix}convert <format> tetap jalan, cuma pesan tawarannya gak dikirim lagi.`) }
  return m.reply(`Pilih on atau off ya!\n\nContoh: ${prefix}convertoffer off`)
}

// ── logmsg ──
async function cmdLogmsg(m, ctx, prefix) {
  const arg = (argList(m, ctx)[0] || '').toLowerCase()
  const cur = loadSetting('logMessage', false)
  let status, text
  if (arg === 'on') { saveSetting('logMessage', true); status = 'ON'; text = 'Panel log akan menampilkan rincian pesan grup' }
  else if (arg === 'off') { saveSetting('logMessage', false); status = 'OFF'; text = 'Panel log hanya menampilkan sistem dan ping' }
  else {
    const next = !cur; saveSetting('logMessage', next); status = next ? 'ON' : 'OFF'
    text = next ? 'Panel log akan menampilkan rincian pesan grup' : 'Panel log hanya menampilkan sistem dan ping'
  }
  return m.reply(`LOG MESSAGE TOGGLE\n\nStatus: ${status}\nInfo: ${text}\n\nCatatan: Private chat tidak akan pernah di-log, hanya grup yang aktif`)
}

// ── menunav ──
async function cmdMenunav(m, ctx, prefix) {
  const args = argList(m, ctx).map(a => a.toLowerCase())
  const subCmd = args[0] || 'status'
  const isGroup = m.chat && String(m.chat).endsWith('@g.us')
  if (subCmd === 'status') {
    const global = loadSetting('navButtons', undefined)
    const globalText = typeof global === 'boolean' ? (global ? '*ON*' : '*OFF*') : '*ON (default)*'
    let txt = `\n*Status Global:* ${globalText}\n`
    if (isGroup) {
      const g = groupSettings(m.chat)
      const gs = g.navButtons
      txt += `*Status Grup Ini:* ${typeof gs === 'boolean' ? (gs ? '*ON*' : '*OFF*') : '*Ikut Global*'}\n`
    }
    txt += `\n*Cara pakai:*\n1. ${prefix}menunav on — Aktifkan global\n2. ${prefix}menunav off — Matikan global\n3. ${prefix}menunav group on — Aktifkan grup ini\n4. ${prefix}menunav group off — Matikan grup ini\n5. ${prefix}menunav group reset — Grup ikut global\n6. ${prefix}menunav status — Lihat status`
    return m.reply(txt)
  }
  if (subCmd === 'on') { saveSetting('navButtons', true); return m.reply(`✅ Tombol navigasi *diaktifkan* secara global.`) }
  if (subCmd === 'off') { saveSetting('navButtons', false); return m.reply(`✅ Tombol navigasi *dimatikan* secara global.\nSemua reply sekarang plain text tanpa tombol.`) }
  if (subCmd === 'group') {
    if (!isGroup) return m.reply(`❌ Command ini hanya bisa dipakai di dalam grup.`)
    const action = args[1] || 'status'
    const g = groupSettings(m.chat)
    if (action === 'on') { g.navButtons = true; return m.reply(`✅ Tombol navigasi *diaktifkan* untuk grup ini.`) }
    if (action === 'off') { g.navButtons = false; return m.reply(`✅ Tombol navigasi *dimatikan* untuk grup ini.\nReply di grup ini sekarang plain text.`) }
    if (action === 'reset') { delete g.navButtons; return m.reply(`✅ Grup ini sekarang *ikut setting global*.`) }
    const gs = g.navButtons
    return m.reply(`Status tombol grup ini: ${typeof gs === 'boolean' ? (gs ? '*ON*' : '*OFF*') : '*Ikut Global*'}\n\nGunakan: ${prefix}menunav group on/off/reset`)
  }
  return m.reply(`Gunakan: ${prefix}menunav on/off/status\nAtau: ${prefix}menunav group on/off/reset (untuk grup ini saja)`)
}

// ── procnotif ──
async function cmdProcnotif(m, ctx, prefix) {
  const arg = (argList(m, ctx)[0] || 'status').toLowerCase()
  if (arg === 'status') {
    const status = loadSetting('procNotif', true)
    return m.reply(`Status: ${status ? 'Aktif' : 'Nonaktif'}\nKategori: ai, canvas, image, maker, sticker, convert, tools, download, tts, anime\n\`${prefix}procnotif on\` → aktifkan\n\`${prefix}procnotif off\` → nonaktifkan`)
  }
  if (arg === 'on') { saveSetting('procNotif', true); return m.reply(`Notifikasi proses media/tool diaktifkan. Saat fitur media/tool dijalankan, bot akan kirim react 🕒 saat proses dimulai dan 🐣 saat selesai.`) }
  if (arg === 'off') { saveSetting('procNotif', false); return m.reply(`Notifikasi proses media/tool dimatikan.`) }
  return m.reply(`Gunakan \`${prefix}procnotif on\` atau \`${prefix}procnotif off\`.`)
}

// ── public ──
async function cmdPublic(m, ctx, prefix) {
  const current = loadSetting('botMode', 'public')
  if (current === 'public') return m.reply(`ℹ️ Bot sudah dalam mode *public*`)
  saveSetting('botMode', 'public')
  try { const g = globalThis; g.__raraOwnerB_mode = 'public' } catch {}
  return m.reply(`🌐 *Mode Public Aktif*\n\nBot sekarang merespon semua user!\n\n_Gunakan ${prefix}self untuk menutup akses_`)
}

// ── safemode ──
const ALL_PROTECTIONS = ['antilink', 'antilinkgc', 'antilinkall', 'antivirtex', 'antibug', 'antikasar', 'antitoxic', 'antispam', 'antijudol', 'anti18plus', 'anticaps', 'antisticker', 'antivn', 'antifoto', 'antivideo', 'antimedia', 'antidocument', 'antinomorluar', 'antibot', 'anticulik', 'antiribut']
const BOT_SECURITY = ['anticall', 'antispam', 'antispamdm']
async function cmdSafemode(m, ctx, prefix) {
  const sub = (argList(m, ctx)[0] || '').toLowerCase()
  const gid = m.chat || ''
  const g = groupSettings(gid)
  if (sub === 'on') {
    const activated = [], alreadyActive = []
    for (const prot of ALL_PROTECTIONS) { if (!g[prot]) { g[prot] = true; activated.push(prot) } else alreadyActive.push(prot) }
    for (const s of BOT_SECURITY) { if (!loadSetting(s, false)) { saveSetting(s, true); activated.push(s) } else alreadyActive.push(s) }
    if (!loadSetting('selfMode', false)) { saveSetting('selfMode', true); saveSetting('publicMode', false); activated.push('selfMode') } else alreadyActive.push('selfMode')
    let lines = [`MODE DARURAT DIAKTIFKAN`, ``, `Baru diaktifkan (${activated.length}):`]
    activated.forEach(p => lines.push('✅ ' + p))
    if (alreadyActive.length > 0) { lines.push(''); lines.push(`Sudah aktif sebelumnya (${alreadyActive.length}):`); alreadyActive.forEach(p => lines.push('✅ ' + p)) }
    lines.push(''); lines.push(`Total proteksi aktif: ${activated.length + alreadyActive.length}`)
    lines.push('Bot masuk SELF MODE — hanya owner yang bisa akses.')
    lines.push(''); lines.push(`Untuk matikan: ${prefix}safemode off`)
    return m.reply(lines.join('\n'))
  }
  if (sub === 'off') {
    const deactivated = []
    for (const prot of ALL_PROTECTIONS) { if (g[prot]) { g[prot] = false; deactivated.push(prot) } }
    if (loadSetting('selfMode', false)) { saveSetting('selfMode', false); saveSetting('publicMode', true); deactivated.push('selfMode') }
    if (deactivated.length === 0) return m.reply(`Tidak ada proteksi yang aktif untuk dimatikan.`)
    let lines = [`Mode darurat DIMATIKAN`, ``, `Proteksi yang dimatikan (${deactivated.length}):`]
    deactivated.forEach(p => lines.push('❌ ' + p))
    lines.push(''); lines.push('Bot kembali ke PUBLIC MODE.')
    lines.push('Hati-hati — semua proteksi grup sekarang nonaktif!')
    lines.push(`Untuk aktifkan lagi: ${prefix}safemode on`)
    return m.reply(lines.join('\n'))
  }
  if (sub === 'status') {
    const active = [], inactive = []
    for (const prot of ALL_PROTECTIONS) { if (g[prot]) active.push(prot); else inactive.push(prot) }
    for (const s of BOT_SECURITY) { if (loadSetting(s, false)) active.push(s); else inactive.push(s) }
    if (loadSetting('selfMode', false)) active.push('selfMode'); else inactive.push('selfMode')
    let lines = [`Status Safe Mode: ${active.length > 15 ? '*aktif*' : '*sebagian*'}`, ``, `Proteksi aktif (${active.length}):`]
    active.forEach(p => lines.push('✅ ' + p))
    if (inactive.length > 0) { lines.push(''); lines.push(`Proteksi nonaktif (${inactive.length}):`); inactive.forEach(p => lines.push('❌ ' + p)) }
    lines.push(''); lines.push(`Aktifkan semua: ${prefix}safemode on`); lines.push(`Matikan semua: ${prefix}safemode off`)
    return m.reply(lines.join('\n'))
  }
  return m.reply(`Mode darurat — aktifkan/matikan SEMUA proteksi sekaligus\n\nCARA PAKAI:\n${prefix}safemode on — Aktifkan semua proteksi + self mode\n${prefix}safemode off — Matikan semua proteksi + public mode\n${prefix}safemode status — Lihat status semua proteksi\n\nProteksi yang diatur:\nAnti-link, Anti-virtex, Anti-bug, Anti-kasar, Anti-toxic,\nAnti-spam, Anti-judol, Anti-18+, Anti-caps, Anti-sticker,\nAnti-VN, Anti-foto, Anti-video, Anti-media, Anti-dokumen,\nAnti-nomor luar, Anti-bot, Anti-culik, Anti-ribut\n+ Anti-call, Self Mode\n\nGunakan saat grup kena serangan atau ada spam massal!`)
}

// ── togglecpanelinfo ──
const PANEL_MODES = {
  dm: { num: 1, name: 'DM Only', desc: 'Info akun dikirim ke DM pembuat saja' },
  group: { num: 2, name: 'Group Only', desc: 'Info akun dikirim di grup/chat saja' },
  dmdangroup: { num: 3, name: 'DM + Group', desc: 'Info akun dikirim ke DM dan grup' }
}
async function cmdTogglecpanelinfo(m, ctx, prefix) {
  const text = argText(m, ctx).trim().toLowerCase()
  const currentMode = loadSetting('panelDeliveryMode', 1)
  const currentName = currentMode === 1 ? 'dm' : currentMode === 2 ? 'group' : 'dmdangroup'
  const currentInfo = PANEL_MODES[currentName] || PANEL_MODES.dm
  if (!text || text === 'cek' || text === 'status') {
    let txt = `PANEL DELIVERY MODE\n\nMode aktif: *${currentName} - ${currentInfo.name}*\n${currentInfo.desc}\n\nPilihan:\n  dm         = DM only (ke DM pembuat)\n  group      = Group only (di grup/chat)\n  dmdangroup = DM + Group (dua-duanya)\n\nCara pakai: ${prefix}togglecpanelinfo dm`
    return m.reply(txt)
  }
  if (!PANEL_MODES[text]) {
    return m.reply(`Mode tidak valid. Pilih: dm, group, atau dmdangroup\n\n${prefix}togglecpanelinfo dm\n${prefix}togglecpanelinfo group\n${prefix}togglecpanelinfo dmdangroup`)
  }
  const modeInfo = PANEL_MODES[text]
  saveSetting('panelDeliveryMode', modeInfo.num)
  let txt = `PANEL DELIVERY DIUBAH\n\nMode: *${text} - ${modeInfo.name}*\n${modeInfo.desc}\n\nBerlaku untuk:\n  .cp (custom panel)\n  .1gbv1 - .10gbv1\n  .cadminv1 - .cadminv5`
  return m.reply(txt)
}

// ── togglejoinreq ──
async function cmdTogglejoinreq(m, ctx, prefix) {
  const args = argList(m, ctx).map(a => a.toLowerCase())
  const subCmd = args[0] || ''
  const isEnabled = (k) => loadSetting(k, false) === true
  const setEnabled = (k, v) => saveSetting(k, v)
  if (!subCmd || subCmd === 'status' || subCmd === 'cek') {
    const ownerOn = isEnabled('joinReqNotifyOwner')
    const adminOn = isEnabled('joinReqNotifyAdmin')
    let text = `NOTIFIKASI MEMBER JOIN REQUEST\n\n1. Notify Owner: ${ownerOn ? '*ON*' : '*OFF*'}\n   Kirim notifikasi ke DM owner saat ada yang request join\n\n2. Notify Admin Grup: ${adminOn ? '*ON*' : '*OFF*'}\n   Kirim notifikasi ke DM admin grup saat ada yang request join\n\nCara pakai:\n${prefix}togglejoinreq owner — toggle on/off\n${prefix}togglejoinreq admin — toggle on/off\n${prefix}togglejoinreq all on — nyalain semua\n${prefix}togglejoinreq all off — matikan semua`
    return m.reply(text)
  }
  if (subCmd === 'all') {
    const action = args[1] || ''
    if (action === 'on') { setEnabled('joinReqNotifyOwner', true); setEnabled('joinReqNotifyAdmin', true); return m.reply(`Semua notifikasi join request *DINYALAKAN*\n\n1. Notify Owner: *ON*\n2. Notify Admin Grup: *ON*`) }
    if (action === 'off') { setEnabled('joinReqNotifyOwner', false); setEnabled('joinReqNotifyAdmin', false); return m.reply(`Semua notifikasi join request *DIMATIKAN*\n\n1. Notify Owner: *OFF*\n2. Notify Admin Grup: *OFF*`) }
    return m.reply(`Format: ${prefix}togglejoinreq all on/off`)
  }
  if (subCmd === 'owner') {
    const cur = isEnabled('joinReqNotifyOwner'); setEnabled('joinReqNotifyOwner', !cur)
    return m.reply(`Notify Owner: *${!cur ? 'ON' : 'OFF'}*\n\n${!cur ? 'Notifikasi request join grup bakal dikirim ke DM owner.' : 'Notifikasi request join grup ke owner dimatikan.'}`)
  }
  if (subCmd === 'admin') {
    const cur = isEnabled('joinReqNotifyAdmin'); setEnabled('joinReqNotifyAdmin', !cur)
    return m.reply(`Notify Admin Grup: *${!cur ? 'ON' : 'OFF'}*\n\n${!cur ? 'Notifikasi request join grup bakal dikirim ke DM admin grup.' : 'Notifikasi request join grup ke admin dimatikan.'}`)
  }
  return m.reply(`Event tidak dikenal.\n\nPilihan: owner, admin, all\n💡 *Contoh:* ${prefix}togglejoinreq owner`)
}

// ── setjadibot ──
function jadibotAccess() {
  const s = loadSetting('jadibotAccess', {})
  return { mode: s.mode || 'premium', allowedUsers: Array.isArray(s.allowedUsers) ? s.allowedUsers : [] }
}
function saveJadibotAccess(a) { saveSetting('jadibotAccess', a) }
function formatJadibotAccess(access) {
  const modeLabel = { all: 'Semua User', premium: 'Premium Only', specific: 'User Tertentu' }[access.mode] || access.mode
  let txt = `*Pengaturan Akses Jadibot*\n\nMode: *${modeLabel}*\n`
  if (access.mode === 'specific' && access.allowedUsers.length) {
    txt += `User yang diizinkan:\n`
    access.allowedUsers.forEach((u, i) => { txt += `  ${i + 1}. @${String(u).split('@')[0]}\n` })
  } else if (access.mode === 'specific') txt += `User yang diizinkan: (kosong)\n`
  return txt
}
async function cmdSetjadibot(m, ctx, prefix) {
  const args = argList(m, ctx)
  const action = (args[0] || 'status').toLowerCase()
  const sock = getSock(ctx)
  if (action === 'status' || action === 'info') {
    const access = jadibotAccess()
    const text = formatJadibotAccess(access)
    const mentions = access.mode === 'specific' ? access.allowedUsers : []
    if (sock && typeof sock.sendMessage === 'function') {
      await sock.sendMessage(m.chat, { text, mentions: mentions.length ? mentions : undefined }, { quoted: m })
      return
    }
    return m.reply(text)
  }
  if (action === 'mode' || action === 'setmode') {
    const mode = (args[1] || '').toLowerCase()
    if (!['all', 'premium', 'specific'].includes(mode)) return m.reply(`Mode tidak valid.\n\n💡 Pilih salah satu:\n1. all - semua user bisa jadibot\n2. premium - hanya user premium\n3. specific - hanya user tertentu\n\nContoh: ${prefix}setjadibot mode all`)
    const access = jadibotAccess(); access.mode = mode; saveJadibotAccess(access)
    return m.reply(formatJadibotAccess(access))
  }
  if (action === 'add' || action === 'tambah') {
    const target = m.mentionedJid?.[0] || m.quoted?.sender || (args[1] ? args[1].replace(/[^0-9]/g, '') + '@s.whatsapp.net' : '')
    if (!target) return m.reply(`Format: ${prefix}setjadibot add @tag\n\nContoh: ${prefix}setjadibot add @user`)
    const access = jadibotAccess()
    if (!access.allowedUsers.includes(target)) access.allowedUsers.push(target)
    access.mode = 'specific'; saveJadibotAccess(access)
    return m.reply(`User ditambahkan ke daftar jadibot.\n\n${formatJadibotAccess(access)}`)
  }
  if (action === 'remove' || action === 'del' || action === 'hapus') {
    const target = m.mentionedJid?.[0] || m.quoted?.sender || (args[1] ? args[1].replace(/[^0-9]/g, '') + '@s.whatsapp.net' : '')
    if (!target) return m.reply(`Format: ${prefix}setjadibot remove @tag`)
    const access = jadibotAccess()
    access.allowedUsers = access.allowedUsers.filter(u => u !== target)
    saveJadibotAccess(access)
    return m.reply(`User dihapus dari daftar jadibot.\n\n${formatJadibotAccess(access)}`)
  }
  return m.reply(`Pengaturan Akses Jadibot\n\n${prefix}setjadibot status — lihat pengaturan\n${prefix}setjadibot mode <all|premium|specific>\n${prefix}setjadibot add @user\n${prefix}setjadibot remove @user`)
}

// ── sistemdaftar ──
function toDateKey(d) {
  if (!d) return ''
  const date = new Date(d)
  if (isNaN(date)) return ''
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
function registrationStats() {
  let users = {}
  try { users = dbData()?.users || {} } catch {}
  const vals = Object.values(users)
  const todayKey = toDateKey(new Date())
  return {
    totalRegistered: vals.filter(u => u?.registered === true || u?.isRegistered).length,
    registeredToday: vals.filter(u => toDateKey(u?.lastRegisteredAt || u?.registeredAt || u?.regTime) === todayKey).length,
    unregisteredToday: vals.filter(u => toDateKey(u?.unregisteredAt) === todayKey).length,
    activeSessions: 0
  }
}
async function cmdSistemdaftar(m, ctx, prefix) {
  const arg = argText(m, ctx).trim().toLowerCase()
  const currentStatus = loadSetting('registrationRequired', false)
  const stats = registrationStats()
  if (!arg) {
    return m.reply(`Status: ${currentStatus ? '✅ ON (Wajib Daftar)' : '❌ OFF'}\n\n*Statistik:*\nTotal registered: *${stats.totalRegistered}*\nRegister hari ini: *${stats.registeredToday}*\nUnreg hari ini: *${stats.unregisteredToday}*\nSesi aktif: *${stats.activeSessions}*\n\n*Usage:*\n\`${prefix}sistemdaftar on\` - Wajibkan daftar\n\`${prefix}sistemdaftar off\` - Matikan wajib daftar\n\`${prefix}sistemdaftar stats\` - Lihat statistik\n\nJika ON, user harus \`${prefix}daftar\` sebelum pakai command`)
  }
  if (arg === 'stats') {
    return m.reply(`📊 *Statistik Daftar*\n\nStatus sistem: ${currentStatus ? '✅ ON (Wajib Daftar)' : '❌ OFF'}\n\nTotal registered: *${stats.totalRegistered}*\nRegister hari ini: *${stats.registeredToday}*\nUnreg hari ini: *${stats.unregisteredToday}*\nSesi aktif: *${stats.activeSessions}*`)
  }
  if (arg === 'on' || arg === '1' || arg === 'true') {
    saveSetting('registrationRequired', true)
    return m.reply(`✅ *Sistem Daftar Diaktifkan!*\n\nUser sekarang wajib daftar sebelum menggunakan command!\n\nCommand: \`${prefix}daftar\``)
  }
  if (arg === 'off' || arg === '0' || arg === 'false') {
    saveSetting('registrationRequired', false)
    return m.reply(`❌ *Sistem Daftar Dinonaktifkan!*\n\nUser tidak perlu daftar untuk menggunakan command.`)
  }
  return m.reply(`❌ Option tidak valid!\n\nGunakan: \`on\`, \`off\`, atau \`stats\``)
}

// ── onlythisgrup ──
async function cmdOnlythisgrup(m, ctx, prefix) {
  const sock = getSock(ctx)
  if (!m.isGroup && !(m.chat && String(m.chat).endsWith('@g.us'))) {
    return m.reply(`Perintah ini hanya untuk grup.`)
  }
  const current = loadSetting('onlyThisGroup', null)
  if (current && (current === m.chat || current.jid === m.chat)) {
    saveSetting('onlyThisGroup', null)
    return m.reply(`🔓 *UNLOCKED*\n\nBot kembali aktif di semua grup secara publik.`)
  }
  let groupMetadata = null
  try { groupMetadata = await sock.groupMetadata(m.chat) } catch {}
  if (!groupMetadata) return m.reply(`❌ Gagal mendapatkan metadata grup.`)
  const botNumber = (sock.user?.id?.split(':')[0] || '') + '@s.whatsapp.net'
  const participants = groupMetadata.participants || []
  const isBotAdmin = participants.find(p => p.id === botNumber)?.admin != null
  if (!isBotAdmin) return m.reply(`❌ *AKSES DITOLAK*\n\nBot harus menjadi admin di grup ini terlebih dahulu agar bisa mengambil tautan undangan (link grup).`)
  let inviteCode = null
  try { inviteCode = await sock.groupInviteCode(m.chat) } catch {}
  if (!inviteCode) return m.reply(`❌ Gagal mengambil tautan undangan grup. Pastikan bot adalah admin yang sah.`)
  const inviteLink = `https://chat.whatsapp.com/${inviteCode}`
  const groupName = groupMetadata.subject || 'Grup'
  saveSetting('onlyThisGroup', { jid: m.chat, name: groupName, link: inviteLink })
  return m.reply(`*locked berhasil*\n\nMulai sekarang, bot hanya bisa digunakan secara eksklusif di grup:\n*${groupName}*\n\nPengguna di grup lain akan diarahkan untuk bergabung melalui tautan:\n${inviteLink}\n\nKetik \`${prefix}onlythisgrup\` lagi untuk membuka kunci.`)
}

const COMMANDS = {
  automod: cmdAutomod,
  convertoffer: cmdConvertoffer,
  logmsg: cmdLogmsg,
  menunav: cmdMenunav,
  procnotif: cmdProcnotif,
  public: cmdPublic,
  safemode: cmdSafemode,
  togglecpanelinfo: cmdTogglecpanelinfo,
  togglejoinreq: cmdTogglejoinreq,
  setjadibot: cmdSetjadibot,
  sistemdaftar: cmdSistemdaftar,
  onlythisgrup: cmdOnlythisgrup
}

const config = {
  name: 'automod',
  alias: ['convertoffer', 'logmsg', 'menunav', 'procnotif', 'public', 'safemode', 'togglecpanelinfo', 'togglejoinreq', 'setjadibot', 'sistemdaftar', 'onlythisgrup', 'aod', 'cnv', 'mnn', 'proc', 'saf', 'togg', 'tgg', 'stjd', 'sstm', 'only'],
  category: 'owner',
  description: 'Saklar & pengaturan owner: automod, safemode, menunav, public, logmsg, dll.',
  usage: '.automod <aksi> | .safemode <on|off|status> | .public | .menunav <on|off|status>',
  isOwner: true
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'aod': 'automod', 'cnv': 'convertoffer', 'mnn': 'menunav', 'only': 'onlythisgrup', 'proc': 'procnotif', 'saf': 'safemode', 'sstm': 'sistemdaftar', 'stjd': 'setjadibot', 'tgg': 'togglejoinreq', 'togg': 'togglecpanelinfo' };
  // (ctx.command dibiarkan apa adanya: argText mengupas kata yang diketik dari m.body; normalisasi dibawa variabel cmd lokal)
  const prefix = String(ctx.usedPrefix || ctx.prefix || m.prefix || '.')
  let cmd = String(ctx.command || m.command || '').toLowerCase()
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  const fn = COMMANDS[cmd]
  if (!fn) return m.reply(`Perintah tidak dikenal.`)
  if (ownerDenied(m, ctx)) return m.reply('❌ Khusus owner.')
  return fn(m, ctx, prefix)
}

handler.command = ['automod', 'convertoffer', 'logmsg', 'menunav', 'procnotif', 'public', 'safemode', 'togglecpanelinfo', 'togglejoinreq', 'setjadibot', 'sistemdaftar', 'onlythisgrup', 'aod', 'cnv', 'mnn', 'only', 'proc', 'saf', 'sstm', 'stjd', 'tgg', 'togg']
handler.help = ['automod <aksi>', 'convertoffer <on|off>', 'logmsg <on|off>', 'menunav <on|off|status>', 'procnotif <on|off|status>', 'public', 'safemode <on|off|status>', 'togglecpanelinfo <dm|group|dmdangroup>', 'togglejoinreq <owner|admin|all>', 'setjadibot <aksi>', 'sistemdaftar <on|off|stats>', 'onlythisgrup']
handler.tags = ['owner']

export { config, handler }
export default handler
