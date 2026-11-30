// Migrated from plugins-foreign/rara-rewrite/rara-group-games.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-group-games.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-group-games.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/group/bingo.js, emojiguess.js, mostlikely.js,
// nhie.js, pickme.js, rapbattle.js, roastbattle.js, spinbottle.js,
// storybuild.js, storyrelay.js, twolies.js, wordbomb.js Rara-AI): game grup
// dengan sesi in-memory per grup. Ditulis ulang dari nol; bank soal, prompt,
// truth/dare, dan tema ditulis sendiri.
// BATASAN: jawaban game yang diketik bebas (bukan command) tidak bisa
// ditangkap tanpa hook pesan dispatcher — jadi jawaban dimasukkan lewat
// command yang sama (mis. .emojiguess <jawaban>, .wordbomb <kata>).
// Roast battle: juri AI referensi diganti penilaian lokal (panjang +
// variasi kata) — dijelaskan di hasil.
// Klaster: 278 (hanya nhiegc — `nhie` bentrok target-commands), 279, 360,
// 364, 371, 378, 383, 393, 394, 395, 397, 398.
const COMMANDS = ['bingo', 'emojiguess', 'mostlikely', 'nhiegc', 'rapbattle', 'roastbattle', 'spinbottle', 'storybuild', 'storyrelay', 'twotruths', 'wordbomb']

const EMOJI_Q = [
  { q: '🦁👑', a: 'lion king', hint: 'Film animasi tentang raja hutan' },
  { q: '🚢🧊💔', a: 'titanic', hint: 'Film kapal yang tenggelam' },
  { q: '🕷️🦸', a: 'spiderman', hint: 'Pahlawan laba-laba' },
  { q: '🍕🇮🇹', a: 'pizza', hint: 'Makanan Italia berbentuk bundar' },
  { q: '🍜🔥', a: 'mie ayam', hint: 'Makanan berkuah favorit Indonesia' },
  { q: '🎤🎵👑', a: 'dangdut', hint: 'Musik khas Indonesia' },
  { q: '🐉🔥⚔️', a: 'game of thrones', hint: 'Serial perebutan takhta besi' },
  { q: '🏀⛹️', a: 'basket', hint: 'Olahraga dengan bola dan ring' },
  { q: '☕📖🌧️', a: 'kopi', hint: 'Minuman hangat teman membaca' },
  { q: '🎃👻', a: 'halloween', hint: 'Perayaan akhir Oktober' },
]
const NHIE_STMTS = [
  'Saya pernah ketiduran di kelas / saat meeting.',
  'Saya pernah makan mie instan 2 bungkus sekaligus.',
  'Saya pernah salah kirim chat ke orang yang salah.',
  'Saya pernah pura-pura sakit supaya tidak masuk sekolah/kerja.',
  'Saya pernah menonton film yang sama lebih dari 3 kali.',
  'Saya pernah berbicara sendiri di kamar.',
  'Saya pernah lupa nama teman sendiri saat berkenalan.',
  'Saya pernah tersesat saat naik motor/mobil padahal sudah pakai maps.',
]
const MOSTLIKELY_Q = [
  'Siapa yang paling mungkin jadi artis terkenal?',
  'Siapa yang paling mungkin telat saat ada acara penting?',
  'Siapa yang paling mungkin jadi jutawan duluan?',
  'Siapa yang paling mungkin ketiduran di tengah acara?',
  'Siapa yang paling mungkin menang lomba makan?',
  'Siapa yang paling mungkin jadi ketua RT?',
]
const TRUTHS = [
  'Ceritakan hal paling memalukan yang pernah kamu alami.',
  'Apa rahasia kecil yang belum pernah kamu ceritakan ke grup ini?',
  'Siapa member grup ini yang paling kamu kagumi dan kenapa?',
  'Apa hal terakhir yang kamu cari di Google?',
  'Kalau bisa mengulang satu hari dalam hidupmu, hari apa itu?',
]
const DARES = [
  'Kirim voice note menyanyikan lagu favoritmu 10 detik.',
  'Ganti foto profilmu jadi emoji ini 😂 selama 1 jam.',
  'Ketik "aku sayang grup ini" 3 kali di chat.',
  'Ceritakan lelucon paling garing yang kamu tahu.',
  'Kirim foto benda paling aneh di kamarmu sekarang.',
]
const WORD_THEMES = [
  { tema: 'Buah-buahan', huruf: 'M', contoh: 'mangga, melon, markisa' },
  { tema: 'Hewan', huruf: 'K', contoh: 'kucing, kuda, koala' },
  { tema: 'Makanan Indonesia', huruf: 'S', contoh: 'soto, sate, sop' },
  { tema: 'Benda di rumah', huruf: 'B', contoh: 'bantal, baskom, buku' },
  { tema: 'Profesi', huruf: 'D', contoh: 'dokter, dosen, desainer' },
]
const ROAST_SCORE = (text) => {
  const words = String(text).split(/\s+/).filter(Boolean)
  const uniq = new Set(words.map((w) => w.toLowerCase())).size
  return Math.min(10, Math.round(words.length / 2) + Math.min(4, Math.floor(uniq / 4)))
}

