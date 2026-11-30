// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/lumen/plugins/info/info-totaluser.js -> plugins/info/info-totaluser.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 12 Batch D 2026-11-29] totaluser — xorizn lumen plugins/info/info-totaluser.js; alias totaluser DICOPOT (dipakai plugins/owner/listuser.js); database|jumlahdatabase DICOPOT koordinator Stage 12 (milik rtxzy info-database.js); sisa pengguna.
let handler = async (m) => {
	let totalreg = Object.keys(global.db.data.users).length;
	let rtotalreg = Object.values(global.db.data.users).filter((user) => user.registered == true).length;
	let kon = `乂 *U S E R*
    
╭╾• *Current Database ${totalreg} User*
=
╰╾• *Currently Registered ${rtotalreg} User*`;
	await m.reply(kon);
};
handler.help = ['totaluser'];
handler.tags = ['info'];
handler.command = /^(pengguna|pngg)$/i;

module.exports = handler;
