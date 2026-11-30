// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/src/lib/features/rich-engine.js -> lib/rich-engine.js.
// lib rich-engine — adaptasi untuk wabot-aq.
//
// Asal: richbot (Arthazy), lisensi ISC — boleh disalin dengan atribusi.
// Diadaptasi dari: /root/wabot/tmp/audit-sources/richbot/src/lib/features/rich-engine.js
// Perubahan utama vs sumber:
//   - Bot JID TIDAK lagi hardcode (dulu JID bot Arthazy).
//     JID diambil dari koneksi wabot saat runtime (sock.user.id / conn.user.jid),
//     diubah ke bentuk "<nomor>@bot". Bila tidak diketahui, field
//     forwardedAiBotMessageInfo dihilangkan (bukan diisi nilai palsu).
//   - Config richbot dihapus; prefix default "." (dari ctx/m, bukan config).
//   - Tema Elysia (Sakura Rose-Pink #f472b6 / Astral Violet #c084fc) diganti
//     tema Higanbana wabot-aq (merah gelap/hitam). Semua palet per-game dibuat
//     satu keluarga Higanbana (dasar gelap, aksen merah/amber).
//   - Rebrand HTML: Elysia/Kaguya/YannRzy/HutaoMD/Arthazy -> "wabot-aq";
//     URL channel Arthazy diganti channel wabot.
//   - Pengiriman kartu: sock yang diterima dari handler wabot adalah
//     LegacyClient (tanpa relayMessage/sendMessage gaya Baileys). Engine
//     membuka bungkusnya ke socket Baileys mentah (conn.sock) sebelum
//     memanggil relayMessage/sendMessage. Bila socket mentah tidak ada,
//     fallback ke m.reply untuk pesan error.
//   - Lisensi: richbot ISC. Atribusi Arthazy dipertahankan di header ini.
//
// Catatan render: richResponseMessage DIDUKUNG proto Baileys 7.0.0-rc14
// (proto.Message.richResponseMessage field 97, AIRichResponseMessage).
// Apakah kartu HTML benar-benar tampil sebagai kartu interaktif di HP
// penerima tergantung versi WhatsApp penerima — hanya bisa dibuktikan
// lewat tes chat langsung. Bila pengiriman gagal, engine membalas teks
// error yang jujur (bukan pura-pura berhasil).

const DEFAULT_PREFIX = '.'

// ---------------------------------------------------------------- helpers
const hex = (n) =>
  Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join('')
const randomResponseId = () =>
  `${hex(8)}-${hex(4)}-4${hex(3)}-a${hex(3)}-${hex(12)}`

const safeJson = (obj) =>
  JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028|\u2029/g, '')

const escapeHtml = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[c]
  )

// ---------------------------------------------------------------- bot JID (runtime, bukan hardcode)
// JID bot wabot, bentuk "<nomor>@bot" (mis. "628xxxxxxxxxx@bot").
// Diisi otomatis dari socket saat kartu pertama dikirim; bisa juga diset
// manual lewat setBotJid(). TIDAK PERNAH berisi nomor asli di file ini.
let _botJid = null

function numberOf(jid) {
  const m = String(jid || '').match(/^(\d+)/)
  return m ? m[1] : ''
}

function setBotJid(jid) {
  try {
    const n = numberOf(jid)
    _botJid = n.length >= 8 ? n + '@bot' : null
    return _botJid
  } catch {
    return null
  }
}

function getBotJid() {
  return _botJid
}

// Ambil JID bot dari socket/koneksi apa pun yang diberikan handler wabot:
//   - socket Baileys mentah: sock.user.id ("6285...:3@s.whatsapp.net")
//   - LegacyClient: conn.user.jid ("6285...@s.whatsapp.net")
//   - LegacyClient -> socket mentah: conn.sock.user.id
// Mengembalikan "<nomor>@bot" atau null bila tidak dapat ditentukan.
function resolveBotJid(sock) {
  try {
    const candidates = [
      sock && sock.user && sock.user.id,
      sock && sock.user && sock.user.jid,
      sock && sock.sock && sock.sock.user && sock.sock.user.id,
      sock && sock.sock && sock.sock.user && sock.sock.user.jid,
    ]
    for (const c of candidates) {
      const n = numberOf(c)
      if (n.length >= 8) {
        _botJid = n + '@bot'
        return _botJid
      }
    }
  } catch {}
  return _botJid
}

