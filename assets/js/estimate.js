/* Estimate form: one room, or a whole home room by room. Shows price ranges once the owner
   has entered rates in admin. Until then it hands the answers over to WhatsApp. */
(function () {
  'use strict';
  var M = window.MANA, $ = function (s) { return document.querySelector(s); };
  var form = $('#estimate-form'), size = $('#s-size'), out = $('#s-result');
  var rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  var last = null;
  // The service the enquiry form should start with, for each room
  var SERVICE = { 'Kitchen': 'Modular Kitchen', 'Bedroom': 'Wardrobes', 'Kids room': 'Wardrobes', 'Living room': 'TV Unit', 'Dining room': 'Crockery Unit' };
  // Typical rooms and sizes (sq ft) of a Hyderabad flat; the visitor changes them
  var SIZES = { living: 240, kitchen: 110, bed1: 160, bed2: 140, kids: 130, dining: 120, pooja: 25 };
  var PRESET = {
    1: { living: 180, kitchen: 70, bed1: 130 },
    2: { living: 200, kitchen: 90, bed1: 150, bed2: 130, dining: 100 },
    3: { living: 240, kitchen: 110, bed1: 160, bed2: 140, kids: 130, dining: 120, pooja: 25 }
  };
  var rows = Array.prototype.slice.call(document.querySelectorAll('.h-row'));
  function mode() { return form.elements.mode ? form.elements.mode.value : 'room'; }
  function grade() { return form.elements.grade.value; }
  function range(lo, hi) { return rupees.format(lo) + ' – ' + rupees.format(hi); }
  function num(v) { return Number(String(v).replace(/,/g, '').trim()); }

  function check() {
    var n = num(size.value);
    return M.fail(size, 'e-size', n >= 10 && n <= 20000 ? '' : M.msg('e_size')) ? n : 0;
  }
  size.addEventListener('input', function () { if ($('#e-size').textContent) check(); });

  function preset(n) {
    var p = PRESET[n] || PRESET[2];
    rows.forEach(function (r) {
      var k = r.dataset.key;
      r.querySelector('input[type=checkbox]').checked = !!p[k];
      r.querySelector('.h-size').value = p[k] || SIZES[k];
    });
  }
  function showMode() {
    var home = mode() === 'home';
    $('#es-one').hidden = home; $('#es-home').hidden = !home;
  }
  if (form.elements.mode) {
    Array.prototype.forEach.call(form.elements.mode, function (r) { r.addEventListener('change', showMode); });
    Array.prototype.forEach.call(form.elements.bhk, function (r) { r.addEventListener('change', function () { preset(r.value); }); });
    preset(2);
    if (new URLSearchParams(location.search).get('mode') === 'home') { form.elements.mode.value = 'home'; showMode(); }
  }

  function buttons(visitService, about, waText) {
    var visit = '../?' + new URLSearchParams({ service: visitService, est: about.slice(0, 160) }) + '#enquiry';
    return M.h('div', { class: 'result-btns' },
      M.h('a', { class: 'btn btn-berry', href: visit }, M.msg('x_book')),
      M.h('a', { class: 'btn', href: M.link(waText), target: '_blank', rel: 'noopener' }, M.svg('i-wa'), 'WhatsApp'));
  }
  function demoNote() { return M.msg('x_demo_rates') ? M.h('p', { class: 'small demo-rates' }, M.msg('x_demo_rates')) : null; }

  function draw() {
    if (!last) return;
    if (last.kind === 'home') return drawHome();
    var r = range(last.low, last.high), about = last.room + ', ' + last.size + ' sq ft, ' + last.grade + ': ' + r;
    out.replaceChildren(M.h('div', { class: 'result on-plum' },
      M.h('p', {}, M.msg('x_about')),
      M.h('p', { class: 'big' }, r),
      last.items && last.items.length ? M.h('div', { class: 'covers' }, M.h('p', {}, M.msg('x_includes')), M.h('ul', {}, last.items.map(function (i) { return M.h('li', {}, i); }))) : null,
      demoNote(),
      buttons(SERVICE[last.room] || 'Help me decide', about, last.text + '\nEstimate shown: ' + rupees.format(last.low) + ' to ' + rupees.format(last.high))));
  }
  function label(row) { return row.querySelector('.h-pick span').textContent.trim(); }
  function drawHome() {
    var lo = 0, hi = 0, lines = [];
    var dl = M.h('dl', {}, last.parts.map(function (p) {
      if (p.r) { lo += p.r.low; hi += p.r.high; }
      lines.push(label(p.row) + ' (' + p.size + ' sq ft): ' + (p.r ? range(p.r.low, p.r.high) : M.msg('x_no_rate')));
      return M.h('div', {}, M.h('dt', {}, label(p.row) + ' · ' + p.size + ' sq ft'), M.h('dd', {}, p.r ? range(p.r.low, p.r.high) : M.msg('x_no_rate')));
    }));
    var total = range(lo, hi), about = last.bhk + ' BHK, ' + last.grade + ': ' + total;
    out.replaceChildren(M.h('div', { class: 'result on-plum' },
      M.h('p', {}, M.msg('x_total') + ' · ' + last.bhk + ' BHK · ' + last.grade),
      M.h('p', { class: 'big' }, total), dl, demoNote(),
      buttons('Help me decide', about, last.text + '\n' + lines.join('\n') + '\nTotal shown: ' + total)));
  }

  // An old result goes as soon as an answer changes (while typing, so the button never moves under a finger)
  form.addEventListener('input', function () { if (last || out.firstChild) { last = null; out.replaceChildren(); } });

  function oneRoom() {
    var n = check();
    if (!n) return size.focus();
    var room = $('#s-room').value, g = grade();
    var text = [M.msg('m_estimate'), '', 'Room: ' + room, 'Size: ' + n + ' sq ft', 'Grade: ' + g].join('\n');
    if (!M.ready) { window.open(M.link(text), '_blank', 'noopener'); return; }
    M.call('GET', 'rpc/get_estimate?p_room=' + encodeURIComponent(room) + '&p_size=' + n + '&p_grade=' + g).then(function (r) {
      if (!r) throw new Error('no rates yet');
      last = { kind: 'room', low: r.low, high: r.high, text: text, room: room, size: n, grade: g, items: null };
      draw();
      M.call('GET', 'rpc/estimate_items?p_room=' + encodeURIComponent(room)).then(function (items) {
        if (last && last.room === room && Array.isArray(items)) { last.items = items.slice(0, 12); draw(); }
      }, function () {});
    }).catch(function () { ask(text); });
  }
  function wholeHome() {
    var picked = rows.filter(function (r) { return r.querySelector('input[type=checkbox]').checked; }), bad = false;
    var parts = picked.map(function (r) {
      var s = r.querySelector('.h-size'), n = num(s.value), okSize = n >= 10 && n <= 20000;
      s.setAttribute('aria-invalid', okSize ? 'false' : 'true'); if (!okSize) bad = true;
      return { row: r, room: r.dataset.room, size: n };
    });
    if (!parts.length || bad) { $('#e-home').textContent = M.msg('x_e_home'); var f = $('#es-home [aria-invalid=true]') || $('#es-home input[type=checkbox]'); if (f) f.focus(); return; }
    $('#e-home').textContent = '';
    var g = grade(), bhk = form.elements.bhk.value;
    var text = [M.msg('m_estimate'), '', 'Home: ' + bhk + ' BHK', 'Grade: ' + g].concat(parts.map(function (p) { return label(p.row) + ': ' + p.size + ' sq ft'; })).join('\n');
    if (!M.ready) { window.open(M.link(text), '_blank', 'noopener'); return; }
    Promise.all(parts.map(function (p) {
      return M.call('GET', 'rpc/get_estimate?p_room=' + encodeURIComponent(p.room) + '&p_size=' + p.size + '&p_grade=' + g).then(function (r) { p.r = r || null; }, function () { p.r = null; });
    })).then(function () {
      if (!parts.some(function (p) { return p.r; })) return ask(text);
      last = { kind: 'home', parts: parts, bhk: bhk, grade: g, text: text };
      draw();
    });
  }
  function ask(text) {
    out.replaceChildren(M.h('a', { class: 'btn', href: M.link(text), target: '_blank', rel: 'noopener' }, M.svg('i-wa'), M.h('span', {}, M.msg('x_ask'))));
    out.firstChild.focus();
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (mode() === 'home') wholeHome(); else oneRoom();
  });
  M.onLang(draw);
})();
