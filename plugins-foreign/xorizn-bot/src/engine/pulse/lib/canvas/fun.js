// Shim generateFunCard() untuk keluarga cek* pulse (Stage 10 Batch A).
// Aslinya memakai @napi-rs/canvas + ./font.js untuk menggambar kartu skor.
// @napi-rs/canvas TIDAK terpasang di VPS (tanpa npm install di batch ini),
// jadi kartu gambar tidak bisa dibuat. Seluruh pemanggil sudah punya jalur
// fallback teks (cardBuffer null -> kirim caption teks), jadi shim ini
// sengaja mengembalikan null agar fitur tetap jalan sebagai teks.
// Bila @napi-rs/canvas dipasang suatu hari, ganti file ini dengan fun.js asli.
export async function generateFunCard() {
  return null
}
export default { generateFunCard }