// Buka bungkus LegacyClient ke socket Baileys mentah (punya relayMessage
// dan sendMessage gaya Baileys). Bila sudah socket mentah, dikembalikan
// apa adanya. Bila tidak ada socket mentah, kembalikan objek asal.
function rawSocket(sock) {
  try {
    if (sock && typeof sock.relayMessage === 'function') return sock
    if (sock && sock.sock && typeof sock.sock.relayMessage === 'function') return sock.sock
  } catch {}
  return sock
}

const CAPABILITIES = [34, 58, 29, 1, 67, 60, 55, 8]

// ---------------------------------------------------------------- tema Higanbana (wabot-aq)
// Gelap merah/hitam, anime gaya Tokyo Ghoul — higanbana (bunga lili
// laba-laba merah). Satu keluarga palet supaya semua kartu konsisten.
const HIGANBANA_BASE_CSS = String.raw`
:root{
  --bg:#0d0a0a;
  --card:#1a0f0f;
  --card2:#261414;
  --ink:#fff5f5;
  --soft:#d4a5a5;
  --line:#3d1f1f;
  --acc:#dc2626;
  --acc2:#991b1b;
  --warn:#f59e0b;
  --red:#ef4444;
  --blue:#3b82f6;
  --sys:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;
}
*{margin:0;padding:0;box-sizing:border-box;-webkit-tap-highlight-color:transparent;}
html,body{background:transparent;color:var(--ink);font-family:var(--sys);min-height:100vh;overflow-x:hidden;-webkit-font-smoothing:antialiased;}
.stage{min-height:100vh;display:flex;align-items:flex-start;justify-content:center;padding:14px 10px;}
.app{
  width:100%;max-width:100%;border-radius:14px;overflow:hidden;position:relative;
  background:radial-gradient(circle at 85% 0%,rgba(220,38,38,.22) 0%,transparent 48%),
             radial-gradient(circle at 10% 100%,rgba(153,27,27,.18) 0%,transparent 52%),
             linear-gradient(180deg,#1a0d0d 0%,#120a0a 40%,var(--bg) 100%);
  border:1px solid rgba(220,38,38,.28);
  box-shadow:0 18px 44px rgba(8,4,4,.68), inset 0 1px 0 rgba(255,255,255,.08);
  padding:14px 12px 16px;
}
.top{display:flex;align-items:center;gap:9px;margin-bottom:12px;}
.logo{
  width:32px;height:32px;border-radius:10px;
  background:linear-gradient(135deg,#dc2626 0%,#7f1d1d 100%);
  color:#fff;flex:none;display:flex;align-items:center;justify-content:center;
  font-size:16px;box-shadow:0 4px 14px rgba(220,38,38,.35);
}
.meta{min-width:0;flex:1;}
.title{font-size:14.5px;font-weight:800;letter-spacing:.2px;color:#fff;}
.sub{font-size:10.5px;color:var(--soft);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px;}
.chips{display:flex;gap:6px;overflow-x:auto;padding-bottom:8px;margin-bottom:8px;scrollbar-width:none;}
.chips::-webkit-scrollbar{display:none;}
.chip{flex:none;border:1px solid var(--line);background:var(--card);color:var(--soft);border-radius:20px;padding:6px 12px;font-size:12px;font-weight:700;cursor:pointer;transition:.15s;}
.chip.on{background:linear-gradient(135deg,#dc2626,#7f1d1d);border-color:#dc2626;color:#fff;box-shadow:0 4px 12px rgba(220,38,38,.3);}
.btn{border:0;border-radius:11px;padding:10px 12px;font-size:13px;font-weight:800;cursor:pointer;background:linear-gradient(135deg,#dc2626,#7f1d1d);color:#fff;box-shadow:0 4px 12px rgba(127,29,29,.25);}
.btn.alt{background:var(--card2);color:var(--ink);border:1px solid var(--line);box-shadow:none;}
.btn.red{background:linear-gradient(135deg,#ef4444,#b91c1c);color:#fff;}
.inp{width:100%;background:var(--card);border:1px solid var(--line);border-radius:11px;padding:10px 12px;color:var(--ink);font-size:14px;outline:none;font-family:var(--sys);}
.inp:focus{border-color:var(--acc);box-shadow:0 0 0 2px rgba(220,38,38,.2);}
.hide{display:none!important;}
`

