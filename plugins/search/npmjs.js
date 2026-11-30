// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 12 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage12-batchE.md).
const fetch = require('node-fetch')

const handler = async (m, { conn, text, usedPrefix, command }) => {
  if (!text) {
    return conn.reply(
      m.chat,
      `Penggunaan: ${usedPrefix}${command} <nama_package>\n\nContoh: ${usedPrefix}${command} express`,
      m
    );
  }


  try {
    const query = text.trim();

    const response = await fetch(
      `https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(query)}&size=10`
    );

    const result = await response.json();

    if (!result.objects || result.objects.length === 0) {
      return conn.reply(m.chat, `Tidak ada hasil untuk "${query}"`, m);
    }

    let caption = '*`NPMJS Search`*\n\n';

    result.objects.slice(0, 5).forEach((pkg, index) => {
      const data = pkg.package;

      caption += `${index + 1}. ✿ name :\n${data.name}\n\n`;
      caption += `✿ version :\n${data.version}\n\n`;
      caption += `✿ description :\n${data.description || 'Tidak ada deskripsi'}\n\n`;
      caption += `✿ author :\n${data.author?.name || 'Unknown'}\n\n`;
      caption += `✿ url :\n${data.links?.npm || 'N/A'}\n\n`;
      caption += '—————————————\n\n';
    });

    await conn.reply(m.chat, caption.trim(), m);

  } catch (error) {
    conn.reply(m.chat, `Terjadi kesalahan: ${error.message}`, m);
  }
};

handler.help = ['npmjs'];
handler.tags = ['search'];
handler.command = /^npmjs$/i;
handler.limit = true;
handler.register = true;

module.exports = handler