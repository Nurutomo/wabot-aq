// Adaptasi dari ShiraoriBOT-V3 plugins/inventori.js (MIT) untuk wabot-aq v2.7.0 (Baileys 7) — 2026-11-28.
// Perubahan:
// - Command DIPANGKAS: hanya `inventori`. Alias `inv` DIBUANG (sudah dipakai plugins/rpg/inv.js
//   target) dan `inventory` tidak dibawa.
// - require ../lib/findUser + ../lib/resolveTarget -> resolusi target di-inline minimal:
//   mention -> reply -> nomor di argumen -> pengirim; lookup langsung di global.db.data.users
//   (key JID penuh) + fallback cocokkan nomor.
// - Seksi MAFIA EMPIRE + require fs/path DIBUANG: database/mafia_empire.json tidak ada di target,
//   seksi itu tidak akan pernah tampil.
// - Tambahan kecil: ikan hasil mancing (ikanBiasa, ikanTropis) masuk daftar Sumber Daya, dan
//   ring masuk daftar Equipment — keduanya dihasilkan/dipakai fitur batch ini tapi tidak
//   ditampilkan sumber.
// Perilaku lain dipertahankan. Command: inventori.
// plugins/inventori.js — Inventori Terpadu
// ════════════════════════════════════════════════════════
//  Menampilkan SEMUA item dari semua fitur (RPG, Pet,
//  Gacha, Equipment) dalam satu tampilan.
//  Money / Bank TIDAK ditampilkan di sini (ada di .dompet / .bank)
// ════════════════════════════════════════════════════════

const bar = (v, max, len = 8) => {
    const filled = Math.round((Math.min(v, max) / Math.max(max, 1)) * len)
    return '█'.repeat(filled) + '░'.repeat(len - filled)
}
const fmt = n => Number(n || 0).toLocaleString('id-ID')

// Resolusi target minimal (mention -> reply -> nomor argumen -> pengirim)
function resolveUser(m, args) {
    const users = global.db.data.users || {}
    const candidates = []
    if (m.mentionedJid?.[0]) candidates.push(m.mentionedJid[0])
    if (m.quoted?.sender) candidates.push(m.quoted.sender)
    if (args[0]) {
        const num = String(args[0]).replace(/[^0-9]/g, '')
        if (num) candidates.push(num + '@s.whatsapp.net')
    }
    candidates.push(m.sender)
    for (const jid of candidates) {
        if (users[jid]) return { user: users[jid], jid }
        const num = String(jid).split('@')[0].split(':')[0]
        for (const key of Object.keys(users)) {
            if (String(key).split('@')[0].split(':')[0] === num) return { user: users[key], jid: key }
        }
    }
    return null
}