// Alias kompatibilitas (nama lama dari sumber). Isinya sudah Higanbana.
const ELYSIA_BASE_CSS = HIGANBANA_BASE_CSS

// Palet per-game — semuanya satu keluarga Higanbana (dasar gelap merah/hitam,
// aksen merah/amber). 'arcade' adalah default yang dipakai semua plugin
// createRichRunner (pickThemeForGame selalu jatuh ke default karena kunci
// libs hanya htmlcard/dquote), jadi 'arcade' == 'higanbana'.
const THEME_PALETTES = {
  higanbana: { bg: '#0d0a0a', card: '#1a0f0f', card2: '#261414', ink: '#fff5f5', soft: '#d4a5a5', line: '#3d1f1f', acc: '#dc2626', acc2: '#991b1b', btnText: '#fff', g1: 'rgba(220,38,38,.18)', g2: 'rgba(153,27,27,.12)', top: '#1a0d0d' },
  arcade:  { bg: '#0d0a0a', card: '#1a0f0f', card2: '#261414', ink: '#fff5f5', soft: '#d4a5a5', line: '#3d1f1f', acc: '#dc2626', acc2: '#991b1b', btnText: '#fff', g1: 'rgba(220,38,38,.18)', g2: 'rgba(153,27,27,.12)', top: '#1a0d0d' },
  casino:  { bg: '#0d0a0a', card: '#1a0f0f', card2: '#261414', ink: '#fffbeb', soft: '#d4a5a5', line: '#3d1f1f', acc: '#f59e0b', acc2: '#b45309', btnText: '#1c1205', g1: 'rgba(245,158,11,.16)', g2: 'rgba(220,38,38,.12)', top: '#1a0d0d' },
  board:   { bg: '#0d0a0a', card: '#1a0f0f', card2: '#261414', ink: '#fffbeb', soft: '#d4a5a5', line: '#3d1f1f', acc: '#d97706', acc2: '#92400e', btnText: '#fff', g1: 'rgba(217,119,6,.16)', g2: 'rgba(220,38,38,.10)', top: '#1a0d0d' },
  snake:   { bg: '#0d0a0a', card: '#1a0f0f', card2: '#261414', ink: '#fff5f5', soft: '#d4a5a5', line: '#3d1f1f', acc: '#ef4444', acc2: '#b91c1c', btnText: '#fff', g1: 'rgba(239,68,68,.18)', g2: 'rgba(220,38,38,.10)', top: '#1a0d0d' },
  amber:   { bg: '#0d0a0a', card: '#1a0f0f', card2: '#261414', ink: '#fffbeb', soft: '#d4a5a5', line: '#3d1f1f', acc: '#f59e0b', acc2: '#d97706', btnText: '#1c1205', g1: 'rgba(245,158,11,.16)', g2: 'rgba(220,38,38,.10)', top: '#1a0d0d' },
  puzzle:  { bg: '#0d0a0a', card: '#1a0f0f', card2: '#261414', ink: '#fff5f5', soft: '#d4a5a5', line: '#3d1f1f', acc: '#e11d48', acc2: '#9f1239', btnText: '#fff', g1: 'rgba(225,29,72,.16)', g2: 'rgba(220,38,38,.10)', top: '#1a0d0d' },
  rpg:     { bg: '#0d0a0a', card: '#1a0f0f', card2: '#261414', ink: '#fff5f5', soft: '#d4a5a5', line: '#3d1f1f', acc: '#f59e0b', acc2: '#b45309', btnText: '#1a1102', g1: 'rgba(245,158,11,.14)', g2: 'rgba(220,38,38,.12)', top: '#1a0d0d' },
  noir:    { bg: '#0d0a0a', card: '#1a0f0f', card2: '#261414', ink: '#fef2f2', soft: '#fca5a5', line: '#3d1f1f', acc: '#ef4444', acc2: '#dc2626', btnText: '#fff', g1: 'rgba(239,68,68,.18)', g2: 'rgba(220,38,38,.10)', top: '#1a0d0d' },
  teal:    { bg: '#0d0a0a', card: '#1a0f0f', card2: '#261414', ink: '#fff5f5', soft: '#d4a5a5', line: '#3d1f1f', acc: '#dc2626', acc2: '#991b1b', btnText: '#fff', g1: 'rgba(220,38,38,.16)', g2: 'rgba(245,158,11,.08)', top: '#1a0d0d' },
  sky:     { bg: '#0d0a0a', card: '#1a0f0f', card2: '#261414', ink: '#fff5f5', soft: '#d4a5a5', line: '#3d1f1f', acc: '#e11d48', acc2: '#9f1239', btnText: '#fff', g1: 'rgba(225,29,72,.16)', g2: 'rgba(245,158,11,.08)', top: '#1a0d0d' },
  studio:  { bg: '#0d0a0a', card: '#1a0f0f', card2: '#261414', ink: '#fff5f5', soft: '#d4a5a5', line: '#3d1f1f', acc: '#f59e0b', acc2: '#d97706', btnText: '#141004', g1: 'rgba(245,158,11,.12)', g2: 'rgba(220,38,38,.10)', top: '#1a0d0d' },
}

