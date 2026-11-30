// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/tools/preset.js -> plugins/tools/preset.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 13 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchE.md).
// - Disederhanakan dari sumber: CTA button `cta_copy` (interactiveButtons) TIDAK
//   didukung Baileys 7 lewat LegacyClient — dihapus; teks preset tetap terkirim
//   sebagai caption gambar. sock (tak ada di ctx) -> conn.
async function loadImageBuffer(url) {
    const response = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) throw new Error(`Gagal memuat gambar (${response.status})`);
    return Buffer.from(await response.arrayBuffer());
}

const pluginConfig = {
    name: 'preset',
    alias: ['prst'],
    category: 'tools',
    description: 'Generate teks preset auto copy',
    usage: '.preset linkVT|link916|link11|linkXML',
    example: '.preset https://vt|https://916|https://11|https://xml',
    cooldown: 3,
    isEnabled: true
}

function buildText(vt, l916, l11, xml) {
    return `⌜ 𝐏𝐑𝐄𝐒𝐄𝐓 𝐅𝐑𝐄𝐄 ⌟

⌁ TikTok (Preview dulu sebelum pakai)
→ ${vt}

─────

▣ 9:16 〔 5MB 〕
→ ${l916 || "-"}

▢ 1:1
→ ${l11 || "-"}

⌬ XML + ALL SIZE
→ ${xml || "-"}

─────

⌜ NOPE ⌟
PRESET TIDAK MEMILIKI CC DAN CG
CC TANGGUNG JAWAB USER
DILARANG REUPLOAD TANPA CR
WAJIB CR SAAT DIGUNAKAN`
}

async function handler(m, { conn }) {
    const input = m.text?.trim()
    if (!input) return m.reply('Format:\n.preset linkVT|link916|link11|linkXML')

    const [vt, l916, l11, xml] = input.split('|')

    if (!vt || !l916) {
        return m.reply('Minimal isi link VT & 9:16')
    }

    const imgUrl = 'https://files.catbox.moe/s1fkp1.png'
    const finalText = buildText(vt, l916, l11, xml)

    await conn.sendMessage(m.chat, {
        image: await loadImageBuffer(imgUrl),
        caption: finalText
    }, { quoted: m })
}

module.exports = wrapRichbot(pluginConfig, handler);
