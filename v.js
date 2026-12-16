/* build: 2026-12-16b — OKDA visit counting and the optional "leave your number" form. No third-party scripts. */
(function () {
  'use strict';
  var path = location.pathname || '/';
  if (path.indexOf('/d/') === 0 || navigator.webdriver) return;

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
  var payload = {
    vid: vid, sid: sid, page: path,
    ref: document.referrer || '',
    lang: navigator.language || ''
  };
  try {
    fetch('/api/v', {
      method: 'POST', body: JSON.stringify(payload), keepalive: true,
      headers: { 'content-type': 'text/plain;charset=UTF-8' }
    }).catch(function () {});
  } catch (e) {}

  /* ---------- optional lead form ---------- */
  var isEn = (document.documentElement.lang || '').toLowerCase().indexOf('en') === 0;
  var T = isEn ? {
    pill: 'Leave your number', title: 'We call you back',
    intro: 'Your name, mobile number and the type you want, and we call you. Size is optional.',
    name: 'Name', phone: 'Mobile number', type: 'What you are looking for', size: 'Size',
    note: 'Anything else', pin: 'Share my exact location', send: 'Send',
    ok: 'Got it. We will call you soon.', err: 'Check the number and try again.',
    many: 'Too many tries. Please try again later.', none: 'Not sure',
    req: 'required', opt: 'optional', pick: 'Choose the type',
    errName: 'Please write your name', errPhone: 'Please write a mobile number (11 digits)', errType: 'Please choose the type you want',
    close: 'Close', wa: 'Or message us on WhatsApp'
  } : {
    pill: 'سيب رقمك ونكلمك', title: 'نكلمك في أقرب وقت',
    intro: 'اكتب اسمك ورقم موبايلك والنوع اللي محتاجه، ونكلمك في أقرب وقت. المقاس اختياري.',
    name: 'الاسم', phone: 'رقم الموبايل', type: 'النوع اللي محتاجه', size: 'المقاس',
    note: 'أي حاجة تحب تقولها', pin: 'ابعت موقعك بالظبط', send: 'إرسال',
    ok: 'وصلنا. هنكلمك في أقرب وقت.', err: 'اتأكد من الرقم وجرب تاني.',
    many: 'محاولات كتير. جرب بعد شوية.', none: 'مش متأكد',
    req: 'مطلوب', opt: 'اختياري', pick: 'اختار النوع',
    errName: 'اكتب اسمك', errPhone: 'اكتب رقم موبايل صح (11 رقم)', errType: 'اختار النوع اللي محتاجه',
    close: 'إغلاق', wa: 'أو كلمنا واتساب'
  };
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
    + '.okda-sheet{width:100%;max-width:520px;max-height:92vh;overflow:auto;background:#111a25;border:1px solid rgba(240,227,201,.18);'
    + 'border-radius:18px 18px 0 0;padding:18px 16px calc(20px + env(safe-area-inset-bottom));'
    + 'font-family:"Cairo",sans-serif;color:#e9e7e0;direction:' + (isEn ? 'ltr' : 'rtl') + '}'
    + '@media(min-width:600px){.okda-wrap{align-items:center}.okda-sheet{border-radius:18px}}'
    + '.okda-sheet h3{font-size:17px;color:#f0e3c9;margin:0 0 4px}'
    + '.okda-sheet p.m{font-size:12px;color:#9aa4b0;margin:0 0 12px;line-height:1.6}'
    + '.okda-sheet label{display:block;font-size:11px;color:#9aa4b0;margin:10px 0 5px}'
    + '.okda-sheet input,.okda-sheet select{width:100%;padding:12px 13px;border-radius:11px;border:1px solid rgba(240,227,201,.18);'
    + 'background:#0b1219;color:#e9e7e0;font:15px Cairo,sans-serif}'
    + '.okda-sheet input:focus,.okda-sheet select:focus{outline:2px solid #c9aa70;outline-offset:1px}'
    + '.okda-row{display:flex;gap:8px}.okda-row>div{flex:1;min-width:0}'
    + '.okda-pin{display:inline-flex;align-items:center;gap:6px;margin-top:10px;background:none;border:1px dashed rgba(201,170,112,.5);'
    + 'color:#c9aa70;border-radius:10px;padding:8px 11px;font:600 11px Cairo,sans-serif;cursor:pointer}'
    + '.okda-pin.ok{border-style:solid;border-color:#2f9e6b;color:#7fd4a8}'
    + '.okda-actions{display:flex;gap:8px;margin-top:14px}'
    + '.okda-send{flex:1;padding:13px;border-radius:12px;border:0;background:#c9aa70;color:#151a20;font:800 14px Cairo,sans-serif;cursor:pointer}'
    + '.okda-cancel{padding:13px 16px;border-radius:12px;border:1px solid rgba(240,227,201,.2);background:none;color:#c9aa70;'
    + 'font:600 13px Cairo,sans-serif;cursor:pointer}'
    + '.okda-msg{font-size:12px;padding:10px 12px;border-radius:10px;margin-top:10px;display:none}'
    + '.okda-msg.bad{display:block;background:rgba(199,107,98,.16);border:1px solid rgba(199,107,98,.5);color:#f2c8c3}'
    + '.okda-msg.good{display:block;background:rgba(47,158,107,.16);border:1px solid rgba(47,158,107,.5);color:#bfe8d3}'
    + '.okda-wa{display:block;text-align:center;margin-top:10px;font-size:11px;color:#c9aa70}'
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
    + '<div class="okda-row">'
    + '<div><label for="okdaPhone">' + T.phone + '<span class="okda-req">' + T.req + '</span></label>'
    + '<input id="okdaPhone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="01xxxxxxxxx">'
    + '<div class="okda-field-err" id="okdaErrPhone">' + T.errPhone + '</div></div>'
    + '</div>'
    + '<div class="okda-row">'
    + '<div><label for="okdaType">' + T.type + '<span class="okda-req">' + T.req + '</span></label>'
    + '<select id="okdaType" name="type">' + typeOptions + '</select>'
    + '<div class="okda-field-err" id="okdaErrType">' + T.errType + '</div></div>'
    + '<div><label for="okdaSize">' + T.size + '<span class="okda-opt">' + T.opt + '</span></label><select id="okdaSize" name="size">' + sizeOptions + '</select></div>'
    + '</div>'
    + '<label for="okdaNote">' + T.note + '<span class="okda-opt">' + T.opt + '</span></label><input id="okdaNote" name="note" type="text" maxlength="300">'
    + '<button type="button" class="okda-pin" id="okdaPin">' + T.pin + '</button>'
    + '<div class="okda-msg" id="okdaMsg"></div>'
    + '<div class="okda-actions"><button type="submit" class="okda-send">' + T.send + '</button>'
    + '<button type="button" class="okda-cancel" id="okdaCancel">' + T.close + '</button></div>'
    + '</form>'
    + '<a class="okda-wa" href="https://wa.me/201222663171" target="_blank" rel="noopener">' + T.wa + '</a>'
    + '</div>';

  var pill = document.createElement('button');
  pill.type = 'button';
  pill.className = 'okda-pill';
  pill.innerHTML = '<span>' + T.pill + '</span><span class="okda-pill__x" role="button" aria-label="' + T.close + '" tabindex="0">×</span>';

  function hidden() {
    try { return localStorage.getItem('okda_lead_off') === '1'; } catch (e) { return false; }
  }
  if (!hidden()) document.body.appendChild(pill);

  var pin = null;
  var msg = null;
  var opened = false;

  var categoriesLoaded = false;

  function fillTypes(list) {
    var sel = wrap.querySelector('#okdaType');
    if (!sel) return;
    var html = '<option value="">' + T.pick + '</option>';
    for (var i = 0; i < list.length; i++) {
      html += '<option value="' + String(list[i]).replace(/"/g, '&quot;') + '">' + list[i] + '</option>';
    }
    sel.innerHTML = html;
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

  function open() {
    loadCategories();
    if (!opened) { document.body.appendChild(wrap); opened = true; }
    wrap.classList.add('on');
    setTimeout(function () {
      var f = wrap.querySelector('input[name=name]');
      if (f) f.focus();
    }, 60);
  }
  function close() { wrap.classList.remove('on'); }

  pill.addEventListener('click', function (e) {
    if (e.target && e.target.className === 'okda-pill__x') {
      try { localStorage.setItem('okda_lead_off', '1'); } catch (err) {}
      pill.remove();
      return;
    }
    open();
  });

  wrap.addEventListener('click', function (e) { if (e.target === wrap) close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });

  wrap.querySelector('#okdaCancel').addEventListener('click', close);

  wrap.querySelector('#okdaPin').addEventListener('click', function () {
    var btn = this;
    if (!navigator.geolocation) return;
    btn.textContent = '…';
    navigator.geolocation.getCurrentPosition(function (pos) {
      pin = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      btn.className = 'okda-pin ok';
      btn.textContent = '✓ ' + T.pin;
    }, function () {
      btn.textContent = T.pin;
    }, { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 });
  });

  function markError(inputId, errId, on) {
    var input = wrap.querySelector('#' + inputId);
    var err = wrap.querySelector('#' + errId);
    if (input) input.classList.toggle('okda-bad', on);
    if (err) err.classList.toggle('on', on);
  }

  ['okdaName', 'okdaPhone', 'okdaType'].forEach(function (id) {
    var el = wrap.querySelector('#' + id);
    if (!el) return;
    var errId = 'okdaErr' + id.slice(5);
    var clear = function () { markError(id, errId, false); };
    el.addEventListener('input', clear);
    el.addEventListener('change', clear);
  });

  wrap.querySelector('form').addEventListener('submit', function (e) {
    e.preventDefault();
    var form = this;
    var box = wrap.querySelector('#okdaMsg');
    box.className = 'okda-msg';
    box.textContent = '';

    var nameEl = wrap.querySelector('#okdaName');
    var phoneEl = wrap.querySelector('#okdaPhone');
    var typeEl = wrap.querySelector('#okdaType');
    var sizeEl = wrap.querySelector('#okdaSize');
    var noteEl = wrap.querySelector('#okdaNote');

    var nameVal = (nameEl.value || '').trim();
    var phoneDigits = (phoneEl.value || '').replace(/\D/g, '');
    var typeVal = typeEl.value || '';

    var badName = nameVal.length < 2;
    var badPhone = phoneDigits.length < 10 || phoneDigits.length > 15;
    var badType = !typeVal;

    markError('okdaName', 'okdaErrName', badName);
    markError('okdaPhone', 'okdaErrPhone', badPhone);
    markError('okdaType', 'okdaErrType', badType);

    if (badName || badPhone || badType) {
      var first = badName ? nameEl : (badPhone ? phoneEl : typeEl);
      try { first.focus(); first.scrollIntoView({ block: 'center' }); } catch (err) {}
      return;
    }

    var body = {
      vid: vid, page: path, name: nameVal, phone: phoneEl.value,
      carpet_type: typeVal, size: sizeEl.value, note: noteEl.value
    };
    if (pin) { body.lat = pin.lat; body.lon = pin.lon; }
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
        if (pill.parentNode) pill.remove();
        setTimeout(close, 2600);
      } else if (res && (res.error === 'name' || res.error === 'phone' || res.error === 'type')) {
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