function buildGameBaseCss(themeKey = 'higanbana') {
  const t = THEME_PALETTES[themeKey] || THEME_PALETTES.higanbana
  return `
:root{
  --bg:${t.bg};--card:${t.card};--card2:${t.card2};--ink:${t.ink};--soft:${t.soft};
  --line:${t.line};--acc:${t.acc};--acc2:${t.acc2};--warn:#fbbf24;--red:#ef4444;--blue:#3b82f6;
  --sys:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;
}
*{margin:0;padding:0;box-sizing:border-box;-webkit-tap-highlight-color:transparent;}
html,body{background:transparent;color:var(--ink);font-family:var(--sys);min-height:100vh;overflow-x:hidden;-webkit-font-smoothing:antialiased;}
.stage{min-height:100vh;display:flex;align-items:flex-start;justify-content:center;padding:0;width:100%;}
.app{
  width:100%;max-width:100%;border-radius:14px;overflow:hidden;position:relative;
  background:radial-gradient(circle at 85% 0%,${t.g1} 0%,transparent 48%),
             radial-gradient(circle at 10% 100%,${t.g2} 0%,transparent 52%),
             linear-gradient(180deg,${t.top} 0%,${t.bg} 100%);
  border:1px solid ${t.line};
  box-shadow:0 16px 36px rgba(0,0,0,.6);
  padding:10px;
}
.top{display:flex;align-items:center;gap:9px;margin-bottom:10px;}
.logo{
  width:32px;height:32px;border-radius:10px;
  background:linear-gradient(135deg,${t.acc},${t.acc2});
  color:${t.btnText};flex:none;display:flex;align-items:center;justify-content:center;
  font-size:16px;
}
.meta{min-width:0;flex:1;}
.title{font-size:14.5px;font-weight:800;letter-spacing:.2px;color:var(--ink);}
.sub{font-size:10.5px;color:var(--soft);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px;}
.chips{display:flex;gap:6px;overflow-x:auto;padding-bottom:8px;margin-bottom:8px;scrollbar-width:none;}
.chips::-webkit-scrollbar{display:none;}
.chip{flex:none;border:1px solid var(--line);background:var(--card);color:var(--soft);border-radius:20px;padding:6px 12px;font-size:12px;font-weight:700;cursor:pointer;}
.chip.on{background:var(--acc);border-color:var(--acc);color:${t.btnText};}
.btn{border:0;border-radius:10px;padding:10px 12px;font-size:13px;font-weight:800;cursor:pointer;background:linear-gradient(135deg,${t.acc},${t.acc2});color:${t.btnText};}
.btn.alt{background:var(--card2);color:var(--ink);border:1px solid var(--line);}
.btn.red{background:#ef4444;color:#fff;}
.inp{width:100%;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 12px;color:var(--ink);font-size:14px;outline:none;font-family:var(--sys);}
.inp:focus{border-color:var(--acc);}
.box{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 12px;}
.row{display:flex;gap:8px;align-items:center;}
.muted{color:var(--soft);font-size:11px;}
.hide{display:none!important;}
`
}

