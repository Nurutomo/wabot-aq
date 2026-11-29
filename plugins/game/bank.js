// Adaptasi dari ShiraoriBOT-V3 plugins/bank.js (MIT) untuk wabot-aq v2.7.0 (Baileys 7) — 2026-11-28.
// Perubahan:
// - DIPANGKAS ke command bank + creditcore SAJA. DIBUANG: dep/deposit, wd/withdraw, transfer/tf,
//   rob (sudah diklaim batch D: deposit.js, withdraw.js, transfer.js, rob.js).
//   Subcommand yang dipertahankan: `.bank` (info), `.bank log`, `.bank asuransi`.
// - require ../database/bankHelper -> helper ensureBank/addLog/saveDB/fmt di-inline (kecil, aman).
// - require ../lib/jidUtils -> helper getDbUser inline (DB target pakai key JID penuh).
// - require ../lib/findUser + ../lib/baileys-compat DIBUANG (hanya dipakai cabang dep/tf/rob;
//   generateWAMessageFromContent/proto tidak pernah dipakai di cabang yang dipertahankan).
// - conn.sendButton sumber (signature array tombol Shiraori) TIDAK cocok dengan sendButton
//   target (lib/wa/legacy.js: satu tombol, dikirim sebagai teks) -> diganti m.reply teks biasa.
// - Bunga: applyInterest 1%/hari + bonus bank 1%/jam (min 1.000, maks 20.000/jam) dipertahankan.
// Perilaku lain dipertahankan. Command: bank, creditcore.
// ═══════════════════════════════════════════════════════════════════
//  🏦 SISTEM BANK — ShiraoriBOT (versi pangkas: info + log + asuransi + creditcore)
//
//  Command:
//    .bank                  → info saldo bank kamu
//    .bank log              → riwayat 10 transaksi terakhir
//    .bank asuransi         → beli proteksi bank (5.000.000 koin, 7 hari)
//    .creditcore            → lihat credit score kamu
// ═══════════════════════════════════════════════════════════════════

function getDbUser(jid) { return global.db.data.users[jid] }

// ── Helper bank (di-inline dari Shiraori database/bankHelper.js) ─────────────
const fmt = n => Number(n || 0).toLocaleString('id-ID')

function ensureBank(user) {
    if (!user.bank)          user.bank          = 0
    if (!user.bankLog)       user.bankLog        = []
    if (!user.creditScore)   user.creditScore    = 500
    if (!user.asuransi)      user.asuransi       = false
    if (!user.asuransiExp)   user.asuransiExp    = 0
    if (!user.lastInterest)  user.lastInterest   = Date.now()
    if (!user.jailUntil)     user.jailUntil      = 0
    return user
}

function addLog(user, type, amount, note = '') {
    if (!user.bankLog) user.bankLog = []
    user.bankLog.unshift({ type, amount, note, time: Date.now() })
    if (user.bankLog.length > 20) user.bankLog = user.bankLog.slice(0, 20)
}

async function saveDB() {
    try { await global.db.write() } catch (_) {}
}

// ── Hitung bunga tabungan (1% per hari) ──────────────────────────────────────
function applyInterest(user) {
    const now     = Date.now()
    const oneDay  = 24 * 60 * 60 * 1000
    const elapsed = now - (user.lastInterest || now)
    const days    = Math.floor(elapsed / oneDay)
    if (days < 1 || user.bank <= 0) return 0
    const interest = Math.floor(user.bank * 0.01 * days)
    user.bank         += interest
    user.lastInterest  = now
    addLog(user, 'BUNGA', interest, `Bunga tabungan ${days} hari`)
    return interest
}

// ── Format waktu relatif ──────────────────────────────────────────────────────
function timeAgo(ts) {
    if (!ts) return '-'
    const d = Date.now() - ts
    const m = Math.floor(d / 60000)
    const h = Math.floor(d / 3600000)
    if (h >= 24) return `${Math.floor(h / 24)} hari lalu`
    if (h >= 1)  return `${h} jam lalu`
    return `${m} menit lalu`
}

