// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/rich/richmenu.js -> plugins/rich/richmenu.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
/**
 * Diadaptasi dari richbot (Arthazy, lisensi ISC) untuk wabot-aq.
 * Sumber: richbot/plugins/rich/richmenu.js — menu kategori HTML interaktif.
 * Perubahan: data menu diambil dari global.plugins wabot (bukan registry
 * richbot); thumbnail dari banner lokal wabot (bukan fetch URL + sharp);
 * tema Elysia pink/violet diganti Higanbana merah/hitam; branding
 * Elysia/Arthazy diganti wabot-aq/Azaelve. Atribusi pembuat asli (Arthazy)
 * dipertahankan sesuai lisensi ISC.
 */
const fs = require('node:fs')
const path = require('node:path')
const { fileURLToPath } = require('node:url')
const { sendHtmlCard, safeJson, escapeHtml } = require('../../lib/rich-engine')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
  name: "richmenu",
  alias: ["livemenu", "arcademenu", "richgames"],
  category: "rich",
  description:
    "Menu kategori seluruh fitur wabot-aq dalam tampilan HTML interaktif",
  usage: ".richmenu",
  example: ".richmenu",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 0,
  isEnabled: true,
};

const CATEGORY_EMOJIS = {
  owner: "👑",
  main: "🏠",
  tools: "🛠️",
  ai: "🤖",
  rpg: "⚔️",
  rich: "🕹️",
  stalker: "🔎",
  roleplay: "🎭",
  tebak: "🧩",
  game: "🎯",
  vercel: "▲",
  fun: "🎮",
  download: "📥",
  search: "🔍",
  sticker: "🖼️",
  group: "👥",
  audio: "🎧",
  maker: "🎨",
  canvas: "🖌️",
  channel: "📢",
  clan: "🏰",
  cek: "🔮",
  menfess: "💌",
  user: "📊",
  anime: "🍥",
  convert: "🔄",
  premium: "💎",
  jpm: "📨",
  pushkontak: "📲",
};

let _cachedMenuThumb = { file: "", dataUri: "" };

// Banner lokal wabot (dipakai .menu juga). Bila file tidak ada, menu tetap
// jalan tanpa hero image (heroBg kosong).
async function getInlineThumbDataUri() {
  try {
    const here = __dirname;
    const banner = path.resolve(here, "../../../../assets/readme/kaneki-shibo.jpg");
    if (_cachedMenuThumb.file === banner && _cachedMenuThumb.dataUri) return _cachedMenuThumb.dataUri;
    const buf = await fs.promises.readFile(banner);
    const dataUri = `data:image/jpeg;base64,${buf.toString("base64")}`;
    _cachedMenuThumb = { file: banner, dataUri };
    return dataUri;
  } catch { return ""; }
}


// ---------------------------------------------------------------- data menu wabot
// Pengganti getCategories/getCommandsByCategory/getPlugin richbot: baca
// global.plugins wabot (peta kunci file -> handler). Aman bila global.plugins
// belum ada (kembalikan kosong, menu tetap jalan).
function _wabotPlugins() {
  try {
    const p = (typeof global !== 'undefined' && global.plugins) || {}
    return p && typeof p === 'object' ? p : {}
  } catch { return {} }
}
function _commandWords(plugin) {
  const cmd = plugin && plugin.command
  const words = []
  const add = (c) => {
    if (typeof c === 'string') { words.push(c); return }
    if (c instanceof RegExp) {
      const src = c.source
      let m = /^\^([A-Za-z0-9_\-]+)\$/.exec(src)
      if (m) { words.push(m[1]); return }
      m = /^\^\(([^)]+)\)\$/.exec(src)
      if (m) {
        for (const part of m[1].split('|')) {
          const w = part.trim()
          if (/^[A-Za-z0-9_\-]+$/.test(w)) words.push(w)
        }
        return
      }
      m = /^\^([A-Za-z0-9_\-]+)/.exec(src)
      if (m) words.push(m[1])
    }
  }
  if (Array.isArray(cmd)) cmd.forEach(add)
  else if (cmd !== undefined && cmd !== null) add(cmd)
  return [...new Set(words.map(w => String(w).toLowerCase()))].filter(Boolean)
}
function _commandDesc(plugin) {
  if (plugin && Array.isArray(plugin.help) && plugin.help[0]) return String(plugin.help[0])
  if (plugin && typeof plugin.help === 'string' && plugin.help) return plugin.help
  return ''
}
function wabotCategories() {
  const cats = new Set()
  for (const key of Object.keys(_wabotPlugins())) {
    const p = _wabotPlugins()[key]
    if (!p || p.disabled) continue
    const tags = Array.isArray(p.tags) ? p.tags : (p.tags ? [p.tags] : ['tools'])
    for (const t of tags) cats.add(String(t))
  }
  return [...cats]
}
function wabotCommandsByCategory() {
  const map = {}
  for (const key of Object.keys(_wabotPlugins())) {
    const p = _wabotPlugins()[key]
    if (!p || p.disabled) continue
    const tags = Array.isArray(p.tags) ? p.tags : (p.tags ? [p.tags] : ['tools'])
    const cmds = _commandWords(p)
    const desc = _commandDesc(p)
    for (const cat of tags) {
      if (!map[cat]) map[cat] = []
      for (const c of cmds) map[cat].push({ name: c, description: desc })
    }
  }
  return map
}
function wabotGetPlugin(cmdName) {
  const name = String(cmdName || '').toLowerCase()
  for (const key of Object.keys(_wabotPlugins())) {
    const p = _wabotPlugins()[key]
    if (!p) continue
    if (_commandWords(p).includes(name)) {
      return { config: { description: _commandDesc(p) || ('Fitur ' + name) } }
    }
  }
  return null
}

