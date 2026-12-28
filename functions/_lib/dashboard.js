// Dashboard markup. Server-rendered shell, client-side rendering of the numbers.

const CSS = `
:root{--bg:#0e151f;--card:#16202c;--card2:#1b2734;--line:rgba(240,227,201,.14);--gold:#c9aa70;--cream:#f0e3c9;--text:#e9e7e0;--muted:#9aa4b0;--green:#2f9e6b;--red:#c76b62}
*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-text-size-adjust:100%}
body{background:var(--bg);color:var(--text);font-family:"Cairo","Segoe UI",Tahoma,sans-serif;line-height:1.6;padding:0 0 96px}
a{color:var(--gold)}
.wrap{width:100%;max-width:860px;margin:0 auto;padding:16px}
header.top{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 0 10px;border-bottom:1px solid var(--line);margin-bottom:16px}
header.top .brand{display:flex;flex-direction:column;line-height:1.25}
header.top .brand b{font-size:16px;color:var(--cream)}
header.top .brand small{font-size:10px;color:var(--muted);letter-spacing:1px}
.h{font-size:15px;color:var(--cream);margin:22px 0 10px;display:flex;align-items:center;justify-content:space-between;gap:8px}
.h small{color:var(--muted);font-size:11px;font-weight:400}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px}
.kpis{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.kpi{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 13px}
.kpi .n{font-size:26px;font-weight:800;color:var(--cream);line-height:1.15}
.kpi .l{font-size:11px;color:var(--muted);margin-top:2px}
.kpi.gold .n{color:var(--gold)}
.seg{display:flex;gap:6px;overflow:auto;padding:2px 0 4px;-webkit-overflow-scrolling:touch}
.seg a{flex:0 0 auto;padding:7px 13px;border:1px solid var(--line);border-radius:999px;font-size:12px;color:var(--text);text-decoration:none}
.seg a.on{background:var(--gold);color:#151a20;border-color:var(--gold);font-weight:700}
.bar{display:grid;grid-template-columns:1fr auto;gap:6px;margin:9px 0;font-size:12px}
.bar .lab{display:flex;justify-content:space-between;gap:8px;margin-bottom:4px;color:var(--text)}
.bar .lab span:last-child{color:var(--muted);font-size:11px;white-space:nowrap}
.bar .track{grid-column:1/-1;height:8px;background:rgba(255,255,255,.07);border-radius:99px;overflow:hidden}
.bar .fill{height:100%;background:linear-gradient(90deg,var(--gold),#e8d3a4);border-radius:99px}
.tblwrap{overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--line);border-radius:14px}
table{width:100%;border-collapse:collapse;font-size:12px;min-width:520px}
th,td{padding:9px 10px;text-align:right;border-bottom:1px solid rgba(255,255,255,.06);white-space:nowrap}
th{background:var(--card2);color:var(--cream);font-size:11px;font-weight:700;position:sticky;top:0}
tr:last-child td{border-bottom:0}
td.phone{direction:ltr;text-align:right;font-weight:700}
td.wrapcell{white-space:normal;min-width:130px}
.acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:12px 18px;border-radius:12px;background:var(--gold);color:#151a20;font-weight:800;font-size:14px;text-decoration:none;border:0;cursor:pointer;font-family:inherit}
.btn.ghost{background:transparent;border:1px solid var(--line);color:var(--cream);font-weight:600}
.btn.full{width:100%}
.dock{position:fixed;left:0;right:0;bottom:0;padding:10px 16px calc(10px + env(safe-area-inset-bottom));background:linear-gradient(to top,rgba(14,21,31,.98),rgba(14,21,31,.86));border-top:1px solid var(--line);z-index:20}
.dock .inner{max-width:860px;margin:0 auto}
.muted{color:var(--muted);font-size:12px}
.empty{color:var(--muted);font-size:12px;padding:14px 2px}
.login{max-width:400px;margin:8vh auto 0}
.login h1{font-size:20px;color:var(--cream);margin-bottom:6px}
.login p.sub{color:var(--muted);font-size:12px;margin-bottom:18px}
label.f{display:block;font-size:12px;color:var(--muted);margin:12px 0 6px}
input.f,select.f{width:100%;padding:13px 14px;border-radius:12px;border:1px solid var(--line);background:#0b1219;color:var(--text);font-size:16px;font-family:inherit}
input.f:focus,select.f:focus{outline:2px solid var(--gold);outline-offset:1px}
.err{background:rgba(199,107,98,.14);border:1px solid rgba(199,107,98,.5);color:#f2c8c3;padding:10px 12px;border-radius:10px;font-size:12px;margin-bottom:12px}
.ok{background:rgba(47,158,107,.14);border:1px solid rgba(47,158,107,.5);color:#bfe8d3;padding:10px 12px;border-radius:10px;font-size:12px;margin-bottom:12px}
.code{display:block;direction:ltr;text-align:center;font:700 20px/1.6 ui-monospace,Menlo,monospace;letter-spacing:2px;background:#0b1219;border:1px dashed var(--gold);border-radius:12px;padding:14px;margin:12px 0;color:var(--gold)}
.lead{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 13px;margin-bottom:9px}.lead--wheel{border-color:rgba(201,170,112,.5)}.lead--wheel .lead-top b{color:var(--gold)}.lead-code{margin-top:5px;font-size:12px;color:var(--text);display:flex;gap:6px;align-items:center}.lead-code b{font:700 14px/1.4 ui-monospace,Menlo,monospace;letter-spacing:1.5px;color:var(--cream);direction:ltr;background:#0b1219;border:1px dashed rgba(201,170,112,.55);border-radius:8px;padding:3px 8px}.lead--wheel .fresh{color:#7fd0a6}.lead--wheel .used{color:#c76b62}.lead-acts form{flex:1;margin:0;display:flex}.lead-acts button{flex:1;text-align:center;padding:9px;border-radius:10px;border:1px solid var(--line);background:none;color:var(--gold);font:600 12px Cairo,sans-serif;cursor:pointer}.lead-acts button:hover{background:rgba(201,170,112,.1)}
.lead-top{display:flex;align-items:baseline;justify-content:space-between;gap:8px}
.lead-top b{font-size:14px;color:var(--cream)}
.lead-top span{font-size:10px;color:var(--muted);white-space:nowrap;direction:ltr;unicode-bidi:isolate}
.lead-phone{display:inline-block;direction:ltr;font:800 17px/1.4 ui-monospace,Menlo,monospace;color:var(--gold);margin-top:4px;text-decoration:none}
.lead-meta{font-size:11px;color:var(--muted);margin-top:3px}
.lead-note{font-size:12px;color:var(--text);margin-top:6px;border-inline-start:2px solid var(--gold);padding-inline-start:8px}
.lead-items{margin-top:8px;display:flex;flex-direction:column;gap:5px}
.lead-item{display:flex;justify-content:space-between;gap:10px;font-size:12px;background:var(--card2);border:1px solid var(--line);border-radius:9px;padding:7px 9px}
.lead-item b{color:var(--cream);font-weight:700}
.lead-item span{color:var(--gold);white-space:nowrap;direction:ltr;unicode-bidi:isolate}
.lead-acts{display:flex;gap:8px;margin-top:9px}
.lead-acts a{flex:1;text-align:center;font-size:12px;font-weight:700;padding:9px;border-radius:10px;border:1px solid var(--line);color:var(--cream);text-decoration:none}
.lead-acts a.pri{background:var(--gold);color:#151a20;border-color:var(--gold)}
.rv{display:flex;justify-content:space-between;gap:10px;padding:9px 2px;border-bottom:1px solid rgba(255,255,255,.05);font-size:12px}
.rv:last-child{border-bottom:0}
.rv .t{color:var(--muted);font-size:11px;white-space:nowrap;direction:ltr;unicode-bidi:isolate}
.rv .p{color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:45%}
.rv .g{color:var(--muted);font-size:11px;white-space:nowrap}
.dock{backdrop-filter:blur(10px)}
.tiny{font-size:11px;color:var(--muted)}
@media(min-width:640px){.kpis{grid-template-columns:repeat(4,minmax(0,1fr))}.wrap{padding:20px}}
`;