const sessions = new Map() // `${chat}:${game}` -> state
function getSession(chat, game) { return sessions.get(`${chat}:${game}`) }
function setSession(chat, game, s) { sessions.set(`${chat}:${game}`, s) }
function clearSession(chat, game) { sessions.delete(`${chat}:${game}`) }
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
const nameOf = (jid) => '@' + String(jid || '').split('@')[0]

function parseArgs(m, ctx) {
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  if (!text && Array.isArray(ctx.args)) text = ctx.args.join(' ')
  return { command, text: text.trim(), args: text.trim().split(/\s+/).filter(Boolean) }
}
async function participantsOf(m, ctx) {
  const p = ctx.participants || m.participants || []
  const list = (Array.isArray(p) ? p : []).map((x) => typeof x === 'string' ? x : (x?.id || x?.jid || '')).filter(Boolean)
  if (list.length) return list
  const conn = ctx.conn || ctx.sock
  try {
    const meta = conn?.groupMetadata ? await conn.groupMetadata(m.chat) : null
    return (meta?.participants || []).map((x) => x?.id || x?.jid).filter(Boolean)
  } catch { return [] }
}

function bingoCard() {
  const nums = shuffle(Array.from({ length: 75 }, (_, i) => i + 1))
  const card = []
  for (let r = 0; r < 5; r++) card.push(nums.slice(r * 5, r * 5 + 5))
  card[2][2] = '★'
  return card
}
function bingoText(card, drawn) {
  return card.map((row) => row.map((n) => (n === '★' || drawn.has(n) ? `[${String(n).padStart(2, ' ')}]` : ` ${String(n).padStart(2, ' ')} `)).join('')).join('\n')
}
function bingoWin(card, drawn) {
  const hit = (n) => n === '★' || drawn.has(n)
  for (let r = 0; r < 5; r++) if (card[r].every(hit)) return true
  for (let c = 0; c < 5; c++) if (card.every((row) => hit(row[c]))) return true
  if ([0, 1, 2, 3, 4].every((i) => hit(card[i][i]))) return true
  if ([0, 1, 2, 3, 4].every((i) => hit(card[i][4 - i]))) return true
  return false
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'mjg': 'emojiguess', 'mos': 'mostlikely', 'rap': 'rapbattle', 'rstb': 'roastbattle', 'spn': 'spinbottle', 'stry': 'storybuild', 'sty': 'storyrelay', 'two': 'twotruths', 'word': 'wordbomb' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const { command, text, args } = parseArgs(m, ctx)
  const cmd = command
  try {
    if (!m.isGroup) { await m.reply('Game ini hanya bisa dimainkan di grup.'); return }
    const sub = (args[0] || '').toLowerCase()
    const rest = args.slice(1).join(' ')

    if (cmd === 'bingo') {
      const s = getSession(m.chat, 'bingo')
      if (sub === 'start') {
        if (s) { await m.reply('Bingo sudah berjalan. Ketik .bingo stop untuk mengakhiri.'); return }
        setSession(m.chat, 'bingo', { players: {}, drawn: new Set(), started: Date.now() })
        await m.reply('🎱 Bingo dimulai! Ketik .bingo join untuk ikut, .bingo card untuk lihat kartumu, .bingo draw untuk mengundi nomor.')
        return
      }
      if (!s) { await m.reply('Belum ada game bingo. Mulai dengan .bingo start'); return }
      if (sub === 'join') {
        if (s.players[m.sender]) { await m.reply('Kamu sudah ikut. Lihat kartumu: .bingo card'); return }
        s.players[m.sender] = bingoCard()
        await m.reply(`${nameOf(m.sender)} bergabung! Kartumu:\n${bingoText(s.players[m.sender], s.drawn)}`)
        return
      }
      if (sub === 'card') {
        if (!s.players[m.sender]) { await m.reply('Kamu belum join. Ketik .bingo join'); return }
        await m.reply(`Kartu bingo kamu:\n${bingoText(s.players[m.sender], s.drawn)}\nNomor terundi: ${[...s.drawn].join(', ') || '(belum ada)'}`)
        return
      }
      if (sub === 'draw') {
        const remaining = Array.from({ length: 75 }, (_, i) => i + 1).filter((n) => !s.drawn.has(n))
        if (!remaining.length) { await m.reply('Semua nomor sudah terundi!'); return }
        const n = pick(remaining)
        s.drawn.add(n)
        const winners = Object.entries(s.players).filter(([, card]) => bingoWin(card, s.drawn)).map(([id]) => id)
        await m.reply(`🎱 Nomor terundi: *${n}*${winners.length ? `\n\n🏆 BINGO! Pemenang: ${winners.map(nameOf).join(', ')}` : ''}`)
        if (winners.length) clearSession(m.chat, 'bingo')
        return
      }
      if (sub === 'stop') { clearSession(m.chat, 'bingo'); await m.reply('Bingo dihentikan.'); return }
      await m.reply('.bingo start | join | draw | card | stop')
      return
    }

    if (cmd === 'emojiguess') {
      const s = getSession(m.chat, 'emojiguess')
      if (sub === 'start') {
        const q = pick(EMOJI_Q)
        setSession(m.chat, 'emojiguess', { q, tries: 0 })
        await m.reply(`🎬 Tebak judul dari emoji ini:\n\n${q.q}\n\nJawab: .emojiguess <jawaban> | .emojiguess hint | .emojiguess stop`)
        return
      }
      if (!s) { await m.reply('Belum ada soal. Mulai dengan .emojiguess start'); return }
      if (sub === 'hint') { await m.reply(`💡 Petunjuk: ${s.q.hint}`); return }
      if (sub === 'stop') { clearSession(m.chat, 'emojiguess'); await m.reply(`Game dihentikan. Jawabannya: ${s.q.a}`); return }
      const guess = text.toLowerCase()
      s.tries++
      if (guess.includes(s.q.a)) { clearSession(m.chat, 'emojiguess'); await m.reply(`🎉 Benar! Jawabannya *${s.q.a}* — ditebak ${nameOf(m.sender)} dalam ${s.tries} percobaan.`); return }
      await m.reply('❌ Belum tepat, coba lagi! (.emojiguess hint untuk petunjuk)')
      return
    }

    if (cmd === 'mostlikely') {
      const s = getSession(m.chat, 'mostlikely')
      if (sub === 'start') {
        const q = pick(MOSTLIKELY_Q)
        setSession(m.chat, 'mostlikely', { q, votes: {} })
        await m.reply(`🤔 Most Likely To...\n\n*${q}*\n\nVote: .mostlikely vote @user | .mostlikely result | .mostlikely stop`)
        return
      }
      if (!s) { await m.reply('Belum ada voting. Mulai dengan .mostlikely start'); return }
      if (sub === 'vote') {
        const target = m.mentionedJid?.[0]
        if (!target) { await m.reply('Contoh: .mostlikely vote @user'); return }
        s.votes[m.sender] = target
        await m.reply(`Vote ${nameOf(m.sender)} tercatat untuk ${nameOf(target)}.`)
        return
      }
      if (sub === 'result') {
        const tally = {}
        for (const v of Object.values(s.votes)) tally[v] = (tally[v] || 0) + 1
        const rows = Object.entries(tally).sort((a, b) => b[1] - a[1])
        if (!rows.length) { await m.reply('Belum ada vote.'); return }
        await m.reply(`📊 Hasil Most Likely — *${s.q}*\n` + rows.map(([id, n]) => `${nameOf(id)}: ${n} vote`).join('\n'))
        return
      }
      if (sub === 'stop') { clearSession(m.chat, 'mostlikely'); await m.reply('Voting most likely dihentikan.'); return }
      await m.reply('.mostlikely start | vote @user | result | stop')
      return
    }

    if (cmd === 'nhiegc') {
      const s = getSession(m.chat, 'nhie')
      if (!sub || sub === 'start') {
        const stmt = pick(NHIE_STMTS)
        setSession(m.chat, 'nhie', { stmt, pernah: new Set(), belum: new Set() })
        await m.reply(`🙋 Never Have I Ever:\n\n*${stmt}*\n\nJawab: .nhiegc pernah | .nhiegc belum | .nhiegc result | .nhiegc stop`)
        return
      }
      if (!s) { await m.reply('Belum ada statement. Mulai dengan .nhiegc start'); return }
      if (sub === 'pernah' || sub === 'belum') {
        s.pernah.delete(m.sender); s.belum.delete(m.sender)
        s[sub].add(m.sender)
        await m.reply(`Tercatat: ${nameOf(m.sender)} — ${sub}.`)
        return
      }
      if (sub === 'result') {
        await m.reply(`📊 Hasil NHIE — *${s.stmt}*\nPernah (${s.pernah.size}): ${[...s.pernah].map(nameOf).join(', ') || '-'}\nBelum (${s.belum.size}): ${[...s.belum].map(nameOf).join(', ') || '-'}`)
        return
      }
      if (sub === 'stop') { clearSession(m.chat, 'nhie'); await m.reply('Game NHIE dihentikan.'); return }
      await m.reply('.nhiegc start | pernah | belum | result | stop')
      return
    }

    if (cmd === 'rapbattle') {
      const s = getSession(m.chat, 'rapbattle')
      if (sub === 'start') {
        const lawan = m.mentionedJid?.[0]
        if (!lawan) { await m.reply('Contoh: .rapbattle start @lawan'); return }
        if (lawan === m.sender) { await m.reply('Lawan tidak boleh diri sendiri.'); return }
        setSession(m.chat, 'rapbattle', { p1: m.sender, p2: lawan, bars: { [m.sender]: [], [lawan]: [] }, votes: {} })
        await m.reply(`🎤 Rap battle dimulai!\n${nameOf(m.sender)} VS ${nameOf(lawan)}\n\nMasing-masing kirim baris rap: .rapbattle <baris rap>\nLalu grup vote: .rapbattle vote @user | .rapbattle result | .rapbattle stop`)
        return
      }
      if (!s) { await m.reply('Belum ada rap battle. Mulai dengan .rapbattle start @lawan'); return }
      if (sub === 'vote') {
        const target = m.mentionedJid?.[0]
        if (!target || ![s.p1, s.p2].includes(target)) { await m.reply('Vote salah satu peserta battle.'); return }
        s.votes[m.sender] = target
        await m.reply(`Vote ${nameOf(m.sender)} tercatat untuk ${nameOf(target)}.`)
        return
      }
      if (sub === 'result') {
        const tally = { [s.p1]: 0, [s.p2]: 0 }
        for (const v of Object.values(s.votes)) if (v in tally) tally[v]++
        await m.reply(`🏆 Hasil rap battle:\n${nameOf(s.p1)}: ${tally[s.p1]} vote (${(s.bars[s.p1] || []).length} baris)\n${nameOf(s.p2)}: ${tally[s.p2]} vote (${(s.bars[s.p2] || []).length} baris)\n${tally[s.p1] === tally[s.p2] ? 'Seri!' : `Pemenang: ${nameOf(tally[s.p1] > tally[s.p2] ? s.p1 : s.p2)}`}`)
        return
      }
      if (sub === 'stop') { clearSession(m.chat, 'rapbattle'); await m.reply('Rap battle dihentikan.'); return }
      if ([s.p1, s.p2].includes(m.sender)) {
        s.bars[m.sender].push(text)
        await m.reply(`🎤 ${nameOf(m.sender)}:\n"${text}"`)
        return
      }
      await m.reply('Kamu bukan peserta battle ini. Penonton bisa vote: .rapbattle vote @user')
      return
    }

    if (cmd === 'roastbattle') {
      const s = getSession(m.chat, 'roastbattle')
      if (sub === 'challenge') {
        const lawan = m.mentionedJid?.[0]
        if (!lawan) { await m.reply('Contoh: .roastbattle challenge @user'); return }
        setSession(m.chat, 'roastbattle', { challenger: m.sender, target: lawan, accepted: false, roasts: {} })
        await m.reply(`🔥 ${nameOf(m.sender)} menantang ${nameOf(lawan)} roast battle!\n${nameOf(lawan)}, ketik .roastbattle accept untuk menerima.`)
        return
      }
      if (!s) { await m.reply('Belum ada tantangan. Mulai dengan .roastbattle challenge @user'); return }
      if (sub === 'accept') {
        if (m.sender !== s.target) { await m.reply('Hanya yang ditantang yang bisa menerima.'); return }
        s.accepted = true
        await m.reply(`🔥 Tantangan diterima! Kirim roast kalian: .roastbattle submit <roast>\nLalu .roastbattle result untuk penilaian.`)
        return
      }
      if (sub === 'submit') {
        if (!s.accepted) { await m.reply('Tunggu lawan menerima tantangan dulu (.roastbattle accept).'); return }
        if (![s.challenger, s.target].includes(m.sender)) { await m.reply('Kamu bukan peserta battle ini.'); return }
        if (!rest) { await m.reply('Contoh: .roastbattle submit <roast kamu>'); return }
        s.roasts[m.sender] = rest
        await m.reply(`Roast ${nameOf(m.sender)} tercatat. ${Object.keys(s.roasts).length === 2 ? 'Kedua roast masuk — ketik .roastbattle result!' : 'Menunggu roast lawan...'}`)
        return
      }
      if (sub === 'result') {
        const a = s.roasts[s.challenger], b = s.roasts[s.target]
        if (!a || !b) { await m.reply('Belum lengkap — kedua peserta harus submit roast dulu.'); return }
        const sa = ROAST_SCORE(a), sb = ROAST_SCORE(b)
        await m.reply(`🏆 Hasil roast battle (penilaian lokal: panjang + variasi kata):\n${nameOf(s.challenger)}: ${sa}/10 — "${a}"\n${nameOf(s.target)}: ${sb}/10 — "${b}"\n${sa === sb ? 'Seri!' : `Pemenang: ${nameOf(sa > sb ? s.challenger : s.target)}`}`)
        return
      }
      if (sub === 'stop') { clearSession(m.chat, 'roastbattle'); await m.reply('Roast battle dihentikan.'); return }
      await m.reply('.roastbattle challenge @user | accept | submit <roast> | result | stop')
      return
    }

    if (cmd === 'spinbottle') {
      const s = getSession(m.chat, 'spinbottle')
      if (sub === 'spin') {
        const members = await participantsOf(m, ctx)
        if (members.length < 2) { await m.reply('Butuh minimal 2 member di grup.'); return }
        const target = pick(members.filter((x) => x !== m.sender))
        setSession(m.chat, 'spinbottle', { target, by: m.sender })
        await m.reply(`🍾 Botol berhenti di ${nameOf(target)}!\n${nameOf(target)}, pilih: .spinbottle truth | .spinbottle dare`)
        return
      }
      if (!s) { await m.reply('Putar dulu: .spinbottle spin'); return }
      if (sub === 'truth') { await m.reply(`❓ Truth untuk ${nameOf(s.target)}:\n${pick(TRUTHS)}`); return }
      if (sub === 'dare') { await m.reply(`😈 Dare untuk ${nameOf(s.target)}:\n${pick(DARES)}`); return }
      if (sub === 'stop') { clearSession(m.chat, 'spinbottle'); await m.reply('Spin the bottle dihentikan.'); return }
      await m.reply('.spinbottle spin | truth | dare | stop')
      return
    }

    if (cmd === 'storybuild' || cmd === 'storyrelay') {
      const key = cmd
      const s = getSession(m.chat, key)
      if (sub === 'start') {
        if (s) { await m.reply('Cerita sudah berjalan. Ketik .storybuild read / .storybuild end'); return }
        setSession(m.chat, key, { tema: rest || 'bebas', lines: [], by: {} })
        await m.reply(`📖 Cerita bersama dimulai! Tema: *${rest || 'bebas'}*\n\nTiap member sambung 1 kalimat: .${cmd} add <kalimat>${cmd === 'storyrelay' ? ' (atau langsung .storyrelay <kalimat>)' : ''}\nLihat cerita: .${cmd} read | Selesai: .${cmd} ${cmd === 'storybuild' ? 'end' : 'stop'}`)
        return
      }
      if (!s) { await m.reply(`Belum ada cerita. Mulai dengan .${cmd} start [tema]`); return }
      if (sub === 'read') {
        await m.reply(`📖 Cerita "${s.tema}" (${s.lines.length} kalimat):\n${s.lines.map((l, i) => `${i + 1}. ${l}`).join('\n') || '(masih kosong)'}`)
        return
      }
      if (sub === 'end' || sub === 'stop' || sub === 'summary') {
        const full = s.lines.join(' ')
        clearSession(m.chat, key)
        await m.reply(`📖 Cerita selesai! (${s.lines.length} kalimat)\n${full || '(tidak ada kalimat)'}`)
        return
      }
      const sentence = sub === 'add' ? rest : text
      if (!sentence) { await m.reply(`Contoh: .${cmd} add <kalimat>`); return }
      s.lines.push(sentence)
      await m.reply(`Kalimat #${s.lines.length} ditambahkan oleh ${nameOf(m.sender)}.`)
      return
    }

    if (cmd === 'twotruths') {
      const s = getSession(m.chat, 'twotruths')
      if (sub === 'submit') {
        const parts = rest.split('|').map((x) => x.trim()).filter(Boolean)
        if (parts.length !== 3 || !parts.some((p) => p.startsWith('*'))) { await m.reply('Contoh: .twotruths submit <pernyataan 1> | <pernyataan 2> | *<yang bohong> (tandai * di depan yang bohong)'); return }
        if (!s) setSession(m.chat, 'twotruths', { subs: {}, guesses: {} })
        const st = getSession(m.chat, 'twotruths')
        st.subs[m.sender] = parts
        await m.reply(`3 pernyataan ${nameOf(m.sender)} tercatat. Member lain tebak: .twotruths guess @user <nomor 1-3> | .twotruths list | .twotruths reveal`)
        return
      }
      if (!s) { await m.reply('Belum ada pernyataan. Mulai dengan .twotruths submit <1> | <2> | *<3>'); return }
      if (sub === 'list') {
        const rows = Object.entries(s.subs).map(([id, parts]) => `${nameOf(id)}:\n${parts.map((p, i) => `  ${i + 1}. ${p.replace(/^\*/, '')}`).join('\n')}`).join('\n')
        await m.reply(`📝 Pernyataan yang masuk:\n${rows || '(kosong)'}`)
        return
      }
      if (sub === 'guess') {
        const target = m.mentionedJid?.[0]
        const num = parseInt(args[2] || args[1], 10)
        if (!target || !s.subs[target] || !num || num < 1 || num > 3) { await m.reply('Contoh: .twotruths guess @user 2'); return }
        const lieIdx = s.subs[target].findIndex((p) => p.startsWith('*')) + 1
        s.guesses[`${m.sender}:${target}`] = num
        await m.reply(num === lieIdx ? `🎉 Benar! Pernyataan #${num} dari ${nameOf(target)} memang bohong.` : `❌ Salah — coba lagi! (jawaban dibuka lewat .twotruths reveal)`)
        return
      }
      if (sub === 'reveal') {
        const rows = Object.entries(s.subs).map(([id, parts]) => `${nameOf(id)}: yang bohong = #${parts.findIndex((p) => p.startsWith('*')) + 1} (${parts.find((p) => p.startsWith('*')).replace(/^\*/, '')})`).join('\n')
        await m.reply(`🔍 Jawaban:\n${rows}`)
        return
      }
      if (sub === 'stop') { clearSession(m.chat, 'twotruths'); await m.reply('Game two truths one lie dihentikan.'); return }
      await m.reply('.twotruths submit <1> | <2> | *<3> | guess @user <nomor> | list | reveal | stop')
      return
    }

    if (cmd === 'wordbomb') {
      const s = getSession(m.chat, 'wordbomb')
      if (sub === 'start') {
        if (s) { await m.reply('Wordbomb sudah berjalan.'); return }
        const theme = pick(WORD_THEMES)
        const st = { theme, players: {}, words: new Set(), timer: null }
        st.timer = setTimeout(() => { clearSession(m.chat, 'wordbomb') }, 120000)
        if (typeof st.timer.unref === 'function') st.timer.unref()
        setSession(m.chat, 'wordbomb', st)
        await m.reply(`💣 Wordbomb dimulai!\nTema: *${theme.tema}* — kata harus diawali huruf *${theme.huruf}* (contoh: ${theme.contoh})\n\nIkut: .wordbomb join | Jawab: .wordbomb <kata> | .wordbomb stats | .wordbomb stop (otomatis berhenti 2 menit)`)
        return
      }
      if (!s) { await m.reply('Belum ada game. Mulai dengan .wordbomb start'); return }
      if (sub === 'join') {
        if (s.players[m.sender] === undefined) s.players[m.sender] = 0
        await m.reply(`${nameOf(m.sender)} bergabung ke wordbomb!`)
        return
      }
      if (sub === 'stats') {
        const rows = Object.entries(s.players).sort((a, b) => b[1] - a[1]).map(([id, n]) => `${nameOf(id)}: ${n} kata`).join('\n') || '(belum ada pemain)'
        await m.reply(`💣 Wordbomb — tema ${s.theme.tema} (huruf ${s.theme.huruf})\nKata terpakai: ${s.words.size}\n${rows}`)
        return
      }
      if (sub === 'stop') { if (s.timer) clearTimeout(s.timer); clearSession(m.chat, 'wordbomb'); await m.reply('Wordbomb dihentikan.'); return }
      const word = sub
      if (!/^[a-z]+$/i.test(word)) { await m.reply('.wordbomb start | join | <kata> | stats | stop'); return }
      if (s.players[m.sender] === undefined) { await m.reply('Ikut dulu: .wordbomb join'); return }
      if (!word.toLowerCase().startsWith(s.theme.huruf.toLowerCase())) { await m.reply(`❌ Kata harus diawali huruf ${s.theme.huruf}.`); return }
      if (s.words.has(word.toLowerCase())) { await m.reply('❌ Kata sudah dipakai.'); return }
      s.words.add(word.toLowerCase())
      s.players[m.sender]++
      await m.reply(`✅ "${word}" diterima! ${nameOf(m.sender)}: ${s.players[m.sender]} kata.`)
      return
    }

    await m.reply('Perintah tidak dikenal.')
  } catch (e) {
    await m.reply(`❌ ${cmd} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

const config = {
  name: 'bingo',
  alias: [...COMMANDS.slice(1), 'mjg', 'mos', 'rap', 'rstb', 'spn', 'stry', 'sty', 'two', 'word'],
  category: 'group',
  description: 'Game grup: bingo, tebak emoji, most likely, never have I ever, rap battle, roast battle, spin bottle, cerita bersama, two truths, wordbomb',
  usage: '.bingo start|join|draw|card|stop — lihat tiap game',
}
handler.command = [...COMMANDS, "mjg", "mos", "rap", "rstb", "spn", "stry", "sty", "two", "word"]
handler.help = ['bingo start|join|draw|card|stop', 'emojiguess start|<jawaban>|hint|stop', 'mostlikely start|vote @user|result|stop', 'nhiegc start|pernah|belum|result|stop', 'rapbattle start @lawan|<baris>|vote @user|result|stop', 'roastbattle challenge @user|accept|submit <roast>|result|stop', 'spinbottle spin|truth|dare|stop', 'storybuild start [tema]|add <kalimat>|read|end', 'storyrelay start|<kalimat>|read|stop', 'twotruths submit <1>|<2>|*<3>|guess @user <nomor>|list|reveal|stop', 'wordbomb start|join|<kata>|stats|stop']
handler.tags = ['group']
handler.group = true

module.exports = handler