function pickThemeForGame(keys = []) {
  const joined = keys.join(' ').toLowerCase()
  if (/bj|poker|ceme|gaple|uno/.test(joined)) return 'casino'
  if (/catur|chess|dam|othello|monopoli|ludo|ulartangga|ttc/.test(joined)) return 'board'
  if (/isekai/.test(joined)) return 'rpg'
  if (/mafia|undercover/.test(joined)) return 'noir'
  if (/wordle|mines|memory|typing|sudoku/.test(joined)) return 'puzzle'
  return 'higanbana'
}

// Rebrand konten HTML dari bot lain ke wabot-aq. URL channel Arthazy
// diganti channel wabot (publik, sudah ada di README repo).
function rebrandHtml(html) {
  if (typeof html !== 'string') return html
  return html
    .replace(/https:\/\/whatsapp\.com\/channel\/0029Vb8kDyn4Crfg144efj1O/g, 'https://whatsapp.com/channel/0029Vb80ZFEBPzjcJDKZ5n0i')
    .replace(/arthazyspace\.my\.id/gi, '')
    .replace(/Elysia\s*Assistant/gi, 'wabot-aq')
    .replace(/Kaguya\s*MD|Kaguya\s*Multi\s*Device|Kaguya/gi, 'wabot-aq')
    .replace(/YannRzy\s*Tech|YannRzy/gi, 'wabot-aq')
    .replace(/HutaoMD/gi, 'wabot-aq')
    .replace(/Elysia/gi, 'wabot-aq')
    .replace(/Arthazy/gi, 'wabot-aq')
}

// ---------------------------------------------------------------- payload kartu HTML
function buildRichHtmlPayload(html, title = 'wabot-aq', opts = {}) {
  const q = opts.quoted
  const qKey = q && (q.key || (q.raw && q.raw.key))
  const qMsg = q && (q.message || (q.raw && q.raw.message))
  const qCtx =
    qKey && qKey.id && qMsg
      ? {
          stanzaId: qKey.id,
          participant: qKey.participant || (q && q.sender) || qKey.remoteJid,
          remoteJid: (q && q.chat) || qKey.remoteJid,
          quotedMessage: qMsg,
        }
      : {}

  const finalHtml = rebrandHtml(html)
  const botJid = opts.botJid || _botJid || null

  // forwardedAiBotMessageInfo hanya bila JID bot diketahui (runtime).
  // Bila tidak diketahui, field dihilangkan — bukan diisi nilai palsu.
  const contextInfo = {
    forwardingScore: 1,
    isForwarded: true,
    ...(botJid ? { forwardedAiBotMessageInfo: { botJid } } : {}),
    forwardOrigin: 4,
    ...qCtx,
  }

  return {
    messageContextInfo: {
      deviceListMetadata: {},
      deviceListMetadataVersion: 2,
      botMetadata: {
        capabilityMetadata: { capabilities: CAPABILITIES },
      },
    },
    botForwardedMessage: {
      message: {
        richResponseMessage: {
          messageType: 1,
          submessages: [{ messageType: 2, messageText: title }],
          unifiedResponse: {
            data: Buffer.from(
              JSON.stringify({
                response_id: randomResponseId(),
                sections: [
                  {
                    view_model: {
                      primitive: {
                        __typename: 'GenAIaeacdsnwHtmlPrimitive',
                        payload: finalHtml,
                        trusted_sources: [],
                      },
                      __typename: 'GenAISingleLayoutViewModel',
                    },
                  },
                ],
              })
            ).toString('base64'),
          },
          contextInfo,
        },
      },
    },
  }
}

async function sendHtmlCard(sock, m, html, title, emoji = '🥀', opts = {}) {
  const raw = rawSocket(sock)
  const botJid = resolveBotJid(sock) || resolveBotJid(raw) || null
  try {
    if (!raw || typeof raw.relayMessage !== 'function') {
      throw new Error('socket tidak punya relayMessage')
    }
    await raw.relayMessage(
      m.chat,
      buildRichHtmlPayload(html, title, { ...opts, botJid }),
      {}
    )
    try {
      if (typeof raw.sendMessage === 'function') {
        await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
      }
    } catch {}
    return true
  } catch (err) {
    try {
      const msg = '❌ Kartu interaktif gagal dikirim. Fitur ini membutuhkan WhatsApp versi terbaru.'
      if (raw && typeof raw.sendMessage === 'function') {
        await raw.sendMessage(m.chat, { text: msg }, { quoted: m })
      } else if (m && typeof m.reply === 'function') {
        await m.reply(msg)
      }
    } catch {}
    return false
  }
}

