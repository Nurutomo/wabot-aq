// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage10-BatchF] Patch: emoticon lokal; init field bibit/buah (0); hapus ledger global.db.data.bots.stock (tidak ada di target). Bibit dibeli lewat marketplace.js (.buyfood).
// [Stage10-BatchF] Pengganti global.rpg.emoticon (tidak ada di target).
const EMO = { pisang: '\u{1F34C}', anggur: '\u{1F347}', mangga: '\u{1F96D}', jeruk: '\u{1F34A}', apel: '\u{1F34E}', bibitpisang: '\u{1F331}', bibitanggur: '\u{1F331}', bibitmangga: '\u{1F331}', bibitjeruk: '\u{1F331}', bibitapel: '\u{1F331}', money: '\u{1F4B0}', wood: '\u{1FAB5}', rock: '\u{1FAA8}', string: '\u{1F9F5}', iron: '\u{26D3}\u{FE0F}', trash: '\u{1F5D1}\u{FE0F}', limit: '\u{1F3AB}', diamond: '\u{1F48E}', banteng: '\u{1F402}', harimau: '\u{1F405}', gajah: '\u{1F418}', kambing: '\u{1F410}', panda: '\u{1F43C}', buaya: '\u{1F40A}', kerbau: '\u{1F403}', sapi: '\u{1F404}', monyet: '\u{1F412}', ayam: '\u{1F414}', babi: '\u{1F416}', babihutan: '\u{1F417}' }
const emoticon = (s) => EMO[s] || '\u2726'
const timeout = 1800000

let handler = async (m, { conn, usedPrefix, text }) => {
    let user = global.db.data.users[m.sender]
    for (const k of ['pisang','anggur','mangga','jeruk','apel','bibitpisang','bibitanggur','bibitmangga','bibitjeruk','bibitapel']) user[k] = user[k] || 0
    let lastTime = user.lastberkebon || 0
    let timeDiff = new Date() - lastTime
    let timeLeft = timeout - timeDiff

    if (timeDiff < timeout) {
        return conn.reply(m.chat, `Mohon Menunggu Selama ${clockString(timeLeft)} Untuk Berkebun Kembali...`, m)
    }

    if (user.bibitpisang < 100 || user.bibitanggur < 100 || user.bibitmangga < 100 || user.bibitjeruk < 100 || user.bibitapel < 100) {
        let neededSeeds = `
📮 Kamu Membutuhkan Bibit:
${user.bibitpisang < 100 ? `${emoticon("bibitpisang")} BibitPisang: ${100 - user.bibitpisang}` : ''}
${user.bibitanggur < 100 ? `${emoticon("bibitanggur")} BibitAnggur: ${100 - user.bibitanggur}` : ''}
${user.bibitmangga < 100 ? `${emoticon("bibitmangga")} BibitMangga: ${100 - user.bibitmangga}` : ''}
${user.bibitjeruk < 100 ? `${emoticon("bibitjeruk")} BibitJeruk: ${100 - user.bibitjeruk}` : ''}
${user.bibitapel < 100 ? `${emoticon("bibitapel")} BibitApel: ${100 - user.bibitapel}` : ''}`.trim()

        return conn.reply(m.chat, neededSeeds, m)
    }

    let hasilPanen = {
        pisang: Math.floor(Math.random() * 100),
        anggur: Math.floor(Math.random() * 100),
        mangga: Math.floor(Math.random() * 100),
        jeruk: Math.floor(Math.random() * 100),
        apel: Math.floor(Math.random() * 100)
    }

    let hasilPanenMessage = `⌛ Hasil Panen Kamu
${emoticon("pisang")} Pisang: ${hasilPanen.pisang}
${emoticon("anggur")} Anggur: ${hasilPanen.anggur}
${emoticon("mangga")} Mangga: ${hasilPanen.mangga}
${emoticon("jeruk")} Jeruk: ${hasilPanen.jeruk}
${emoticon("apel")} Apel: ${hasilPanen.apel}`

    Object.keys(hasilPanen).forEach(key => {
        user[key] += hasilPanen[key]
        user[`bibit${key}`] -= 100
    })

    user.lastberkebon = new Date() * 1

    conn.reply(m.chat, 'Sedang Menanam Bibit...', m)
    setTimeout(() => {
        conn.reply(m.chat, hasilPanenMessage.trim(), m)
    }, 20000)
}

handler.help = ['berkebun']
handler.tags = ['rpg']
// [Audit bentrok 2026-12-04] dijangkarkan (alias 'berkebun' milik rpg/berladang.js).
handler.command = /^(berkebun|berkebon|berk|brkb)$/i
handler.register = true
handler.group = true
handler.rpg = true
handler.energy = 5
module.exports = handler
function clockString(ms) {
    let h = Math.floor(ms / 3600000)
    let m = Math.floor(ms / 60000) % 60
    let s = Math.floor(ms / 1000) % 60
    return [h, m, s].map(v => v.toString().padStart(2, '0')).join(':')
}