// Adaptasi dari ShiraoriBOT-V3 plugins/judi.js (MIT) untuk wabot-aq v2.7.0 (Baileys 7) — 2026-11-28.
// Perubahan:
// - DIPANGKAS ke sabung ayam SAJA: cf, chickenstats, cockfight, sabung.
//   DIBUANG: slot + blackjack (sudah diklaim batch D: blackjack.js; slot tidak masuk batch ini)
//   beserta engine SLOT_*, CARD_* dan state global._bjGames.
// - require ./dompet (applyBankTax/checkWalletCap/notifyWalletCap) -> di-inline minimal.
//   applyBankTax di sumber bernama "pajak" tapi perilakunya BONUS bank +1%/jam (sama seperti
//   bank.js batch ini) — dipertahankan apa adanya. notifyWalletCap diadaptasi ke conn.reply
//   target (sumber memakai conn.sendMessage gaya Baileys v6).
// - require ../database/bankHelper (ensureBank) -> di-inline minimal (hanya field bank).
// - require ../lib/jidUtils -> helper getDbUser inline (DB target pakai key JID penuh).
// - PERBAIKAN BUG SUMBER: pesan hasil memakai variabel `enemyHP` yang tidak pernah
//   didefinisikan (ReferenceError saat cockfight selesai) -> diganti `fight.enemyHP`.
// - CATATAN: ayam didapat lewat `*.buy chicken*` (500 koin) yang TIDAK ADA di target
//   (plugins/rpg/shop.js tidak menjual chicken) — jadi .cockfight akan selalu menjawab
//   "Belum punya ayam!" sampai batch lain menambahkan penjualan chicken. Sama untuk
//   `.buy limitjudi` di pesan limit. Fitur sabungnya sendiri lengkap & siap jalan.
// Perilaku lain dipertahankan. Command: cf, chickenstats, cockfight, sabung.
function getDbUser(jid) { return global.db.data.users[jid] }
// plugins/judi.js — 🎰 SISTEM JUDI (versi pangkas: Sabung Ayam saja)

// ── Helper ────────────────────────────────────────────────────────
function parseBet(input, userMoney) {
    if (!input) return null
    const str = String(input).toLowerCase().trim()
    // 'all' ditangani di caller masing-masing — jangan return userMoney di sini
    if (str === 'all' || str === 'semua') return null
    const num = parseInt(str.replace(/[^0-9]/g, ''))
    if (isNaN(num) || num <= 0) return null
    return num
}
const fmt = n => Number(n || 0).toLocaleString('id-ID')

// ── Helper bank/wallet (di-inline dari Shiraori plugins/dompet.js + database/bankHelper.js) ──
const WALLET_MAX = 10_000_000

function ensureBank(user) {
    if (!user.bank) user.bank = 0
    return user
}

// NB: nama "pajak" menyesatkan — fungsi ini MENAMBAH bonus bank +1%/jam (min 1.000, maks 20.000/jam).
function applyBankTax(user) {
    if (!user || typeof user.bank !== 'number' || user.bank <= 0) return 0
    const now = Date.now()
    if (!user.lastTax) { user.lastTax = now; return 0 }
    const elapsed = (now - user.lastTax) / (60 * 60 * 1000)
    if (elapsed < 0.01) return 0
    let rate = Math.floor(user.bank * 0.01)
    if (rate < 1000) rate = 1000
    if (rate > 20000) rate = 20000
    const bonus = Math.floor(rate * elapsed)
    if (bonus <= 0) return 0
    user.bank    += bonus
    user.lastTax = now
    return bonus
}

function checkWalletCap(user) {
    if (!user || typeof user.money !== 'number') return { triggered: false, excess: 0 }
    if (user.money <= WALLET_MAX) return { triggered: false, excess: 0 }
    const excess = user.money - WALLET_MAX
    user.money   = WALLET_MAX
    user.bank    = (user.bank || 0) + excess
    if (!user.lastTax) user.lastTax = Date.now()
    return { triggered: true, excess }
}

