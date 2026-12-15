/* Track my home: with the reference and the last 4 digits of the phone (or the email),
   the customer sees the stage of the work, the owner's photos and news, and the payments. */
(function () {
  'use strict';
  var M = window.MANA, $ = function (s) { return document.querySelector(s); };
  var form = $('#track-form'), ref = $('#t-ref'), check = $('#t-check'), out = $('#t-out');
  var STAGES = ['Design approved', 'Materials ordered', 'Making', 'Fitting at home', 'Finishing', 'Handed over'];
  var rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  var got = null;
  function day(d) { return new Date(d.length === 10 ? d + 'T00:00:00+05:30' : d).toLocaleDateString(M.lang() === 'te' ? 'te-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }); }
  function cleanRef(v) { v = String(v || '').toUpperCase().replace(/\s/g, ''); if (/^MS[2-9A-HJ-NP-Z]{6}$/.test(v)) v = 'MS-' + v.slice(2); return v; }
  var q = new URLSearchParams(location.search).get('ref'); if (q) ref.value = cleanRef(q).slice(0, 9);

  function waitText(stage) {
    if (stage === 'New' || stage === 'Contacted' || stage === 'Qualified') return M.msg('x_tr_e_new');
    if (/^Appointment/.test(stage)) return M.msg('x_tr_e_visit');
    if (stage === 'Measured' || stage === 'Quote sent' || stage === 'Negotiating') return M.msg('x_tr_e_quote');
    if (stage === 'Won') return M.msg('x_tr_e_won');
    if (stage === 'Lost') return M.msg('x_tr_e_lost');
    return M.msg('x_tr_e_new');
  }
  function ask() {
    return M.h('a', { class: 'btn', href: M.link('Hello, my reference is ' + (got ? got.ref : ref.value) + '. How is the work on my home going?'), target: '_blank', rel: 'noopener' }, M.svg('i-wa'), M.h('span', {}, M.msg('x_tr_ask')));
  }
  function stages(o) {
    var at = STAGES.indexOf(o.stage);
    return M.h('ol', { class: 'track-steps' }, STAGES.map(function (s, i) {
      var state = i < at || o.stage === 'Handed over' ? 'done' : i === at ? 'now' : 'next';
      return M.h('li', { class: state, 'aria-current': state === 'now' ? 'step' : null }, M.h('span', { class: 'dot', 'aria-hidden': 'true' }, state === 'done' ? '✓' : String(i + 1)),
        M.h('span', {}, M.msg('x_st_' + i)), state === 'now' ? M.h('b', { class: 'now-tag' }, M.msg('x_tr_now')) : null);
    }));
  }
  function payments(o) {
    if (!o.payments.length) return null;
    var paid = o.payments.reduce(function (s, p) { return s + (p.paid_on ? Number(p.amount) : 0); }, 0);
    return M.h('section', { class: 'card track-pay' }, M.h('h2', {}, M.msg('x_tr_pay')),
      M.h('dl', {}, o.payments.map(function (p) {
        return M.h('div', { class: p.paid_on ? 'paid' : 'due' }, M.h('dt', {}, p.label, M.h('small', {}, p.paid_on ? M.msg('x_tr_paid', day(p.paid_on)) : p.due_on ? M.msg('x_tr_due', day(p.due_on)) : M.msg('x_tr_due0'))),
          M.h('dd', {}, rupees.format(p.amount)));
      }), M.h('div', { class: 'sum' }, M.h('dt', {}, M.msg('x_tr_total')), M.h('dd', {}, rupees.format(o.value))),
        M.h('div', { class: 'sum' }, M.h('dt', {}, M.msg('x_tr_left')), M.h('dd', {}, rupees.format(Math.max(0, o.value - paid))))));
  }
  function news(o) {
    return M.h('section', { class: 'card track-news' }, M.h('h2', {}, M.msg('x_tr_news')),
      o.updates.length ? M.h('ol', {}, o.updates.map(function (u) {
        var text = (M.lang() === 'te' && u.te) || u.en;
        return M.h('li', {}, M.h('p', { class: 'meta' }, day(u.at)), M.h('p', {}, text),
          u.photo ? M.h('a', { href: M.photo(u.photo), target: '_blank', rel: 'noopener' },
            M.h('img', { src: M.photo(u.photo, true), alt: text, width: 640, height: u.width && u.height ? Math.round(u.height * 640 / u.width) : 480, loading: 'lazy' })) : null);
      })) : M.h('p', {}, M.msg('x_tr_nonews')));
  }
  function draw() {
    if (!got) return;
    var o = got.order;
    out.replaceChildren(M.h('section', { class: 'card track-head' },
      M.h('h2', {}, M.msg('x_tr_hello', got.name)), M.h('p', { class: 'meta' }, got.ref + (got.service ? ' · ' + got.service : '')),
      o ? M.h('p', {}, M.msg('x_tr_since', day(o.since))) : M.h('p', { class: 'wait' }, waitText(got.enquiry_stage)),
      o ? stages(o) : null, ask()),
      o ? news(o) : null, o ? payments(o) : null);
    out.querySelector('h2').setAttribute('tabindex', '-1');
  }
  function say(text) { $('#e-track').textContent = text; }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var r = cleanRef(ref.value), c = check.value.trim();
    ref.value = r; say(''); got = null; out.replaceChildren();
    if (!/^MS-[2-9A-HJ-NP-Z]{6}$/.test(r) || !(/^\d{4}$/.test(c) || /@/.test(c))) { say(M.msg('x_tr_fill')); (/^MS-/.test(r) && r.length === 9 ? check : ref).focus(); return; }
    if (!M.ready) { say(M.msg('x_tr_off')); return; }
    var btn = form.querySelector('[type=submit]'); btn.disabled = true;
    M.call('POST', 'rpc/track_order', { p_ref: r, p_check: c }).then(function (res) {
      if (!res) { say(M.msg('x_tr_none')); return; }
      got = res; draw(); out.querySelector('h2').focus();
    }, function (err) {
      say(/Too many/.test(err.detail || '') ? M.msg('x_tr_many') : M.msg('x_tr_none'));
    }).then(function () { btn.disabled = false; });
  });
  M.onLang(draw);
})();
