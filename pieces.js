/* Sorting and price filtering for the piece grids. Both act on the price the
   visitor actually sees (the offer price in .piece-card__now) and run without
   a page reload. */
(function () {
  'use strict';

  function priceOf(card) {
    var el = card.querySelector('.piece-card__now');
    if (!el) return null;
    /* The offer price is the leading number; the <small> under it holds the
       discount percentage, which must not be read as part of the price. */
    var copy = el.cloneNode(true);
    var small = copy.querySelector('small');
    if (small) copy.removeChild(small);
    var m = (copy.textContent || '').match(/[\d][\d,]*/);
    return m ? parseInt(m[0].replace(/,/g, ''), 10) : null;
  }

  function cardsOf(grid) {
    return [].slice.call(grid.children).filter(function (n) {
      return n.classList && n.classList.contains('piece-card');
    });
  }

  function sortGrid(grid, dir) {
    var cards = cardsOf(grid);
    if (!cards.length) return;
    var rows = cards.map(function (c, i) { return { c: c, i: i, p: priceOf(c) }; });
    if (dir === 'asc') {
      rows.sort(function (a, b) { return (a.p === null ? Infinity : a.p) - (b.p === null ? Infinity : b.p) || a.i - b.i; });
    } else if (dir === 'desc') {
      rows.sort(function (a, b) { return (b.p === null ? -Infinity : b.p) - (a.p === null ? -Infinity : a.p) || a.i - b.i; });
    } else {
      rows.sort(function (a, b) { return a.i - b.i; });
    }
    rows.forEach(function (r) { grid.appendChild(r.c); });
  }

  function filterGrid(grid, from, to, countEl, total) {
    var cards = cardsOf(grid);
    var shown = 0;
    cards.forEach(function (c) {
      var p = priceOf(c);
      var ok = true;
      if (from !== null && (p === null || p < from)) ok = false;
      if (to !== null && (p === null || p > to)) ok = false;
      if (ok) { c.removeAttribute('hidden'); shown++; } else { c.setAttribute('hidden', ''); }
    });
    if (countEl) {
      if (from === null && to === null) countEl.textContent = '';
      else countEl.textContent = (countEl.getAttribute('data-shown') || 'ظاهر ') + shown + ' / ' + total;
    }
  }

  var bars = [].slice.call(document.querySelectorAll('.pieces__sort'));
  bars.forEach(function (bar) {
    var scope = bar.parentNode || document;
    var grid = scope.querySelector('.pieces__grid') || document.querySelector('.pieces__grid');
    if (!grid) return;
    var total = cardsOf(grid).length;
    var countEl = bar.querySelector('.pieces__count');
    var fromEl = bar.querySelector('.pieces__from');
    var toEl = bar.querySelector('.pieces__to');
    var btns = [].slice.call(bar.querySelectorAll('.pieces__sort-btn'));
    var currentSort = 'default';

    function num(el) {
      var v = el && el.value !== '' ? parseInt(String(el.value).replace(/[^\d]/g, ''), 10) : NaN;
      return isFinite(v) ? v : null;
    }
    function apply() {
      var from = num(fromEl);
      var to = num(toEl);
      if (from !== null && to !== null && from > to) { var t = from; from = to; to = t; }
      filterGrid(grid, from, to, countEl, total);
    }

    bar.addEventListener('click', function (e) {
      var target = e.target;
      if (!target || !target.closest) return;
      var btn = target.closest('.pieces__sort-btn');
      if (btn) {
        btns.forEach(function (b) { b.classList.toggle('is-on', b === btn); });
        currentSort = btn.getAttribute('data-sort');
        sortGrid(grid, currentSort);
        return;
      }
      if (target.closest('.pieces__clear-btn')) {
        if (fromEl) fromEl.value = '';
        if (toEl) toEl.value = '';
        apply();
        btns.forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-sort') === currentSort); });
      }
    });

    var timer = null;
    [fromEl, toEl].forEach(function (el) {
      if (!el) return;
      el.addEventListener('input', function () {
        if (timer) clearTimeout(timer);
        timer = setTimeout(apply, 220);
      });
      el.addEventListener('change', apply);
    });
  });
})();