async function notifyWalletCap(conn, senderJid, excess, bankAfter) {
    if (!global._walletCapNotified) global._walletCapNotified = {}
    const now = Date.now()
    if (global._walletCapNotified[senderJid] && (now - global._walletCapNotified[senderJid]) < 3000) return
    global._walletCapNotified[senderJid] = now
    try {
        await conn.reply(senderJid,
            `🏦 *AUTO DEPOSIT*\n\n` +
            `Dompetmu melebihi batas maksimal *10.000.000 koin*!\n\n` +
            `💸 Kelebihan *${fmt(excess)} koin* otomatis dipindah ke bank.\n` +
            `👛 Dompet sekarang: *10.000.000 koin*\n` +
            `🏦 Saldo bank: *${fmt(bankAfter)} koin*\n\n` +
            `_⚠️ Ingat: bank memberi bonus bunga tiap jam!_`)
    } catch (_) {}
}

// ── Total kekayaan (dompet + bank) untuk mode 'all' ──────────────
function totalWealth(user) {
    ensureBank(user)
    return (user.money || 0) + (user.bank || 0)
}

// Kurangi dari dompet dulu, sisanya dari bank
function deductWealth(user, amount) {
    const fromWallet = Math.min(user.money || 0, amount)
    const fromBank   = amount - fromWallet
    user.money = (user.money || 0) - fromWallet
    user.bank  = (user.bank  || 0) - fromBank
}

// Hasil menang masuk ke dompet
function addWealth(user, amount) {
    user.money = (user.money || 0) + amount
}

function ensureUserFields(user) {
    if (!user.money)         user.money = 0
    if (!user.chicken)       user.chicken = null
    if (!user.gamblingStats) user.gamblingStats = { win: 0, lose: 0, totalBet: 0 }
    if (!user.judiCount)     user.judiCount = 0
    if (!user.judiDate)      user.judiDate  = ''
}

async function saveDB() {
    try { await global.db.write() } catch (_) {}
}

// ── Wallet cap helper lokal ────────────────────────────────────────
// Cek + kirim notif setelah menang
async function applyCapAndNotify(user, conn, senderJid) {
    const cap = checkWalletCap(user)
    if (cap.triggered) {
        const jid = senderJid.includes('@') ? senderJid : senderJid + '@s.whatsapp.net'
        notifyWalletCap(conn, jid, cap.excess, user.bank).catch(() => {})
    }
}

// ── Cek & update limit judi harian ───────────────────────────────
const JUDI_LIMIT_BASE = 10

function getJudiLimit(user) {
    const today = new Date().toISOString().slice(0, 10)
    if (user.judiDate !== today) return JUDI_LIMIT_BASE
    return JUDI_LIMIT_BASE + (user.judiBonusLimit || 0)
}

function checkJudiLimit(user) {
    const today = new Date().toISOString().slice(0, 10)
    if (user.judiDate !== today) {
        user.judiDate       = today
        user.judiCount      = 0
        user.judiBonusLimit = 0
    }
    const limit = getJudiLimit(user)
    if (user.judiCount >= limit) {
        return {
            ok: false,
            msg:
                `⛔ *Limit judi harian habis!*\n\n` +
                `📊 Sudah main: *${user.judiCount}/${limit}* kali hari ini\n` +
                `🕛 Reset besok pukul 00.00\n` +
                `💡 Beli tambahan: *.buy limitjudi* (2000 koin = +5 limit)\n\n` +
                `_Gunakan .cf all untuk main tanpa limit!_`
        }
    }
    return { ok: true }
}

// ═══════════════════════════════════════════════════════════════════
//  🐓 SABUNG AYAM
// ═══════════════════════════════════════════════════════════════════
const CHICKEN_NAMES = [
    'Jago Merah','Si Bongkok','Petarung Emas','Cakar Besi',
    'Badai Sayap','Sang Juara','Raja Kandang','Si Kilat',
    'Pendekar Paruh','Ayam Liar'
]

