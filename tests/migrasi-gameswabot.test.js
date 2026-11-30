// tests/migrasi-gameswabot.test.js — migrasi games-wabot (Wave 1).
// Mock handler tiap file: panggil handler dengan mock m/conn, assert
// command terdaftar + perilaku reply tetap sama. Tanpa jaringan / WA live.
'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')

const requestHandler = require('../plugins/main/request')
const sendkontakHandler = require('../plugins/group/anonymous_sendkontak')

// --- .request -------------------------------------------------------------
test('request: metadata command/help/tags', () => {
  assert.deepEqual(requestHandler.help, ['request [teks]'])
  assert.deepEqual(requestHandler.tags, ['main'])
  assert.equal(requestHandler.command.test('request'), true)
  assert.equal(requestHandler.command.test('req'), true)
  assert.equal(requestHandler.command.test('requ'), true)
  assert.equal(requestHandler.command.test('requestx'), false)
  assert.equal(typeof requestHandler, 'function')
})

test('request: tanpa teks -> reply "Mau request apa an?"', async () => {
  const replies = []
  const m = { chat: '123@s.whatsapp.net', sender: '6281234567890@s.whatsapp.net', reply: () => {} }
  const conn = {
    user: { jid: '6281234567891@s.whatsapp.net' },
    getName: () => 'Tester',
    reply: (chat, text) => { replies.push({ chat, text }) },
    req: {},
  }
  await requestHandler(m, { conn, text: '' })
  assert.equal(replies.length, 1)
  assert.equal(replies[0].text, 'Mau request apa an?')
})

test('request: dengan teks -> simpan conn.req + balas owner', async () => {
  const replies = []
  const ownerReplies = []
  const m = {
    chat: '123@s.whatsapp.net',
    sender: '6281234567890@s.whatsapp.net',
    reply: (text, jid) => { ownerReplies.push({ text, jid }) },
  }
  const conn = {
    user: { jid: '6281234567891@s.whatsapp.net' },
    getName: () => 'Tester',
    reply: (chat, text) => { replies.push({ chat, text }) },
    req: {},
  }
  global.owner = ['6281234567890']
  await requestHandler(m, { conn, text: 'tambah fitur x' })
  assert.equal(replies[0].text, 'Pesan Anda sudah terkirim')
  assert.equal(conn.req['6281234567890@s.whatsapp.net'].text, 'tambah fitur x')
  assert.equal(conn.req['6281234567890@s.whatsapp.net'].name, 'Tester')
  assert.equal(ownerReplies.length, 2)
  assert.match(ownerReplies[0].text, /Tester/)
  assert.equal(ownerReplies[1].text, 'tambah fitur x')
  delete global.owner
})

// --- .sendkontak ----------------------------------------------------------
test('sendkontak: metadata command/help/tags/private', () => {
  assert.deepEqual(sendkontakHandler.help, ['sendkontak'])
  assert.equal(sendkontakHandler.tags, 'anonymous')
  assert.equal(sendkontakHandler.command.test('sendkontak'), true)
  assert.equal(sendkontakHandler.command.test('sen'), true)
  assert.equal(sendkontakHandler.command.test('sendkontakx'), false)
  assert.equal(sendkontakHandler.private, true)
  assert.equal(typeof sendkontakHandler, 'function')
})

test('sendkontak: di luar anonymous chat -> throw', async () => {
  const conn = { user: { jid: '6281234567891@s.whatsapp.net' }, getName: () => 'Tester' }
  const ctx = { anonymous: {} }
  const m = { mentionedJid: [], fromMe: false, sender: '6281234567890@s.whatsapp.net' }
  await assert.rejects(
    sendkontakHandler.call(ctx, m, { command: 'sendkontak', conn, text: '' }),
    /kamu tidak berada di anonymous chat/
  )
})

test('sendkontak: di dalam room -> kirim vcard ke partner', async () => {
  const sent = []
  const partner = '6289999999999@s.whatsapp.net'
  const me = '6281234567890@s.whatsapp.net'
  const room = { check: (who) => who === me || who === partner, other: (who) => (who === me ? partner : me) }
  const ctx = {
    anonymous: { room1: room },
    sendMessage: (jid, content, type, opts) => { sent.push({ jid, content, type, opts }) },
  }
  const conn = { user: { jid: '6281234567891@s.whatsapp.net' }, getName: () => 'Tester' }
  const m = { mentionedJid: [], fromMe: false, sender: me }
  await sendkontakHandler.call(ctx, m, { command: 'sen', conn, text: 'Budi' })
  assert.equal(sent.length, 2)
  assert.equal(sent[0].content, 'Partner mengirimkan kontak kepadamu')
  assert.match(sent[1].content, /BEGIN:VCARD/)
  assert.match(sent[1].content, /FN:Budi/)
  assert.match(sent[1].content, /waid=6281234567890/)
  assert.equal(sent[1].type, 'contactMessage')
})
