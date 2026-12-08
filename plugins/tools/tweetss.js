// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/tools/tweetss.js -> plugins/tools/tweetss.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Fase 6 HOLD-key re-run 2026-11-29] Adaptasi target wabot-aq (Baileys 7 + LegacyClient).
// - 'm.react' tidak ada di target -> helper reactMsg via raw sock.
// - 'conn/sock.sendMessage' gaya Baileys -> raw sock ((c && c.sock) || c).
// - 'm.command' tidak ada di objek m target -> pakai ctx.command.
const rawSock = (c) => (c && c.sock) || c
async function reactMsg(m, conn, emoji) {
  try { const raw = rawSock(conn); if (raw && raw.sendMessage) await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {}
}

/*
Base : https://orshot.com
Author : ZennzXD
*/

const axios = require('axios');

const pluginConfig = {
    name: 'tweetss',
    alias: ['orshot', 'tweetimage', 'tweetimg', 'twee', 'twtm', 'twg'],
    category: 'tools',
    description: 'Membuat gambar screenshot aesthetic dari link postingan X (Twitter)',
    usage: '.tweetss <url tweet>',
    example: '.tweetss https://x.com/i/status/2026539641311199692',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
};

async function tweetss(tweetUrl) {
  const match = tweetUrl.match(/status\/(\d+)/);
  if (!match) throw new Error('masukin link yg benar');
  const tweetId = match[1];

  const payload = {
    templateSlug: 'tweet-image',
    modifications: {
      tweetUrl,
      tweetId
    },
    renderType: 'images',
    responseFormat: 'png',
    responseType: 'base64',
    userAPIKey: false
  };

  const { data } = await axios.post(
    'https://orshot.com/api/templates/make-playground-request',
    JSON.stringify(payload),
    {
      headers: {
        'Content-Type': 'text/plain; charset=UTF-8',
        'Origin': 'https://orshot.com',
        'Referer': 'https://orshot.com/templates/tweet-image/generate',
        'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) Chrome/107.0.0.0 Safari/537.36',
        'Accept': '*/*'
      }
    }
  );

  if (!data?.data?.content) {
    throw new Error('ga ada respon dari server orshot');
  }

  const base64Data = data.data.content.replace(/^data:image\/png;base64,/, '');
  return Buffer.from(base64Data, 'base64');
}

async function handler(m, { usedPrefix, prefix, command, text, sock, conn }) {
  const pfx = usedPrefix || prefix || '.'
  const clientBot = rawSock(sock || conn);

  if (!text || !text.trim().startsWith('http')) {
    await reactMsg(m, clientBot, '❌');
    let warning = `❌ *Format Perintah Salah!*\n\n`;
    warning += `Silakan masukkan link postingan X (Twitter) yang ingin dijadikan gambar.\n\n`;
    warning += `📌 *Contoh Penggunaan:*\n`;
    warning += `> \`${prefix}${command} https://x.com/i/status/2026539641311199692\``;
    return await m.reply(warning);
  }

  await reactMsg(m, clientBot, '⏳');

  try {
    const imgBuffer = await tweetss(text.trim());

    let caption = `🐦 *TWEET SHOT GENERATOR*\n────────────────────────────\n`;
    caption += `🔗 *Source:* ${text.trim()}\n`;
    caption += `👤 *Script by:* ZennzXD\n`;
    caption += `────────────────────────────`;

    await clientBot.sendMessage(
      m.chat,
      {
        image: imgBuffer,
        caption: caption
      },
      { quoted: m }
    );

    await reactMsg(m, clientBot, '✅');

  } catch (error) {
    console.error('TweetSS Error:', error);
    await reactMsg(m, clientBot, '❌');
    await m.reply('❌ *GAGAL MEMBUAT GAMBAR TWEET*\n\n> ' + (error.message || String(error)));
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
