const express = require('express'), session = require('cookie-session'), multer = require('multer');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const E = process.env;
for (const k of ['CLIENT_ID','CLIENT_SECRET','BOT_TOKEN','GUILD_ID','OWNER_ID','BASE_URL','SESSION_SECRET'])
  if (!E[k]) throw new Error('Missing ' + k + ' in .env');
const INVITE = E.INVITE || 'https://discord.gg/wtSF7zUHg';
const DATA = E.DATA_DIR || path.join(__dirname, 'data'), UP = path.join(DATA, 'files'), DB = path.join(DATA, 'tools.json');
fs.mkdirSync(UP, { recursive: true });
if (!fs.existsSync(DB)) fs.writeFileSync(DB, '[]');
const load = () => JSON.parse(fs.readFileSync(DB)), save = t => fs.writeFileSync(DB, JSON.stringify(t, null, 2));
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const utf8 = s => Buffer.from(s, 'latin1').toString('utf8');
const IMG = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' };

const app = express();
app.set('trust proxy', 1);
app.use((q, r, n) => { r.set('X-Content-Type-Options', 'nosniff'); n(); });
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: false }));
app.use(session({ name: 'nox', secret: E.SESSION_SECRET, maxAge: 7 * 864e5, httpOnly: true,
  sameSite: 'lax', secure: E.BASE_URL.startsWith('https') }));

// العضوية تتفحص عن طريق البوت (تتخزن 15 ثانية بس)
const cache = new Map();
async function isMember(id) {
  const c = cache.get(id);
  if (c && Date.now() - c.at < 15000) return c.ok;
  const r = await fetch(`https://discord.com/api/v10/guilds/${E.GUILD_ID}/members/${id}`,
    { headers: { Authorization: 'Bot ' + E.BOT_TOKEN } });
  if (!r.ok && r.status !== 404) throw new Error('Discord API ' + r.status);
  const ok = r.ok && (!E.ROLE_ID || (await r.json()).roles.includes(E.ROLE_ID));
  cache.set(id, { ok, at: Date.now() });
  return ok;
}
async function member(req, res, next) {
  const u = req.session.user;
  if (u && await isMember(u.id)) return next();
  req.session = null;
  res.redirect(u ? '/?kicked=1' : '/');
}
const owner = (req, res, next) => req.session.user.id === E.OWNER_ID ? next() : res.sendStatus(403);

const page = (body, auth) => `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>GRoup #nox 404</title>
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;700;900&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/style.css"></head><body${auth ? ' data-auth="1"' : ''}><div class="crt"></div>${body}
<canvas id="fx"></canvas><script src="/fx.js"></script><script src="/app.js"></script></body></html>`;

const card = (t, admin) => `<article><div class="cover">${esc((t.name || '?')[0])}${t.img ? `<img src="/img/${t.id}" alt="" onerror="this.remove()">` : ''}</div>
<div class="body"><h3>${esc(t.name)}</h3><p>${esc(t.desc || '')}</p><a class="btn" href="/go/${t.id}">تحميل</a>
${admin ? `<form method="post" action="/delete/${t.id}" onsubmit="return confirm('تحذف الأداة؟')"><button class="link">حذف الأداة</button></form>` : ''}</div></article>`;

const home = (ok, admin, kicked) => `<img class="ban" src="/banner.webp" alt="GRoup #nox 404">
<header class="nav"><a class="brand" href="#top"><img src="/ain.jpg" alt=""><b dir="ltr">GRoup #nox 404</b></a>
<nav><a href="#tools">الأدوات</a><a href="#about">المالك</a></nav>
<a class="btn sm" href="${esc(INVITE)}" target="_blank">ادخل السيرفر</a></header>
<main class="win" id="top">
<section class="hero"><div><p class="eyebrow">POWERED BY NOX 404</p><h1>كل أدوات السيرفر <span>في مكان واحد</span></h1>
<p class="sub">حمّل اللي تبيه بضغطة وحدة، وكل أداة بصورتها ووصفها.</p>
<div class="row"><a class="btn" href="${ok ? '#tools' : '/login'}">دخول الأدوات</a><a class="btn ghost" href="${esc(INVITE)}" target="_blank">ادخل السيرفر</a></div></div>
<img class="art" src="/hero.webp" alt="GRoup #nox 404"></section>
<section id="tools" class="sec"><p class="eyebrow">TOOLS</p><h2>الأدوات</h2>${ok
  ? `<div class="grid">${load().map(t => card(t, admin)).join('') || '<p class="empty">ما فيه أدوات للحين.</p>'}</div><p class="out"><a class="link" href="/logout">خروج</a></p>`
  : `<p class="empty">${kicked ? 'لازم تكون داخل السيرفر عشان تشوف الأدوات.' : 'الأدوات لأعضاء السيرفر بس.'}</p><div class="row c"><a class="btn" href="/login">وثّق نفسك بديسكورد</a></div>`}</section>
<section id="about" class="sec owner"><p class="eyebrow">OWNER</p>
<svg class="crown" viewBox="0 0 64 40"><path d="M4 34 8 8 22 22 32 4 42 22 56 8 60 34ZM8 38H56"/></svg>
<img src="/ain.jpg" alt="مستشار عين"><strong>مستشار عين</strong><p>صاحب الموقع</p></section></main>
<footer>© 2026 <b>مستشار عين</b> · <b dir="ltr">GRoup #nox 404</b> · ALL RIGHTS RESERVED<br>صاحب الموقع: مستشار عين | السيرفر: GRoup #nox 404</footer>`;

