// One-time private link. Opening it in a browser marks that browser as the
// owner's own device: from then on it is never counted as a visitor.
export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const key = url.searchParams.get('k') || '';
  const ok = !!env.ADMIN_KEY && key === env.ADMIN_KEY;

  if (!ok) {
    return new Response(
      '<!doctype html><meta charset="utf-8"><title>OKDA</title>' +
        '<p style="font:16px/1.8 system-ui,sans-serif;padding:28px">This link is not valid.</p>',
      { status: 403, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } }
    );
  }

  return new Response(
    `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>OKDA</title></head>
<body style="margin:0;background:#0e151f;color:#f0e3c9;font:16px/1.9 system-ui,'Cairo',sans-serif;padding:28px">
<p id="m">بنجهّز الجهاز ده…</p>
<script>
try{localStorage.setItem('okda_internal','1');}catch(e){}
document.getElementById('m').textContent='تم. الجهاز ده بقى داخلي ومش هيتحسب في الزيارات خلاص.';
setTimeout(function(){location.replace('/');},1600);
</script>
</body></html>`,
    { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } }
  );
}
