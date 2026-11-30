// lib/bugreport-scrubber.js — penyamar (scrubber) teks untuk laporan error.
//
// Murni / tanpa I/O, tanpa dependensi baru. Dipakai lib/bugreport.js dan
// plugins/owner/bugreport.js supaya laporan yang dikirim keluar TIDAK PERNAH
// membawa data sensitif.
//
// Yang WAJIB dibuang (diganti [REDACTED] atau <HOME>):
//  - nomor telepon (62xxxxxxxxx, +62..., 08... — polos maupun berformat
//    spasi/strip/titik) dan JID WhatsApp (xxx@s.whatsapp.net, xxx@lid,
//    xxx@g.us — termasuk JID grup, yang juga adalah ID chat)
//  - token/key: pola key=... / token=... / Authorization: Bearer ...,
//    format token umum (sk-..., sk-proj-..., ghp_..., github_pat_...,
//    xox...), dan nilai dari Object.values(global.APIKeys) bila tersedia
//  - path absolut home: /root/..., /home/<user>/..., C:\Users\<nama>\...
//    -> <HOME>/...
//
// Yang TIDAK ditangani scrubber (ditangani pemanggil): teks pesan pengguna
// TIDAK PERNAH dimasukkan ke laporan sejak awal — buildBugReport hanya
// menyalin field skema tetap, bukan field bebas seperti text/sender/chat.
//
// Jaminan: idempotent (scrub(scrub(x)) === scrub(x)) dan tidak pernah throw
// — input aneh (null, angka, objek, string raksasa) mengembalikan string aman.
'use strict'

const REDACTED = '[REDACTED]'
const HOME = '<HOME>'

// Nilai APIKeys yang dikenal (kalau tersedia) — disamarkan apa adanya.
function apiKeyValues() {
  try {
    const keys = globalThis.APIKeys || (typeof global !== 'undefined' ? global.APIKeys : null)
    if (!keys || typeof keys !== 'object') return []
    const out = []
    for (const v of Object.values(keys)) {
      if (typeof v === 'string' && v.length >= 4) out.push(v)
    }
    // Terpanjang dulu supaya nilai yang tumpang-tindih tidak menyisakan sisa.
    out.sort((a, b) => b.length - a.length)
    return out
  } catch {
    return []
  }
}

