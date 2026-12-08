// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/rich/catchrich.js -> plugins/rich/catchrich.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
/**
 * Diadaptasi dari richbot (Arthazy, lisensi ISC) untuk wabot-aq.
 * Sumber: richbot/plugins/rich/catchrich.js — fitur kartu HTML interaktif.
 * Perubahan: engine diganti ke rich-engine wabot (tema Higanbana, JID bot
 * dari koneksi, bukan hardcode), modul internal htmlcard/dquote yang
 * ter-embed dihapus (sudah disediakan engine), branding Elysia/Arthazy
 * diganti wabot-aq. Atribusi pembuat asli (Arthazy) dipertahankan
 * sesuai lisensi ISC.
 */
const { sendHtmlCard, buildGameBaseCss } = require('../../lib/rich-engine')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
  name: "catchrich",
  alias: ["tangkapbintang"],
  category: "rich",
  description: "Tangkap bintang sakura yang jatuh & hindari meteor gelap!",
  usage: ".catchrich",
  example: ".catchrich",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

function buildHtml() {
  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"/>
<title>Tangkap Bintang — wabot-aq</title>
<style>
${buildGameBaseCss("sky")}
.hud{display:flex;justify-content:space-between;gap:6px;margin-bottom:10px;}
.stat{flex:1;background:var(--card);border:1px solid var(--line);border-radius:11px;padding:7px 8px;text-align:center;}
.stat b{display:block;font-size:15px;color:#fff;}
.stat span{font-size:10px;color:var(--soft);}
canvas{display:block;width:100%;border-radius:13px;background:#0b0714;border:1px solid var(--line);touch-action:none;}
.row{display:flex;gap:8px;margin-top:10px;}
.row .btn{flex:1;}

</style>
</head>
<body>
<div class="stage"><div class="app">
  <div class="top">
    <div class="logo">🌠</div>
    <div class="meta">
      <div class="title">Tangkap Bintang</div>
      <div class="sub">Geser keranjang, hindari bom!</div>
    </div>
  </div>
  <div class="hud">
    <div class="stat"><b id="sc">0</b><span>Skor</span></div>
    <div class="stat"><b id="hp">❤️❤️❤️</b><span>Nyawa</span></div>
    <div class="stat"><b id="hi">0</b><span>Rekor</span></div>
  </div>
  <canvas id="cv" width="320" height="360"></canvas>
  <div class="row"><button class="btn" id="sbtn" onclick="startGame()">▶ Mulai</button></div>
</div></div>
<script>
const cv=document.getElementById('cv'),ctx=cv.getContext('2d'),W=320,H=360;
function lsGet(k,d){try{return localStorage.getItem(k)??d}catch{return d}}function lsSet(k,v){try{localStorage.setItem(k,v)}catch{}}
let px=125,items=[],sc=0,hp=3,hi=+lsGet('wabot_catch_hi',0),fr=0,on=false;
const sbtn=document.getElementById('sbtn');
document.getElementById('hi').textContent=hi;
function drawIdle(){ctx.fillStyle='#070d1f';ctx.fillRect(0,0,cv.width,cv.height);ctx.fillStyle='#38bdf8';ctx.fillRect(px,cv.height-22,56,10);ctx.fillStyle='#fff';ctx.font='bold 15px sans-serif';ctx.textAlign='center';ctx.fillText('Tap ▶ Mulai untuk bermain',cv.width/2,cv.height/2);}
function startGame(){if(on)return;on=true;items=[];sc=0;hp=3;fr=0;sbtn.disabled=true;sbtn.style.opacity='.45';sbtn.textContent='🎮 Sedang Bermain...';upd();tick();}
function upd(){document.getElementById('sc').textContent=sc;document.getElementById('hp').textContent='❤️'.repeat(Math.max(0,hp))||'💀';if(sc>hi){hi=sc;lsSet('wabot_catch_hi',hi);document.getElementById('hi').textContent=hi;}}
function moveTo(x){const r=cv.getBoundingClientRect();px=Math.max(0,Math.min(W-70,(x-r.left)*(W/r.width)-35));}
cv.addEventListener('touchmove',e=>{e.preventDefault();moveTo(e.touches[0].clientX);},{passive:false});
cv.addEventListener('mousemove',e=>moveTo(e.clientX));
function tick(){
  ctx.fillStyle='#070d1f';ctx.fillRect(0,0,W,H);
  if(hp>0){
    fr++;if(fr%34===0)items.push({x:20+Math.random()*(W-40),y:-10,vy:2.4+sc/180,bad:Math.random()<.28});
    items.forEach(it=>{it.y+=it.vy;});
    items=items.filter(it=>{
      if(it.y>H-32&&it.y<H-10&&it.x>px&&it.x<px+70){if(it.bad)hp--;else sc+=10;upd();return false;}
      return it.y<H+10;
    });
  }
  ctx.fillStyle='#38bdf8';ctx.fillRect(px,H-24,70,12);
  ctx.font='20px sans-serif';ctx.textAlign='center';
  items.forEach(it=>ctx.fillText(it.bad?'☄️':'🌸',it.x,it.y));
  if(hp<=0){ctx.fillStyle='rgba(12,7,22,.8)';ctx.fillRect(0,0,W,H);ctx.fillStyle='#fff';ctx.font='bold 22px sans-serif';ctx.fillText('GAME OVER • '+sc,W/2,H/2);}
  requestAnimationFrame(tick);
}
upd();drawIdle();
</script>
</body>
</html>`;
}

async function handler(m, { sock }) {
  await sendHtmlCard(sock, m, buildHtml(), "Tangkap Bintang", "🌠", { quoted: m });
}
module.exports = wrapRichbot(pluginConfig, handler)