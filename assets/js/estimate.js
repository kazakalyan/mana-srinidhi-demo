/* Estimate form. Shows a price range once the owner has entered rates in admin.
   Until then it hands the answers over to WhatsApp. */
(function () {
  'use strict';
  var M = window.MANA, form = document.getElementById('estimate-form'), size = document.getElementById('s-size'), out = document.getElementById('s-result');
  var rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  var last = null;
  function check() {
    var n = Number(size.value.replace(/,/g, '').trim());
    return M.fail(size, 'e-size', n >= 10 && n <= 20000 ? '' : M.msg('e_size')) ? n : 0;
  }
  size.addEventListener('input', function () { if (document.getElementById('e-size').textContent) check(); });
  // The service the enquiry form should start with, for each room
  var SERVICE = { 'Kitchen': 'Modular Kitchen', 'Bedroom': 'Wardrobes', 'Kids room': 'Wardrobes', 'Living room': 'TV Unit', 'Dining room': 'Crockery Unit' };
  function draw() {
    if (!last) return;
    var range = rupees.format(last.low) + ' – ' + rupees.format(last.high), about = last.room + ', ' + last.size + ' sq ft, ' + last.grade + ': ' + range;
    var visit = '../?' + new URLSearchParams({ service: SERVICE[last.room] || 'Help me decide', est: about.slice(0, 160) }) + '#enquiry';
    out.replaceChildren(M.h('div', { class: 'result on-plum' },
      M.h('p', {}, M.msg('x_about')),
      M.h('p', { class: 'big' }, range),
      last.items && last.items.length ? M.h('div', { class: 'covers' }, M.h('p', {}, M.msg('x_includes')), M.h('ul', {}, last.items.map(function (i) { return M.h('li', {}, i); }))) : null,
      M.msg('x_demo_rates') ? M.h('p', { class: 'small demo-rates' }, M.msg('x_demo_rates')) : null,
      M.h('div', { class: 'result-btns' },
        M.h('a', { class: 'btn btn-berry', href: visit }, M.msg('x_book')),
        M.h('a', { class: 'btn', href: M.link(last.text + '\nEstimate shown: ' + rupees.format(last.low) + ' to ' + rupees.format(last.high)), target: '_blank', rel: 'noopener' }, M.svg('i-wa'), 'WhatsApp'))));
  }
  form.addEventListener('change', function () { last = null; out.replaceChildren(); });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var n = check();
    if (!n) return size.focus();
    var room = document.getElementById('s-room').value, grade = form.elements.grade.value;
    var text = [M.msg('m_estimate'), '', 'Room: ' + room, 'Size: ' + n + ' sq ft', 'Grade: ' + grade].join('\n');
    if (!M.ready) { window.open(M.link(text), '_blank', 'noopener'); return; }
    M.call('GET', 'rpc/get_estimate?p_room=' + encodeURIComponent(room) + '&p_size=' + n + '&p_grade=' + grade).then(function (r) {
      if (!r) throw new Error('no rates yet');
      last = { low: r.low, high: r.high, text: text, room: room, size: n, grade: grade, items: null };
      draw();
      M.call('GET', 'rpc/estimate_items?p_room=' + encodeURIComponent(room)).then(function (items) {
        if (last && last.room === room && Array.isArray(items)) { last.items = items.slice(0, 12); draw(); }
      }, function () {});
    }).catch(function () {
      out.replaceChildren(M.h('a', { class: 'btn', href: M.link(text), target: '_blank', rel: 'noopener' }, M.svg('i-wa'), M.h('span', {}, M.msg('x_ask'))));
      out.firstChild.focus();
    });
  });
  M.onLang(draw);
})();
