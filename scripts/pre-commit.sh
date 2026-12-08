#!/usr/bin/env bash
# scripts/pre-commit.sh — Pre-commit hook: blokir commit berisi rahasia (Fitur C8).
#
# CARA MEMASANG (sekali saja, di laptop/server tempat repo ini di-clone):
#   cp scripts/pre-commit.sh .git/hooks/pre-commit
#   chmod +x .git/hooks/pre-commit
# Setelah itu setiap `git commit` otomatis menjalankan hook ini. Hook
# memeriksa file yang DI-STAGE (git diff --cached): kalau ada pola
# terlarang, commit DITOLAK (exit 1) dengan pesan yang menjelaskan
# berkas + pola yang kena — tanpa menampilkan isi rahasianya.
#
# Yang diblokir:
#   1. Pola nomor telepon 62 + 9-12 digit (mis. 6281234567890 asli),
#      KECUALI nomor contoh/placeholder berikut (dipakai di teks bantuan/tes):
#        6280000000000, 6281122334455, 6282222222222, 6285551234567,
#        6289999999999 (semua jelas palsu: digit berulang/berurutan),
#        628xxxxxxxxxx, 6281234567890, 628123456789,
#        6281111111111 (angka berulang, jelas palsu), 621234567890 (berurutan),
#        6289876543210 (berurutan menurun).
#   2. Path wa-auth/ atau database.json yang ikut ter-stage.
#   3. Pola mirip token: sk-... (20+ karakter), ghp_... (20+ karakter),
#      AKIA... (16 karakter).
#   4. (Tidak diblokir) nilai default key API lokal — nilai itu sudah
#      ada di histori git; blokir pola token generik saja.
#
# Uji tanpa commit (aman, tidak mengubah repo):
#   bash scripts/pre-commit.sh --self-test
# Mode CI (dipakai .github/workflows/node.js.yml): memindai DIFF antara
# dua commit (hanya baris yang berubah — bukan seluruh tree, karena tree
# ini sudah berisi contoh nomor penulis upstream di histori):
#   bash scripts/pre-commit.sh --scan-diff <base> <head>
# Mode audit manual (seluruh file ter-track; DOKUMENTASI: saat ini masih
# melaporkan 3 nomor penulis upstream yang sudah ada di histori —
# (nomor-nomor itu bukan nomor user):
#   bash scripts/pre-commit.sh --scan-tree
#
# Tanpa dependensi baru (hanya git + grep). Tidak pernah mengirim data
# ke mana pun; semua pemeriksaan lokal.
set -u

PHONE_RE='62[0-9]{9,12}'
TOKEN_RE='(sk-[A-Za-z0-9]{32,}|ghp_[A-Za-z0-9]{32,}|AKIA[0-9A-Z]{16})'
ALLOWED_PHONE_1='628xxxxxxxxxx'
ALLOWED_PHONE_2='6281234567890'
ALLOWED_PHONE_3='628123456789'
ALLOWED_PHONE_4='6281111111111'
ALLOWED_PHONE_5='621234567890'
ALLOWED_PHONE_6='6289876543210'
# Nomor contoh lain yang muncul sebagai fixture di tes / teks bantuan
# (bukan nomor asli): 6280000000000, 6281122334455, 6282222222222,
# 6285551234567 (dipakai self-test lama), 6289999999999.
ALLOWED_PHONE_7='6280000000000'
ALLOWED_PHONE_8='6281122334455'
ALLOWED_PHONE_9='6282222222222'
ALLOWED_PHONE_10='6285551234567'
ALLOWED_PHONE_11='6289999999999'

# Buang semua nomor contoh dari stdin (dipakai sebelum pencocokan pola).
strip_allowed() {
  sed -e "s/$ALLOWED_PHONE_1//g" -e "s/$ALLOWED_PHONE_2//g" -e "s/$ALLOWED_PHONE_3//g" -e "s/$ALLOWED_PHONE_4//g" -e "s/$ALLOWED_PHONE_5//g" -e "s/$ALLOWED_PHONE_6//g" -e "s/$ALLOWED_PHONE_7//g" -e "s/$ALLOWED_PHONE_8//g" -e "s/$ALLOWED_PHONE_9//g" -e "s/$ALLOWED_PHONE_10//g" -e "s/$ALLOWED_PHONE_11//g"
}

