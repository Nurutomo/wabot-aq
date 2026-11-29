// Shim canvas-fun untuk keluarga cek* lumen (Stage 10 Batch A).
// Aslinya memakai sharp + kyzz-canvas + ./canvas-totalchat.js untuk menggambar kartu.
// sharp (native) dan kyzz-canvas TIDAK terpasang di VPS (tanpa npm install di batch ini),
// jadi kartu gambar tidak bisa dibuat.
//  - generateFunCard(): pemanggil (fun-cekwatak/cekbucin/ceksetia/ceksial) sudah punya
//    fallback teks bila null -> kembalikan null.
//  - renderCekCanvas()/getAvatarBuffer(): pemanggil (fun-cekalim/cekbego/cekharam/cekstres)
//    di-patch di batch ini dengan fallback teks bila canvasBuffer null.
// Bila sharp/kyzz-canvas dipasang suatu hari, ganti file ini dengan canvas-fun.js asli.
export async function generateFunCard() {
  return null
}
export async function renderCekCanvas() {
  return null
}
export async function getAvatarBuffer() {
  return null
}
export default { generateFunCard, renderCekCanvas, getAvatarBuffer }