function scrubText(input) {
  try {
    let s
    if (typeof input === 'string') s = input
    else if (input === null || input === undefined) return ''
    else {
      try { s = String(input) } catch { return REDACTED }
    }
    if (!s) return ''

    // 1. Nilai APIKeys apa adanya (sebelum pola generik, supaya tidak terpotong).
    for (const k of apiKeyValues()) {
      if (s.includes(k)) s = s.split(k).join(REDACTED)
    }

    // 2. Authorization: Bearer <token> (dan bentuk 'Bearer <token>' apa pun)
    s = s.replace(/Authorization:\s*Bearer\s+[^\s'";,]+/gi, 'Authorization: Bearer ' + REDACTED)
    s = s.replace(/\bBearer\s+[A-Za-z0-9._~+/-]{6,}/gi, 'Bearer ' + REDACTED)

    // 3. Format token umum.
    s = s.replace(/\b(?:sk-proj-[A-Za-z0-9_-]{8,}|sk-[A-Za-z0-9_-]{8,}|ghp_[A-Za-z0-9]{20,}|gho_[A-Za-z0-9]{20,}|ghu_[A-Za-z0-9]{20,}|ghs_[A-Za-z0-9]{20,}|ghr_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{10,}|xox[baprs]-[A-Za-z0-9-]{8,}|AKIA[0-9A-Z]{16})\b/g, REDACTED)

    // 3b. JWT telanjang (tanpa label 'Bearer'): header eyJ + 3 segmen
    //     base64url dipisah titik. 'Bearer eyJ...' sudah ditangkap langkah 2;
    //     yang ini menangkap JWT yang berdiri sendiri di pesan error.
    //     (Audit round 2: JWT telanjang sempat lolos scrub.)
    s = s.replace(/\beyJ[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}/g, REDACTED)

    // 3c. Kredensial di dalam URL (https://user:pass@host, ftp://user:pass@host).
    //     Pesan error sering memuat URL lengkap; password di situ harus
    //     ikut dibuang. Pola: '://' + user + ':' + pass + '@' (tanpa spasi,
    //     '/', '@' di user/pass). URL tanpa kredensial (tanpa '@') tidak
    //     tersentuh; URL dengan port (host:port/path, tanpa '@') juga aman.
    //     (Audit round 3: 'https://admin:secret123@example.com/' sempat lolos.)
    s = s.replace(/:\/\/[^\s/@]+:[^\s/@]+@/g, '://' + REDACTED + '@')

    // 4. Pasangan key=... / key: ... (nama key dipertahankan, nilainya dibuang).
    //    Mencakup query URL (?key=...&token=...) karena pola [?&] ikut tercakup
    //    lewat nama key + '='.
    //    Nilai boleh terbungkus [..] (mis. hasil scrub sebelumnya) — pola ini
    //    harus idempotent: '[REDACTED]' yang sudah ada tetap '[REDACTED]'.
    s = s.replace(/\b(api[_-]?key|apikey|api[_-]?token|access[_-]?token|auth[_-]?token|secret[_-]?key|client[_-]?secret|password|passwd|pwd|token)\s*[:=]\s*(?:\[[^\]\s]*\]|['"]?[^\s'"&,;}\[\]]+['"]?)/gi, '$1=' + REDACTED)

    // 5. JID WhatsApp (user, LID, grup) — didahulukan sebelum nomor telepon
    //    supaya '628...@s.whatsapp.net' hilang seutuhnya, bukan hanya angkanya.
    //    Local-part dibatasi {1,64} (JID asli <= ~30 karakter) supaya regex
    //    tidak backtracking kuadratik pada string panjang tanpa '@'.
    if (s.includes('@')) {
      s = s.replace(/[A-Za-z0-9._%+-]{1,64}@(?:s\.whatsapp\.net|lid|g\.us)\b/gi, REDACTED)
    }

    // 6. Nomor telepon Indonesia.
    //    a. berformat pemisah: +62 812-3456-7890 / 62812 3456 7890
    s = s.replace(/\+?62[\s\-.]?\d{3,4}[\s\-.]?\d{3,4}[\s\-.]?\d{3,4}\b/g, REDACTED)
    //    b. polos: 6281234567890
    s = s.replace(/\b62\d{8,13}\b/g, REDACTED)
    //    c. format lokal: 081234567890
    s = s.replace(/\b08\d{8,11}\b/g, REDACTED)

    // 7. Path absolut home -> <HOME>/...
    //    Windows: C:\Users\<nama> (sisanya dipertahankan: <HOME>\file.js)
    s = s.replace(/[A-Za-z]:\\Users\\[^\\/\s'"]+/gi, HOME)
    //    Unix: /root/... dan /home/<user>/...
    s = s.replace(/\/root(?=\/|\s|$|['":,;])/g, HOME)
    s = s.replace(/\/home\/[^/\s'":,;]+/g, HOME)

    return s
  } catch {
    return REDACTED
  }
}

// Samarkan rekursif semua string di dalam nilai apa pun (objek/array/string).
// Tidak pernah throw; input bukan objek/string -> objek kosong yang aman.
// Referensi sirkular diganti [REDACTED].
function scrubReport(report) {
  try {
    const seen = new WeakSet()
    const deep = (v) => {
      if (typeof v === 'string') return scrubText(v)
      if (v === null || v === undefined) return v
      if (typeof v !== 'object') return v
      if (seen.has(v)) return REDACTED
      seen.add(v)
      if (Array.isArray(v)) return v.map(deep)
      const out = {}
      for (const [k, val] of Object.entries(v)) {
        out[typeof k === 'string' ? scrubText(k) : k] = deep(val)
      }
      return out
    }
    if (typeof report === 'string') return scrubText(report)
    if (report === null || typeof report !== 'object') return {}
    return deep(report)
  } catch {
    return {}
  }
}

module.exports = { scrubText, scrubReport, REDACTED, HOME }
