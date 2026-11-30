// tests/migrasi-rtxzy.test.js — migrasi rtxzy (Wave 1).
// 134 file ESM dari plugins-foreign/rtxzy/ -> plugins/<kategori>/ (CJS).
// Per file: require OK, handler berupa fungsi, command/before + tags/help
// sama seperti sumber (39 file hint tanpa tags/help dikunci apa adanya).
// + tes perilaku mock untuk 3 file representatif. Tanpa jaringan / WA live.
'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

// [relatif thd plugins/, tags sumber, punya command, punya before, punya help]
const FILES = [["info/_list-block.js", ["info"], true, false, true], ["fun/fun-cekpacar.js", ["fun"], true, false, true], ["fun/fun-putus.js", ["fun"], true, false, true], ["fun/fun-tembak.js", ["fun"], true, false, true], ["fun/fun-terima.js", ["fun"], true, false, true], ["fun/fun-tolak.js", ["fun"], true, false, true], ["game/game-asahotak_hint.js", [], true, false, false], ["game/game-bomb.js", ["game"], true, false, true], ["game/game-bomb_ans.js", [], false, true, false], ["game/game-emoji-hint.js", [], true, false, false], ["game/game-fisika_hint.js", [], true, false, false], ["game/game-iqtest.js", ["game"], true, false, true], ["game/game-kpop_hint.js", [], true, false, false], ["game/game-kuis_kemerdekaan_hint.js", [], true, false, false], ["game/game-lirik_hint.js", [], true, false, false], ["game/game-pelabuhan.js", ["game"], true, false, true], ["game/game-siapakahaku_hint.js", [], true, false, false], ["game/game-singkatan_hint.js", [], true, false, false], ["game/game-suit.js", ["game"], true, false, true], ["game/game-susunkata_hint.js", [], true, false, false], ["game/game-tebak-islami_hint.js", [], true, false, false], ["game/game-tebak_chara_hint.js", [], true, false, false], ["game/game-tebak_drakor_hint.js", [], true, false, false], ["game/game-tebak_ff_hint.js", [], true, false, false], ["game/game-tebak_genshin_hint.js", [], true, false, false], ["game/game-tebak_logo_hint.js", [], true, false, false], ["game/game-tebak_pemain_bola_hint.js", [], true, false, false], ["game/game-tebak_presiden_hint.js", [], true, false, false], ["game/game-tebak_tokoh_hint.js", [], true, false, false], ["game/game-tebak_wallet_hint.js", [], true, false, false], ["game/game-tebakanime_hint.js", [], true, false, false], ["game/game-tebakbendera_hint.js", [], true, false, false], ["game/game-tebakbuah_hint.js", [], true, false, false], ["game/game-tebakclubbola_hint.js", [], true, false, false], ["game/game-tebakhero_hint.js", [], true, false, false], ["game/game-tebakhewan-hint.js", [], true, false, false], ["game/game-tebakjenaka_hint.js", [], true, false, false], ["game/game-tebakjkt48_hint.js", [], true, false, false], ["game/game-tebakkalimat_hint.js", [], true, false, false], ["game/game-tebakkata_hint.js", [], true, false, false], ["game/game-tebakkimia_hint.js", [], true, false, false], ["game/game-tebakkode_hint.js", [], true, false, false], ["game/game-tebaklagu_hint.js", [], true, false, false], ["game/game-tebakmakanan_hint.js", [], true, false, false], ["game/game-tebaknegara_hint.js", [], true, false, false], ["game/game-tebakpokemon_hint.js", [], true, false, false], ["game/game-tebaktebakan_hint.js", [], true, false, false], ["game/game-tebaktempat_hint.js", [], true, false, false], ["game/game-tekateki_hint.js", [], true, false, false], ["group/group-acc.js", ["group"], true, false, true], ["group/group-ava.js", ["group"], true, false, true], ["group/group-cekgiveaway.js", ["group"], true, false, true], ["group/group-closegc.js", ["group"], true, false, true], ["group/group-deletegiveaway.js", ["group"], true, false, true], ["group/group-ikutgiveaway.js", ["group"], true, false, true], ["group/group-rollgiveaway.js", ["group"], true, false, true], ["group/group-startgiveaway.js", ["group"], true, false, true], ["info/info-dashboard.js", ["info"], true, false, true], ["info/info-database.js", ["info"], true, false, true], ["info/info-premium.js", ["info"], true, false, true], ["info/info-server.js", ["info"], true, false, true], ["info/info-status.js", ["info"], true, false, true], ["info/info-totalfitur.js", ["info"], true, false, true], ["kerang/kerang-apakah.js", ["kerang"], true, false, true], ["kerang/kerang-cek.js", ["kerang"], true, false, true], ["kerang/kerang-kapankah.js", ["kerang"], true, false, true], ["internet/kodebahasa.js", ["internet"], true, false, true], ["owner/owner-bcgc.js", ["owner"], true, false, true], ["owner/owner-ceksewa.js", ["owner"], true, false, true], ["owner/owner-clearchat.js", ["owner"], true, false, true], ["owner/owner-delexpired.js", ["owner"], true, false, true], ["owner/owner-delprem.js", ["owner"], true, false, true], ["owner/owner-listmute.js", ["owner"], true, false, true], ["owner/owner-resetlimit.js", ["owner"], true, false, true], ["rpg/rpg-addlevel.js", ["rpg"], true, false, true], ["rpg/rpg-aot.js", ["rpg"], true, false, true], ["rpg/rpg-atm(nabung).js", ["rpg"], true, false, true], ["rpg/rpg-atm(tarik).js", ["rpg"], true, false, true], ["rpg/rpg-battlepet.js", ["rpg"], true, false, true], ["rpg/rpg-bebaskan.js", ["rpg"], true, false, true], ["rpg/rpg-berdagang.js", ["rpg"], true, false, true], ["rpg/rpg-berlatih.js", ["rpg"], true, false, true], ["rpg/rpg-bertarung.js", ["rpg"], true, false, true], ["rpg/rpg-betpvp.js", ["rpg"], true, false, true], ["rpg/rpg-buyattack.js", ["rpg"], true, false, true], ["rpg/rpg-buydefense.js", ["rpg"], true, false, true], ["rpg/rpg-buyspeed.js", ["rpg"], true, false, true], ["rpg/rpg-buystrenght.js", ["rpg"], true, false, true], ["rpg/rpg-casino.js", ["rpg"], true, false, true], ["rpg/rpg-cekpoin.js", ["rpg"], true, false, true], ["rpg/rpg-checkjail.js", ["rpg"], true, false, true], ["rpg/rpg-checkrole.js", ["rpg"], true, false, true], ["rpg/rpg-copet.js", ["rpg"], true, false, true], ["rpg/rpg-dokter.js", ["rpg"], true, false, true], ["rpg/rpg-gajian.js", ["rpg"], true, false, true], ["rpg/rpg-gunshop.js", ["rpg"], true, false, true], ["rpg/rpg-hitman.js", ["rpg"], true, false, true], ["rpg/rpg-hunter.js", ["rpg"], true, false, true], ["rpg/rpg-job.js", ["rpg"], true, false, true], ["rpg/rpg-jobkerja.js", ["rpg"], true, false, true], ["rpg/rpg-kandang.js", ["rpg"], true, false, true], ["rpg/rpg-karung.js", ["rpg"], true, false, true], ["rpg/rpg-kencan.js", ["rpg"], true, false, true], ["rpg/rpg-kill.js", ["rpg"], true, false, true], ["rpg/rpg-kolam.js", ["rpg"], true, false, true], ["rpg/rpg-kulkas.js", ["rpg"], true, false, true], ["rpg/rpg-lamarkerja.js", ["rpg"], true, false, true], ["rpg/rpg-listpenjara.js", ["rpg"], true, false, true], ["rpg/rpg-makan.js", ["rpg"], true, false, true], ["rpg/rpg-membunuh.js", ["rpg"], true, false, true], ["rpg/rpg-merampok.js", ["rpg"], true, false, true], ["rpg/rpg-moneytopoin.js", ["rpg"], true, false, true], ["rpg/rpg-nambang.js", ["rpg"], true, false, true], ["rpg/rpg-nebang.js", ["rpg"], true, false, true], ["rpg/rpg-ngaji.js", ["rpg"], true, false, true], ["rpg/rpg-ngepet.js", ["rpg"], true, false, true], ["rpg/rpg-nyawer.js", ["rpg"], true, false, true], ["rpg/rpg-pasar.js", ["rpg"], true, false, true], ["rpg/rpg-penjara.js", ["rpg"], true, false, true], ["rpg/rpg-petstore.js", ["rpg"], true, false, true], ["rpg/rpg-pointomoney.js", ["rpg"], true, false, true], ["rpg/rpg-polisi.js", ["rpg"], true, false, true], ["rpg/rpg-repair.js", ["rpg"], true, false, true], ["rpg/rpg-restauran.js", ["rpg"], true, false, true], ["rpg/rpg-selectskill.js", ["rpg"], true, false, true], ["rpg/rpg-taxi.js", ["rpg"], true, false, true], ["rpg/rpg-trading.js", ["rpg"], true, false, true], ["rpg/rpg-yt_akun.js", ["rpg"], true, false, true], ["rpg/rpg-yt_buatakun.js", ["rpg"], true, false, true], ["rpg/rpg-yt_streaming.js", ["rpg"], true, false, true], ["econ/rpg_buydm.js", ["econ"], true, false, true], ["xp/rpg_nomorseriuser.js", ["xp", "rpg"], true, false, true], ["tools/tools-fakesecond.js", ["tools"], true, false, true], ["info/tools-ping.js", ["info"], true, false, true]]