const wabotHtmlCardModule = {
  buildRichHtmlPayload,
  sendHtmlCard,
  safeJson,
  escapeHtml,
  BASE_CSS: HIGANBANA_BASE_CSS,
}

const dquoteModule = {
  quoteOf: (q) => {
    try {
      return q && (q.key || (q.raw && q.raw.key)) && (q.message || (q.raw && q.raw.message))
        ? q
        : null
    } catch {
      return null
    }
  },
  apply: (o) => o,
  enabled: () => false,
}

const styleModule = {
  B: {
    box: (title, lines = []) =>
      `╭─── ❖ 『 🥀 *${title}* 』 ❖\n` +
      lines.map((l) => `│ ${l}`).join('\n') +
      `\n╰──────────────────────────❖`,
    err: (msg) => `❌ ${msg}`,
    ok: (msg) => `✅ ${msg}`,
  },
}

// ---------------------------------------------------------------- runner
// Eksekutor modul game HTML live dengan resolver internal & tema Higanbana.
function createRichRunner(libs = {}, featureFn) {
  let cachedMod = null

  function loadModule() {
    if (cachedMod) return cachedMod
    const resolvedCache = {}

    const localRequire = (spec) => {
      const clean = String(spec || '')
        .replace(/^(\.\.\/)+/, '')
        .replace(/^\.\//, '')
        .replace(/^lib\//, '')
      const base = clean.split('/').pop().replace(/\.js$/, '')

      if (base === 'htmlcard') {
        const themeKey = pickThemeForGame(Object.keys(libs))
        return { ...wabotHtmlCardModule, BASE_CSS: buildGameBaseCss(themeKey) }
      }
      if (base === 'dquote') return dquoteModule
      if (base === 'style') return styleModule

      if (resolvedCache[base]) return resolvedCache[base]
      const factory =
        libs[clean] ||
        libs[base] ||
        Object.entries(libs).find(([k]) =>
          k.replace(/\.js$/, '').endsWith(`/${base}`)
        )?.[1]
      if (typeof factory === 'function') {
        const mod = { exports: {} }
        factory(mod, mod.exports, localRequire)
        resolvedCache[base] = mod.exports
        return mod.exports
      }
      throw new Error(`Rich internal module not found: ${spec}`)
    }

    const mod = { exports: {} }
    featureFn(mod, mod.exports, localRequire)
    cachedMod = mod.exports
    return cachedMod
  }

  return async function handler(m, ctx = {}) {
    const mod = loadModule()
    // Buka bungkus LegacyClient -> socket Baileys mentah (punya relayMessage).
    const sock = rawSocket(ctx.sock || ctx.conn)
    const prefix = ctx.prefix || m.prefix || DEFAULT_PREFIX
    const command = ctx.command || m.command || mod.name || ''
    const text = ctx.text != null ? ctx.text : (m.text != null ? m.text : '')
    const args = ctx.args || m.args || []
    const reply = (txt, opts) => m.reply(txt, opts)
    // Config minimal wabot (pengganti config richbot): hanya prefix + nama bot.
    const config = { command: { prefix }, bot: { name: 'wabot-aq' } }

    if (typeof mod.run === 'function') {
      return await mod.run({
        sock,
        conn: sock,
        m,
        text,
        args,
        prefix,
        usedPrefix: prefix,
        command,
        reply,
        config,
      })
    }
  }
}

module.exports = { buildRichHtmlPayload, sendHtmlCard, safeJson, escapeHtml, ELYSIA_BASE_CSS, HIGANBANA_BASE_CSS, THEME_PALETTES, buildGameBaseCss, pickThemeForGame, createRichRunner, setBotJid, getBotJid, resolveBotJid, rawSocket, rebrandHtml }
