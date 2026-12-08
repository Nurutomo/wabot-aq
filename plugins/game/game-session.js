// Adaptasi Stage 2 Batch B (2026-11-28) — sumber: HITOSHIMD-V4 plugins/game/game-session.js (MIT, © Kureza MD).
// Penangkap jawaban global untuk game kuis HITOSHIMD (tebakbendera/sambungkata/susunkata via lib/game.js).
// Perubahan dari sumber:
// - Kontrak dispatcher sumber (Reply/botNumber/prefix dari framework) dipetakan ke wabot-aq:
//   Reply(text[, mentions]) -> m.reply; botNumber -> conn.user.jid; prefix -> global.prefix (RegExp target).
// - Hook before HANYA bereaksi bila ada sesi di global.gameSessions[m.chat]; diam untuk pesan lain.
//   Pesan ber-prefix (.jawab/.nyerah/...) dilewati hook dan ditangani command handler di bawah,
//   supaya tidak dobel-balas (handler target tidak menghentikan dispatch bila before mengembalikan true).
// - m.quoted target tidak punya .id/.fromMe/.caption: dipetakan dari m.msg.contextInfo.stanzaId,
//   context.participant (m.quoted.sender), dan m.quoted.msg.caption.
// - TIDAK perlu entri GAME_HOOK_ALLOWLIST di lib/plugin-compat.js: file ini plugin biasa di
//   plugins/game/, hook-nya jalan lewat handler.js seperti *_answer.js target lainnya.
//
// PERBAIKAN §6 (2026-11-29, fix-section6): file ini kini SATU-SATUNYA penangkap
// `.jawab`/`.nyerah`/`.menyerah` + hook `before` untuk sesi `global.gameSessions`.
// `plugins/game/hitoshi-game-answer.js` (Batch C) sudah dipensiunkan: pendaftarannya
// dicabut (file tinggal stub berkomentar) supaya `.jawab` tidak diproses dua kali
// (jawaban benar + pesan "tidak ada game") dan hadiah tidak lagi bergantung urutan load.
// Hadiah disatukan ke +500 XP — standar target (asahotak/caklontong/tebakkata/
// tebakkimia/tebaklirik/family100 masing-masing +500 XP per jawaban benar) —
// menggantikan hadiah lama file ini (+1-5 limit acak, bukan standar target).
// Engine kuis juga disatukan: `lib/game.js` adalah satu-satunya implementasi
// startGame; `plugins/game/_hitoshi-engine.js` kini hanya shim delegasi tipis
// (tanda tangan lama dipertahankan untuk 9 game Batch C) — lihat file itu.
'use strict'

const XP_REWARD = 500

let handler = async (m, { conn, command, args }) => {
    const Reply = (text, mentions) => (Array.isArray(mentions) && mentions.length ? m.reply(String(text), m.chat, { mentions }) : m.reply(String(text)))
    global.gameSessions = global.gameSessions || {}
    if (command === 'nyerah' || command === 'menyerah') {
        if (global.gameSessions && global.gameSessions[m.chat]) {
            let session = global.gameSessions[m.chat]
            clearTimeout(session.timeout)
            let jawabanTampil = Array.isArray(session.jawaban) ? session.jawaban.join(' / ') : session.jawaban
            Reply(`🏳️ Yah, kamu menyerah!\nJawabannya adalah: *${jawabanTampil}*`)
            delete global.gameSessions[m.chat]
        } else {
            Reply('Tidak ada game yang sedang berlangsung untuk diserahkan.')
        }
    } else if (command === 'jawab') {
        if (global.gameSessions && global.gameSessions[m.chat]) {
            const session = global.gameSessions[m.chat]
            const answerInput = (args || []).join(' ').toLowerCase().trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            if (!answerInput) return Reply('Ketik jawaban kamu! Contoh: *.jawab <jawaban>*')

            const jawabanBenar = session.jawaban
            let benar = false
            if (Array.isArray(jawabanBenar)) {
                benar = jawabanBenar.some(j => {
                    const jClean = String(j).toLowerCase().trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
                    return answerInput === jClean || answerInput.includes(jClean)
                })
            } else {
                const jClean = String(jawabanBenar).toLowerCase().trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
                benar = (answerInput === jClean) || answerInput.includes(jClean)
            }

            if (benar) {
                clearTimeout(session.timeout)
                let jawabanTampil = Array.isArray(jawabanBenar) ? jawabanBenar.join(' / ') : jawabanBenar
                const u = global.db && global.db.data && global.db.data.users ? global.db.data.users[m.sender] : null
                if (u) u.exp = (u.exp || 0) + XP_REWARD

                Reply(`✅ *Jawaban Benar!* \nJawabannya adalah: *${jawabanTampil}*\n\nSelamat kepada @${m.sender.split('@')[0]}! 🎉\n🎁 Kamu mendapatkan hadiah *+${XP_REWARD} XP!*`, [m.sender])
                delete global.gameSessions[m.chat]
            } else {
                Reply('❌ *Jawaban Salah* untuk soal ini. Coba lagi!')
            }
        } else {
            Reply('❌ Tidak ada game yang sedang aktif di chat ini.')
        }
    }
}

