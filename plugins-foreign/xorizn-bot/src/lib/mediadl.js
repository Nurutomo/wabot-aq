// [Fase 6 HOLD-key re-run 2026-11-29] lib/mediadl.js — shim MINIMAL untuk play2.js.
// Upstream adalah fasad downloader lengkap (cobalt/yt-dlp/dll); play2.js hanya memakai
// readiness() sebagai catatan status di kartu. ytmp3/ytmp4 sudah jalan di bot ini,
// jadi readiness() mengembalikan '' (siap).
function readiness() { return '' }
export { readiness }