function shell(title, body) {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow">
<meta name="theme-color" content="#0e151f">
<title>${title}</title><style>${CSS}</style></head><body>${body}</body></html>`;
}

export function gatePage({ key, mode, error, recovery }) {
  const action = `/d/${key}`;
  const head = `<div class="wrap login"><div class="brand" style="margin-bottom:22px"><b style="font-size:18px;color:var(--cream)">عُقدة | OKDA</b><small class="tiny">لوحة الزوار والعملاء</small></div>`;
  const errBox = error ? `<div class="err">${error}</div>` : '';

  if (mode === 'setup') {
    return shell('إعداد لوحة عُقدة', `${head}
<h1>اختار الباسورد بتاعك</h1>
<p class="sub">أول مرة بس. الباسورد ده هو اللي هتفتح بيه اللوحة من أي موبايل أو كمبيوتر، وهو متخزن مشفّر ومحدش يشوفه.</p>
${errBox}
<form method="POST" action="${action}">
  <input type="hidden" name="action" value="setup">
  <label class="f" for="p1">الباسورد (6 حروف أو أرقام على الأقل)</label>
  <input class="f" id="p1" name="passcode" type="password" autocomplete="new-password" required minlength="6" autofocus>
  <label class="f" for="p2">تأكيد الباسورد</label>
  <input class="f" id="p2" name="confirm" type="password" autocomplete="new-password" required minlength="6">
  <div class="acts"><button class="btn full" type="submit">حفظ وفتح اللوحة</button></div>
</form>
<p class="tiny" style="margin-top:14px">لو نسيت الباسورد بعد كده، فيه كود استرجاع هيظهرلك مرة واحدة بعد الحفظ — احفظه في مكان آمن.</p>
</div>`);
  }

  if (mode === 'reset') {
    return shell('استرجاع لوحة عُقدة', `${head}
<h1>نسيت الباسورد؟</h1>
<p class="sub">اكتب كود الاسترجاع اللي ظهرلك أول مرة، وبعده اختار باسورد جديد.</p>
${errBox}
<form method="POST" action="${action}">
  <input type="hidden" name="action" value="reset">
  <label class="f" for="rc">كود الاسترجاع</label>
  <input class="f" id="rc" name="recovery" type="text" dir="ltr" autocomplete="off" placeholder="XXXX-XXXX-XXXX" required>
  <label class="f" for="np1">الباسورد الجديد</label>
  <input class="f" id="np1" name="passcode" type="password" autocomplete="new-password" required minlength="6">
  <label class="f" for="np2">تأكيد الباسورد الجديد</label>
  <input class="f" id="np2" name="confirm" type="password" autocomplete="new-password" required minlength="6">
  <div class="acts"><button class="btn full" type="submit">تغيير الباسورد</button></div>
</form>
<div class="acts"><a class="btn ghost full" href="${action}">رجوع</a></div>
</div>`);
  }

  return shell('لوحة عُقدة', `${head}
<h1>لوحة عُقدة</h1>
<p class="sub">ادخل الباسورد اللي اخترته.</p>
${errBox}
<form method="POST" action="${action}">
  <input type="hidden" name="action" value="login">
  <label class="f" for="pc">الباسورد</label>
  <input class="f" id="pc" name="passcode" type="password" autocomplete="current-password" required autofocus>
  <div class="acts"><button class="btn full" type="submit">دخول</button></div>
</form>
<div class="acts"><a class="btn ghost full" href="${action}?reset=1">نسيت الباسورد</a></div>
</div>`);
}

export function recoveryPage({ key, code }) {
  return shell('كود الاسترجاع', `<div class="wrap login">
<div class="brand" style="margin-bottom:22px"><b style="font-size:18px;color:var(--cream)">عُقدة | OKDA</b><small class="tiny">لوحة الزوار والعملاء</small></div>
<h1>احفظ الكود ده</h1>
<p class="sub">ده كود الاسترجاع بتاعك، بيظهر مرة واحدة بس. لو نسيت الباسورد هتستخدمه عشان تحدد باسورد جديد. صوّره أو احفظه في الملاحظات دلوقتي.</p>
<span class="code">${code}</span>
<div class="acts"><a class="btn full" href="/d/${key}">دخل على اللوحة</a></div>
</div>`);
}

export function appPage({ key }) {
  return shell('لوحة عُقدة', `<div class="wrap">
<header class="top">
  <div class="brand"><b>عُقدة | OKDA</b><small>لوحة الزوار والعملاء</small></div>
  <form method="POST" action="/d/${key}" style="margin:0"><input type="hidden" name="action" value="logout"><button class="btn ghost" type="submit" style="padding:8px 12px;font-size:12px">خروج</button></form>
</header>
<div class="seg" id="period">
  <a href="#" data-days="7">آخر 7 أيام</a>
  <a href="#" data-days="30" class="on">آخر 30 يوم</a>
  <a href="#" data-days="90">آخر 90 يوم</a>
  <a href="#" data-days="0">كل الوقت</a>
</div>
<div id="app"><div class="empty">جاري التحميل…</div></div>
</div>
<div class="dock"><div class="inner"><a class="btn full" id="export" href="#">تحميل ملف Excel</a></div></div>
<script>${CLIENT}</script>`);
}

const CLIENT = `
(function(){
  var KEY = document.body.getAttribute('data-key') || location.pathname.split('/')[2] || '';
  var base = '/d/' + KEY;
  var days = 30;
  var el = document.getElementById('app');
  var exp = document.getElementById('export');

  function n(x){ return (x==null?0:x).toLocaleString('en-US'); }
  function pct(a,b){ return b>0 ? Math.round(a*100/b) : 0; }
  function fmt(x){ return (Math.round(x*10)/10).toLocaleString('en-US'); }
  function when(ts){
    if(!ts) return '';
    var d = new Date(ts);
    if(isNaN(d)) return ts;
    return d.toLocaleString('en-GB',{timeZone:'Africa/Cairo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
  }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
  function sizeLabel(s){ return s ? String(s).replace('x','×') : '—'; }
  var REGION_AR = {'cairo':'القاهرة','giza':'الجيزة','alexandria':'الإسكندرية','menoufia':'المنوفية','monufia':'المنوفية','gharbia':'الغربية','daqahlia':'الدقهلية','dakahlia':'الدقهلية','sharqia':'الشرقية','beheira':'البحيرة','qalyubia':'القليوبية','kalyoubia':'القليوبية','fayoum':'الفيوم','beni suef':'بني سويف','minya':'المنيا','asyut':'أسيوط','sohag':'سوهاج','qena':'قنا','luxor':'الأقصر','aswan':'أسوان','red sea':'البحر الأحمر','new valley':'الوادي الجديد','matrouh':'مطروح','north sinai':'شمال سيناء','south sinai':'جنوب سيناء','ismailia':'الإسماعيلية','suez':'السويس','port said':'بورسعيد','kafr el sheikh':'كفر الشيخ','damietta':'دمياط'};
  function regionName(r){ if(!r) return 'غير معروف'; var k=String(r).toLowerCase().trim(); return REGION_AR[k] || r; }
  function deviceName(d){ return d==='mobile'?'موبايل':d==='tablet'?'تابلت':d==='desktop'?'كمبيوتر':'غير معروف'; }

  function bars(rows, labelFn, valueFn, subFn){
    if(!rows.length) return '<div class="empty">مفيش بيانات في الفترة دي.</div>';
    var max = Math.max.apply(null, rows.map(valueFn)) || 1;
    return rows.map(function(r){
      var v = valueFn(r);
      return '<div class="bar"><div class="lab"><span dir="auto">'+esc(labelFn(r))+'</span><span>'+(subFn?esc(subFn(r)):'')+'</span></div>'+
        '<div class="track"><div class="fill" style="width:'+Math.max(3,Math.round(v*100/max))+'%"></div></div></div>';
    }).join('');
  }

  var PERIODS = {7:'آخر 7 أيام', 30:'آخر 30 يوم', 90:'آخر 90 يوم', 0:'كل الوقت'};
  var PERIOD_TAIL = {7:'خلال الأسبوع ده', 30:'خلال الشهر ده', 90:'خلال التلات شهور دي', 0:'من أول ما الموقع فتح'};
  function render(d){
    var t = d.totals;
    var periodLabel = PERIODS[days] || 'آخر 30 يوم';
    var h = '';
    h += '<div class="kpis">';
    h += '<div class="kpi gold"><div class="n">'+n(t.sessions)+'</div><div class="l">زيارة</div></div>';
    h += '<div class="kpi"><div class="n">'+n(t.visitors)+'</div><div class="l">زائر مختلف</div></div>';
    h += '<div class="kpi"><div class="n">'+n(t.views)+'</div><div class="l">صفحة اتفتحت</div></div>';
    h += '<div class="kpi"><div class="n">'+n(t.leads)+'</div><div class="l">عميل ساب رقمه</div></div>';
    h += '<div class="kpi"><div class="n">'+n(t.wheel)+'</div><div class="l">كود خصم اتسحب</div></div>';
    h += '</div>';
    h += '<div class="tiny" style="margin-top:7px">الزيارة بتتحسب للزائر مرة واحدة مهما فتح صفحات، وبتتقفل بعد '
       + n(d.sessionIdleMinutes || 30) + ' دقيقة من غير ما يفتح صفحة. الصفحات ليها رقم لوحدها.</div>';

    var tail = PERIOD_TAIL[days] || 'في الفترة دي';
    var line1, line2;
    if (t.visitors === 0) {
      line1 = periodLabel + ': مفيش زوار في الفترة دي.';
      line2 = '';
    } else if (t.returningVisitors === 0) {
      line1 = periodLabel + ': ' + n(t.visitors) + ' زائر. كلهم أول زيارة ليهم كانت في الفترة دي، ومفيش حد كان زار الموقع قبل كده.';
      line2 = t.repeatVisitors > 0
        ? 'ومن الـ' + n(t.visitors) + ' دول، ' + n(t.repeatVisitors) + ' رجعوا دخلوا تاني ' + tail + '.'
        : 'ومحدش فيهم دخل تاني ' + tail + '.';
    } else {
      line1 = periodLabel + ': ' + n(t.visitors) + ' زائر. منهم ' + n(t.newVisitors) + ' أول زيارة ليهم كانت في الفترة دي، و' + n(t.returningVisitors) + ' كانوا زاروا الموقع قبل كده.';
      line2 = t.repeatVisitors > 0
        ? 'ومن الـ' + n(t.visitors) + ' دول، ' + n(t.repeatVisitors) + ' رجعوا دخلوا تاني ' + tail + '.'
        : 'ومحدش فيهم دخل تاني ' + tail + '.';
    }
    var perVisit = t.sessions > 0 ? (t.views / t.sessions) : 0;
    var perPerson = t.visitors > 0 ? (t.sessions / t.visitors) : 0;
    var ratio = t.visitors > 0
      ? 'عملوا ' + n(t.sessions) + ' زيارة، يعني ' + fmt(perPerson) + ' زيارة للفرد، و' + fmt(perVisit) + ' صفحة للزيارة.'
      : '';
    h += '<div class="card" style="margin-top:10px">'
       + '<div class="muted" style="color:#e9e7e0">' + line1 + '</div>'
       + (line2 ? '<div class="muted" style="margin-top:6px">' + line2 + '</div>' : '')
       + (ratio ? '<div class="muted" style="margin-top:6px">' + ratio + '</div>' : '')
       + '</div>';

    h += '<div class="h">كام مرة دخل كل زائر <small>'+periodLabel+'</small></div><div class="card">';
    var rep = d.repeat;
    h += bars([
      {k:'مرة واحدة', v:rep.one},
      {k:'مرتين', v:rep.two},
      {k:'3 لـ5 مرات', v:rep.threeToFive},
      {k:'6 مرات أو أكتر', v:rep.sixPlus}
    ], function(r){return r.k;}, function(r){return r.v;}, function(r){return n(r.v)+' زائر';});
    h += '</div>';

    h += '<div class="h">المحافظات <small>مرتبة بعدد الزيارات</small></div><div class="card">';
    h += bars(d.regions, function(r){return regionName(r.region);}, function(r){return r.sessions;}, function(r){return n(r.sessions)+' زيارة · '+n(r.visitors)+' زائر · '+n(r.views)+' صفحة';});
    h += '</div>';

    h += '<div class="h">المدن <small>بالظبط من فين</small></div><div class="card">';
    h += bars(d.cities, function(r){return (r.city||'غير معروف')+' — '+regionName(r.region);}, function(r){return r.sessions;}, function(r){return n(r.sessions)+' زيارة · '+n(r.views)+' صفحة';});
    h += '</div>';

    /* الليدز وأكواد العجلة في قايمة واحدة، الأحدث الأول، عشان يعرف مين
       ساب رقمه ومين خد خصم ومشتراش. */
    var wheelRows = d.wheel || [];
    var combined = [];
    (d.leads || []).forEach(function(l){ combined.push({kind:'lead', ts:l.ts, d:l}); });
    wheelRows.forEach(function(w){ combined.push({kind:'wheel', ts:w.ts, d:w}); });
    combined.sort(function(a,b){ return (Date.parse(b.ts)||0) - (Date.parse(a.ts)||0); });

    h += '<div class="h">العملاء وأكواد العجلة <small>'+n(d.leads.length)+' عميل · '+n(wheelRows.length)+' كود</small></div>';
    if(combined.length){
      combined.forEach(function(row){
        var l = row.d;
        var wa = 'https://wa.me/2' + String(l.phone||'').replace(/^0/,'');
        var where = (l.city? l.city + (l.region? ' · '+regionName(l.region) : '') : regionName(l.region));
        if (row.kind === 'wheel') {
          var state = l.used_at
            ? '<span class="used">اتستخدم '+esc(when(l.used_at))+'</span>'
            : '<span class="fresh">لسه مستخدمش</span>';
          var useBtn = l.used_at ? '' : '<form method="POST" action="'+base+'"><input type="hidden" name="action" value="wheel_use"><input type="hidden" name="id" value="'+esc(l.id)+'"><button type="submit">علّمه مستخدم</button></form>';
          h += '<div class="lead lead--wheel"><div class="lead-top"><b>عجلة الخصم — خصم '+esc(l.percent)+'٪</b><span>'+esc(when(l.ts))+'</span></div>'
             + '<a class="lead-phone" href="tel:'+esc(l.phone)+'">'+esc(l.phone)+'</a>'
             + (l.name ? '<div class="lead-meta">'+esc(l.name)+'</div>' : '')
             + '<div class="lead-code">الكود: <b>'+esc(l.code)+'</b></div>'
             + '<div class="lead-meta">'+esc(where)+' · ينتهي '+esc(l.expires_at||'—')+' · '+state+'</div>'
             + '<div class="lead-acts"><a class="pri" href="'+wa+'" target="_blank" rel="noopener">واتساب</a>'+useBtn+'</div></div>';
          return;
        }
        var its = [];
        try { its = JSON.parse(l.items || '[]'); } catch(e) { its = []; }
        if (!Array.isArray(its)) its = [];
        if (!its.length && l.carpet_type) its = [{type: l.carpet_type, size: l.size}];
        var itemsHtml = its.length ? ('<div class="lead-items">' + its.map(function(it){
          return '<div class="lead-item"><b>'+esc(it.type||'')+'</b><span>'+esc(sizeLabel(it.size))+'</span></div>';
        }).join('') + '</div>') : '';
        h += '<div class="lead"><div class="lead-top"><b>'+esc(l.name||'من غير اسم')+'</b><span>'+esc(when(l.ts))+'</span></div>'
           + '<a class="lead-phone" href="tel:'+esc(l.phone)+'">'+esc(l.phone)+'</a>'
           + '<div class="lead-meta">'+esc(where)+'</div>'
           + itemsHtml
           + (l.note ? '<div class="lead-note">'+esc(l.note)+'</div>' : '')
           + '<div class="lead-acts"><a class="pri" href="'+wa+'" target="_blank" rel="noopener">واتساب</a><a href="tel:'+esc(l.phone)+'">اتصال</a></div></div>';
      });
    } else {
      h += '<div class="card"><div class="empty">لسه محدش ساب رقمه ولا اتسحب كود في الفترة دي.</div></div>';
    }

    h += '<div class="h">أكتر صفحات اتفتحت <small>عدد فتحات الصفحة</small></div><div class="card">';
    h += bars(d.pages, function(r){return r.page||'/';}, function(r){return r.views;}, function(r){return n(r.views)+' فتحة';});
    h += '</div>';

    h += '<div class="h">مصادر الزيارات <small>كل زيارة على مصدرها</small></div><div class="card">';
    h += bars(d.referrers, function(r){return r.name;}, function(r){return r.visits;}, function(r){return n(r.visits)+' زيارة';});
    h += '</div>';

    h += '<div class="h">الأجهزة <small>بعدد الصفحات</small></div><div class="card">';
    h += bars(d.devices, function(r){return deviceName(r.device);}, function(r){return r.views;}, function(r){return n(r.views)+' صفحة';});
    h += '</div>';

    h += '<div class="h">آخر الصفحات اللي اتفتحت <small>النقطة الذهبية = بداية زيارة جديدة</small></div><div class="card">';
    if(d.recent.length){
      d.recent.forEach(function(v){
        var mark = v.new_session ? '<span style="flex:0 0 10px;color:var(--gold)">•</span>' : '<span style="flex:0 0 10px"></span>';
        h += '<div class="rv">'+mark+'<span class="t">'+esc(when(v.ts))+'</span><span class="p" dir="auto">'+esc(v.page||'/')+'</span><span class="g">'+esc((v.city||'—')+' · '+regionName(v.region))+'</span></div>';
      });
    } else {
      h += '<div class="empty">مفيش زيارات في الفترة دي.</div>';
    }
    h += '</div>';

    h += '<p class="tiny" style="margin:18px 0 8px">الزيارة = دخول واحد للزائر: لو فتح الرئيسية وبعدها نوعين سجاد في نفس الجلسة تتحسب زيارة واحدة، ولو رجع بعد نص ساعة تتحسب زيارة جديدة. الصفحات بتتحسب لوحدها. المكان بيتحدد من شبكة الإنترنت بتاعة الزائر (المحافظة والمدينة). الموقع مش بيطلب إذن الموقع من المتصفح ومش بيسجل إحداثيات.</p>';

    el.innerHTML = h;
    exp.href = base + '/export.xlsx?days=' + days;
  }

  function load(){
    el.innerHTML = '<div class="empty">جاري التحميل…</div>';
    fetch(base + '/data?days=' + days, {credentials:'same-origin'})
      .then(function(r){ if(r.status===401){ location.href = base; return null; } return r.json(); })
      .then(function(d){ if(d) render(d); })
      .catch(function(){ el.innerHTML = '<div class="empty">حصلت مشكلة في التحميل. جرّب تحدّث الصفحة.</div>'; });
  }

  document.getElementById('period').addEventListener('click', function(e){
    var a = e.target.closest('a[data-days]');
    if(!a) return;
    e.preventDefault();
    days = parseInt(a.getAttribute('data-days'),10);
    Array.prototype.forEach.call(this.querySelectorAll('a'), function(x){ x.classList.toggle('on', x===a); });
    load();
  });

  load();
})();
`;