function buildCategoryPayload(m) {
  const categories = wabotCategories();
  const commandsByCategory = wabotCommandsByCategory();

  const order = [
    "main",
    "tools",
    "ai",
    "download",
    "search",
    "sticker",
    "convert",
    "group",
    "rpg",
    "rich",
    "game",
    "tebak",
    "roleplay",
    "stalker",
    "vercel",
    "fun",
    "cek",
    "anime",
    "audio",
    "maker",
    "canvas",
    "channel",
    "clan",
    "menfess",
    "user",
    "premium",
    "jpm",
    "pushkontak",
    "owner",
  ];

  const sorted = [...categories].sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
  });

  const catList = [];
  const allCmds = [];

  for (const cat of sorted) {
    if (cat === "owner" && !m.isOwner) continue;
    const cmds = commandsByCategory[cat] || [];
    if (!cmds.length) continue;

    const icon = CATEGORY_EMOJIS[cat] || "📁";
    const label = cat.charAt(0).toUpperCase() + cat.slice(1);
    catList.push({
      id: cat,
      name: label,
      icon,
      count: cmds.length,
    });

    for (const c of cmds) {
      const cmdName = typeof c === "string" ? c : c?.name || c?.cmd || "";
      if (!cmdName) continue;
      const pluginObj = wabotGetPlugin(cmdName);
      const rawDesc =
        (typeof c === "object" && c?.description) ||
        pluginObj?.config?.description ||
        `Fitur ${cmdName}`;
      allCmds.push({
        cmd: cmdName,
        cat,
        icon,
        desc: String(rawDesc).slice(0, 56),
      });
    }
  }

  return { catList, allCmds };
}