let handler = async (m, { conn, args = [], participants = [] }) => {
    const result = resolveUser(m, args)
    if (!result) return m.reply('❌ Data user tidak ditemukan!')
    const { user, jid: resolvedKey } = result
    const name = user.name || conn.getName?.(resolvedKey) || 'Unknown'

    // ─────────────────────────────────────────────────────────────
    // 1. SUMBER DAYA (RPG terintegrasi)
    // ─────────────────────────────────────────────────────────────
    const resources = [
        ['👑 Gold',     user.gold    || 0],
        ['🪵 Kayu',     user.kayu    || 0],
        ['🪨 Batu',     user.batu    || 0],
        ['⚙️ Besi',     user.iron    || 0],
        ['💚 Emerald',  user.emerald || 0],
        ['💎 Diamond',  user.diamond || 0],
        ['🍖 Makanan',  user.food    || 0],
        ['🐟 Ikan Biasa',  user.ikanBiasa  || 0],
        ['🐠 Ikan Tropis', user.ikanTropis || 0],
        ['🗑️ Sampah',   user.sampah  || 0],
    ].filter(([, v]) => v > 0)

    // ─────────────────────────────────────────────────────────────
    // 2. KONSUMABEL
    // ─────────────────────────────────────────────────────────────
    const consumables = [
        ['🥤 Potion',   user.potion  || 0],
        ['🍗 Pet Food', user.petFood || 0],
    ].filter(([, v]) => v > 0)

    // ─────────────────────────────────────────────────────────────
    // 3. EQUIPMENT
    // ─────────────────────────────────────────────────────────────
    const equip = []
    if ((user.sword      || 0) > 0) equip.push(`⚔️ Pedang Lv.${user.sword} — durasi: ${user.sworddurability || 0}`)
    if ((user.armor      || 0) > 0) equip.push(`🛡️ Zirah Lv.${user.armor} — durasi: ${user.armordurability || 0}`)
    if ((user.ring       || 0) > 0) equip.push(`💍 Cincin Lv.${user.ring}`)
    if ((user.pickaxe    || 0) > 0) equip.push(`⛏️ Kapak Lv.${user.pickaxe} — durasi: ${user.pickaxedurability || 0}`)
    if ((user.fishingrod || 0) > 0) equip.push(`🎣 Kail Lv.${user.fishingrod} — durasi: ${user.fishingroddurability || 0}`)

    // ─────────────────────────────────────────────────────────────
    // 4. PET AKTIF (sistem pet objek; di target user.pet berupa angka
    //    sehingga seksi ini praktis kosong sampai ada sistem pet)
    // ─────────────────────────────────────────────────────────────
    let petLines = []
    if (user.pet && typeof user.pet === 'object' && user.pet.name) {
        const p = user.pet
        const MAX_HUNGER = 100
        petLines = [
            `${p.emoji || '🐾'} *${p.name}* (Lv.${p.level || 1}) — ${p.rarity || ''}`,
            `│     ❤️ HP: ${bar(p.hp, p.maxHp || p.hp)} ${p.hp}/${p.maxHp || p.hp}`,
            `│     🍖 Lapar: ${bar(p.hunger, MAX_HUNGER)} ${p.hunger}/${MAX_HUNGER}`,
            `│     ⚔️ ATK ${p.atk} | 🛡️ DEF ${p.def}${p.skill ? ` | ✨ ${p.skill.name}` : ''}`,
        ]
    }

    // ─────────────────────────────────────────────────────────────
    // 5. AYAM TARUNG
    // ─────────────────────────────────────────────────────────────
    let chickenLines = []
    if (user.chicken && user.chicken.name) {
        const ch = user.chicken
        chickenLines = [
            `🐓 *${ch.name}* — Lv.${ch.level || 1}`,
            `│     ❤️ ${ch.hp} HP | ⚔️ ATK ${ch.atk} | 🛡️ DEF ${ch.def} | ⚡ SPD ${ch.spd}`,
            `│     🏆 ${ch.win || 0}W / ${ch.lose || 0}L`,
        ]
    }

    // ─────────────────────────────────────────────────────────────
    // 6. HEROES (Gacha)
    // ─────────────────────────────────────────────────────────────
    const heroLines = []
    if (Array.isArray(user.heroes) && user.heroes.length > 0) {
        for (const h of user.heroes.slice(0, 6)) {
            heroLines.push(`│  🎖️ ${h.id} — ${h.rarity} ×${h.count || 1}`)
        }
        if (user.heroes.length > 6)
            heroLines.push(`│  ... +${user.heroes.length - 6} hero lainnya`)
    }

    // ─────────────────────────────────────────────────────────────
    // 8. CRATE & LAIN-LAIN
    // ─────────────────────────────────────────────────────────────
    const crates = [
        ['🗃️ Legendary Crate', user.legendary || 0],
        ['🗳️ Mythic Crate',    user.mythic    || 0],
        ['🎁 Uncommon Crate',  user.uncommon  || 0],
        ['📦 Common Crate',    user.common    || 0],
    ].filter(([, v]) => v > 0)

    // ─────────────────────────────────────────────────────────────
    // BUILD OUTPUT
    // ─────────────────────────────────────────────────────────────
    const sections = []

    if (resources.length) {
        sections.push(
            `├─「 ⛏️ *SUMBER DAYA* 」\n` +
            resources.map(([l, v]) => `│  ${l}: *${fmt(v)}*`).join('\n')
        )
    }

    if (consumables.length) {
        sections.push(
            `├─「 🧪 *KONSUMABEL* 」\n` +
            consumables.map(([l, v]) => `│  ${l}: *${v}*`).join('\n')
        )
    }

    if (equip.length) {
        sections.push(
            `├─「 ⚔️ *EQUIPMENT* 」\n` +
            equip.map(e => `│  ${e}`).join('\n')
        )
    }

    if (petLines.length) {
        sections.push(`├─「 🐾 *PET AKTIF* 」\n│  ` + petLines.join('\n│  '))
    }

    if (chickenLines.length) {
        sections.push(`├─「 🐓 *AYAM TARUNG* 」\n│  ` + chickenLines.join('\n│  '))
    }

    if (heroLines.length) {
        sections.push(`├─「 🎖️ *HEROES* (${user.heroes.length}) 」\n` + heroLines.join('\n'))
    }

    if (crates.length) {
        sections.push(
            `├─「 🎁 *CRATE* 」\n` +
            crates.map(([l, v]) => `│  ${l}: *${v}*`).join('\n')
        )
    }

    const gachaPity = user.gachaPity || 0
    if (gachaPity > 0) {
        sections.push(`├─「 🎰 *GACHA* 」\n│  🍀 Pity: ${gachaPity}/100`)
    }

    const body = sections.length
        ? sections.join('\n│\n')
        : '│  _Inventori kosong_'

    return m.reply(`
╭─「 🎒 *INVENTORI — ${name}* 」
│
${body}
│
│  💡 Gunakan *.bank* untuk lihat uang & bank.
╰─────────────────
`.trim())
}

handler.help     = ['inventori']
handler.tags     = ['rpg']
handler.command  = /^(inventori|inve)$/i
handler.register = true
handler.exp      = 0

module.exports = handler
