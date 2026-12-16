/* build: 2026-12-16b — OKDA visit counting and the optional "leave your number" form. No third-party scripts. */
(function () {
  'use strict';
  var path = location.pathname || '/';
  if (path.indexOf('/d/') === 0 || navigator.webdriver) return;

  /* The owner's own devices: opening the private link once sets this flag, and
     from then on this browser is never counted and never sees the form. */
  function isInternal() {
    try { return localStorage.getItem('okda_internal') === '1'; } catch (e) { return false; }
  }
  if (isInternal()) return;

  /* ---------- visit counting ---------- */
  function rid() {
    var a = new Uint8Array(16);
    (window.crypto || window.msCrypto).getRandomValues(a);
    var s = '';
    for (var i = 0; i < a.length; i++) s += ('0' + a[i].toString(16)).slice(-2);
    return s;
  }
  function store(area, key, make) {
    try {
      var v = area.getItem(key);
      if (!v) { v = make(); area.setItem(key, v); }
      return v;
    } catch (e) { return make(); }
  }
  var vid = store(window.localStorage, 'okda_vid', rid);
  var sid = store(window.sessionStorage, 'okda_sid', rid);
  var GEO_CHOICE = 'okda_geo_choice';
  var GEO_POINTS = 'okda_geo_points';
  function geoStored() {
    try {
      var raw = localStorage.getItem(GEO_POINTS);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || typeof o.lat !== 'number' || typeof o.lon !== 'number') return null;
      if (o.ts && Date.now() - o.ts > 7 * 86400000) return null;
      return o;
    } catch (e) { return null; }
  }
  function geoChoice() {
    try { return localStorage.getItem(GEO_CHOICE) || ''; } catch (e) { return ''; }
  }
  function setGeoChoice(v) {
    try { localStorage.setItem(GEO_CHOICE, v); } catch (e) {}
  }
  var geo = geoStored();

  /* Our own checks load pages with ?okda_nocount=1 so they are never counted,
     while still showing everything a visitor would see. */
  function noCount() {
    return /[?&]okda_nocount=1(&|$)/.test(location.search);
  }

  var payload = {
    vid: vid, sid: sid, page: path,
    ref: document.referrer || '',
    lang: navigator.language || ''
  };
  if (geo) { payload.lat = geo.lat; payload.lon = geo.lon; }
  try {
    if (!noCount()) fetch('/api/v', {
      method: 'POST', body: JSON.stringify(payload), keepalive: true,
      headers: { 'content-type': 'text/plain;charset=UTF-8' }
    }).catch(function () {});
  } catch (e) {}

  /* ---------- optional lead form ---------- */
  var isEn = (document.documentElement.lang || '').toLowerCase().indexOf('en') === 0;
  var T = isEn ? {
    pill: 'Leave your number', title: 'We call you back',
    intro: 'Your name, mobile number, type and size, and we call you back.',
    name: 'Name', phone: 'Mobile number', type: 'What you are looking for', size: 'Size',
    note: 'Anything else', send: 'Send',
    ok: 'Got it. We will call you soon.', err: 'Check the number and try again.',
    many: 'Too many tries. Please try again later.', none: 'Not sure',
    req: 'required', opt: 'optional', pick: 'Choose the type',
    errName: 'Please write your name', errPhone: 'Please write a mobile number (11 digits)', errType: 'Please choose the type you want', errSize: 'Please choose the size',
    close: 'Close', wa: 'Or message us on WhatsApp',
    items: 'What you are looking for', add: '+ Add another piece', del: 'Remove',
    errItem: 'Choose the type and the size for this piece',
    bannerTitle: 'Want us to point you to the nearest showroom?',
    bannerYes: 'Agree', bannerNo: 'No thanks'
  } : {
    pill: 'سيب رقمك ونكلمك', title: 'نكلمك في أقرب وقت',
    intro: 'اكتب اسمك ورقم موبايلك والنوع والمقاس، ونكلمك في أقرب وقت.',
    name: 'الاسم', phone: 'رقم الموبايل', type: 'النوع اللي محتاجه', size: 'المقاس',
    note: 'أي حاجة تحب تقولها', send: 'إرسال',
    ok: 'وصلنا. هنكلمك في أقرب وقت.', err: 'اتأكد من الرقم وجرب تاني.',
    many: 'محاولات كتير. جرب بعد شوية.', none: 'مش متأكد',
    req: 'مطلوب', opt: 'اختياري', pick: 'اختار النوع',
    errName: 'اكتب اسمك', errPhone: 'اكتب رقم موبايل صح (11 رقم)', errType: 'اختار النوع اللي محتاجه', errSize: 'اختار المقاس',
    close: 'إغلاق', wa: 'أو كلمنا واتساب',
    items: 'القطع اللي محتاجها', add: '+ أضف قطعة تانية', del: 'حذف',
    errItem: 'اختار النوع والمقاس للسطر ده',
    bannerTitle: 'عايزين نوصلك أسرع وأقرب فرع، تسمح؟',
    bannerYes: 'موافق', bannerNo: 'لا شكرًا'
  };
  /* ---------- location consent banner ---------- */
  function askLocation() {
    if (!navigator.geolocation) return;
    try { sessionStorage.setItem('okda_geo_asked', '1'); } catch (e) {}
    navigator.geolocation.getCurrentPosition(function (pos) {
      geo = { lat: pos.coords.latitude, lon: pos.coords.longitude, ts: Date.now() };
      try { localStorage.setItem(GEO_POINTS, JSON.stringify(geo)); } catch (e) {}
    }, function () {
      /* declined in the browser: the choice stays recorded, and nothing nags */
    }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 });
  }

  function showGeoBanner() {
    var bar = document.createElement('div');
    bar.className = 'okda-geo';
    bar.innerHTML = '<b>' + T.bannerTitle + '</b>'
      + '<div class="okda-geo__acts">'
      + '<button type="button" class="okda-geo__yes">' + T.bannerYes + '</button>'
      + '<button type="button" class="okda-geo__no">' + T.bannerNo + '</button>'
      + '</div>';
    document.body.appendChild(bar);
    bar.querySelector('.okda-geo__yes').addEventListener('click', function () {
      setGeoChoice('yes');
      bar.parentNode && bar.parentNode.removeChild(bar);
      askLocation();
    });
    bar.querySelector('.okda-geo__no').addEventListener('click', function () {
      setGeoChoice('no');
      bar.parentNode && bar.parentNode.removeChild(bar);
    });
  }

  function leadOff() {
    try { return localStorage.getItem('okda_lead_off') === '1'; } catch (e) { return false; }
  }
  var deferGeo = !leadOff();
  function geoBoot() {
    var savedChoice = geoChoice();
    if (!savedChoice) {
      showGeoBanner();
    } else if (savedChoice === 'yes' && !geo) {
      var asked = false;
      try { asked = sessionStorage.getItem('okda_geo_asked') === '1'; } catch (e) {}
      if (!asked) askLocation();
    }
  }
  if (!deferGeo) geoBoot();

  var CATEGORY_FALLBACK = isEn
    ? ['Wool Rugs', 'Wool-on-Silk Rugs', 'Silk Rugs', '100% Natural Silk Rugs', 'Khan Mohammadi Afghani Rugs', 'Bukhara Pakistani Rugs', 'Modern Rugs']
    : ['سجاد صوف', 'سجاد صوف على حرير', 'سجاد حرير', 'سجاد حرير طبيعي 100%', 'سجاد خان محمدي أفغاني', 'سجاد بخارة باكستاني', 'سجاد مودرن'];

  // The type list is read from the site's own collection grid, so it always
  // matches the names a customer sees, in the language of the page.
  function readCategories(doc) {
    var grid = (doc || document).querySelector('.price-grid');
    if (!grid) return [];
    var out = [];
    var cards = grid.querySelectorAll('a.price-card');
    for (var i = 0; i < cards.length; i++) {
      var h3 = cards[i].querySelector('h3');
      var label = h3 ? (h3.textContent || '').trim() : '';
      if (label) out.push(label);
    }
    return out;
  }

  var SIZES = ['80x120', '120x180', '160x240', '2x3', '250x350', '3x4'];

  var css = ''
    + '.okda-pill{position:fixed;z-index:1250;inset-inline-start:16px;bottom:16px;display:inline-flex;align-items:center;gap:8px;'
    + 'padding:11px 16px;border-radius:999px;background:#c9aa70;color:#151a20;font:800 13px/1 "Cairo",sans-serif;border:0;'
    + 'box-shadow:0 12px 30px rgba(0,0,0,.45);cursor:pointer;max-width:calc(100vw - 96px)}'
    + '.okda-pill i{font-style:normal;font-size:15px}'
    + '.okda-pill:hover{background:#e0c28c}'
    + '.okda-pill__x{position:absolute;top:-6px;inset-inline-start:-6px;width:22px;height:22px;border-radius:50%;'
    + 'background:#0e151f;color:#c9aa70;border:1px solid #c9aa70;font:700 12px/20px Cairo,sans-serif;cursor:pointer;text-align:center;padding:0}'
    + '.okda-wrap{position:fixed;inset:0;z-index:1400;display:none;align-items:flex-end;justify-content:center;'
    + 'background:rgba(6,10,16,.66);padding:0}'
    + '.okda-wrap.on{display:flex}'
    + '.okda-lock{overflow:hidden !important;touch-action:none}'
    + '.okda-sheet{width:100%;max-width:520px;max-height:92vh;overflow:auto;background:#111a25;border:1px solid rgba(240,227,201,.18);'
    + 'border-radius:18px 18px 0 0;padding:18px 16px calc(20px + env(safe-area-inset-bottom));'
    + '-webkit-overflow-scrolling:touch;overscroll-behavior:contain;'
    + 'font-family:"Cairo",sans-serif;color:#e9e7e0;direction:' + (isEn ? 'ltr' : 'rtl') + '}'
    + '@media(min-width:600px){.okda-wrap{align-items:center}.okda-sheet{border-radius:18px}}'
    + '.okda-sheet h3{font-size:17px;color:#f0e3c9;margin:0 0 4px}'
    + '.okda-sheet p.m{font-size:12px;color:#9aa4b0;margin:0 0 12px;line-height:1.6}'
    + '.okda-sheet label{display:block;font-size:11px;color:#9aa4b0;margin:10px 0 5px}'
    + '.okda-sheet input,.okda-sheet select{width:100%;padding:12px 13px;border-radius:11px;border:1px solid rgba(240,227,201,.18);'
    + 'background:#0b1219;color:#e9e7e0;font:15px Cairo,sans-serif}'
    + '.okda-sheet input:focus,.okda-sheet select:focus{outline:2px solid #c9aa70;outline-offset:1px}'
    + '.okda-row{display:flex;gap:8px}.okda-row>div{flex:1;min-width:0}'
    + 'color:#c9aa70;border-radius:10px;padding:8px 11px;font:600 11px Cairo,sans-serif;cursor:pointer}'
    + '.okda-item{margin-bottom:10px}'
    + '.okda-item .okda-row{gap:6px;align-items:center}'
    + '.okda-item__del{flex:none;width:34px;height:34px;border-radius:9px;border:1px solid rgba(240,227,201,.2);background:none;color:#c9aa70;font:700 16px/1 Cairo,sans-serif;cursor:pointer}'
    + '.okda-add{width:100%;margin:2px 0 8px;padding:10px;border-radius:11px;border:1px dashed rgba(201,170,112,.55);background:none;color:#c9aa70;font:700 12px Cairo,sans-serif;cursor:pointer}'
    + '.okda-add:hover{background:rgba(201,170,112,.08)}'
    + '.okda-actions{display:flex;gap:8px;margin-top:14px}'
    + '.okda-send{flex:1;padding:13px;border-radius:12px;border:0;background:#c9aa70;color:#151a20;font:800 14px Cairo,sans-serif;cursor:pointer}'
    + '.okda-cancel{padding:13px 16px;border-radius:12px;border:1px solid rgba(240,227,201,.2);background:none;color:#c9aa70;'
    + 'font:600 13px Cairo,sans-serif;cursor:pointer}'
    + '.okda-msg{font-size:12px;padding:10px 12px;border-radius:10px;margin-top:10px;display:none}'
    + '.okda-msg.bad{display:block;background:rgba(199,107,98,.16);border:1px solid rgba(199,107,98,.5);color:#f2c8c3}'
    + '.okda-msg.good{display:block;background:rgba(47,158,107,.16);border:1px solid rgba(47,158,107,.5);color:#bfe8d3}'
    + '.okda-wa{display:block;text-align:center;margin-top:10px;font-size:11px;color:#c9aa70}'
    + '.okda-geo{position:fixed;z-index:1260;inset-inline:10px;bottom:78px;max-width:460px;margin-inline:auto;'
    + 'background:#111a25;border:1px solid rgba(201,170,112,.5);border-radius:14px;padding:12px 13px;'
    + 'box-shadow:0 14px 40px rgba(0,0,0,.5);font-family:Cairo,sans-serif;direction:' + (isEn ? 'ltr' : 'rtl') + '}'
    + '.okda-geo b{display:block;font-size:13px;line-height:1.7;color:#f0e3c9;margin-bottom:10px}'
    + '.okda-geo__acts{display:flex;gap:8px}'
    + '.okda-geo__acts button{flex:1;padding:11px;border-radius:10px;font:700 13px Cairo,sans-serif;cursor:pointer;min-height:44px}'
    + '.okda-geo__yes{background:#c9aa70;color:#151a20;border:0}'
    + '.okda-geo__no{background:transparent;color:#c9aa70;border:1px solid rgba(201,170,112,.45);font-weight:600}'
    + '@media(min-width:600px){.okda-geo{bottom:86px;inset-inline-end:20px;inset-inline-start:auto;max-width:360px}}'
    + '.okda-req{display:inline-block;font-size:9px;color:#c9aa70;border:1px solid rgba(201,170,112,.55);'
    + 'border-radius:6px;padding:1px 5px;margin-inline-start:5px;vertical-align:middle;line-height:1.5}'
    + '.okda-opt{display:inline-block;font-size:9px;color:#8b95a1;margin-inline-start:5px;vertical-align:middle}'
    + '.okda-field-err{display:none;color:#f2c8c3;font-size:11px;margin-top:4px}'
    + '.okda-field-err.on{display:block}'
    + '.okda-bad{border-color:#c76b62 !important}';

  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  var typeOptions = '<option value="">' + T.pick + '</option>';
  var sizeOptions = '<option value="">—</option>';
  for (var j = 0; j < SIZES.length; j++) {
    sizeOptions += '<option value="' + SIZES[j] + '">' + SIZES[j].replace('x', '×') + '</option>';
  }

  var wrap = document.createElement('div');
  wrap.className = 'okda-wrap';
  wrap.innerHTML = ''
    + '<div class="okda-sheet" role="dialog" aria-modal="true" aria-label="' + T.title + '">'
    + '<h3>' + T.title + '</h3><p class="m">' + T.intro + '</p>'
    + '<form novalidate>'
    + '<label for="okdaName">' + T.name + '<span class="okda-req">' + T.req + '</span></label>'
    + '<input id="okdaName" name="name" type="text" autocomplete="name" maxlength="80">'
    + '<div class="okda-field-err" id="okdaErrName">' + T.errName + '</div>'
    + '<label for="okdaPhone">' + T.phone + '<span class="okda-req">' + T.req + '</span></label>'
    + '<input id="okdaPhone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="01xxxxxxxxx">'
    + '<div class="okda-field-err" id="okdaErrPhone">' + T.errPhone + '</div>'
    + '<label>' + T.items + '<span class="okda-req">' + T.req + '</span></label>'
    + '<div class="okda-items" id="okdaItems"></div>'
    + '<button type="button" class="okda-add" id="okdaAdd">' + T.add + '</button>'
    + '<label for="okdaNote">' + T.note + '<span class="okda-opt">' + T.opt + '</span></label>'
    + '<input id="okdaNote" name="note" type="text" maxlength="300">'
    + '<div class="okda-msg" id="okdaMsg"></div>'
    + '<div class="okda-actions"><button type="submit" class="okda-send">' + T.send + '</button></div>'
    + '</form>'
    + '<a class="okda-wa" href="https://wa.me/201222663171" target="_blank" rel="noopener">' + T.wa + '</a>'
    + '</div>';

  var itemsBox = wrap.querySelector('#okdaItems');
  var typeList = [];
  var opened = false;
  var categoriesLoaded = false;

  /* One line per piece: a type and its size. The first line cannot be removed. */
  function addItem(keepValues) {
    var item = document.createElement('div');
    item.className = 'okda-item';
    item.innerHTML = ''
      + '<div class="okda-row">'
      + '<div class="okda-fld"><select class="okda-type">' + typeOptions + '</select></div>'
      + '<div class="okda-fld"><select class="okda-size">' + sizeOptions + '</select></div>'
      + '<button type="button" class="okda-item__del" aria-label="' + T.del + '" title="' + T.del + '">×</button>'
      + '</div>'
      + '<div class="okda-field-err okda-item__err">' + T.errItem + '</div>';
    itemsBox.appendChild(item);
    if (typeList.length) {
      var sel = item.querySelector('.okda-type');
      var html = '<option value="">' + T.pick + '</option>';
      for (var k = 0; k < typeList.length; k++) {
        html += '<option value="' + String(typeList[k]).replace(/"/g, '&quot;') + '">' + typeList[k] + '</option>';
      }
      sel.innerHTML = html;
    }
    var del = item.querySelector('.okda-item__del');
    del.addEventListener('click', function () {
      if (itemsBox.children.length <= 1) return;
      itemsBox.removeChild(item);
      refreshDel();
      fitViewport();
    });
    var selects = item.querySelectorAll('select');
    for (var q = 0; q < selects.length; q++) {
      selects[q].addEventListener('change', function () { markItem(item, false); });
      selects[q].addEventListener('focus', function () {
        setTimeout(function () { fitViewport(); }, 260);
      });
    }
    refreshDel();
    return item;
  }

  function refreshDel() {
    var kids = itemsBox.children;
    for (var i = 0; i < kids.length; i++) {
      var b = kids[i].querySelector('.okda-item__del');
      if (b) b.style.display = (i === 0 || kids.length < 2) ? 'none' : '';
    }
  }

  function markItem(item, on) {
    if (!item) return;
    item.classList.toggle('okda-bad-item', on);
    var err = item.querySelector('.okda-item__err');
    if (err) err.classList.toggle('on', on);
    var sels = item.querySelectorAll('select');
    for (var i = 0; i < sels.length; i++) sels[i].classList.toggle('okda-bad', on);
  }

  function fillTypes(list) {
    typeList = (list && list.length) ? list : CATEGORY_FALLBACK;
    var sels = itemsBox.querySelectorAll('.okda-type');
    for (var i = 0; i < sels.length; i++) {
      var sel = sels[i], keep = sel.value;
      var html = '<option value="">' + T.pick + '</option>';
      for (var k = 0; k < typeList.length; k++) {
        html += '<option value="' + String(typeList[k]).replace(/"/g, '&quot;') + '">' + typeList[k] + '</option>';
      }
      sel.innerHTML = html;
      if (keep) sel.value = keep;
    }
  }

  function loadCategories() {
    if (categoriesLoaded) return;
    var local = readCategories(document);
    if (local.length) { categoriesLoaded = true; fillTypes(local); return; }
    var home = isEn ? '/en.html' : '/index.html';
    fetch(home, { credentials: 'same-origin' }).then(function (r) { return r.text(); }).then(function (html) {
      var doc = new DOMParser().parseFromString(html, 'text/html');
      var list = readCategories(doc);
      categoriesLoaded = true;
      fillTypes(list.length ? list : CATEGORY_FALLBACK);
    }).catch(function () {
      categoriesLoaded = true;
      fillTypes(CATEGORY_FALLBACK);
    });
  }

  wrap.querySelector('#okdaAdd').addEventListener('click', function () {
    var item = addItem();
    fitViewport();
    try { item.scrollIntoView({ block: 'nearest' }); } catch (e) {}
    var sel = item.querySelector('.okda-type');
    if (sel) sel.focus();
  });

  var sheet = wrap.querySelector('.okda-sheet');
  var vv = window.visualViewport;

  /* The form is mandatory: until it is sent, the page underneath is locked -
     no scrolling and no taps reach the site. */
  function lockPage(on) {
    var d = document.documentElement, b = document.body;
    if (on) {
      d.classList.add('okda-lock'); b.classList.add('okda-lock');
      d.style.overflow = 'hidden'; b.style.overflow = 'hidden';
    } else {
      d.classList.remove('okda-lock'); b.classList.remove('okda-lock');
      d.style.overflow = ''; b.style.overflow = '';
    }
  }
  /* Keep the sheet inside the space the phone keyboard leaves free, so the
     send button stays reachable while typing. */
  function fitViewport() {
    if (!wrap.classList.contains('on') || !vv) return;
    var h = Math.round(vv.height);
    wrap.style.height = h + 'px';
    wrap.style.top = Math.round(vv.offsetTop) + 'px';
    sheet.style.maxHeight = Math.max(240, h - 8) + 'px';
  }
  if (vv) {
    vv.addEventListener('resize', fitViewport);
    vv.addEventListener('scroll', fitViewport);
  }

  function open() {
    loadCategories();
    if (!opened) { document.body.appendChild(wrap); opened = true; }
    wrap.classList.add('on');
    lockPage(true);
    fitViewport();
    setTimeout(function () {
      var f = wrap.querySelector('input[name=name]');
      if (f) f.focus();
      fitViewport();
    }, 60);
  }
  function unlock() {
    wrap.classList.remove('on');
    wrap.style.height = '';
    wrap.style.top = '';
    sheet.style.maxHeight = '';
    lockPage(false);
    try { localStorage.setItem('okda_lead_off', '1'); } catch (e) {}
    if (deferGeo) { deferGeo = false; geoBoot(); }
  }

  /* There is no way out except sending: Esc, a tap on the backdrop and any tap
     on the page behind are swallowed. */
  document.addEventListener('keydown', function (e) {
    if (!wrap.classList.contains('on')) return;
    if (e.key === 'Escape' || e.key === 'Esc') { e.preventDefault(); e.stopPropagation(); }
  }, true);
  document.addEventListener('click', function (e) {
    if (!wrap.classList.contains('on')) return;
    if (!sheet.contains(e.target)) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  ['wheel', 'touchmove'].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      if (!wrap.classList.contains('on')) return;
      if (!sheet.contains(e.target)) e.preventDefault();
    }, { passive: false, capture: true });
  });

  /* First visit: the form comes up on its own. Once it is sent, okda_lead_off
     keeps it away for good. */
  if (!leadOff()) {
    addItem();
    var start = function () { setTimeout(open, 700); };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', start);
    } else {
      start();
    }
  } else {
    addItem();
  }

  function markError(inputId, errId, on) {
    var input = wrap.querySelector('#' + inputId);
    var err = wrap.querySelector('#' + errId);
    if (input) input.classList.toggle('okda-bad', on);
    if (err) err.classList.toggle('on', on);
  }

  ['okdaName', 'okdaPhone'].forEach(function (id) {
    var el = wrap.querySelector('#' + id);
    if (!el) return;
    var errId = 'okdaErr' + id.slice(5);
    var clear = function () { markError(id, errId, false); };
    el.addEventListener('input', clear);
    el.addEventListener('change', clear);
  });

  ['okdaName', 'okdaPhone', 'okdaNote'].forEach(function (id) {
    var el = wrap.querySelector('#' + id);
    if (!el) return;
    el.addEventListener('focus', function () {
      setTimeout(function () {
        fitViewport();
        try { el.scrollIntoView({ block: 'center' }); } catch (e) {}
      }, 260);
    });
  });

  function normPhone(raw) {
    var d = String(raw || '').replace(/[^\d+]/g, '');
    if (d.charAt(0) === '+') d = d.slice(1);
    if (d.indexOf('00') === 0) d = d.slice(2);
    if (d.indexOf('20') === 0 && d.length >= 12) d = '0' + d.slice(2);
    if (/^1[0-9]{9}$/.test(d)) d = '0' + d;
    return d;
  }

  wrap.querySelector('form').addEventListener('submit', function (e) {
    e.preventDefault();
    var form = this;
    var box = wrap.querySelector('#okdaMsg');
    box.className = 'okda-msg';
    box.textContent = '';

    var nameEl = wrap.querySelector('#okdaName');
    var phoneEl = wrap.querySelector('#okdaPhone');
    var noteEl = wrap.querySelector('#okdaNote');

    var nameVal = (nameEl.value || '').trim().replace(/\s+/g, ' ');
    var phoneVal = normPhone(phoneEl.value);

    var badName = nameVal.length < 2;
    var badPhone = !/^01[0-9]{9}$/.test(phoneVal);
    markError('okdaName', 'okdaErrName', badName);
    markError('okdaPhone', 'okdaErrPhone', badPhone);

    var rows = [].slice.call(itemsBox.querySelectorAll('.okda-item'));
    var items = [];
    var firstBadItem = null;
    for (var i = 0; i < rows.length; i++) {
      var t = rows[i].querySelector('.okda-type').value || '';
      var sz = rows[i].querySelector('.okda-size').value || '';
      var bad = !t || !sz;
      markItem(rows[i], bad);
      if (bad && !firstBadItem) firstBadItem = rows[i];
      if (!bad) items.push({ type: t, size: sz });
    }
    if (!rows.length) { addItem(); firstBadItem = itemsBox.querySelector('.okda-item'); markItem(firstBadItem, true); }

    if (badName || badPhone || firstBadItem || !items.length) {
      var target = badName ? nameEl : (badPhone ? phoneEl : (firstBadItem ? firstBadItem.querySelector('.okda-type') : null));
      if (target) { try { target.focus(); target.scrollIntoView({ block: 'center' }); } catch (err) {} }
      fitViewport();
      return;
    }

    var body = {
      vid: vid, page: path, name: nameVal, phone: phoneVal,
      items: items,
      carpet_type: items[0].type, size: items[0].size,
      note: noteEl.value
    };
    geo = geoStored() || geo;
    if (geo) { body.lat = geo.lat; body.lon = geo.lon; }
    var btn = form.querySelector('.okda-send');
    btn.disabled = true;
    fetch('/api/lead', {
      method: 'POST', body: JSON.stringify(body),
      headers: { 'content-type': 'text/plain;charset=UTF-8' }
    }).then(function (r) { return r.json(); }).then(function (res) {
      btn.disabled = false;
      if (res && res.ok) {
        box.className = 'okda-msg good';
        box.textContent = T.ok;
        form.reset();
        try { localStorage.setItem('okda_lead_off', '1'); } catch (e2) {}
        setTimeout(unlock, 900);
      } else if (res && res.error === 'items') {
        box.className = 'okda-msg bad';
        box.textContent = T.errItem;
        if (firstBadItem) markItem(firstBadItem, true);
      } else if (res && (res.error === 'name' || res.error === 'phone')) {
        markError('okda' + res.error.charAt(0).toUpperCase() + res.error.slice(1), 'okdaErr' + res.error.charAt(0).toUpperCase() + res.error.slice(1), true);
      } else {
        box.className = 'okda-msg bad';
        box.textContent = (res && res.error === 'too_many') ? T.many : T.err;
      }
    }).catch(function () {
      btn.disabled = false;
      box.className = 'okda-msg bad';
      box.textContent = T.err;
    });
  });
})();
