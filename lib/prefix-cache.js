// lib/prefix-cache.js
// Cache RegExp prefix (item 6 review): compile sekali per string prefix,
// pakai ulang untuk semua pesan. RegExp hasil compile tidak punya flag `g`,
// jadi `exec` stateless (selalu mulai dari indeks 0) dan aman dipakai ulang
// lintas pesan maupun lintas plugin.
//
// Cache dikunci oleh string prefix-nya (bukan oleh plugin), karena prefix bisa
// berbeda per grup — string yang sama selalu menghasilkan RegExp yang sama.

const str2Regex = str => str.replace(/[|\\{}()[\]^$+*?.]/g, '\\$&')

const cache = new Map()

function prefixRegex(p) {
  let re = cache.get(p)
  if (!re) {
    re = new RegExp(str2Regex(p))
    cache.set(p, re)
  }
  return re
}

function clearPrefixCache() { cache.clear() }

module.exports = { str2Regex, prefixRegex, clearPrefixCache, _cache: cache }
