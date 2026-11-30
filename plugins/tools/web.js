// Migrated from plugins-foreign/rara-rewrite/rara-otherTools-web.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherTools-web.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherTools-web.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: osint (smart/osint.js) — cek username di platform;
// speedurl (browser/speedurl.js) — ukur TTFB/download/total; urldiff —
// bandingkan 2 URL; redirect — lacak rantai redirect; robots — baca robots.txt;
// sitedown — cek situs up/down; sslcheck — info sertifikat TLS; techstack —
// deteksi teknologi dari HTML; webarchive — snapshot Wayback Machine;
// webclone — clone website jadi template via smartdom Cloud Function publik
// (tanpa key, tanpa header spoof-IP); subdomain (tools/subdomain.js) — subdomain via crt.sh; whoishistory —
// info domain via RDAP; synonym — sinonim via dictionaryapi.dev;
// urlshortener & shortlink — perpendek URL via layanan publik tanpa key.
// Semua endpoint publik, tanpa key. Ditulis dari nol.
const tls = require('node:tls')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const esc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
function normUrl(u) {
  let x = esc(u)
  if (!x) return null
  if (!/^https?:\/\//i.test(x)) x = 'https://' + x
  try { return new URL(x).toString() } catch { return null }
}
async function fetchT(url, ms = 10000, opts = {}) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), ms)
  try {
    return await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html,application/json,*/*' }, signal: ctrl.signal, redirect: opts.redirect || 'follow', ...opts.fetchOpts })
  } finally { clearTimeout(timer) }
}

const config = {
  name: 'osint',
  alias: ['osint', 'speedurl', 'urldiff', 'redirect', 'robots', 'sitedown', 'sslcheck', 'techstack', 'webarchive', 'webclone', 'subdomain', 'whoishistory', 'synonym', 'urlshortener', 'shortlink', 'spee', 'urld', 'redi', 'sit', 'ssl', 'tec', 'weba', 'webc', 'subd', 'whoi', 'syn', 'urls', 'shr'],
  category: 'other',
  description: 'Web tools: OSINT, speed, redirect, robots, SSL, techstack, archive, clone, subdomain, whois, sinonim, shortlink',
  usage: '.osint <username> | .speedurl <url> | .urldiff <url1> <url2> | .redirect <url> | .robots <url> | .sitedown <url> | .sslcheck <domain> | .techstack <url> | .webarchive <url> | .webclone <url> | .subdomain <domain> | .whoishistory <domain> | .synonym <kata> | .urlshortener <url> | .shortlink <provider> <url>'
}

const OSINT_PLATFORMS = [
  { name: 'Instagram', url: (u) => 'https://www.instagram.com/' + u + '/' },
  { name: 'X/Twitter', url: (u) => 'https://x.com/' + u },
  { name: 'TikTok', url: (u) => 'https://www.tiktok.com/@' + u },
  { name: 'YouTube', url: (u) => 'https://www.youtube.com/@' + u },
  { name: 'GitHub', url: (u) => 'https://github.com/' + u },
  { name: 'Reddit', url: (u) => 'https://www.reddit.com/user/' + u + '/' }
]
const TECH_SIGNALS = [
  ['WordPress', /wp-content|wp-includes|wordpress/i],
  ['Next.js', /_next\/static|__NEXT_DATA__/i],
  ['React', /react|_react/i],
  ['Vue.js', /vue\.js|__vue__|data-v-/i],
  ['Laravel', /laravel/i],
  ['Shopify', /cdn\.shopify\.com|shopify/i],
  ['Wix', /wix\.com|wixstatic/i],
  ['Blogger', /blogger\.com|blogspot/i],
  ['Cloudflare', /cloudflare/i],
  ['Google Analytics', /googletagmanager|google-analytics/i],
  ['Tailwind CSS', /tailwind/i],
  ['Bootstrap', /bootstrap/i],
  ['jQuery', /jquery/i],
  ['WooCommerce', /woocommerce/i]
]
async function sslInfo(host, port = 443) {
  return new Promise((resolve, reject) => {
    const socket = tls.connect({ host, port, servername: host, timeout: 8000 }, () => {
      try {
        const cert = socket.getPeerCertificate()
        socket.end()
        resolve(cert)
      } catch (e) { reject(e) }
    })
    socket.on('error', reject)
    socket.on('timeout', () => { socket.destroy(); reject(new Error('timeout')) })
  })
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'redi': 'redirect', 'shr': 'shortlink', 'sit': 'sitedown', 'spee': 'speedurl', 'ssl': 'sslcheck', 'subd': 'subdomain', 'syn': 'synonym', 'tec': 'techstack', 'urld': 'urldiff', 'urls': 'urlshortener', 'weba': 'webarchive', 'webc': 'webclone', 'whoi': 'whoishistory' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  let cmd = String(ctx.command || m.command || '').toLowerCase()
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  const text = esc(ctx.text ?? '')
  const HELP = '🌐 *Web Tools*\n\n'
    + p + 'osint <username> — cek username di 6 platform\n'
    + p + 'speedurl <url> — ukur kecepatan (TTFB, download, total)\n'
    + p + 'urldiff <url1> <url2> — bandingkan 2 URL\n'
    + p + 'redirect <url> — lacak rantai redirect\n'
    + p + 'robots <url> — baca robots.txt\n'
    + p + 'sitedown <url> — cek situs up/down\n'
    + p + 'sslcheck <domain> — info sertifikat TLS\n'
    + p + 'techstack <url> — deteksi teknologi situs\n'
    + p + 'webarchive <url> — snapshot Wayback Machine\n'
    + p + 'webclone <url> — clone website jadi template\n'
    + p + 'subdomain <domain> — subdomain via crt.sh\n'
    + p + 'whoishistory <domain> — info domain via RDAP\n'
    + p + 'synonym <kata> — sinonim (Inggris)\n'
    + p + 'urlshortener <url> — perpendek URL (TinyURL)\n'
    + p + 'shortlink <provider> <url> — perpendek URL (tinyurl/isgd/vgd/cleanuri/1pt)'

  try {
    if (cmd === 'osint') {
      const username = text.replace(/^@/, '').trim()
      if (!username || username.length < 2) return m.reply('🔍 *OSINT*\n\nUsername minimal 2 karakter.\n\nContoh: ' + p + 'osint johndoe')
      if (!/^[a-zA-Z0-9._-]+$/.test(username)) return m.reply('🔍 Username hanya boleh huruf, angka, titik, strip, underscore.')
      await m.reply('🔍 *OSINT Result: @' + username + '*\n\nMengecek ' + OSINT_PLATFORMS.length + ' platform... (bisa 10-20 detik)')
      const lines = []
      for (const pf of OSINT_PLATFORMS) {
        let st = '❓ tidak bisa dipastikan'
        try {
          const res = await fetchT(pf.url(username), 8000)
          if (res.status === 200) st = '✅ ditemukan'
          else if (res.status === 404) st = '❌ tidak ada'
          else st = '❓ HTTP ' + res.status
        } catch (e) { st = '❓ gagal cek (' + String(e?.message || e).slice(0, 40) + ')' }
        lines.push(pf.name + ': ' + st)
      }
      return m.reply('🔍 *OSINT Result: @' + username + '*\n\n' + lines.join('\n') + '\n\n_Beberapa platform memblokir cek otomatis, hasil "tidak bisa dipastikan" bukan berarti tidak ada._')
    }

    if (cmd === 'speedurl') {
      const url = normUrl(text)
      if (!url) return m.reply('⚡ *SpeedURL*\n\nMasukkan URL yang valid.\n\nContoh: ' + p + 'speedurl https://example.com')
      const t0 = Date.now()
      const res = await fetchT(url, 20000)
      const ttfb = Date.now() - t0
      const buf = Buffer.from(await res.arrayBuffer())
      const total = Date.now() - t0
      const lines = [
        'URL: ' + url,
        'Status: ' + res.status,
        'TTFB: ' + ttfb + ' ms',
        'Download: ' + (total - ttfb) + ' ms',
        'Total: ' + total + ' ms',
        'Ukuran: ' + (buf.length / 1024).toFixed(1) + ' KB',
        'Content-Type: ' + (res.headers.get('content-type') || '-'),
        'Kompresi: ' + (res.headers.get('content-encoding') || 'tidak ada')
      ]
      return m.reply('⚡ *SpeedURL: ' + url.replace(/^https?:\/\//, '') + '*\n\n' + lines.join('\n'))
    }

    if (cmd === 'urldiff') {
      const parts = text.split(/\s+/).filter(Boolean)
      if (parts.length < 2) return m.reply('🔀 *URLDiff*\n\nButuh 2 URL!\n\nContoh: ' + p + 'urldiff https://site1.com https://site2.com')
      const [u1, u2] = parts.map(normUrl)
      if (!u1 || !u2) return m.reply('🔀 Salah satu URL tidak valid.')
      const fetchOne = async (u) => {
        const t0 = Date.now()
        try {
          const res = await fetchT(u, 15000)
          const buf = Buffer.from(await res.arrayBuffer())
          return { status: res.status, size: buf.length, ms: Date.now() - t0, type: res.headers.get('content-type') || '-', text: buf.toString('utf8', 0, 20000) }
        } catch (e) { return { error: String(e?.message || e) } }
      }
      const [a, b] = await Promise.all([fetchOne(u1), fetchOne(u2)])
      const lines = []
      if (a.error || b.error) {
        lines.push('URL 1: ' + (a.error || a.status + ' • ' + a.size + ' B • ' + a.ms + ' ms'))
        lines.push('URL 2: ' + (b.error || b.status + ' • ' + b.size + ' B • ' + b.ms + ' ms'))
      } else {
        lines.push('Status: ' + a.status + ' vs ' + b.status)
        lines.push('Ukuran: ' + a.size + ' B vs ' + b.size + ' B (selisih ' + Math.abs(a.size - b.size) + ' B)')
        lines.push('Waktu: ' + a.ms + ' ms vs ' + b.ms + ' ms')
        lines.push('Content-Type: ' + a.type + ' vs ' + b.type)
        lines.push('Konten identik: ' + (a.text === b.text ? 'ya' : 'tidak'))
      }
      return m.reply('🔀 *URL Diff: ' + u1.replace(/^https?:\/\//, '') + ' vs ' + u2.replace(/^https?:\/\//, '') + '*\n\n' + lines.join('\n'))
    }

    if (cmd === 'redirect') {
      const url = normUrl(text)
      if (!url) return m.reply('↪️ *Redirect*\n\nMasukkan URL yang valid.\n\nContoh: ' + p + 'redirect https://bit.ly/abc')
      let cur = url
      const chain = [cur]
      for (let i = 0; i < 5; i++) {
        const res = await fetchT(cur, 10000, { redirect: 'manual' })
        const loc = res.headers.get('location')
        if (!loc || res.status < 300 || res.status >= 400) { chain.push('→ akhir: HTTP ' + res.status); break }
        cur = new URL(loc, cur).toString()
        chain.push('→ ' + cur + ' (HTTP ' + res.status + ')')
        if (i === 4) chain.push('→ (maks. 5 redirect)')
      }
      return m.reply('↪️ *Redirect Trace: ' + text.replace(/^https?:\/\//, '') + '*\n\n' + chain.join('\n'))
    }

    if (cmd === 'robots') {
      const url = normUrl(text)
      if (!url) return m.reply('🤖 *Robots.txt*\n\nMasukkan URL situs.\n\nContoh: ' + p + 'robots https://example.com')
      const u = new URL(url)
      const target = u.origin + '/robots.txt'
      const res = await fetchT(target, 10000)
      if (res.status !== 200) return m.reply('🤖 *Robots.txt*\n\nGagal fetch: ' + res.status)
      const body = (await res.text()).slice(0, 1500)
      const lines = body.split('\n').slice(0, 30)
      return m.reply('🤖 *Robots.txt: ' + u.hostname + '*\n\n```\n' + lines.join('\n') + '\n```')
    }

    if (cmd === 'sitedown') {
      const url = normUrl(text)
      if (!url) return m.reply('🌐 *Site Check*\n\nMasukkan URL situs.\n\nContoh: ' + p + 'sitedown https://example.com')
      const t0 = Date.now()
      try {
        const res = await fetchT(url, 12000)
        return m.reply('🌐 *Site Check: ' + url.replace(/^https?:\/\//, '') + '*\n\nStatus: ' + (res.status < 400 ? '✅ UP' : '⚠️ bermasalah') + '\nHTTP: ' + res.status + '\nWaktu: ' + (Date.now() - t0) + ' ms')
      } catch (e) {
        return m.reply('🌐 *Site Check: ' + url.replace(/^https?:\/\//, '') + '*\n\nStatus: ❌ DOWN / tidak bisa dijangkau\nError: ' + String(e?.message || e).slice(0, 100) + '\nWaktu: ' + (Date.now() - t0) + ' ms')
      }
    }

    if (cmd === 'sslcheck') {
      const domain = text.replace(/^https?:\/\//, '').split('/')[0].trim()
      if (!domain) return m.reply('🔒 *SSL Check*\n\nMasukkan domain.\n\nContoh: ' + p + 'sslcheck example.com')
      const cert = await sslInfo(domain)
      if (!cert || !cert.valid_to) return m.reply('🔒 *SSL Check: ' + domain + '*\n\nTidak ada sertifikat yang bisa dibaca.')
      const from = new Date(cert.valid_from)
      const to = new Date(cert.valid_to)
      const days = Math.ceil((to - Date.now()) / 86400000)
      const lines = [
        'Domain: ' + domain,
        'Issuer: ' + (cert.issuer?.O || cert.issuer?.CN || '-'),
        'Subject: ' + (cert.subject?.CN || '-'),
        'Berlaku dari: ' + from.toLocaleDateString('id-ID'),
        'Berlaku sampai: ' + to.toLocaleDateString('id-ID'),
        'Sisa: ' + days + ' hari ' + (days < 30 ? '⚠️ segera perpanjang!' : '✅'),
        'SAN: ' + (Array.isArray(cert.subjectaltname) ? cert.subjectaltname : (cert.subjectaltname || '-'))
      ]
      return m.reply('🔒 *SSL Check: ' + domain + '*\n\n' + lines.join('\n'))
    }

    if (cmd === 'techstack') {
      const url = normUrl(text)
      if (!url) return m.reply('🧱 *TechStack*\n\nMasukkan URL situs.\n\nContoh: ' + p + 'techstack https://example.com')
      const res = await fetchT(url, 15000)
      const html = await res.text()
      const found = TECH_SIGNALS.filter(([, rx]) => rx.test(html)).map(([n]) => n)
      const server = res.headers.get('server') || res.headers.get('x-powered-by') || '-'
      return m.reply('🧱 *TechStack: ' + url.replace(/^https?:\/\//, '') + '*\n\nServer: ' + server + '\nTerdeteksi: ' + (found.length ? found.join(', ') : 'tidak ada yang dikenali') + '\n\n_Deteksi dari pola HTML/header umum._')
    }

    if (cmd === 'webarchive') {
      const url = normUrl(text)
      if (!url) return m.reply('🗄️ *WebArchive*\n\nMasukkan URL.\n\nContoh: ' + p + 'webarchive https://example.com')
      const api = 'https://archive.org/wayback/available?url=' + encodeURIComponent(url)
      const res = await fetchT(api, 12000)
      const data = await res.json().catch(() => null)
      const snap = data?.archived_snapshots?.closest
      if (!snap || !snap.available) return m.reply('🗄️ *WebArchive: ' + new URL(url).hostname + '*\n\nTidak ada snapshot ditemukan.')
      const lines = [
        'Snapshot terdekat: ' + snap.timestamp,
        'Status saat diarsip: ' + snap.status,
        'URL arsip: ' + snap.url
      ]
      return m.reply('🗄️ *Wayback Machine: ' + new URL(url).hostname + '*\n\n' + lines.join('\n'))
    }

    if (cmd === 'webclone') {
      const url = normUrl(text)
      if (!url) return m.reply('🌐 *WebsiteCloner*\n\nURL tidak valid! Harus diawali http:// atau https://\n\nContoh: ' + p + 'webclone https://example.com')
      await m.reply('🌐 *WebsiteCloner*\n\nSedang cloning website...\nURL: ' + url + '\nMungkin butuh 10-30 detik.')
      try {
        const postJson = async (u, body) => {
          const ctrl = new AbortController()
          const timer = setTimeout(() => ctrl.abort(), 60000)
          try {
            const res = await fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': UA }, body: JSON.stringify(body), signal: ctrl.signal })
            const t = await res.text()
            if (!res.ok) throw new Error('HTTP ' + res.status + ': ' + t.slice(0, 150))
            return JSON.parse(t)
          } finally { clearTimeout(timer) }
        }
        const cloneData = await postJson('https://us-central1-smartdom-421020.cloudfunctions.net/provisionCloneNoAuthFunction', { url, overwrite: true })
        if (!cloneData?.path) throw new Error('Tidak ada path dari API clone. Response: ' + JSON.stringify(cloneData).slice(0, 200))
        const templateData = await postJson('https://smartdom-421020.uc.r.appspot.com/getExtTemplate', { tid: cloneData.path })
        const dlUrl = templateData?.url || templateData?.download_url || templateData?.signedUrl
        const lines = [
          'URL asli: ' + url,
          'Template ID: ' + cloneData.path,
          dlUrl ? 'Link template: ' + dlUrl : 'Template berhasil dibuat (tidak ada link unduhan langsung).'
        ]
        return m.reply('🌐 *WebsiteCloner*\n\n' + lines.join('\n'))
      } catch (e) {
        return m.reply('🌐 *WebsiteCloner*\n\nGagal cloning: ' + String(e?.message || e).slice(0, 150))
      }
    }

    if (cmd === 'subdomain') {
      const domain = text.replace(/^https?:\/\//, '').split('/')[0].trim()
      if (!domain) return m.reply('🌐 *Subdomain*\n\nMasukkan domain.\n\nContoh: ' + p + 'subdomain example.com')
      const res = await fetchT('https://crt.sh/?q=%25.' + encodeURIComponent(domain) + '&output=json', 30000)
      if (!res.ok) return m.reply('🌐 *Subdomain: ' + domain + '*\n\nGagal ambil data crt.sh (HTTP ' + res.status + ').')
      const data = await res.json().catch(() => [])
      const subs = [...new Set((Array.isArray(data) ? data : []).flatMap((x) => String(x.name_value || '').split('\n')))].filter((x) => x.endsWith(domain)).sort()
      if (!subs.length) return m.reply('🌐 *Subdomain: ' + domain + '*\n\nTidak ada subdomain ditemukan di Certificate Transparency log.')
      return m.reply('🌐 *Subdomain: ' + domain + '*\n\nDitemukan ' + subs.length + ' (menampilkan 20):\n' + subs.slice(0, 20).join('\n'))
    }

    if (cmd === 'whoishistory') {
      const domain = text.replace(/^https?:\/\//, '').split('/')[0].trim()
      if (!domain) return m.reply('📜 *WhoisHistory*\n\nMasukkan domain.\n\nContoh: ' + p + 'whoishistory example.com')
      const res = await fetchT('https://rdap.org/domain/' + encodeURIComponent(domain), 12000)
      if (!res.ok) return m.reply('📜 *WhoisHistory*\n\nDomain tidak ditemukan atau RDAP menolak (HTTP ' + res.status + ').')
      const data = await res.json().catch(() => null)
      if (!data) return m.reply('📜 *WhoisHistory*\n\nGagal membaca data RDAP.')
      const ev = {}
      for (const e of data.events || []) ev[e.eventAction] = e.eventDate
      const created = ev.registration ? new Date(ev.registration).toLocaleDateString('id-ID') : 'N/A'
      const updated = ev['last changed'] ? new Date(ev['last changed']).toLocaleDateString('id-ID') : 'N/A'
      const expiry = ev.expiration ? new Date(ev.expiration).toLocaleDateString('id-ID') : 'N/A'
      const ageMs = ev.registration ? Date.now() - new Date(ev.registration).getTime() : 0
      const daysLeft = ev.expiration ? Math.ceil((new Date(ev.expiration) - Date.now()) / 86400000) : null
      const registrar = (data.entities || []).find((e) => (e.roles || []).includes('registrar'))
      const lines = [
        'Domain: ' + (data.ldhName || domain),
        'Registrar: ' + (registrar?.vcardArray?.[1]?.find((x) => x[0] === 'fn')?.[3] || '-'),
        'Dibuat: ' + created + (ageMs ? ' (' + Math.floor(ageMs / 86400000) + ' hari lalu)' : ''),
        'Terakhir diubah: ' + updated,
        'Kedaluwarsa: ' + expiry + (daysLeft !== null ? ' (' + daysLeft + ' hari lagi)' : ''),
        'Status: ' + (data.status || []).join(', ')
      ]
      return m.reply('📜 *WHOIS: ' + domain + '*\n\n' + lines.join('\n'))
    }

    if (cmd === 'synonym') {
      const word = text.split(/\s+/)[0]
      if (!word) return m.reply('📖 *Synonym*\n\nMasukkan kata (Inggris).\n\nContoh: ' + p + 'synonym happy')
      const res = await fetchT('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(word), 10000)
      if (!res.ok) return m.reply('📖 *Synonym*\n\nKata tidak ditemukan: ' + word)
      const data = await res.json().catch(() => [])
      const syns = [...new Set((Array.isArray(data) ? data : []).flatMap((e) => (e.meanings || []).flatMap((mm) => mm.synonyms || [])))].slice(0, 15)
      const ants = [...new Set((Array.isArray(data) ? data : []).flatMap((e) => (e.meanings || []).flatMap((mm) => mm.antonyms || [])))].slice(0, 8)
      if (!syns.length && !ants.length) return m.reply('📖 *Synonym*\n\nKata: *' + word + '*\nSinonim tidak ditemukan')
      return m.reply('📖 *Synonym*\n\nKata: *' + word + '*\nSinonim: ' + (syns.join(', ') || '-') + '\nAntonim: ' + (ants.join(', ') || '-'))
    }

    if (cmd === 'urlshortener' || cmd === 'shortlink') {
      if (cmd === 'urlshortener') {
        const url = normUrl(text)
        if (!url) return m.reply('🔗 *URL Shortener*\n\nMasukkan link.\n\nContoh: ' + p + 'urlshortener https://example.com/panjang')
        for (const [name, api] of [['TinyURL', 'https://tinyurl.com/api-create.php?url='], ['is.gd', 'https://is.gd/create.php?format=simple&url=']]) {
          try {
            const res = await fetchT(api + encodeURIComponent(url), 10000)
            const short = (await res.text()).trim()
            if (res.ok && /^https?:\/\//.test(short)) return m.reply('🔗 *URL Shortener*\n\nAsli: ' + url + '\nPendek (' + name + '): ' + short)
          } catch {}
        }
        return m.reply('🔗 *URL Shortener*\n\nGagal memperpendek URL. Coba lagi nanti.')
      }
      const parts = text.split(/\s+/).filter(Boolean)
      if (!parts.length || parts[0].toLowerCase() === 'list') {
        return m.reply('🔗 *Shortlink*\n\nProvider: tinyurl, isgd, vgd, cleanuri, 1pt\n\nContoh: ' + p + 'shortlink isgd https://example.com')
      }
      const [provRaw, urlRaw] = parts
      const prov = provRaw.toLowerCase()
      const url = normUrl(urlRaw || '')
      if (!url) return m.reply('🔗 *Shortlink*\n\nFormat: ' + p + 'shortlink <provider> <url>')
      const providers = {
        tinyurl: async () => (await (await fetchT('https://tinyurl.com/api-create.php?url=' + encodeURIComponent(url), 10000)).text()).trim(),
        isgd: async () => (await (await fetchT('https://is.gd/create.php?format=simple&url=' + encodeURIComponent(url), 10000)).text()).trim(),
        vgd: async () => (await (await fetchT('https://v.gd/create.php?format=simple&url=' + encodeURIComponent(url), 10000)).text()).trim(),
        cleanuri: async () => {
          const res = await fetchT('https://cleanuri.com/api/v1/shorten', 10000, { fetchOpts: { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'url=' + encodeURIComponent(url) } })
          const j = await res.json().catch(() => null)
          return j?.result_url || ''
        },
        '1pt': async () => {
          const res = await fetchT('https://api.1pt.co/addURL?long=' + encodeURIComponent(url), 10000)
          const j = await res.json().catch(() => null)
          return j?.short || ''
        }
      }
      if (!providers[prov]) return m.reply('🔗 Provider tidak dikenal: ' + prov + '\n\nProvider: tinyurl, isgd, vgd, cleanuri, 1pt')
      let short = ''
      try { short = await providers[prov]() } catch (e) { return m.reply('🔗 Gagal memperpendek: ' + String(e?.message || e).slice(0, 80)) }
      if (!short || !/^https?:\/\//.test(short)) return m.reply('🔗 Provider ' + prov + ' gagal mengembalikan link pendek.')
      return m.reply('🔗 *Shortlink (' + prov + ')*\n\nAsli: ' + url + '\nPendek: ' + short)
    }

    return m.reply(HELP)
  } catch (e) {
    return m.reply('❌ Error: ' + String(e?.message || e).slice(0, 150))
  }
}

handler.command = ['osint', 'speedurl', 'urldiff', 'redirect', 'robots', 'sitedown', 'sslcheck', 'techstack', 'webarchive', 'webclone', 'subdomain', 'whoishistory', 'synonym', 'urlshortener', 'shortlink', 'redi', 'shr', 'sit', 'spee', 'ssl', 'subd', 'syn', 'tec', 'urld', 'urls', 'weba', 'webc', 'whoi']
handler.help = ['osint <username>', 'speedurl <url>', 'urldiff <url1> <url2>', 'redirect <url>', 'robots <url>', 'sitedown <url>', 'sslcheck <domain>', 'techstack <url>', 'webarchive <url>', 'webclone <url>', 'subdomain <domain>', 'whoishistory <domain>', 'synonym <kata>', 'urlshortener <url>', 'shortlink <provider> <url>']
handler.tags = ['other']
module.exports = handler