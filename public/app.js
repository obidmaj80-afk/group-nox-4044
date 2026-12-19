const base = ['GRoup #nox 404', 'ACCESS GRANTED', '404', 'مستشار عين', 'أدوات'];
if ($('mq')) $('mq').innerHTML = [...base, ...base].map(w => '<span>' + w + '</span>').join('').repeat(2);
if ($('boot')) (async () => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const line of ['> connecting to GRoup #nox 404 ...', '> owner: مستشار عين', '> access granted']) {
    for (const ch of line) { $('boot').textContent += ch; if (!still) await new Promise(r => setTimeout(r, 22)); }
    $('boot').textContent += '\n';
  }
})();
// يطرد اللي يطلع من السيرفر وهو فاتح الموقع
if (document.body.dataset.auth) setInterval(() => fetch('/ping', { redirect: 'manual' })
  .then(r => { if (r.type === 'opaqueredirect') location = '/?kicked=1'; }), 20000);