function generateChicken() {
    return {
        name : CHICKEN_NAMES[Math.floor(Math.random() * CHICKEN_NAMES.length)],
        hp   : 80 + Math.floor(Math.random() * 41),
        atk  : 10 + Math.floor(Math.random() * 11),
        def  : 3  + Math.floor(Math.random() * 8),
        spd  : 5  + Math.floor(Math.random() * 11),
        win  : 0, lose: 0, level: 1, exp: 0,
    }
}

function simulateFight(myChicken, enemyChicken) {
    let myHP    = myChicken.hp + myChicken.level * 10
    let enemyHP = enemyChicken.hp + enemyChicken.level * 10
    const log   = []
    let round   = 1

    while (myHP > 0 && enemyHP > 0 && round <= 20) {
        const myFirst = myChicken.spd >= enemyChicken.spd
        function attack(atk, defHP, def) {
            const dmg = Math.max(1, atk.atk + Math.floor(Math.random() * 6) - def.def)
            return { dmg, newHP: Math.max(0, defHP - dmg) }
        }
        if (myFirst) {
            const r1 = attack(myChicken, enemyHP, enemyChicken); enemyHP = r1.newHP
            log.push(`Ronde ${round}: 🐓 serang ${r1.dmg} dmg (musuh HP: ${enemyHP})`)
            if (enemyHP <= 0) break
            const r2 = attack(enemyChicken, myHP, myChicken); myHP = r2.newHP
            log.push(`         Musuh balas ${r2.dmg} dmg (HP kamu: ${myHP})`)
        } else {
            const r1 = attack(enemyChicken, myHP, myChicken); myHP = r1.newHP
            log.push(`Ronde ${round}: Musuh serang ${r1.dmg} dmg (HP kamu: ${myHP})`)
            if (myHP <= 0) break
            const r2 = attack(myChicken, enemyHP, enemyChicken); enemyHP = r2.newHP
            log.push(`         🐓 balas ${r2.dmg} dmg (musuh HP: ${myHP})`)
        }
        round++
    }
    return { win: myHP > enemyHP, myHP: Math.max(0, myHP), enemyHP: Math.max(0, enemyHP), log: log.slice(-6) }
}

