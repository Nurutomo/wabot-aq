// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/internet/dongeng.js -> plugins/internet/dongeng.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 14 Batch A 2026-11-29] adapter ESM dari xorizn-bot src/engine/zenith/plugins/internet/dongeng.js; m.react -> helper raw sock; kirim gambar via raw sock (m.reply target hanya teks); 1000dongeng.com live.
const axios = require('axios');
const cheerio = require('cheerio');

const pluginConfig = {
  name: 'dongeng',
  alias: ['cerita', 'dongengku', 'don', 'dong'],
  category: 'internet',
  description: 'Cari dan baca dongeng dari 1000dongeng.com',
  usage: '.dongeng <judul>',
  example: '.dongeng Pahlawan',
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

const BASE_URL = 'https://www.1000dongeng.com/';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

async function getList() {
  const { data } = await axios.get(BASE_URL, { headers: { 'User-Agent': UA }, timeout: 20000 });
  const $ = cheerio.load(data);
  const posts = [];

  $('.post-outer').each((_, el) => {
    const titleEl = $(el).find('.post-title a, .entry-title a, h3 a').first();
    const title = titleEl.text().trim();
    const link = titleEl.attr('href');
    if (!title || !link) return;

    const author = $(el).find('.post-author .fn, .post-author a').first().text().trim() || 'Tidak diketahui';
    const date = $(el).find('.post-timestamp .published, .post-date, .date-outer').first().text().trim() || 'Tidak diketahui';
    let image = $(el).find('.post-thumbnail amp-img, .post-thumbnail img').first().attr('src');
    if (!image) image = $(el).find('img').first().attr('src');

    posts.push({ title, link, author, date, image });
  });

  return posts;
}

async function getStory(url) {
  const { data } = await axios.get(url, { headers: { 'User-Agent': UA }, timeout: 20000 });
  const $ = cheerio.load(data);
  const title = $('.post-title.entry-title, h1.post-title, .entry-title').first().text().trim() || 'Judul tidak tersedia';
  const author = $('.post-author .fn, .post-author a').first().text().trim() || 'Penulis tidak diketahui';

  let html = $('.post-body.entry-content, .post-body, .entry-content, .superarticle').first().html() || '';
  let content = html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/<a\b[^>]*>(.*?)<\/a>/gi, '$1')
    .replace(/<img\b[^>]*>/gi, '')
    .replace(/<br\s*\/?\s*>/gi, '\n')
    .replace(/<p\b[^>]*>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { title, author, content: content || 'Konten tidak tersedia' };
}

async function handler(m, { sock } = {}) {
async function react(m, sock, emoji) { try { const raw = (sock && sock.sock) || sock; if (raw && raw.sendMessage) await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {} }
  const query = (m.args || []).join(' ').trim();
  if (!query) return m.reply(`📖 Masukkan judul dongeng.\n\nContoh: ${m.prefix}dongeng Pahlawan`);

  await react(m, sock, '⏳');
  try {
    const posts = await getList();
    const q = query.toLowerCase();
    const found = posts.find((item) => item.title?.toLowerCase().includes(q));

    if (!found) {
      await react(m, sock, '❌');
      const suggestions = posts
        .filter((item) => item.title?.toLowerCase().includes(q.slice(0, 3)))
        .slice(0, 3)
        .map((item) => `• ${item.title}`)
        .join('\n');
      return m.reply(`❌ Dongeng *${query}* tidak ditemukan.${suggestions ? `\n\n💡 Mungkin maksud kamu:\n${suggestions}` : ''}`);
    }

    const story = await getStory(found.link);
    const excerpt = story.content.slice(0, 2000);
    const caption = `📖 *Judul:* ${story.title}\n✍️ *Penulis:* ${story.author}\n\n📝 *Cerita:*\n${excerpt}${story.content.length > 2000 ? '\n\n... (cerita dipotong)' : ''}`;

    if (found.image) {
      try {
        const raw = (sock && sock.sock) || sock
        await raw.sendMessage(m.chat, { image: { url: found.image }, caption }, { quoted: m })
      } catch {
        await m.reply(caption);
      }
    } else {
      await m.reply(caption);
    }
    await react(m, sock, '✅');
  } catch (error) {
    console.error('[DONGENG]', error?.message || error);
    await react(m, sock, '❌');
    await m.reply('❌ Gagal mengambil dongeng. Coba lagi nanti.');
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