// ── Credit score label ────────────────────────────────────────────────────────
function creditLabel(score) {
    if (score >= 800) return '⭐ EXCELLENT'
    if (score >= 650) return '✅ GOOD'
    if (score >= 500) return '🟡 FAIR'
    if (score >= 300) return '🟠 POOR'
    return '🔴 VERY POOR'
}

// ══════════════════════════════════════════════════════════════════════════════
//  HANDLER
// ══════════════════════════════════════════════════════════════════════════════
let handler = async (m, { conn, command, args, usedPrefix, participants = [] }) => {
    const _ALIASMAP = { 'cr': 'creditcore' }; // Fase 3 FIX-L: alias pendek -> kata asli
    command = _ALIASMAP[String(command).toLowerCase()] || command;
    const cmd    = command.toLowerCase()
    const sender = m.sender

    const user = getDbUser(sender)
    if (!user) return m.reply('❌ Kamu belum terdaftar! Ketik *.daftar* dulu.')
    ensureBank(user)

    // ── Cek bunga otomatis tiap aksi ──────────────────────────────────────────
    const interest = applyInterest(user)

    // ── Bonus bank 1%/jam ─────────────────────────────────────────────────────
    let bonusBank = 0
    if ((user.bank || 0) > 0) {
        const now = Date.now()
        if (!user.lastTax) { user.lastTax = now }
        else {
            const elapsed = (now - user.lastTax) / (60 * 60 * 1000)
            if (elapsed >= 0.01) {
                let rate = Math.floor(user.bank * 0.01)
                if (rate < 1000) rate = 1000
                if (rate > 20000) rate = 20000
                bonusBank    = Math.floor(rate * elapsed)
                user.bank    += bonusBank
                user.lastTax = now
                if (bonusBank > 0) {
                    try { addLog(user, 'BUNGA', bonusBank, 'Bonus bunga per jam') } catch (_) {}
                }
            }
        }
    }
    if (interest > 0 || bonusBank > 0) await saveDB()

    // ── .bank → info saldo ────────────────────────────────────────────────────
    if (/^bank$/.test(cmd) && !args[0]) {
        const asuransiAktif  = user.asuransi && user.asuransiExp > Date.now()
        const asuransiStatus = asuransiAktif
            ? `✅ Aktif (exp: ${new Date(user.asuransiExp).toLocaleDateString('id-ID')})`
            : '❌ Tidak aktif'

        const bankLine = user.bank > 0
            ? `│  🏦 *Bank   :* ${fmt(user.bank)} rupiah${bonusBank > 0 ? ` _(bunga +${fmt(bonusBank)})_` : ''}`
            : `│  🏦 *Bank   :* 0 rupiah`

        const bodyText = [
            '╭─「 🏦 *BANK NEGARA* 」',
            '│',
            `│  👤 *${user.name || 'User'}*`,
            `│  💵 *Dompet :* ${fmt(user.money)} rupiah`,
            bankLine,
            user.bank > 0 ? '│  🕐 *Bunga bank:* +1%/jam' : null,
            `│  💰 *Total  :* ${fmt((user.money || 0) + (user.bank || 0))} rupiah`,
            '│',
            interest > 0 ? `│  📈 *Bunga hari ini:* +${fmt(interest)} rupiah` : null,
            `│  📊 *Credit Score:* ${user.creditScore} ${creditLabel(user.creditScore)}`,
            `│  🛡️ *Asuransi:* ${asuransiStatus}`,
            '│',
            '│  Menu:',
            `│  • *${usedPrefix}bank log* — riwayat transaksi`,
            `│  • *${usedPrefix}bank asuransi* — proteksi bank 7 hari`,
            `│  • *${usedPrefix}creditcore* — credit score`,
            '╰─────────────────',
        ].filter(Boolean).join('\n')

        return m.reply(bodyText)
    }

    // ── .creditcore → info credit score ──────────────────────────────────────
    if (/^creditcore$/.test(cmd)) {
        const score = user.creditScore || 500
        const bar   = Math.floor(score / 100)
        const barStr = '█'.repeat(bar) + '░'.repeat(10 - bar)

        return m.reply(
            `╭─「 📊 *Credit Score* 」\n│\n` +
            `│  Skor: *${score}/1000*\n` +
            `│  [${barStr}]\n` +
            `│  Status: ${creditLabel(score)}\n│\n` +
            `│  *Efek skor terhadap pinjol:*\n` +
            `│  ⭐ 800+ → bunga 1%, limit 50.000\n` +
            `│  ✅ 650+ → bunga 1.5%, limit 30.000\n` +
            `│  🟡 500+ → bunga 2%, limit 20.000\n` +
            `│  🟠 300+ → bunga 3%, limit 10.000\n` +
            `│  🔴 <300 → bunga 5%, limit 5.000\n│\n` +
            `│  *Cara naikkan skor:*\n` +
            `│  • Bayar pinjol tepat waktu → +50\n` +
            `│  • Deposit rutin → +10\n│\n` +
            `╰─ Kelola keuanganmu dengan bijak!`
        )
    }

    // ── .bank log → riwayat ───────────────────────────────────────────────────
    if (/^bank$/.test(cmd) && (args[0] || '').toLowerCase() === 'log') {
        const logs = user.bankLog || []
        if (!logs.length) return m.reply('📭 Belum ada riwayat transaksi.')

        const typeEmoji = {
            DEPOSIT: '📥', WITHDRAW: '📤', TRANSFER_OUT: '➡️',
            TRANSFER_IN: '⬅️', BUNGA: '📈', PINJOL: '💳',
            BAYAR_PINJOL: '✅', DENDA: '⚠️', ROB: '🎰'
        }

        const list = logs.slice(0, 10).map((l, i) =>
            `│  ${i + 1}. ${typeEmoji[l.type] || '📌'} *${l.type}*\n` +
            `│      ${l.amount > 0 ? '+' : ''}${fmt(l.amount)} rupiah\n` +
            `│      ${l.note} • ${timeAgo(l.time)}`
        ).join('\n│\n')

        return m.reply(
            `╭─「 🧾 *Riwayat Transaksi* 」\n│\n` +
            list + '\n│\n' +
            `╰─ 10 transaksi terakhir`
        )
    }

    // ── .bank asuransi ────────────────────────────────────────────────────────
    if (/^bank$/.test(cmd) && (args[0] || '').toLowerCase() === 'asuransi') {
        const HARGA = 5000000
        if (user.asuransi && user.asuransiExp > Date.now()) return m.reply(
            `⚠️ Asuransimu masih aktif!\nExp: ${new Date(user.asuransiExp).toLocaleDateString('id-ID')}`
        )
        if ((user.money || 0) < HARGA) return m.reply(
            `❌ Uang tidak cukup! Butuh ${fmt(HARGA)} rupiah.\nDompet: ${fmt(user.money)} rupiah`
        )
        user.money     -= HARGA
        user.asuransi   = true
        user.asuransiExp = Date.now() + 7 * 24 * 60 * 60 * 1000 // 7 hari
        addLog(user, 'ASURANSI', -HARGA, 'Beli asuransi bank 7 hari')
        await saveDB()

        return m.reply(
            `🛡️ *Asuransi Bank Aktif!*\n\n` +
            `Masa aktif: *7 hari*\n` +
            `Proteksi: Uang bank aman dari *.rob bank*\n\n` +
            `💸 Bayar: ${fmt(HARGA)} rupiah\n` +
            `💵 Sisa: ${fmt(user.money)} rupiah`
        )
    }
}

handler.help    = [
    'bank - info saldo & bank',
    'bank log - riwayat transaksi',
    'bank asuransi - proteksi bank',
    'creditcore - lihat credit score',
]
handler.tags    = ['ekonomi']
handler.command = /^(bank|creditcore|cr)$/i
handler.register= true

module.exports = handler