fail=0
report() { # $1 = pesan
  echo "[pre-commit] BLOKIR: $1" >&2
  fail=1
}

# --- Cek 1: nama file yang di-stage ---------------------------------------
# $1 = daftar file (satu per baris, dari argumen atau git diff --cached)
check_staged_names() {
  while IFS= read -r f; do
    [ -z "$f" ] && continue
    case "$f" in
      wa-auth/*|wa-auth) report "file '$f' ada di folder wa-auth/ (sesi WhatsApp, jangan di-commit)" ;;
      database.json|*_database.json) report "file '$f' adalah database runtime (jangan di-commit)" ;;
    esac
  done
}

# --- Cek 2 & 3: isi diff (nomor + token), dengan pengecualian -------------
# Membaca diff dari stdin. Nomor yang diizinkan dibuang dulu per baris.
check_diff_content() {
  local lineno=0
  local current_file=""
  while IFS= read -r line; do
    lineno=$((lineno + 1))
    # Lacak file yang sedang dipindai dari header diff, supaya berkas
    # yang memang bukan teks rahasia bisa dilewati.
    case "$line" in
      '+++ b/'*) current_file="${line#+++ b/}"; continue ;;
      +++*|---*) continue ;;
    esac
    # Lewati manifest hash dan skrip ini sendiri: manifest berisi digest
    # heksadesimal (potongan hash yang diawali '62' sering cocok pola
    # nomor padahal bukan nomor), sedangkan skrip ini berisi fixture
    # self-test yang memang sengaja berupa nomor/token palsu.
    # (scan_tree juga sudah melewati berkas ini.)
    case "$current_file" in
      manifests/*.sha256|scripts/pre-commit.sh) continue ;;
    esac
    # Hanya baris tambahan (bukan konteks).
    case "$line" in
      +*) ;;
      *) continue ;;
    esac
    local body="${line#+}"
    # Buang kemunculan nomor yang diizinkan sebelum dicocokkan.
    local scrubbed
    scrubbed=$(printf '%s' "$body" | strip_allowed)
    if printf '%s' "$scrubbed" | grep -qE "$PHONE_RE"; then
      report "pola nomor telepon pada baris diff ke-$lineno (tersamar, isi tidak ditampilkan)"
    fi
    if printf '%s' "$body" | grep -qE "$TOKEN_RE"; then
      report "pola mirip token (sk-/ghp_/AKIA) pada baris diff ke-$lineno"
    fi
  done
}

# --- Mode self-test (tanpa commit, tanpa mengubah repo) -------------------
self_test() {
  echo '[pre-commit] self-test:'
  local tmpdir
  tmpdir=$(mktemp -d)
  # shellcheck disable=SC2064
  trap "rm -rf '$tmpdir'" EXIT
  cd "$tmpdir" || exit 1
  git init -q . && git config user.email 'test@example.com' && git config user.name 'test'
  echo 'hello' > ok.js && git add ok.js
  if bash "$SCRIPT_PATH" > /dev/null 2>&1; then echo '  [ok] file bersih lolos'; else echo '  [GAGAL] file bersih ditolak'; return 1; fi
  echo "global.owner = ['6289998887776']" > bad.js && git add bad.js
  if bash "$SCRIPT_PATH" > /dev/null 2>&1; then echo '  [GAGAL] nomor asli lolos'; return 1; else echo '  [ok] nomor asli diblokir'; fi
  git reset -q bad.js && rm bad.js
  echo "key = 'sk-Ab1Ab1Ab1Ab1Ab1Ab1Ab1Ab1Ab1Ab1Ab1Ab1Ab1Ab1Ab1Ab1'" > bad2.js && git add bad2.js
  if bash "$SCRIPT_PATH" > /dev/null 2>&1; then echo '  [GAGAL] token lolos'; return 1; else echo '  [ok] token diblokir'; fi
  git reset -q bad2.js && rm bad2.js
  echo "global.owner = ['628xxxxxxxxxx']" > ok2.js && git add ok2.js
  if bash "$SCRIPT_PATH" > /dev/null 2>&1; then echo '  [ok] placeholder lolos'; else echo '  [GAGAL] placeholder ditolak'; return 1; fi
  mkdir -p wa-auth && echo '{}' > wa-auth/creds.json && git add wa-auth/creds.json
  if bash "$SCRIPT_PATH" > /dev/null 2>&1; then echo '  [GAGAL] wa-auth/ lolos'; return 1; else echo '  [ok] wa-auth/ diblokir'; fi
  echo '[pre-commit] self-test: semua lolos'
  return 0
}

# --- Mode scan-tree (audit manual): pindai isi file ter-track ------------
# BUKAN dipakai CI (lihat --scan-diff): tree ini sudah berisi nomor contoh
# penulis upstream di histori, jadi mode ini melaporkannya sebagai temuan
# audit, bukan sebagai kegagalan commit baru.
scan_tree() {
  echo '[pre-commit] scan-tree: memindai file ter-track...'
  local found=0
  while IFS= read -r f; do
    [ -z "$f" ] && continue
    case "$f" in
      scripts/pre-commit.sh) continue ;; # berkas ini sendiri berisi pola sebagai literal
    esac
    # Nomor: buang yang diizinkan, lalu cari sisanya.
    if git grep -I -n -E "$PHONE_RE" -- "$f" 2>/dev/null | strip_allowed | grep -qE "$PHONE_RE"; then
      report "pola nomor telepon di file ter-track '$f'"
      found=1
    fi
    if git grep -I -n -E "$TOKEN_RE" -- "$f" 2>/dev/null | grep -q .; then
      report "pola mirip token di file ter-track '$f'"
      found=1
    fi
  done <<EOF
$(git ls-files)
EOF
  # Path terlarang yang ter-track (seharusnya tidak ada).
  if git ls-files | grep -qE '^(wa-auth/|database\.json$)'; then
    report 'wa-auth/ atau database.json ter-track di git'
    found=1
  fi
  if [ "$found" -eq 1 ]; then return 1; fi
  echo '[pre-commit] scan-tree: bersih'
  return 0
}

# --- Mode scan-diff (CI): pindai DIFF antara dua commit -------------------
# Dipakai .github/workflows/node.js.yml: hanya baris yang berubah di push/PR
# yang diperiksa, jadi temuan lama di histori tidak menggagalkan CI.
# Pakai: bash scripts/pre-commit.sh --scan-diff <base> <head>
scan_diff() {
  local base="${1:-}"
  local head="${2:-HEAD}"
  if [ -z "$base" ]; then echo '[pre-commit] --scan-diff butuh <base> <head>' >&2; return 2; fi
  echo "[pre-commit] scan-diff: memindai diff $base...$head ..."
  local names
  names=$(git diff --name-only "$base" "$head" 2>/dev/null || true)
  if [ -n "$names" ]; then
    check_staged_names <<< "$names"
  fi
  check_diff_content < <(git diff --no-color --unified=0 "$base" "$head" 2>/dev/null)
  if [ "$fail" -eq 1 ]; then return 1; fi
  echo '[pre-commit] scan-diff: bersih'
  return 0
}

SCRIPT_PATH="$(readlink -f "$0" 2>/dev/null || echo "$0")"

case "${1:-}" in
  --self-test) self_test; exit $? ;;
  --scan-tree) scan_tree; exit $? ;;
  --scan-diff) scan_diff "${2:-}" "${3:-HEAD}"; exit $? ;;
  --help|-h)
    echo 'Pakai: bash scripts/pre-commit.sh [--self-test|--scan-tree|--scan-diff <base> <head>]'
    echo 'Tanpa argumen: memeriksa file yang di-stage (dipakai sebagai .git/hooks/pre-commit).'
    exit 0
    ;;
esac

# --- Mode hook normal: periksa staged diff --------------------------------
# PENTING: check_* dipanggil via here-string / process substitution (BUKAN
# pipe) supaya `fail` yang mereka set terlihat di shell ini — fungsi di
# ujung pipe berjalan di subshell dan perubahannya hilang.
STAGED_FILES=$(git diff --cached --name-only --diff-filter=ACM 2>/dev/null || true)
if [ -n "$STAGED_FILES" ]; then
  check_staged_names <<< "$STAGED_FILES"
  check_diff_content < <(git diff --cached --no-color --unified=0 2>/dev/null)
fi

if [ "$fail" -eq 1 ]; then
  echo '[pre-commit] Commit DITOLAK. Hapus rahasia dari staged file (git reset -p / edit), lalu commit ulang.' >&2
  echo '[pre-commit] Yang dibolehkan: placeholder 628xxxxxxxxxx dan contoh 6281234567890.' >&2
  exit 1
fi
exit 0