function buildWabotRichMenuHtml(
  prefix,
  botName,
  ownerName,
  thumbDataUri,
  catList,
  allCmds
) {
  const heroBg = thumbDataUri
    ? `<img src="${thumbDataUri}" alt="${escapeHtml(botName)}"/>`
    : "";

  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"/>
<title>${escapeHtml(botName)} — Rich Menu</title>
<style>
:root{
  --bg:#0d0a0a;
  --panel:#1a0f0f;
  --pink:#dc2626;
  --violet:#991b1b;
  --ink:#fff5f5;
  --muted:#d4a5a5;
  --border:rgba(220,38,38,.28);
  --sys:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;
}
*{margin:0;padding:0;box-sizing:border-box;-webkit-tap-highlight-color:transparent;}
html,body{background:transparent;color:var(--ink);font-family:var(--sys);width:100%;}
.wrap{padding:4px;width:100%;}
.card{
  width:100%;max-width:620px;margin:0 auto;border-radius:16px;overflow:hidden;
  background:radial-gradient(circle at 90% 0%,rgba(220,38,38,.22),transparent 46%),
             linear-gradient(180deg,#1a0d0d 0%,#120a0a 55%,var(--bg) 100%);
  border:1px solid var(--border);
  box-shadow:0 12px 30px rgba(8,4,4,.72);
}
.hero{
  position:relative;width:100%;overflow:hidden;
  background:linear-gradient(135deg,#7f1d1d 0%,#450a0a 55%,#1a0d0d 100%);
}
.hero img{
  width:100%;height:auto;display:block;
}
.hero-bar{
  padding:8px 11px;display:flex;align-items:center;justify-content:space-between;gap:8px;
  background:linear-gradient(90deg,rgba(26,13,13,.96),rgba(18,10,10,.96));
  border-bottom:1px solid rgba(220,38,38,.22);
}
.hero-title{
  font-size:13.5px;font-weight:900;
  background:linear-gradient(90deg,#ffffff 0%,#fecaca 55%,#fca5a5 100%);
  -webkit-background-clip:text;-webkit-text-fill-color:transparent;
}
.pill{
  display:inline-flex;align-items:center;gap:4px;
  padding:3px 8px;border-radius:999px;font-size:9.5px;font-weight:800;
  background:rgba(220,38,38,.16);border:1px solid rgba(220,38,38,.42);color:#fecaca;
}
.body{padding:8px 10px 10px;}
.top-bar{display:flex;gap:6px;align-items:center;margin-bottom:8px;}
.back-btn{
  flex:none;border:1px solid rgba(220,38,38,.4);background:rgba(220,38,38,.16);
  color:#fecaca;border-radius:9px;padding:6px 10px;font-size:11px;font-weight:800;cursor:pointer;
}
.search-box{position:relative;flex:1;}
.search-box input{
  width:100%;padding:6px 10px 6px 28px;border-radius:9px;
  background:rgba(26,20,20,.92);border:1px solid rgba(153,27,27,.28);
  color:#fff;font-size:11.5px;outline:none;
}
.search-box input:focus{border-color:var(--pink);}
.search-ico{position:absolute;left:9px;top:50%;transform:translateY(-50%);font-size:11.5px;opacity:.8;}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;}
.cat-card{
  display:flex;align-items:center;gap:8px;padding:8px 9px;border-radius:11px;cursor:pointer;
  background:linear-gradient(135deg,rgba(26,20,20,.94),rgba(18,10,10,.94));
  border:1px solid rgba(220,38,38,.22);min-width:0;
}
.cat-card:active{transform:scale(.98);border-color:var(--pink);}
.cat-ico{
  width:30px;height:30px;border-radius:9px;flex:none;
  display:flex;align-items:center;justify-content:center;font-size:15px;
  background:linear-gradient(135deg,rgba(220,38,38,.24),rgba(153,27,27,.24));
  border:1px solid rgba(220,38,38,.3);
}
.cat-name{font-size:11.5px;font-weight:800;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.cat-cnt{font-size:9.5px;color:#fecaca;margin-top:1px;}
.item{
  display:flex;align-items:center;gap:7px;padding:7px 8px;border-radius:11px;
  background:linear-gradient(135deg,rgba(26,20,20,.94),rgba(18,10,10,.94));
  border:1px solid rgba(220,38,38,.18);cursor:pointer;min-width:0;
}
.item.sel{
  border-color:var(--pink);
  background:linear-gradient(135deg,rgba(220,38,38,.26),rgba(168,85,247,.26));
  box-shadow:0 0 0 1px rgba(220,38,38,.45);
}
.ico{
  width:26px;height:26px;border-radius:8px;flex:none;
  display:flex;align-items:center;justify-content:center;font-size:13px;
  background:linear-gradient(135deg,rgba(220,38,38,.22),rgba(153,27,27,.22));
  border:1px solid rgba(220,38,38,.28);
}
.info{min-width:0;flex:1;}
.gname{font-size:11px;font-weight:800;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.gdesc{font-size:9px;color:var(--muted);margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.pager{
  display:flex;align-items:center;justify-content:space-between;gap:8px;
  margin-top:7px;padding-top:6px;border-top:1px solid rgba(220,38,38,.14);
}
.pbtn{
  border:1px solid rgba(153,27,27,.35);background:var(--panel);color:#fff;
  border-radius:8px;padding:4px 10px;font-size:10px;font-weight:700;cursor:pointer;
}
.pbtn:disabled{opacity:.38;cursor:default;}
.pinfo{font-size:10px;color:var(--muted);font-weight:700;}
.confirm-bar{
  margin-top:8px;padding:7px 9px;border-radius:11px;
  background:rgba(26,20,20,.95);border:1px solid rgba(220,38,38,.35);
  display:flex;align-items:center;justify-content:space-between;gap:8px;
}
.sel-input{
  flex:1;min-width:0;background:rgba(13,10,10,.85);border:1px solid rgba(220,38,38,.32);
  border-radius:8px;padding:5px 8px;color:#fff;font-size:11.5px;font-weight:800;
  font-family:ui-monospace,SFMono-Regular,Menlo,monospace;outline:none;
}
.confirm-btn{
  flex:none;border:none;border-radius:8px;padding:7px 12px;
  background:linear-gradient(135deg,#dc2626 0%,#7f1d1d 100%);
  color:#fff;font-size:10.5px;font-weight:800;cursor:pointer;
  box-shadow:0 4px 12px rgba(220,38,38,.35);
}
.confirm-btn:disabled{opacity:.4;box-shadow:none;cursor:default;}
.empty{grid-column:1 / -1;text-align:center;padding:16px 8px;color:var(--muted);font-size:11px;}
.foot{
  margin-top:7px;display:flex;align-items:center;justify-content:space-between;font-size:9.5px;color:var(--muted);
}
.toast{
  position:fixed;left:50%;bottom:10px;transform:translateX(-50%) translateY(16px);
  opacity:0;pointer-events:none;transition:.18s;z-index:99;
  background:linear-gradient(135deg,#dc2626,#7f1d1d);color:#fff;
  padding:6px 12px;border-radius:999px;font-size:11px;font-weight:800;
}
.toast.show{opacity:1;transform:translateX(-50%) translateY(0);}
</style>
</head>
<body>
<div class="wrap">
  <div class="card">
    <div class="hero">${heroBg}</div>
    <div class="hero-bar">
      <div class="hero-title" id="heroTitle">✦ Kategori Fitur Bot</div>
      <span class="pill" id="cnt">${catList.length} Kategori • ${allCmds.length} Fitur</span>
    </div>
    <div class="body">
      <div class="top-bar">
        <button class="back-btn" id="backBtn" style="display:none;">◀ Kategori</button>
        <div class="search-box">
          <span class="search-ico">🔍</span>
          <input id="q" type="text" placeholder="Cari kategori atau fitur... (sticker, ai, tools)"/>
        </div>
      </div>
      <div class="grid" id="content"></div>
      <div class="pager" id="pager">
        <button class="pbtn" id="prev">◀ Sebelumnya</button>
        <span class="pinfo" id="pinfo">Hal 1 / 1</span>
        <button class="pbtn" id="next">Berikutnya ▶</button>
      </div>
      <div class="confirm-bar" id="confirmBar" style="display:none;">
        <input class="sel-input" id="selInput" type="text" readonly value=""/>
        <button class="confirm-btn" id="confirmBtn">📋 Copy Command</button>
      </div>
      <div class="foot">
        <span>✦ ${escapeHtml(botName)}</span>
        <span>by ${escapeHtml(ownerName)}</span>
      </div>
    </div>
  </div>
</div>
<div class="toast" id="toast">Command disalin!</div>
<script>
const PREFIX = ${safeJson(prefix)};
const CATEGORIES = ${safeJson(catList)};
const COMMANDS = ${safeJson(allCmds)};
const PER_PAGE = 8;

let activeCat = null;
let page = 1;
let selectedCmd = null;

const contentEl = document.getElementById("content");
const cntEl = document.getElementById("cnt");
const heroTitleEl = document.getElementById("heroTitle");
const backBtn = document.getElementById("backBtn");
const qEl = document.getElementById("q");
const pagerEl = document.getElementById("pager");
const prevBtn = document.getElementById("prev");
const nextBtn = document.getElementById("next");
const pinfoEl = document.getElementById("pinfo");
const confirmBar = document.getElementById("confirmBar");
const selInput = document.getElementById("selInput");
const confirmBtn = document.getElementById("confirmBtn");
const toastEl = document.getElementById("toast");
let toastTimer;

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2000);
}

function copyTextSafe(text) {
  let copied = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
      copied = true;
    }
  } catch {}
  try {
    selInput.value = text;
    selInput.focus();
    selInput.select();
    selInput.setSelectionRange(0, text.length);
    if (document.execCommand && document.execCommand("copy")) copied = true;
  } catch {}
  return copied;
}

function render() {
  const kw = qEl.value.trim().toLowerCase();

  // Mode 1: Halaman Awal = Kategori Fitur Bot (main, tools, ai, dll.)
  if (!activeCat && !kw) {
    backBtn.style.display = "none";
    heroTitleEl.textContent = "✦ Kategori Fitur Bot";
    cntEl.textContent = CATEGORIES.length + " Kategori • " + COMMANDS.length + " Fitur";

    const totalPages = Math.max(1, Math.ceil(CATEGORIES.length / PER_PAGE));
    if (page > totalPages) page = totalPages;
    if (page < 1) page = 1;

    pagerEl.style.display = totalPages > 1 ? "flex" : "none";
    pinfoEl.textContent = "Hal " + page + " / " + totalPages;
    prevBtn.disabled = page <= 1;
    nextBtn.disabled = page >= totalPages;

    const start = (page - 1) * PER_PAGE;
    const slice = CATEGORIES.slice(start, start + PER_PAGE);

    contentEl.innerHTML = slice.map((c) =>
      '<div class="cat-card" data-cat="' + c.id + '">' +
        '<div class="cat-ico">' + c.icon + '</div>' +
        '<div style="min-width:0;flex:1;">' +
          '<div class="cat-name">' + c.name + '</div>' +
          '<div class="cat-cnt">' + c.count + ' fitur ▸</div>' +
        '</div>' +
      '</div>'
    ).join("");
    return;
  }

  // Mode 2: Daftar Fitur dalam Kategori atau Hasil Pencarian
  backBtn.style.display = activeCat ? "inline-block" : "none";
  const catObj = CATEGORIES.find((c) => c.id === activeCat);
  heroTitleEl.textContent = kw
    ? "🔍 Hasil Pencarian"
    : (catObj ? catObj.icon + " Kategori " + catObj.name : "Daftar Fitur");

  const filtered = COMMANDS.filter((c) => {
    if (activeCat && c.cat !== activeCat) return false;
    if (!kw) return true;
    return (
      c.cmd.toLowerCase().includes(kw) ||
      c.cat.toLowerCase().includes(kw) ||
      c.desc.toLowerCase().includes(kw)
    );
  });

  cntEl.textContent = filtered.length + " Fitur";
  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  if (page > totalPages) page = totalPages;
  if (page < 1) page = 1;

  pagerEl.style.display = totalPages > 1 ? "flex" : "none";
  pinfoEl.textContent = "Hal " + page + " / " + totalPages;
  prevBtn.disabled = page <= 1;
  nextBtn.disabled = page >= totalPages;

  if (!filtered.length) {
    contentEl.innerHTML = '<div class="empty">Fitur tidak ditemukan ✨</div>';
    return;
  }

  const start = (page - 1) * PER_PAGE;
  const slice = filtered.slice(start, start + PER_PAGE);

  contentEl.innerHTML = slice.map((c) => {
    const isSel = selectedCmd === c.cmd;
    return (
      '<div class="item' + (isSel ? ' sel' : '') + '" data-cmd="' + c.cmd + '">' +
        '<div class="ico">' + c.icon + '</div>' +
        '<div class="info">' +
          '<div class="gname">' + PREFIX + c.cmd + '</div>' +
          '<div class="gdesc">' + c.desc + '</div>' +
        '</div>' +
      '</div>'
    );
  }).join("");
}

contentEl.addEventListener("click", (ev) => {
  const catCard = ev.target.closest(".cat-card");
  if (catCard) {
    activeCat = catCard.getAttribute("data-cat");
    page = 1;
    render();
    return;
  }
  const cmdCard = ev.target.closest(".item");
  if (cmdCard) {
    selectedCmd = cmdCard.getAttribute("data-cmd");
    const fullCmd = PREFIX + selectedCmd;
    confirmBar.style.display = "flex";
    selInput.value = fullCmd;
    confirmBtn.textContent = "📋 Copy Command";
    render();
  }
});

backBtn.addEventListener("click", () => {
  activeCat = null;
  qEl.value = "";
  page = 1;
  render();
});

confirmBtn.addEventListener("click", () => {
  if (!selectedCmd) return;
  const fullCmd = PREFIX + selectedCmd;
  copyTextSafe(fullCmd);
  showToast("✅ " + fullCmd + " disalin! Tempel & kirim di chat");
});

prevBtn.addEventListener("click", () => { if (page > 1) { page--; render(); } });
nextBtn.addEventListener("click", () => { page++; render(); });
qEl.addEventListener("input", () => { page = 1; render(); });

render();
</script>
</body>
</html>`;
}

async function handler(m, { sock }) {
  const p = m.prefix || ".";
  const botName = "wabot-aq";
  const ownerName = "Azaelve";

  const [thumbDataUri, { catList, allCmds }] = await Promise.all([
    getInlineThumbDataUri(),
    Promise.resolve(buildCategoryPayload(m)),
  ]);

  const html = buildWabotRichMenuHtml(
    p,
    botName,
    ownerName,
    thumbDataUri,
    catList,
    allCmds
  );

  const ok = await sendHtmlCard(sock, m, html, `${botName} — Rich Menu`, "🕹️", {
    quoted: m,
  });

  if (!ok) {
    const fallback =
      `╭─── ❖ 『 🕹️ *WABOT-AQ RICH MENU* 』 ❖\n` +
      catList
        .map((c) => `│ ${c.icon} *${c.name}* (${c.count} fitur)`)
        .join("\n") +
      `\n╰──────────────────────────❖`;
    await m.reply(fallback);
  }
}
module.exports = wrapRichbot(pluginConfig, handler)