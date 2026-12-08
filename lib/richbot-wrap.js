// lib/richbot-wrap.js — wrapper plugin format richbot { config, handler }.
// Salinan verbatim logika normalizeRichbotModule() dari lib/plugin-compat.js
// (2026-11-30): adapter dulu menerapkan ini saat memuat plugin asing; setelah
// migrasi ke plugins/ lokal, tiap plugin hasil konversi memanggil wrapper ini
// sendiri, jadi perilaku perintah/alias/help/tags/flag sama persis seperti saat
// masih dimuat adapter — tanpa bergantung pada adapter/plugins-foreign.
'use strict'

function wrapRichbot(cfg, handlerFn) {
  // Dipanggil sebagai wrapRichbot(config, handler) oleh plugin hasil konversi.
  if (!handlerFn || typeof handlerFn !== 'function' || !cfg || typeof cfg !== 'object') return handlerFn
  const commands = [...new Set([].concat(cfg.name || [], cfg.alias || []).filter(x => typeof x === 'string').map(x => x.toLowerCase()))]
  if (!commands.length) return handlerFn
  const wrapped = async function (m, ctx = {}) {
    const body = String(m.body || m.text || '')
    const text = String(ctx.text ?? '')
    const prefix = String(ctx.usedPrefix || ctx.prefix || '.')
    const enhanced = new Proxy(m, {
      get(target, prop) {
        if (prop === 'body') return body
        if (prop === 'text') return text
        if (prop === 'prefix') return prefix
        if (prop === 'args') return ctx.args || []
        const value = Reflect.get(target, prop)
        return typeof value === 'function' ? value.bind(target) : value
      }
    })
    return handlerFn(enhanced, { ...ctx, sock: ctx.sock || ctx.conn, text, prefix, command: ctx.command })
  }
  wrapped.command = commands
  wrapped.help = [String(cfg.usage || commands[0]).replace(/^\.+/, '')]
  wrapped.tags = [cfg.category || 'tools']
  wrapped.owner = Boolean(cfg.isOwner)
  wrapped.premium = Boolean(cfg.isPremium)
  wrapped.group = Boolean(cfg.isGroup)
  wrapped.admin = Boolean(cfg.isAdmin)
  wrapped.register = Boolean(cfg.isRegistered)
  return wrapped
}

module.exports = { wrapRichbot }
