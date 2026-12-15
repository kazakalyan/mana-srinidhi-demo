/* Track my home: with the reference and the last 4 digits of the phone (or the email),
   the customer sees the stage of the work, the owner's photos and news, and the payments.
   Before the work starts they see their quotation and can accept it here. They can pay by UPI and print a receipt for each payment.
   After handover: warranty card and service requests. Every customer gets a "Refer a friend" link. */
(function () {
  'use strict';
  var M = window.MANA, $ = function (s) { return document.querySelector(s); };
  var form = $('#track-form'), ref = $('#t-ref'), check = $('#t-check'), out = $('#t-out');
  var STAGES = ['Design approved', 'Materials ordered', 'Making', 'Fitting at home', 'Finishing', 'Handed over'];
  var rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  var got = null, lastCheck = '', done = '';
  var BY = ['UPI', 'Cash', 'Bank transfer', 'Cheque', 'Card'];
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
        var by = BY.indexOf(p.paid_by);
        // A stage paid in parts: each part is its own paid line; the stage shows what came in so far and the balance
        var inParts = o.payments.reduce(function (s, x) { return s + (x.part_of === p.id ? Number(x.amount) : 0); }, 0);
        var sofar = inParts && !p.paid_on ? M.msg('x_tr_ppaid', rupees.format(inParts)).split('{y}').join(rupees.format(inParts + Number(p.amount))) + ' · ' : '';
        return M.h('div', { class: p.paid_on ? 'paid' : 'due' }, M.h('dt', {}, p.label, M.h('small', {}, (p.part_of ? M.msg('x_tr_part') + ' · ' : '') + sofar +
            (p.paid_on ? M.msg('x_tr_paid', day(p.paid_on)) + (by >= 0 ? ' ' + M.msg('x_pb_' + by) : '') : p.due_on ? M.msg('x_tr_due', day(p.due_on)) : M.msg('x_tr_due0'))),
            p.paid_on ? M.h('button', { type: 'button', class: 'linkish', onclick: function () { receipt(o, p); } }, M.msg('x_tr_receipt')) : null),
          M.h('dd', {}, rupees.format(p.amount)));
      }), M.h('div', { class: 'sum' }, M.h('dt', {}, M.msg('x_tr_total')), M.h('dd', {}, rupees.format(o.value))),
        M.h('div', { class: 'sum' }, M.h('dt', {}, M.msg('x_tr_left')), M.h('dd', {}, rupees.format(Math.max(0, o.value - paid))))), upi(o));
  }
  // Pay the next payment by UPI: opens Google Pay, PhonePe, Paytm or a bank app with the amount filled in.
  // The owner marks it as paid once the money has arrived; nothing here records a payment.
  function upi(o) {
    var next = o.payments.filter(function (p) { return !p.paid_on; })[0];
    if (!o.upi || !next) return null;
    var amt = Number(next.amount), big = amt > 100000, said = M.h('span', { class: 'small', role: 'status' });
    var link = 'upi://pay?' + ['pa=' + encodeURIComponent(o.upi), 'pn=' + encodeURIComponent('MANA SRINIDHI INFRA INTERIORS'), big ? null : 'am=' + amt.toFixed(2), 'cu=INR',
      'tn=' + encodeURIComponent((got.ref + ' ' + next.label).slice(0, 40))].filter(Boolean).join('&');
    return M.h('div', { class: 'track-upi' },
      M.h('a', { class: 'btn btn-berry', href: link }, M.msg('x_tr_upi', rupees.format(amt))),
      M.h('p', { class: 'small' }, M.msg(big ? 'x_tr_upi_big' : 'x_tr_upi_p')),
      /@example$/.test(o.upi) && M.msg('x_upi_sample') ? M.h('p', { class: 'small sample-link' }, M.msg('x_upi_sample')) : null,
      M.h('p', { class: 'upi-id' }, M.msg('x_tr_upi_id', o.upi), ' ', M.h('button', { type: 'button', class: 'linkish', onclick: function () {
        (navigator.clipboard ? navigator.clipboard.writeText(o.upi) : Promise.reject()).then(function () { said.textContent = M.msg('x_tr_upi_copied'); }, function () { said.textContent = ''; });
      } }, M.msg('x_tr_upi_copy')), ' ', said),
      M.h('a', { class: 'btn', href: M.link(M.msg('m_paid', rupees.format(amt) + ' · ' + got.ref + ' · ' + next.label)), target: '_blank', rel: 'noopener' }, M.svg('i-wa'), M.h('span', {}, M.msg('x_tr_upi_told'))),
      M.h('p', { class: 'small' }, M.msg('x_tr_upi_wait')));
  }
  // Amount in words, Indian style: "Rupees one lakh twenty thousand only"
  function words(x) {
    var a = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'],
      t = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
    function two(n) { return n < 20 ? a[n] : t[Math.floor(n / 10)] + (n % 10 ? '-' + a[n % 10] : ''); }
    function three(n) { return n >= 100 ? a[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + two(n % 100) : '') : two(n); }
    var r = Math.floor(x), p = Math.round((x - r) * 100), out = [];
    if (r >= 1e7) out.push(three(Math.floor(r / 1e7)) + ' crore');
    if (Math.floor(r / 1e5) % 100) out.push(two(Math.floor(r / 1e5) % 100) + ' lakh');
    if (Math.floor(r / 1000) % 100) out.push(two(Math.floor(r / 1000) % 100) + ' thousand');
    if (r % 1000) out.push(three(r % 1000));
    return 'Rupees ' + (out.join(' ') || 'zero') + (p ? ' and ' + two(p) + ' paise' : '') + ' only';
  }
  // A printed receipt (or PDF) for one payment. In English, like the quotation.
  function receipt(o, p) {
    var paid = o.payments.reduce(function (s, x) { return s + (x.paid_on ? Number(x.amount) : 0); }, 0), money = function (v) { return rupees.format(v); };
    var en = function (d) { return new Date(d.length === 10 ? d + 'T00:00:00+05:30' : d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }); };
    var r = document.getElementById('receipt') || document.body.appendChild(M.h('div', { id: 'receipt' }));
    r.replaceChildren(M.h('div', { class: 'rc-head' }, M.h('div', {}, M.h('img', { src: '../assets/img/logo-full.webp', alt: 'MANA SRINIDHI INFRA INTERIORS', width: 220, height: 77 }),
        M.h('p', {}, 'MANA SRINIDHI INFRA INTERIORS, Hyderabad')), M.h('div', {}, M.h('h1', {}, 'Payment receipt'), M.h('p', {}, 'No. R-' + String(p.id).padStart(5, '0'), M.h('br'), en(p.paid_on)))),
      M.h('p', {}, 'Received from ', M.h('strong', {}, o.full_name || got.name), ', reference ' + got.ref + (got.service ? ', ' + got.service : '') + '.'),
      M.h('p', { class: 'rc-amount' }, money(p.amount)), M.h('p', {}, words(Number(p.amount))),
      M.h('table', {}, M.h('tbody', {}, [['For', p.label + (p.part_of ? ' (part payment)' : '')], ['Paid by', (p.paid_by || 'Not recorded') + (p.paid_ref ? ', transaction ID ' + p.paid_ref : '')], ['Order value', money(o.value)],
        ['Paid so far', money(paid)], ['Still to pay', money(Math.max(0, o.value - paid))]].map(function (x) { return M.h('tr', {}, M.h('th', {}, x[0]), M.h('td', {}, x[1])); }))),
      M.h('p', { class: 'small' }, 'This is a receipt for a payment received. It is not a tax invoice.'));
    document.documentElement.classList.add('printing');
    var old = document.title; document.title = 'Receipt R-' + String(p.id).padStart(5, '0') + ' ' + got.ref;
    window.print(); document.title = old;
    setTimeout(function () { document.documentElement.classList.remove('printing'); }, 500);
  }

  // The quotation waiting for the customer's answer, with "Accept" on the page
  function quote(q) {
    var label = 'Q-' + String(q.grp).padStart(4, '0') + (q.revision > 1 ? '-R' + q.revision : '');
    var name = M.h('input', { id: 't-qname', autocomplete: 'name', maxlength: 80, 'aria-describedby': 'e-qaccept' }), tick = M.h('input', { type: 'checkbox', id: 't-qtick' }), err = M.h('p', { class: 'err', id: 'e-qaccept', role: 'alert' });
    var form = M.h('form', { class: 'track-accept', novalidate: true },
      M.h('h3', {}, M.msg('x_tr_q_ok_h')), M.h('p', {}, M.msg('x_tr_q_ok_p')),
      M.h('div', { class: 'field' }, M.h('label', { for: 't-qname' }, M.msg('x_tr_q_name')), name),
      M.h('label', { class: 'choice' }, tick, M.h('span', {}, M.msg('x_tr_q_agree'))), err,
      M.h('button', { type: 'submit', class: 'btn btn-berry' }, M.msg('x_tr_q_btn')));
    form.addEventListener('submit', function (e) {
      e.preventDefault(); err.textContent = '';
      if (name.value.trim().length < 2) { err.textContent = M.msg('x_tr_q_e_name'); name.focus(); return; }
      if (!tick.checked) { err.textContent = M.msg('x_tr_q_e_tick'); tick.focus(); return; }
      var b = form.querySelector('[type=submit]'); b.disabled = true;
      M.call('POST', 'rpc/customer_accept_quote', { p_ref: got.ref, p_check: lastCheck, p_quote: q.id, p_name: name.value.trim() }).then(function (res) {
        if (!res || !res.order) { err.textContent = M.msg('x_tr_q_err'); return; }
        done = name.value.trim(); got = res; draw(); out.querySelector('h2').focus();
      }, function (x) { err.textContent = /Too many/.test(x.detail || '') ? M.msg('x_tr_many') : M.msg('x_tr_q_err'); }).then(function () { b.disabled = false; });
    });
    return M.h('section', { class: 'card track-quote' }, M.h('h2', {}, M.msg('x_tr_q_h')),
      M.h('p', { class: 'meta' }, [label, day(q.date), q.valid_until ? M.msg('x_tr_q_valid', day(q.valid_until)) : null].filter(Boolean).join(' · ')),
      M.h('div', { class: 'scroll' }, M.h('table', {}, M.h('thead', {}, M.h('tr', {}, M.h('th', {}, M.msg('x_tr_q_item')), M.h('th', { class: 'n' }, M.msg('x_tr_q_amt')))),
        M.h('tbody', {}, q.items.map(function (i) {
          return M.h('tr', {}, M.h('td', {}, i.name, M.h('small', {}, i.qty + ' ' + i.unit + ' × ' + rupees.format(i.rate))), M.h('td', { class: 'n' }, rupees.format(i.qty * i.rate)));
        }), M.h('tr', { class: 'total' }, M.h('th', {}, M.msg('x_tr_q_total')), M.h('td', { class: 'n' }, rupees.format(q.total)))))),
      q.notes ? M.h('p', { class: 'q-notes' }, q.notes) : null,
      q.late ? M.h('p', { class: 'wait' }, M.msg('x_tr_q_late', day(q.valid_until))) : form,
      M.h('a', { class: 'btn', href: M.link(M.msg('m_q_change', label)), target: '_blank', rel: 'noopener' }, M.svg('i-wa'), M.h('span', {}, M.msg('x_tr_q_change'))));
  }
  // After handover: the warranty, a printable card, and a "something needs looking at" form
  function until(o) { var d = new Date(o.stage_at || o.since); d.setMonth(d.getMonth() + Number(o.warranty_months)); return d.toISOString(); }
  function card(o) {
    var en = function (d) { return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }); };
    var r = document.getElementById('receipt') || document.body.appendChild(M.h('div', { id: 'receipt' }));
    r.replaceChildren(M.h('div', { class: 'rc-head' }, M.h('div', {}, M.h('img', { src: '../assets/img/logo-full.webp', alt: 'MANA SRINIDHI INFRA INTERIORS', width: 220, height: 77 }),
        M.h('p', {}, 'MANA SRINIDHI INFRA INTERIORS, Hyderabad')), M.h('div', {}, M.h('h1', {}, 'Warranty card'), M.h('p', {}, 'Reference ' + got.ref))),
      M.h('p', {}, 'For ', M.h('strong', {}, o.full_name || got.name), got.service ? ', ' + got.service : '', '.'),
      M.h('table', {}, M.h('tbody', {}, [['Handed over', en(o.stage_at || o.since)], ['Warranty', o.warranty_months + ' months'], ['Valid until', en(until(o))],
        ['Covers', o.warranty_note || 'As agreed in your quotation.']].map(function (x) { return M.h('tr', {}, M.h('th', {}, x[0]), M.h('td', {}, x[1])); }))),
      o.items.length ? M.h('h2', {}, 'Work done') : null,
      o.items.length ? M.h('ul', {}, o.items.map(function (i) { return M.h('li', {}, i.name + (i.qty ? ' (' + i.qty + ' ' + (i.unit || '') + ')' : '')); })) : null,
      M.h('p', { class: 'small' }, 'For service, open Track my home with your reference and tap "Ask for a service visit", or call or WhatsApp us. Keep this card with your home papers.'));
    document.documentElement.classList.add('printing');
    var old = document.title; document.title = 'Warranty card ' + got.ref;
    window.print(); document.title = old;
    setTimeout(function () { document.documentElement.classList.remove('printing'); }, 500);
  }
  function after(o) {
    var w = o.warranty_months ? M.h('div', { class: 'track-warranty' }, M.h('h3', {}, M.msg('x_tr_w_h')),
      M.h('p', {}, M.msg('x_tr_w_len', String(o.warranty_months)), ' ', M.msg('x_tr_w_until', day(until(o)))), o.warranty_note ? M.h('p', {}, o.warranty_note) : null,
      M.h('button', { type: 'button', class: 'btn', onclick: function () { card(o); } }, M.msg('x_tr_w_print'))) : null;
    var msg = M.h('textarea', { id: 't-smsg', rows: 3, maxlength: 800, 'aria-describedby': 'e-service' }), when = M.h('input', { id: 't-sday', type: 'date' }),
      err = M.h('p', { class: 'err', id: 'e-service', role: 'alert' });
    var f = M.h('form', { class: 'track-service', novalidate: true }, M.h('h3', {}, M.msg('x_tr_s_h')), M.h('p', {}, M.msg('x_tr_s_p')),
      M.h('div', { class: 'field' }, M.h('label', { for: 't-smsg' }, M.msg('x_tr_s_what')), msg),
      M.h('div', { class: 'field' }, M.h('label', { for: 't-sday' }, M.msg('x_tr_s_day')), when), err,
      M.h('button', { type: 'submit', class: 'btn btn-berry' }, M.msg('x_tr_s_btn')));
    f.addEventListener('submit', function (e) {
      e.preventDefault(); err.textContent = '';
      if (msg.value.trim().length < 3) { err.textContent = M.msg('x_tr_s_e'); msg.focus(); return; }
      var b = f.querySelector('[type=submit]'); b.disabled = true;
      M.call('POST', 'rpc/customer_service_request', { p_ref: got.ref, p_check: lastCheck, p_message: msg.value.trim(), p_day: when.value || null }).then(function (res) {
        if (!res || !res.ref) { err.textContent = M.msg('x_tr_q_err'); return; }
        f.replaceChildren(M.h('h3', {}, M.msg('x_tr_s_h')), M.h('p', { class: 'wait', role: 'status' }, M.msg('x_tr_s_done', res.ref)));
      }, function (x) { err.textContent = /Too many/.test(x.detail || x.message || '') ? M.msg('x_tr_s_many') : M.msg('x_tr_q_err'); }).then(function () { b.disabled = false; });
    });
    return M.h('section', { class: 'card track-after' }, M.h('h2', {}, M.msg('x_tr_a_h')), w, f);
  }
  // "Refer a friend": the customer's own link; a new enquiry through it shows the owner who sent them. No reward is promised.
  function refer(o) {
    if (!o.share_code) return null;
    var url = new URL('../?by=' + o.share_code, location.href).href, said = M.h('span', { class: 'small', role: 'status' });
    return M.h('section', { class: 'card track-refer' }, M.h('h2', {}, M.msg('x_tr_r_h')), M.h('p', {}, M.msg('x_tr_r_p')),
      M.h('p', { class: 'upi-id' }, url),
      M.h('div', { class: 'row' }, M.h('a', { class: 'btn', href: 'https://wa.me/?text=' + encodeURIComponent(M.msg('m_refer', url)), target: '_blank', rel: 'noopener' }, M.svg('i-wa'), M.h('span', {}, M.msg('x_tr_r_wa'))),
        M.h('button', { type: 'button', class: 'linkish', onclick: function () {
          (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { said.textContent = M.msg('x_tr_upi_copied'); }, function () { said.textContent = ''; });
        } }, M.msg('x_tr_r_copy')), said));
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
    out.replaceChildren.apply(out, [M.h('section', { class: 'card track-head' },
      M.h('h2', {}, M.msg('x_tr_hello', got.name)), M.h('p', { class: 'meta' }, got.ref + (got.service ? ' · ' + got.service : '')),
      done && o ? M.h('p', { class: 'wait', role: 'status' }, M.msg('x_tr_q_done', done)) : null,
      o ? M.h('p', {}, M.msg('x_tr_since', day(o.since))) : got.quote ? null : M.h('p', { class: 'wait' }, waitText(got.enquiry_stage)),
      o ? stages(o) : null, ask()),
      !o && got.quote ? quote(got.quote) : null, o ? news(o) : null, o ? payments(o) : null,
      o && (o.stage === 'Handed over' || o.stage === 'Finishing') ? after(o) : null, o ? refer(o) : null].filter(Boolean));   // empty parts left out, never printed as "null"
    out.querySelector('h2').setAttribute('tabindex', '-1');
  }
  function say(text) { $('#e-track').textContent = text; }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var r = cleanRef(ref.value), c = check.value.trim();
    ref.value = r; say(''); got = null; done = ''; lastCheck = c; out.replaceChildren();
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