// ═══════════════════════════════════════════════════════════════════
//  HANDLER
// ═══════════════════════════════════════════════════════════════════
let handler = async (m, { conn, command, args, usedPrefix }) => {
    const _ALIASMAP = { 'coc': 'cockfight', 'ch': 'chickenstats' }; // Fase 3 FIX-L: alias pendek -> kata asli
    command = _ALIASMAP[String(command).toLowerCase()] || command;
    const cmd  = command.toLowerCase()
    const user = getDbUser(m.sender)
    if (!user) return m.reply('❌ Kamu belum terdaftar! Ketik *.daftar* dulu.')
    ensureUserFields(user)

    // ── CHICKEN STATS ─────────────────────────────────────────────
    if (/^chickenstats$/.test(cmd)) {
        if (!user.chicken) return m.reply(`❌ Belum punya ayam!\nBeli: *.buy chicken* (500 koin)`)
        const c = user.chicken
        return m.reply(
            `╔══════════════════╗\n` +
            `  🐓 *STATS AYAM*\n` +
            `╚══════════════════╝\n\n` +
            `📛 Nama  : *${c.name}*\n` +
            `⭐ Level : ${c.level}\n` +
            `📈 EXP   : ${c.exp}/${c.level * 50}\n\n` +
            `❤️ HP  : ${c.hp}\n` +
            `⚔️ ATK : ${c.atk}\n` +
            `🛡️ DEF : ${c.def}\n` +
            `💨 SPD : ${c.spd}\n\n` +
            `🏆 Menang: ${c.win} | Kalah: ${c.lose}\n\n` +
            `_Tarung: .cockfight <bet>_`
        )
    }

    // ── SABUNG AYAM ───────────────────────────────────────────────
    if (/^(cockfight|sabung|cf)$/.test(cmd)) {
        const MIN_BET = 300
        const MAX_BET = 200000

        if (!user.chicken) return m.reply(`❌ Belum punya ayam!\n*.buy chicken* — 500 koin`)

        const isAll = (args[0] || '').toLowerCase() === 'all'
        applyBankTax(user)
        const wealth = totalWealth(user)

        const bet = isAll ? wealth : parseBet(args[0], user.money)
        if (!bet) return m.reply(
            `🐓 *SABUNG AYAM*\n\n` +
            `*.cockfight <bet>*\n` +
            `*.cf all* — taruhan semua (bebas min bet)\n\n` +
            `Min: ${fmt(MIN_BET)} | Max: ${fmt(MAX_BET)}\n` +
            `💰 Dompet: ${fmt(user.money)} | Bank: ${fmt(user.bank||0)} coin\n\n` +
            `🐓 *${user.chicken.name}* Lv.${user.chicken.level}\n` +
            `${user.chicken.win}W ${user.chicken.lose}L\n\n` +
            `📊 Judi hari ini: ${user.judiCount}/${getJudiLimit(user)}`
        )
        if (wealth <= 0) return m.reply('❌ Uangmu habis!')
        if (!isAll && bet < MIN_BET) return m.reply(`❌ Minimal: ${fmt(MIN_BET)} coin!`)
        if (!isAll && bet > MAX_BET) return m.reply(`❌ Maksimal: ${fmt(MAX_BET)} coin!`)
        if (bet > wealth) return m.reply(`❌ Tidak cukup! Dompet+Bank: ${fmt(wealth)} coin`)

        const limitCheck = checkJudiLimit(user)
        if (!limitCheck.ok) return m.reply(limitCheck.msg)

        const enemy   = generateChicken()
        enemy.level   = Math.max(1, user.chicken.level + Math.floor(Math.random() * 3) - 1)
        enemy.hp     += enemy.level * 8
        enemy.atk    += enemy.level * 2
        enemy.atk += 2; enemy.def += 1
        const fight   = simulateFight(user.chicken, enemy)

        // cf all: paksa kalah 50% meski menang simulasi
        if (isAll && fight.win && Math.random() < 0.5) {
            fight.win    = false
            fight.myHP   = 0
            fight.enemyHP = Math.max(1, fight.enemyHP)
        }

        if (fight.win) {
            addWealth(user, bet)
            user.chicken.win++
            user.chicken.exp += 30 + Math.floor(Math.random() * 20)
            user.gamblingStats.win++
            const expNeeded = user.chicken.level * 50
            if (user.chicken.exp >= expNeeded) {
                user.chicken.level++
                user.chicken.exp  -= expNeeded
                user.chicken.hp   += 10
                user.chicken.atk  += 2
                user.chicken.def  += 1
                user.chicken.spd  += 1
            }
            await applyCapAndNotify(user, conn, m.sender)
        } else {
            deductWealth(user, bet)
            user.chicken.lose++
            user.chicken.exp += 10
            user.gamblingStats.lose++
        }
        user.gamblingStats.totalBet += bet
        user.judiCount++
        await saveDB()

        return m.reply(
            `🐓 SABUNG AYAM\n` +
            `🎲 Bet: *${fmt(bet)}* coin\n\n` +
            `🐓 *${user.chicken.name}* (Lv.${user.chicken.level})\n` +
            `       VS\n` +
            `🐔 *${enemy.name}* (Lv.${enemy.level})\n\n` +
            fight.log.join('\n') + '\n\n' +
            `HP Akhir: 🐓${fight.myHP} vs 🐔${fight.enemyHP}\n\n` +
            (fight.win ? `🏆 *AYAMMU MENANG!*\n💰 +${fmt(bet)} coin` : `💀 *AYAMMU KALAH!*\n💸 -${fmt(bet)} coin`) + '\n' +
            `Saldo: ${fmt(user.money)} coin\n\n` +
            `📊 Sisa judi: ${Math.max(0, getJudiLimit(user) - user.judiCount)}x hari ini`
        )
    }
}

handler.help = [
    'cockfight <bet/all>',
    'chickenstats',
]
handler.tags    = ['game', 'rpg']
handler.command = /^(cockfight|sabung|cf|chickenstats|coc|ch)$/i
handler.register= true
handler.limit   = false
handler.exp     = 3

module.exports = handler