app.get('/', async (req, res) => {
  const u = req.session.user;
  const ok = !!u && await isMember(u.id);
  if (u && !ok) req.session = null;
  res.send(page(home(ok, ok && u.id === E.OWNER_ID, !!req.query.kicked || (!!u && !ok)), ok));
});

const redirect_uri = E.BASE_URL + '/callback';
app.get('/login', (req, res) => {
  req.session.state = crypto.randomBytes(16).toString('hex');
  res.redirect('https://discord.com/oauth2/authorize?' + new URLSearchParams({
    client_id: E.CLIENT_ID, redirect_uri, response_type: 'code', scope: 'identify', state: req.session.state }));
});
app.get('/callback', async (req, res) => {
  const { code, state } = req.query;
  if (!code || !req.session.state || state !== req.session.state) return res.redirect('/');
  const t = await (await fetch('https://discord.com/api/v10/oauth2/token', { method: 'POST',
    body: new URLSearchParams({ client_id: E.CLIENT_ID, client_secret: E.CLIENT_SECRET,
      grant_type: 'authorization_code', code, redirect_uri }) })).json();
  const u = await (await fetch('https://discord.com/api/v10/users/@me',
    { headers: { Authorization: 'Bearer ' + t.access_token } })).json();
  if (!u.id || !await isMember(u.id)) { req.session = null; return res.redirect('/?kicked=1'); }
  req.session = { user: { id: u.id, name: u.global_name || u.username } };
  res.redirect('/#tools');
});
app.get('/logout', (req, res) => { req.session = null; res.redirect('/'); });
app.get('/ping', member, (req, res) => res.sendStatus(204));

// الرابط الخاص بالنشر: /panel (للمالك بس، وما له أي علامة في الموقع)
app.get('/panel', member, owner, (req, res) => res.send(page(`<div id="panel"><form class="sheet" method="post" action="/add" enctype="multipart/form-data">
<h2>$ publish</h2><label class="drop">ملف الأداة (من جهازك)<input name="file" type="file" required></label>
<input name="name" placeholder="اسم الأداة"><textarea name="desc" rows="3" placeholder="البايو"></textarea>
<label class="drop">صورة الأداة<input name="img" type="file" accept="image/*"></label>
<button class="btn">انشر الأداة</button><a class="link" href="/">رجوع للموقع</a></form></div>`, true)));

const upload = multer({ dest: UP, limits: { fileSize: 100 * 1024 * 1024 } });
app.post('/add', member, owner, upload.fields([{ name: 'file', maxCount: 1 }, { name: 'img', maxCount: 1 }]), (req, res) => {
  const f = req.files.file?.[0], im = req.files.img?.[0];
  const ext = im ? path.extname(utf8(im.originalname)).toLowerCase() : '';
  if (im && (!f || !IMG[ext])) fs.rmSync(im.path, { force: true });
  if (!f) return res.status(400).send(page('<main class="win sec"><p>اختر ملف الأداة.</p><a class="btn" href="/panel">رجوع</a></main>', true));
  const img = im && IMG[ext] ? ext : '';
  if (img) fs.renameSync(im.path, path.join(UP, f.filename + img));
  const tools = load();
  tools.unshift({ id: f.filename, name: (req.body.name || '').trim() || utf8(f.originalname).replace(/\.[^.]+$/, ''),
    desc: (req.body.desc || '').trim(), file: utf8(f.originalname), img });
  save(tools);
  res.redirect('/#tools');
});
app.post('/delete/:id', member, owner, (req, res) => {
  const t = load(), x = t.find(i => i.id === req.params.id);
  if (x) { for (const n of [x.id, x.id + x.img]) fs.rmSync(path.join(UP, n), { force: true }); save(t.filter(i => i !== x)); }
  res.redirect('/#tools');
});
const find = id => load().find(i => i.id === id);
app.get('/go/:id', member, (req, res) => {
  const t = find(req.params.id);
  t ? res.download(path.join(UP, t.id), t.file) : res.sendStatus(404);
});
app.get('/img/:id', member, (req, res) => {
  const t = find(req.params.id);
  if (!t || !t.img) return res.sendStatus(404);
  res.type(IMG[t.img]).sendFile(path.join(UP, t.id + t.img));
});
require('./bot')({ E, UP, load, save, IMG });
app.listen(E.PORT || 3000, () => console.log('شغال على ' + E.BASE_URL));
