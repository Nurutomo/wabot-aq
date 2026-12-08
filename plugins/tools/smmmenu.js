// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-smmmenu.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-smmmenu.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-smmmenu.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/smm-menu.js): menu gabungan semua provider
// SMM (NexusSMM, ProviderSMM, UndrCtrl). Implementasi ini ditulis dari nol:
// menu statis yang mengarah ke plugin SMM rewrite batch ini.
const config = {
  name: 'smmmenu',
  alias: ['menusmm', 'smmall', 'smmm', 'mns'],
  category: 'tools',
  description: 'Menu gabungan semua SMM provider',
  usage: '.smmmenu'
}

const MENU = 'MENU SMM — semua provider\n\n'
  + '1. NexusSMM — .smm\n'
  + '   .smm saldo · .smm cari <keyword> · .smm beli <service_id> <target> <qty> · .smm cek <order_id>\n'
  + '   Setup (owner): .smm setkey <api_id>:<api_key> — daftar: nexussmm.com\n\n'
  + '2. ProviderSMM — .prov\n'
  + '   .prov saldo · .prov cari <keyword> · .prov beli <service_id> <link> <qty> · .prov cek <order_id>\n'
  + '   Setup (owner): .prov setkey <api_key> — daftar: providersmm.id\n\n'
  + '3. UndrCtrl — .undr\n'
  + '   .undr saldo · .undr cari <keyword> · .undr beli <service_id> <link> <qty> · .undr cek <order_id>\n'
  + '   Setup (owner): .undr setkey <api_key> — daftar: undrctrl.id\n\n'
  + 'Catatan: pembelian memakai saldo & key API owner sendiri; harga layanan bisa dicek lewat .smm/.prov/.undr cari.'

async function handler(m, ctx = {}) {
  await m.reply(MENU)
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['smmmenu']
handler.tags = ['tools']

module.exports = handler