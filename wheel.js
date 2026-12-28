/* OKDA — عجلة الخصم + أسعار الخصم
   ---------------------------------------------------------------------------
   كل أرقام الخصم هنا في مكان واحد:
     SEGMENTS   = نسب العجلة (١٢ خانة، ٣٥٪ مرة واحدة)
     FIRST_TIME = الـ١٠٪ «أول مرة»، بتتخصم بعد خصم العجلة
     ENTRY      = العجلة تفتح لوحدها أول ما يدخل الموقع؟ وإمتى تفتح تاني؟
   المعادلة: النهائي = (الأصلي × (١ − نسبة العجلة)) × ٠٫٩
   السعر المعروض على الموقع لكل قطعة هو سعرها الأصلي، والخصم بيظهر بعد
   ما العميل يسحب وياخد كود. السيرفر بيحدد نسبة العجلة، والمتصفح بيعرض بس.
   --------------------------------------------------------------------------- */
(function () {
  'use strict';

  var SEGMENTS = [10, 15, 20, 15, 25, 10, 30, 15, 20, 10, 35, 15];
  var COLORS = ['#1a2430', '#c9aa70', '#8a7f70'];
  var FIRST_TIME = 0.10;

  /* أقل سعر بيع للمتر المربع، بيتنفذ clamp على السعر النهائي بعد الخصم
     (مش بيغيّر الأصل). الفئات اللي مش مذكورة هنا مفيش لها حد. */
  var FLOORS = { wool: 4800, silk: 7500, khan: 7500 };
  var ENTRY = { on: true, delayMs: 900, dismissible: true, cooldownDays: 7 };

  function finalPrice(original, floorTotal) {
    var s = read();
    var pct = s ? Number(s.percent) : 0;
    var price = (original * (1 - pct / 100)) * (1 - FIRST_TIME);
    if (floorTotal && price < floorTotal) price = floorTotal;
    return price;
  }

  function categoryFloor() {
    var p = location.pathname;
    if (/natural-silk/.test(p) || /wool-on-silk/.test(p)) return null;
    if (/khan/.test(p)) return FLOORS.khan;
    if (/\/wool(\.html)?$/.test(p)) return FLOORS.wool;
    if (/\/silk(\.html)?$/.test(p)) return FLOORS.silk;
    return null;
  }

  function areaOf(card) {
    var dd = card.querySelector('.piece-card__specs dd') || card.querySelector('dd');
    if (!dd) return 0;
    var nums = (dd.textContent || '').match(/\d+(?:\.\d+)?/g);
    if (!nums || nums.length < 2) return 0;
    var a = parseFloat(nums[0]), b = parseFloat(nums[1]);
    if (!(a > 0 && b > 0)) return 0;
    return (a <= 10 && b <= 10) ? a * b : (a * b) / 10000;
  }

  var STORE = 'okda_wheel';
  var SEEN = 'okda_wheel_seen';
  var SEG = 360 / SEGMENTS.length;

  var isEn = (document.documentElement.lang || '').toLowerCase().indexOf('en') === 0;
  var T = isEn ? {
    spin: 'SPIN', spinning: 'SPINNING…', again: 'SPIN AGAIN', yourCode: 'YOUR CODE',
    title: 'The OKDA wheel', intro: 'Every result is a discount on any rug on the site. Leave your number to get the code — it works once.',
    claimTitle: 'Your discount is ready', claimIntro: 'Leave your mobile number and we will issue the code now. It works once, on any rug.',
    phone: 'Mobile number', name: 'Name (optional)', send: 'Get my code',
    errPhone: 'Write a mobile number like 01012345678',
    codeTitle: 'Your code is ready', codeIntro: 'The prices on the site now show your discount. Send us the code on WhatsApp and we will confirm the piece.',
    expires: 'Valid until', wa: 'Send the code on WhatsApp', copy: 'Copy', copied: 'Copied',
    fine: 'The wheel discount is taken from the original price, then an extra 10% is taken off. One use only.',
    many: 'Too many tries. Try again later.', fail: 'Something went wrong. Try again.',
    bar: 'discount applied to prices', sendBar: 'Send the code',
    wheelLabel: 'wheel', firstTime: 'first-time', off: 'off'
  } : {
    spin: 'لف', spinning: 'بتلف…', again: 'لف تاني', yourCode: 'كودك جاهز',
    title: 'عجلة عُقدة', intro: 'كل النتايج خصومات على أي سجادة في الموقع. سيب رقمك، وهنجهزلك الكود — بيتستخدم مرة واحدة.',
    claimTitle: 'خصمك جاهز', claimIntro: 'سيب رقم موبايلك، وهنجهزلك الكود حالًا. بيتستخدم مرة واحدة على أي سجادة.',
    phone: 'رقم الموبايل', name: 'الاسم (اختياري)', send: 'استلم الكود',
    errPhone: 'رقم الموبايل بالشكل ده: 01012345678',
    codeTitle: 'الكود جاهز', codeIntro: 'أسعار الموقع بقت بالخصم بتاعك. ابعته لنا على واتساب، وهنأكدلك القطعة.',
    expires: 'صالح لحد', wa: 'ابعت الكود على واتساب', copy: 'نسخ', copied: 'اتنسخ',
    fine: 'خصم العجلة بيتحسب على السعر الأصلي، وبعده ١٠٪ «أول مرة». الكود بيتستخدم مرة واحدة.',
    many: 'محاولات كتيرة. جرّب بعد شوية.', fail: 'حصلت مشكلة. جرّب تاني.',
    bar: 'خصم مطبّق على الأسعار', sendBar: 'ابعت الكود',
    wheelLabel: 'عجلة', firstTime: 'أول مرة', off: 'خصم'
  };

  /* ---------- helpers ---------- */
  function read() {
    try {
      var raw = JSON.parse(localStorage.getItem(STORE) || 'null');
      if (!raw || !raw.percent) return null;
      return raw;
    } catch (e) { return null; }
  }
  function save(obj) { try { localStorage.setItem(STORE, JSON.stringify(obj)); } catch (e) {} }
  function vid() { try { return localStorage.getItem('okda_vid') || ''; } catch (e) { return ''; } }
  function totalPercent() {
    var s = read();
    if (!s) return 0;
    return Math.round((1 - (1 - Number(s.percent) / 100) * (1 - FIRST_TIME)) * 100);
  }
  function breakdown(s) {
    var total = totalPercent();
    return isEn
      ? ('Wheel ' + s.percent + '% + 10% first-time = ' + total + '% off the original price')
      : ('خصم ' + s.percent + '٪ من العجلة + 10٪ أول مرة = ' + total + '٪ من السعر الأصلي');
  }
  function num(text) {
    var m = String(text || '').replace(/[^\d.,]/g, '').match(/[\d.,]+/);
    if (!m) return 0;
    var v = parseFloat(m[0].replace(/,/g, ''));
    return isNaN(v) ? 0 : v;
  }
  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }
  function money(n) { return fmt(n) + (isEn ? ' EGP' : ' جنيه'); }

  /* ---------- the dial ---------- */
  function paint(dial) {
    var stops = [];
    for (var i = 0; i < SEGMENTS.length; i++) {
      var from = -SEG / 2 + i * SEG;
      stops.push(COLORS[i % COLORS.length] + ' ' + from + 'deg ' + (from + SEG) + 'deg');
    }
    dial.style.background = 'conic-gradient(from 0deg,' + stops.join(',') + ')';
    var html = '';
    for (var j = 0; j < SEGMENTS.length; j++) {
      html += '<span class="b-wheel__label" style="transform:rotate(' + (j * SEG) + 'deg)">'
        + '<b style="transform:rotate(' + (-j * SEG) + 'deg)">' + SEGMENTS[j] + '٪</b></span>';
    }
    dial.innerHTML = html;
  }

  var sectionDial = document.getElementById('wheelDial');
  var sectionBtn = document.getElementById('wheelSpin');
  if (sectionDial) paint(sectionDial);

  /* ---------- modal ---------- */
  var modal = document.createElement('div');
  modal.className = 'b-modal okda-wheel-modal';
  modal.innerHTML = ''
    + '<div class="b-modal__card" role="dialog" aria-modal="true" aria-label="' + T.title + '">'
    + '<button type="button" class="b-modal__x" aria-label="إغلاق" data-close>×</button>'
    + '<div data-step="spin">'
    + '<h3>' + T.title + '</h3><p>' + T.intro + '</p>'
    + '<div class="okda-mini"><div class="b-wheel__pointer"></div><div class="b-wheel__dial" data-mini aria-hidden="true"></div>'
    + '<button class="b-wheel__hub" type="button" data-spin>' + T.spin + '</button></div>'
    + '<p class="b-modal__fine">١٠٪ / ١٥٪ / ٢٠٪ / ٢٥٪ / ٣٠٪ / ٣٥٪ · ' + T.fine + '</p>'
    + '</div>'
    + '<div data-step="phone" hidden>'
    + '<h3>' + T.claimTitle + '</h3><p>' + T.claimIntro + '</p>'
    + '<form novalidate>'
    + '<label for="okdaWPhone">' + T.phone + '</label>'
    + '<input id="okdaWPhone" type="tel" inputmode="numeric" autocomplete="tel" placeholder="01xxxxxxxxx" maxlength="16">'
    + '<label for="okdaWName">' + T.name + '</label>'
    + '<input id="okdaWName" type="text" autocomplete="name" maxlength="60">'
    + '<div class="b-modal__err" data-err>' + T.errPhone + '</div>'
    + '<button class="b-btn" type="submit" data-send>' + T.send + '</button>'
    + '</form>'
    + '</div>'
    + '<div data-step="code" hidden>'
    + '<h3>' + T.codeTitle + '</h3><p>' + T.codeIntro + '</p>'
    + '<div class="b-code"><small>OKDA</small><strong data-code>—</strong><span data-pct></span><small data-exp></small></div>'
    + '<div class="b-modal__acts"><a class="primary" data-wa target="_blank" rel="noopener">' + T.wa + '</a>'
    + '<button type="button" data-copy>' + T.copy + '</button></div>'
    + '<p class="b-modal__fine">' + T.fine + '</p>'
    + '</div>'
    + '</div>';
  document.body.appendChild(modal);

  var miniDial = modal.querySelector('[data-mini]');
  paint(miniDial);
  var stepSpin = modal.querySelector('[data-step="spin"]');
  var stepPhone = modal.querySelector('[data-step="phone"]');
  var stepCode = modal.querySelector('[data-step="code"]');
  var phoneInput = modal.querySelector('#okdaWPhone');
  var nameInput = modal.querySelector('#okdaWName');
  var errBox = modal.querySelector('[data-err]');
  var sendBtn = modal.querySelector('[data-send]');
  var spinBtns = [modal.querySelector('[data-spin]')];
  if (sectionBtn) spinBtns.push(sectionBtn);

  function show(step) {
    stepSpin.hidden = step !== 'spin';
    stepPhone.hidden = step !== 'phone';
    stepCode.hidden = step !== 'code';
  }
  function open(step) {
    show(step || (read() && read().code ? 'code' : 'spin'));
    modal.classList.add('on');
    document.body.style.overflow = 'hidden';
    if (step === 'phone') setTimeout(function () { phoneInput.focus(); }, 80);
  }
  function close() {
    modal.classList.remove('on');
    document.body.style.overflow = '';
    if (!read()) { try { localStorage.setItem(SEEN, String(Date.now())); } catch (e) {} }
  }
  modal.querySelector('[data-close]').addEventListener('click', close);
  modal.addEventListener('click', function (e) { if (e.target === modal) close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });

  /* ---------- spin ---------- */
  var spinning = false;
  var nonce = null;
  var rotation = 0;

  function spin(dial, btn) {
    if (spinning) return;
    var saved = read();
    if (saved && saved.code) { open('code'); return; }
    spinning = true;
    spinBtns.forEach(function (b) { b.disabled = true; b.textContent = T.spinning; });

    fetch('/api/wheel/spin', { method: 'POST', headers: { 'content-type': 'text/plain;charset=UTF-8' }, body: JSON.stringify({ vid: vid() }) })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (!data || !data.ok) throw new Error(data && data.error === 'too_many' ? 'many' : 'fail');
        nonce = data.nonce;
        var pct = Number(data.percent);
        var picks = [];
        for (var k = 0; k < SEGMENTS.length; k++) if (SEGMENTS[k] === pct) picks.push(k);
        var idx = picks[Math.floor(Math.random() * picks.length)];
        var jitter = (Math.random() * 16) - 8;
        var target = 360 * 5 + ((360 - idx * SEG) % 360) + jitter;
        rotation += target;
        dial.style.transform = 'rotate(' + rotation + 'deg)';
        setTimeout(function () {
          spinning = false;
          spinBtns.forEach(function (b) { b.disabled = false; b.textContent = T.spin; });
          open('phone');
        }, 4700);
      })
      .catch(function (e) {
        spinning = false;
        spinBtns.forEach(function (b) { b.disabled = false; b.textContent = T.spin; });
        alert(e && e.message === 'many' ? T.many : T.fail);
      });
  }

  spinBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var dial = btn.hasAttribute('data-spin') ? miniDial : sectionDial;
      spin(dial, btn);
    });
  });

  /* ---------- claim ---------- */
  modal.querySelector('form').addEventListener('submit', function (e) {
    e.preventDefault();
    errBox.classList.remove('on');
    var phone = (phoneInput.value || '').replace(/[^\d+]/g, '');
    if (!/^(01[0-9]{9}|\+?201[0-9]{9}|1[0-9]{9})$/.test(phone)) {
      errBox.textContent = T.errPhone;
      errBox.classList.add('on');
      phoneInput.focus();
      return;
    }
    sendBtn.disabled = true;
    fetch('/api/wheel/claim', {
      method: 'POST',
      headers: { 'content-type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify({ nonce: nonce, phone: phone, name: nameInput.value || '', vid: vid() })
    })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        sendBtn.disabled = false;
        if (!data || !data.ok) {
          errBox.textContent = data && data.error === 'too_many' ? T.many : T.fail;
          errBox.classList.add('on');
          return;
        }
        save({ code: data.code, percent: data.percent, expires: data.expires, firstTime: FIRST_TIME, ts: Date.now() });
        renderCode();
        applyPrices();
        bar();
        open('code');
      })
      .catch(function () {
        sendBtn.disabled = false;
        errBox.textContent = T.fail;
        errBox.classList.add('on');
      });
  });

  function renderCode() {
    var s = read();
    if (!s || !s.code) return;
    modal.querySelector('[data-code]').textContent = s.code;
    modal.querySelector('[data-pct]').textContent = breakdown(s);
    modal.querySelector('[data-exp]').textContent = T.expires + ' ' + (s.expires || '');
    var msg = encodeURIComponent((isEn ? 'Hello OKDA, my discount code: ' : 'مرحبًا عُقدة، كود الخصم بتاعي: ') + s.code + ' (' + totalPercent() + '%)');
    modal.querySelector('[data-wa]').href = 'https://wa.me/201222663171?text=' + msg;
    if (sectionBtn) sectionBtn.innerHTML = T.yourCode;
  }
  modal.querySelector('[data-copy]').addEventListener('click', function () {
    var btn = this;
    var s = read();
    if (!s || !s.code) return;
    try {
      navigator.clipboard.writeText(s.code);
      btn.textContent = T.copied;
      setTimeout(function () { btn.textContent = T.copy; }, 1600);
    } catch (e) {}
  });

  /* ---------- prices ---------- */
  function applyPrices() {
    var s = read();
    if (!s) return;
    document.documentElement.classList.add('okda-has-offer');

    var floorPerM2 = categoryFloor();
    document.querySelectorAll('.piece-card__price').forEach(function (p) {
      var now = p.querySelector('.piece-card__now');
      if (!now || now.hasAttribute('data-okda')) return;
      var original = num(now.textContent);
      if (!original) return;
      var card = p.closest('.piece-card') || p.closest('article');
      var floorTotal = floorPerM2 && card ? floorPerM2 * areaOf(card) : 0;
      var price = finalPrice(original, floorTotal);
      var off = Math.round((1 - price / original) * 100);
      now.innerHTML = '<s class="okda-was">' + money(original) + '</s> ' + money(price)
        + ' <small>' + T.off + ' ' + off + '٪</small>';
      now.setAttribute('data-okda', '1');
    });


    document.querySelectorAll('a.b-col').forEach(function (card) {
      var b = card.querySelector('.b-col__price b');
      if (!b || b.hasAttribute('data-okda')) return;
      var original = num(b.textContent);
      if (!original) return;
      var price = finalPrice(original);
      b.innerHTML = fmt(price) + ' <s class="okda-was">' + fmt(original) + '</s>';
      b.setAttribute('data-okda', '1');
    });
  }

  /* ---------- offer bar ---------- */
  function bar() {
    var s = read();
    var total = totalPercent();
    if (!s || !s.code || !total) return;
    if (document.querySelector('.okda-offer-bar')) return;
    var el = document.createElement('div');
    el.className = 'okda-offer-bar';
    var msg = encodeURIComponent((isEn ? 'Hello OKDA, my discount code: ' : 'مرحبًا عُقدة، كود الخصم بتاعي: ') + s.code + ' (' + total + '%)');
    el.innerHTML = '<span>' + breakdown(s) + ' · <b dir="ltr">' + s.code + '</b> · ' + T.expires + ' ' + (s.expires || '') + '</span>'
      + '<a href="https://wa.me/201222663171?text=' + msg + '" target="_blank" rel="noopener">' + T.sendBar + '</a>';
    document.body.insertBefore(el, document.body.firstChild);
  }

  /* ---------- styles for the injected bits ---------- */
  var css = ''
    + '.okda-wheel-modal{position:fixed;inset:0;z-index:1600;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(12,10,9,.72)}'
    + '.okda-wheel-modal.on{display:flex}'
    + '.okda-wheel-modal .b-modal__card{position:relative;width:100%;max-width:470px;background:#101722;color:#eae8e1;padding:26px;border-radius:4px;max-height:92vh;overflow:auto;font-family:"IBM Plex Sans Arabic",Cairo,sans-serif}'
    + '.okda-wheel-modal h3{font-family:Cairo,serif;font-size:24px;color:#f4f0e8;margin:0 0 6px}'
    + '.okda-wheel-modal p{font-size:13px;line-height:1.9;color:#aab1b8;margin:0 0 12px}'
    + '.okda-wheel-modal .b-modal__x{position:absolute;top:8px;inset-inline-end:12px;background:none;border:0;font-size:22px;color:#aab1b8;cursor:pointer}'
    + '.okda-wheel-modal label{display:block;font-size:11.5px;color:#aab1b8;margin:12px 0 5px}'
    + '.okda-wheel-modal input{width:100%;padding:12px 13px;border:1px solid rgba(234,232,225,.18);background:#1a2430;color:#eae8e1;font:15px "IBM Plex Sans Arabic",Cairo,sans-serif}'
    + '.okda-wheel-modal .b-btn{width:100%;justify-content:center;margin-top:16px;background:#c9aa70;color:#101722;border:0;padding:14px;font:600 13.5px "IBM Plex Sans Arabic",Cairo,sans-serif;cursor:pointer}'
    + '.okda-wheel-modal .b-modal__err{display:none;margin-top:10px;font-size:12px;color:#e0c28c}'
    + '.okda-wheel-modal .b-modal__err.on{display:block}'
    + '.okda-wheel-modal .b-code{display:flex;flex-direction:column;align-items:center;gap:6px;margin:16px 0;padding:18px;border:1px dashed rgba(34,29,24,.3);background:#fffdf8}'
    + '.okda-wheel-modal .b-code small{font-size:11px;letter-spacing:1.6px;color:#aab1b8}'
    + '.okda-wheel-modal .b-code strong{font:700 26px/1 ui-monospace,Menlo,monospace;letter-spacing:2px;color:#f4f0e8;direction:ltr}'
    + '.okda-wheel-modal .b-code span{font-size:12px;color:#c9aa70;font-weight:600}'
    + '.okda-wheel-modal .b-modal__acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}'
    + '.okda-wheel-modal .b-modal__acts a,.okda-wheel-modal .b-modal__acts button{flex:1;min-width:130px;text-align:center;padding:12px;font:600 12.5px "IBM Plex Sans Arabic",Cairo,sans-serif;border:1px solid rgba(234,232,225,.18);background:none;color:#eae8e1;cursor:pointer;text-decoration:none}'
    + '.okda-wheel-modal .b-modal__acts a.primary{background:#c9aa70;color:#101722;border-color:#c9aa70}'
    + '.okda-wheel-modal .b-modal__fine{margin-top:10px;font-size:11px;line-height:1.8;color:#aab1b8}'
    + '.okda-wheel-modal .b-wheel__dial{width:230px;height:230px;position:relative;border-radius:50%;border:5px solid #241f19;transition:transform 4.6s cubic-bezier(.14,.72,.12,1)}'
    + '.okda-wheel-modal .b-wheel__dial::after{content:"";position:absolute;inset:34%;border-radius:50%;background:radial-gradient(circle at 35% 30%,#2b241d,#0b1119 70%);border:1px solid rgba(191,156,100,.5)}'
    + '.okda-wheel-modal .b-wheel__pointer{position:absolute;top:-6px;left:50%;transform:translateX(-50%);z-index:3;width:0;height:0;border-inline:9px solid transparent;border-top:16px solid #c9aa70}'
    + '.okda-wheel-modal .b-wheel__hub{position:absolute;z-index:2;top:50%;left:50%;transform:translate(-50%,-50%);width:64px;height:64px;border-radius:50%;background:#101722;color:#f4f0e8;display:grid;place-items:center;font:700 10.5px/1.2 "IBM Plex Sans Arabic",Cairo,sans-serif;border:1px solid rgba(191,156,100,.7);cursor:pointer}'
    + '.okda-wheel-modal .b-wheel__label{position:absolute;inset:0;pointer-events:none}'
    + '.okda-wheel-modal .b-wheel__label b{position:absolute;top:12px;left:50%;width:30px;margin-left:-15px;text-align:center;font:700 11px/1 "IBM Plex Sans Arabic",Cairo,sans-serif;color:#fff8ea;text-shadow:0 1px 3px rgba(0,0,0,.55)}'
    + '.okda-offer-bar{position:relative;z-index:1200;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:center;background:#0b1119;color:#f1e9da;font:600 12px/1.5 "IBM Plex Sans Arabic",Cairo,sans-serif;padding:9px 14px;text-align:center}'
    + '.okda-offer-bar b{color:#c9aa70;font-family:ui-monospace,Menlo,monospace;letter-spacing:1px}'
    + '.okda-offer-bar a{color:#0b1119;background:#c9aa70;padding:5px 11px;border-radius:999px;font-size:11px}'
    + '.okda-was{color:#8a7f70;font-size:11px;text-decoration:line-through;margin-inline-start:6px}'
    + 's.okda-was{display:inline-block;font-size:12px;margin:0 6px 0 0}'
    + '.okda-mini{position:relative;display:grid;place-items:center;margin:6px auto 2px;width:230px;height:230px}'
    + '.okda-mini .b-wheel__dial{width:230px;height:230px}'
    + '.okda-mini .b-wheel__hub{width:64px;height:64px;font-size:10.5px}'
    + '.okda-mini .b-wheel__label b{font-size:11px;top:12px}'
    + '.okda-wheel-modal .b-modal__card{max-width:470px}';
  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  /* ---------- first paint ---------- */
  if (read() && read().code) { renderCode(); applyPrices(); bar(); }

  if (ENTRY.on && !(read() && read().code)) {
    var seen = 0;
    try { seen = Number(localStorage.getItem(SEEN) || 0); } catch (e) {}
    var fresh = !seen || (Date.now() - seen) > ENTRY.cooldownDays * 86400000;
    if (fresh) setTimeout(function () { if (!modal.classList.contains('on')) open('spin'); }, ENTRY.delayMs);
  }
})();