for (const [rel, tags, hasCommand, hasBefore, hasHelp] of FILES) {
  test(`rtxzy ${rel}: require + metadata`, () => {
    const handler = require(path.join(__dirname, '..', 'plugins', ...rel.split('/')))
    assert.equal(typeof handler, 'function', `${rel} bukan fungsi`)
    if (hasCommand) {
      assert.ok(handler.command !== undefined && handler.command !== null, `${rel} tanpa command`)
      const c = handler.command
      assert.ok(
        typeof c === 'string' || c instanceof RegExp || Array.isArray(c),
        `${rel} command bertipe aneh: ${typeof c}`
      )
    }
    if (hasBefore) assert.equal(typeof handler.before, 'function', `${rel} tanpa before`)
    assert.deepEqual(handler.tags || [], tags, `${rel} tags berubah`)
    if (hasHelp) {
      assert.ok(handler.help !== undefined && handler.help !== null, `${rel} tanpa help`)
    } else {
      assert.ok(handler.help === undefined || handler.help === '' || (Array.isArray(handler.help) && handler.help.length === 0), `${rel} help muncul padahal sumber kosong`)
    }
  })

  test(`rtxzy ${rel}: hasil konversi CJS`, () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'plugins', ...rel.split('/')), 'utf8')
    assert.doesNotMatch(src, /^import /m, `${rel} masih ada import ESM`)
    assert.doesNotMatch(src, /export default handler/, `${rel} masih ada export default`)
    assert.doesNotMatch(src, /from '\.\.\/lib\/simple\.js'/, `${rel} masih import lib/simple.js lama`)
    assert.doesNotMatch(src, /import\.meta/, `${rel} masih ada import.meta`)
    assert.match(src, /module\.exports = handler/, `${rel} tanpa module.exports`)
  })
}