handler.command = ['nyerah', 'menyerah', 'jawab']
handler.help = ['jawab <teks>', 'nyerah']
handler.tags = ['game']

handler.before = async (m, { conn }) => {
    const Reply = (text, mentions) => (Array.isArray(mentions) && mentions.length ? m.reply(String(text), m.chat, { mentions }) : m.reply(String(text)))
    const botJid = (conn && conn.user && (conn.user.jid || conn.user.id)) || ''
    global.gameSessions = global.gameSessions || {}
    if (!global.gameSessions[m.chat]) return

    const session = global.gameSessions[m.chat]
    if (m.sender === botJid) return

    const rawText = (m.text || m.body || '').trim()
    if (!rawText) return
    // Pesan ber-prefix (.jawab/.nyerah/dll.) ditangani command handler, bukan hook ini.
    if (global.prefix instanceof RegExp && global.prefix.test(rawText)) return

    // m.quoted target: { sender, text, msg, ... } — tanpa .id/.fromMe/.caption.
    const quotedMsg = m.quoted ? {
        id: (m.msg && m.msg.contextInfo && m.msg.contextInfo.stanzaId) || null,
        sender: m.quoted.sender,
        fromMe: m.quoted.sender === botJid,
        text: m.quoted.text || '',
        caption: (m.quoted.msg && m.quoted.msg.caption) || m.quoted.text || '',
    } : null

    // Check if the user is replying to the game question
    const isReplyToGame = quotedMsg && (
        (session.messageId && quotedMsg.id === session.messageId) ||
        quotedMsg.fromMe ||
        quotedMsg.sender === botJid ||
        (quotedMsg.text && quotedMsg.text.includes('60 detik')) ||
        (quotedMsg.caption && quotedMsg.caption.includes('60 detik')) ||
        (quotedMsg.text && session.gameType && quotedMsg.text.toLowerCase().includes(session.gameType.toLowerCase())) ||
        (quotedMsg.caption && session.gameType && quotedMsg.caption.toLowerCase().includes(session.gameType.toLowerCase()))
    )

    // Normalize user's answer (strip bare 'jawab ' prefix; '.jawab ' sudah ditangani command handler)
    let cleanAnswer = rawText.toLowerCase().trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    if (cleanAnswer.startsWith('jawab ')) {
        cleanAnswer = cleanAnswer.slice(6).trim()
    }

    const jawabanBenar = session.jawaban
    let benar = false

    if (Array.isArray(jawabanBenar)) {
        benar = jawabanBenar.some(j => {
            const jClean = String(j).toLowerCase().trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            return cleanAnswer === jClean || cleanAnswer.includes(jClean) || (jClean.length >= 4 && cleanAnswer.startsWith(jClean))
        })
    } else {
        const jClean = String(jawabanBenar).toLowerCase().trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        benar = (cleanAnswer === jClean) || cleanAnswer.includes(jClean) || (jClean.length >= 4 && cleanAnswer.startsWith(jClean))
    }

    if (benar) {
        clearTimeout(session.timeout)
        let jawabanTampil = Array.isArray(jawabanBenar) ? jawabanBenar.join(' / ') : jawabanBenar
        const u = global.db && global.db.data && global.db.data.users ? global.db.data.users[m.sender] : null
        if (u) u.exp = (u.exp || 0) + XP_REWARD

        Reply(`✅ *Jawaban Benar!* \nJawabannya adalah: *${jawabanTampil}*\n\nSelamat kepada @${m.sender.split('@')[0]}! 🎉\n🎁 Kamu mendapatkan hadiah *+${XP_REWARD} XP!*`, [m.sender])

        delete global.gameSessions[m.chat]
    } else if (isReplyToGame) {
        // Only reply "Jawaban Salah" if the user explicitly replied to the bot's game message
        // Don't flag surrender command as wrong answer
        if (cleanAnswer !== 'nyerah' && cleanAnswer !== 'menyerah' && cleanAnswer !== '.nyerah') {
            Reply('❌ *Jawaban Salah* untuk soal ini. Coba lagi!')
        }
    }
}

module.exports = handler