test('rtxzy: 134 file sudah pindah, tidak ada sisa di plugins-foreign/rtxzy/', () => {
  const foreign = path.join(__dirname, '..', 'plugins-foreign', 'rtxzy')
  const sisa = fs.existsSync(foreign)
    ? fs.readdirSync(foreign).filter((f) => f.endsWith('.js') && !f.includes('.bak.'))
    : []
  assert.deepEqual(sisa, [])
  let hitung = 0
  for (const [rel] of FILES) {
    assert.equal(fs.existsSync(path.join(__dirname, '..', 'plugins', ...rel.split('/'))), true, `${rel} tidak ada di plugins/`)
    hitung++
  }
  assert.equal(hitung, 134)
})

// --- Perilaku mock -------------------------------------------------------
// .kodebahasa (plugins/internet/kodebahasa.js): balasan statis via m.reply.
test('kodebahasa: reply daftar kode bahasa', async () => {
  const handler = require('../plugins/internet/kodebahasa')
  const replies = []
  const m = { reply: (t) => { replies.push(t) } }
  await handler(m)
  assert.equal(replies.length, 1)
  assert.match(replies[0], /Kode Bahasa/)
  assert.match(replies[0], /id : Indonesian/)
  assert.match(replies[0], /en : English/)
})

// .apakah (plugins/kerang/kerang-apakah.js): jawab acak dari 6 opsi tetap.
test('kerang-apakah: jawab salah satu dari 6 opsi', async () => {
  const handler = require('../plugins/kerang/kerang-apakah')
  const replies = []
  const conn = { reply: (chat, text) => { replies.push(text) } }
  const m = { chat: '123@g.us', sender: '6281234567890@s.whatsapp.net', mentionedJid: null }
  await handler(m, { conn, text: 'apakah aku ganteng?' })
  assert.equal(replies.length, 1)
  assert.ok(
    ['Yap', 'Sepertinya Begitu', 'Kayaknya', 'Kayaknya nggak', 'Nggak', 'Nggak mungkin'].includes(replies[0]),
    `jawaban di luar opsi: ${replies[0]}`
  )
})

// game-bomb_ans (plugins/game/game-bomb_ans.js): before-hook; 'suren' tanpa
// sesi aktif harus diam (adaptasi wabot-aq), begitu pula angka tanpa sesi.
test('game-bomb_ans: suren/angka tanpa sesi -> diam, return true', async () => {
  const handler = require('../plugins/game/game-bomb_ans')
  assert.equal(typeof handler.before, 'function')
  const prevDb = global.db
  global.db = { data: { users: { '6281234567890@s.whatsapp.net': { exp: 0 } } } }
  try {
  const replies = []
  const conn = { bomb: {}, reply: (...a) => { replies.push(a) } }
  const m = { chat: '123@g.us', sender: '6281234567890@s.whatsapp.net', text: 'suren' }
  assert.equal(await handler.before(m, { conn }), true)
  assert.equal(replies.length, 0)
  const m2 = { chat: '123@g.us', sender: '6281234567890@s.whatsapp.net', text: '5' }
  assert.equal(await handler.before(m2, { conn }), true)
  assert.equal(replies.length, 0)
  } finally {
    if (prevDb === undefined) delete global.db
    else global.db = prevDb
  }
})
