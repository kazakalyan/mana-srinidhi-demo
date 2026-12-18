/* Quotations: made from an enquiry, fixed once sent, changed only as a new version, accepted once */
A.add('quotes', 'Quotations', async function (root) {
  var h = A.h, GRADES = ['Base', 'Medium', 'Premium'], METHODS = ['Signed copy', 'WhatsApp message', 'Email', 'In person'];
  var rows, orders, enq = {}, settings = {}, rates = await A.all('rates', 'id', true);
  (await A.db(A.sb.from('site_settings').select('*'))).forEach(function (s) { settings[s.key] = s.value; });

  async function refresh() {
    rows = await A.all('quotations');
    orders = await A.db(A.sb.from('orders').select('*'));
    var ids = rows.map(function (q) { return q.enquiry_id; }).filter(function (x, i, a) { return x && a.indexOf(x) === i && !enq[x]; });
    if (ids.length) (await A.db(A.sb.from('enquiries').select('*').in('id', ids))).forEach(function (e) { enq[e.id] = e; });
  }
  function groups() {
    var g = {};
    rows.forEach(function (q) { (g[q.grp] = g[q.grp] || []).push(q); });
    return Object.keys(g).map(function (k) { return g[k].sort(function (a, b) { return b.revision - a.revision; }); })
      .sort(function (a, b) { return a[0].created_at < b[0].created_at ? 1 : -1; });
  }
  function company(q) {   // a sent quotation keeps the details it was sent with
    return q.company || { name: 'MANA SRINIDHI INFRA INTERIORS', owner: settings.owner_name || 'Vunnam Mahendra', phone: settings.phone || '+91 83744 36496', email: settings.email || 'umahendra1993@gmail.com' };
  }
  function pill(q) { return h('span', { class: 'pill' + (q.status === 'Accepted' ? ' done' : q.status === 'Sent' ? ' sent' : q.status === 'Draft' ? ' on' : '') }, q.status); }
  function lineText(i) { return '• ' + i.name + ': ' + i.qty + ' ' + i.unit + ' × ' + A.rupees(i.rate) + ' = ' + A.rupees(i.qty * i.rate); }
  function text(q) {
    var order = q.status === 'Accepted' && orderOf(q), ended = q.status === 'Expired' || (isOpen(q) && q.valid_until && q.valid_until < A.today());
    var head = q.status === 'Accepted' ? 'Your accepted quotation ' + A.qref(q) + ' from ' + company(q).name + (order ? ' (order ' + A.oref(order.id) + ')' : '') + ':'
      : 'Quotation ' + A.qref(q) + ' from ' + company(q).name + ', ' + A.day(q.quote_date) + ':';
    var valid = !q.valid_until ? [] : ended ? ['This quotation was valid until ' + A.day(q.valid_until) + '. Reply here and we will send an updated one.'] : q.status === 'Accepted' ? [] : ['Valid until ' + A.day(q.valid_until) + '.'];
    return ['Hello ' + q.customer + ',', head, ''].concat(q.items.map(lineText), ['', 'Total: ' + A.rupees(q.total)], valid, q.notes ? ['', q.notes] : [], ended ? [] : online(q)).join('\n');
  }
  function isOpen(q) { return q.status === 'Draft' || q.status === 'Sent' || q.status === 'Revision requested'; }
  function orderOf(q) { return orders.find(function (o) { return o.quote_id === q.id; }); }
  // A quotation from an enquiry can be seen and accepted on the website (Track my home), with the reference and the phone's last 4 digits.
  // Once accepted, the same page follows the work. Declined: no link.
  function online(q) {
    var e = q.enquiry_id && enq[q.enquiry_id];
    if (!e || !e.ref || !(isOpen(q) || q.status === 'Accepted')) return [];
    return ['', (q.status === 'Accepted' ? 'Follow the work on your home: ' : 'See it and accept it online: ') + new URL('../track/?ref=' + encodeURIComponent(e.ref), location.href).href + ' (type the last 4 digits of your phone' + (e.email ? ' or your email' : '') + ')'];
  }
  // Where the quotation stands, in plain words, shown on every card
  function where(q) {
    var days = q.sent_at ? Math.max(0, Math.round((new Date(A.today()) - new Date(String(q.sent_at).slice(0, 10))) / 864e5)) : 0, o = orderOf(q);
    var waited = days === 0 ? 'today' : days === 1 ? '1 day ago' : days + ' days ago';
    var sent = q.sent_at ? 'Sent ' + waited + ' (' + A.day(q.sent_at) + (q.sent_via ? ', by ' + q.sent_via : '') + ')' : 'Sent';
    switch (q.status) {
      case 'Draft': return 'Not sent yet. Send it to the customer, then tap Mark as sent.';
      case 'Sent': return sent + '. Waiting for the customer\'s answer.';
      case 'Revision requested': return 'The customer asked for changes. Make a revision.';
      case 'Accepted': return 'Accepted' + (o ? ' on ' + A.day(o.accepted_at) + '. Order ' + A.oref(o.id) + ' is in Orders.' : '.');
      case 'Declined': return 'The customer said no.';
      case 'Expired': return 'Expired' + (q.valid_until ? ': it was valid until ' + A.day(q.valid_until) : '') + '.';
      case 'Superseded': return 'Replaced by a newer version.';
    }
    return q.status;
  }
  // WhatsApp only to the customer's own number; never a share without a recipient
  function share(q) { return A.phone(q.phone) ? A.wa(q.phone, text(q)) : null; }
  function mail(q) { return q.email ? 'mailto:' + q.email + '?subject=' + encodeURIComponent('Quotation ' + A.qref(q) + ' from ' + company(q).name) + '&body=' + encodeURIComponent(text(q) + '\n\nThe printed quotation (PDF) is attached.') : null; }
  function copyBtn(q) {
    return A.btn('Copy text', async function () {
      try { await navigator.clipboard.writeText(text(q)); A.say('Copied. Paste it in WhatsApp or your email.'); }
      catch (e) { throw new Error('Copying did not work on this phone. Use Print or save PDF instead.'); }
    }, 'btn-plain');
  }
  function sendActs(q) {   // where it can go: WhatsApp to their number, an email draft, or copy the words
    return [share(q) && A.out('WhatsApp ' + A.showPhone(q.phone), share(q), 'btn-plain'), mail(q) && A.out('Email ' + q.email, mail(q), 'btn-plain'), copyBtn(q)];
  }
  function noWa(q) { return !A.phone(q.phone) && h('p', { class: 'quiet' }, 'No mobile number on this quotation, so there is no WhatsApp button.' + (q.status === 'Draft' ? ' Add the number with Edit.' : ' Use Copy text and paste it in the customer\'s chat.')); }
  function sendTo(q, e) {
    var ways = [A.phone(q.phone) && 'WhatsApp or call ' + A.showPhone(q.phone), q.email && 'email ' + q.email].filter(Boolean);
    var pref = e && e.reply_by ? ' The customer asked for a reply by ' + (e.reply_by === 'email' ? 'email' : e.reply_by === 'phone' ? 'phone call' : 'WhatsApp') + '.' : '';
    return h('p', { class: ways.length ? 'quiet' : 'visit' }, ways.length ? 'Send to: ' + ways.join(', or ') + '.' + pref : 'No phone number or email: add one with Edit, or print it and hand it over.');
  }
  function print(q) {
    var c = company(q), p = document.getElementById('print');
    p.replaceChildren(h('div', { class: 'q-head' }, h('div', {},
      h('img', { src: '../assets/img/logo-full.webp', alt: c.name, class: 'q-logo' }), c.owner, h('br'), c.phone, h('br'), c.email),
      h('div', {}, h('h1', {}, q.status === 'Draft' ? 'Quotation (draft)' : 'Quotation'), A.qref(q), h('br'), A.day(q.quote_date), q.valid_until ? h('div', {}, 'Valid until ' + A.day(q.valid_until)) : '')),
      h('p', {}, 'For: ', h('strong', {}, q.customer), q.area ? ', ' + q.area : '', q.phone ? ', ' + A.showPhone(q.phone) : '', q.email ? ', ' + q.email : ''),
      h('table', { style: 'margin-top:5mm' }, h('thead', {}, h('tr', {}, h('th', {}, 'Item'), h('th', { class: 'n' }, 'Quantity'), h('th', { class: 'n' }, 'Rate'), h('th', { class: 'n' }, 'Amount'))),
        h('tbody', {}, q.items.map(function (i) { return h('tr', {}, h('td', {}, i.name), h('td', { class: 'n' }, i.qty + ' ' + i.unit), h('td', { class: 'n' }, A.rupees(i.rate)), h('td', { class: 'n' }, A.rupees(i.qty * i.rate))); }),
          h('tr', { class: 'q-total' }, h('td', { colspan: 3, class: 'n' }, 'Total'), h('td', { class: 'n' }, A.rupees(q.total))))), q.notes ? h('p', { class: 'words' }, q.notes) : '');
    var old = document.title; document.title = 'Quotation ' + A.qref(q) + ' ' + q.customer; window.print(); document.title = old;
  }

  // Only after the owner has really sent it: opening WhatsApp or email is not proof
  function sentForm(q, place) {
    var via = A.pick([['', 'Choose']].concat([A.phone(q.phone) && 'WhatsApp', q.email && 'Email', 'Printed or by hand'].filter(Boolean)), '');
    place.replaceChildren(h('div', { class: 'note-box' }, h('p', {}, 'Mark ' + A.qref(q) + ' as sent to ' + q.customer + ' only after it has gone. After this it cannot be changed: to change it later you make a new version.'),
      h('div', { class: 'fields' }, A.field('How did you send it?', via)),
      h('div', { class: 'row', style: 'margin-top:.6rem' }, A.btn('It has been sent', async function () {
        if (!via.value) { via.focus(); throw new Error('Choose how you sent it.'); }
        await A.db(A.sb.rpc('mark_quote_sent', { p_id: q.id, p_via: via.value }));
        A.say(A.qref(q) + ' is marked as sent by ' + via.value); await refresh(); list(q.grp);
      }, 'btn-berry'), A.btn('Cancel', function () { place.replaceChildren(); }, 'btn-plain'))));
    via.focus();
  }
  function acceptForm(q, place) {
    var how = A.pick([['', 'Choose']].concat(METHODS), ''), what = A.area('', { maxlength: 1000, rows: 3, placeholder: 'For example: "Yes, please start" on WhatsApp, 15 Dec 2026, 6:40 pm' });
    place.replaceChildren(h('div', { class: 'note-box' }, h('p', {}, 'Record only a clear yes from the customer for this version (' + A.qref(q) + ', ' + A.rupees(q.total) + '). It makes the order and the job in Sales, once.'),
      h('div', { class: 'fields' }, A.field('How did they accept?', how), A.field('What did they say or send?', what, { wide: true })),
      h('div', { class: 'row', style: 'margin-top:.6rem' }, A.btn('Record acceptance', async function () {
        if (!how.value) { how.focus(); throw new Error('Choose how the customer accepted.'); }
        var r = await A.db(A.sb.rpc('accept_quote', { p_id: q.id, p_method: how.value, p_evidence: what.value }));
        A.say(r.again ? 'Already accepted: order ' + A.oref(r.order_id) : 'Order ' + A.oref(r.order_id) + ' made. The job is in Sales.');
        await refresh(); list(q.grp);
      }, 'btn-berry'), A.btn('Cancel', function () { place.replaceChildren(); }, 'btn-plain'))));
    how.focus();
  }

  function version(q, latest) {
    var order = orderOf(q), place = h('div'), e = q.enquiry_id && enq[q.enquiry_id];
    var acts = [A.btn(q.status === 'Draft' ? 'Print draft' : 'Print or save PDF', function () { print(q); }, 'btn-plain')];
    if (q.status === 'Draft') acts = [A.btn('Edit', function () { edit(q); })].concat(sendActs(q), [A.btn('Mark as sent', function () { sentForm(q, place); }, 'btn-berry')], acts);
    if (q.status === 'Sent' || q.status === 'Revision requested') acts = acts.concat(sendActs(q), [
      A.btn('Customer accepted', function () { acceptForm(q, place); }, 'btn-berry'),
      A.btn('Make a revision', async function () { var n = await A.db(A.sb.rpc('revise_quote', { p_id: q.id })); await refresh(); edit(n); }),
      A.btn('Declined', async function () { if (!confirm('Mark ' + A.qref(q) + ' as declined?')) return; await A.db(A.sb.rpc('set_quote_status', { p_id: q.id, p_status: 'Declined' })); await refresh(); list(q.grp); }, 'btn-plain')]);
    if ((q.status === 'Accepted' || q.status === 'Declined' || q.status === 'Expired') && latest) acts = sendActs(q).concat(acts);
    if ((q.status === 'Declined' || q.status === 'Expired') && latest) acts.push(A.btn('Make a revision', async function () { var n = await A.db(A.sb.rpc('revise_quote', { p_id: q.id })); await refresh(); edit(n); }));
    if (q.status === 'Draft') acts.push(A.btn('Delete draft', async function () {
      if (!confirm('Delete the draft ' + A.qref(q) + '?')) return;
      await A.db(A.sb.from('quotations').delete().eq('id', q.id)); A.say('Deleted'); await refresh(); list();
    }, 'btn-plain'));
    var late = (q.status === 'Sent' || q.status === 'Revision requested') && q.valid_until && q.valid_until < A.today();
    return h('div', { class: latest ? '' : 'older' },
      h('div', { class: 'row spread' }, h('h3', {}, A.qref(q) + ' · ' + q.customer), h('div', { class: 'row' }, pill(q), h('strong', {}, A.rupees(q.total)))),
      h('p', { class: 'quiet' }, [A.day(q.quote_date), q.area, q.items.length + (q.items.length === 1 ? ' item' : ' items'), q.valid_until && 'valid until ' + A.day(q.valid_until), q.sent_at && 'sent ' + A.day(q.sent_at) + (q.sent_via ? ' by ' + q.sent_via : '')].filter(Boolean).join(' · ')),
      h('p', { class: 'q-where' }, h('strong', {}, 'Status: '), where(q)),
      q.status === 'Draft' && sendTo(q, e),
      q.status !== 'Superseded' && latest && noWa(q),
      e && h('p', {}, 'From enquiry ', h('a', { href: '#/enquiries?view=all&q=' + encodeURIComponent(e.ref) }, e.ref), ' (' + e.name + ')'),
      late && h('p', { class: 'visit' }, 'The validity date has passed. Make a revision with a new date before the customer accepts.'),
      order && h('p', { class: 'won' }, 'Order ' + A.oref(order.id) + ' · ' + order.method + ' · ' + A.day(order.accepted_at) + ' · "' + order.evidence + '"'),
      h('div', { class: 'row', style: 'margin-top:.6rem' }, acts), place);
  }
  // Status boxes at the top: how many quotations stand where (the latest version of each), and a tap shows only those
  var SHOW = [['all', 'All quotations', function () { return true; }], ['draft', 'Not sent yet', function (q) { return q.status === 'Draft'; }],
    ['waiting', 'Waiting for an answer', function (q) { return q.status === 'Sent' || q.status === 'Revision requested'; }],
    ['accepted', 'Accepted', function (q) { return q.status === 'Accepted'; }], ['closed', 'Declined or expired', function (q) { return q.status === 'Declined' || q.status === 'Expired'; }]];
  var show = 'all';
  function list(openGrp) {
    var all = groups(), pick = SHOW.find(function (x) { return x[0] === show; }) || SHOW[0];
    var gs = openGrp ? all : all.filter(function (vs) { return pick[2](vs[0]); });
    if (openGrp) show = 'all';
    root.replaceChildren(h('h1', {}, 'Quotations'),
      h('p', {}, 'To start one for a customer, open the enquiry and press "Make a quotation". It fills in the name, number and area.'),
      A.btn('New quotation without an enquiry', function () { edit(null); }, 'btn-plain'),
      all.length ? h('div', { class: 'd-tiles', role: 'group', 'aria-label': 'Show quotations by status' }, SHOW.map(function (x) {
        var n = all.filter(function (vs) { return x[2](vs[0]); }).length;
        return h('button', { type: 'button', class: 'd-tile' + (x[0] === show ? ' hot' : ''), 'aria-pressed': String(x[0] === show), onclick: function () { show = x[0]; list(); } },
          h('b', {}, String(n)), h('span', {}, x[1]));
      })) : null,
      show !== 'all' ? h('p', { class: 'quiet' }, 'Showing: ' + pick[1] + ' (' + gs.length + '). Tap All quotations to see every one.') : null,
      h('div', {}, gs.length ? gs.map(function (vs) {
        var open = String(vs[0].grp) === String(openGrp);
        return h('article', { class: 'box' + (open ? ' hot' : ''), id: 'q' + vs[0].grp }, version(vs[0], true),
          vs.length > 1 && h('details', { open: open && vs.length > 1 }, h('summary', {}, 'Earlier versions (' + (vs.length - 1) + ')'),
            vs.slice(1).map(function (q) { return h('div', { class: 'box' }, version(q, false)); })));
      }) : h('p', { class: 'box' }, all.length ? 'None with this status.' : 'No quotations yet.')));
    if (openGrp && document.getElementById('q' + openGrp)) setTimeout(function () { document.getElementById('q' + openGrp).scrollIntoView({ block: 'start' }); });
  }

  function edit(q, from) {
    var d = q || { quote_date: A.today(), items: [], customer: from && from.name, phone: from && (from.phone_e164 || from.phone), email: from && from.email, area: from && from.property_city, enquiry_id: from && from.id };
    var items = d.items.map(function (i) { return Object.assign({}, i); });
    var cu = A.input(d.customer, { maxlength: 80 }), ph = A.input(d.phone ? A.showPhone(d.phone) : '', { type: 'tel', maxlength: 24 }), em = A.input(d.email, { type: 'email', inputmode: 'email', maxlength: 120 }), ar = A.input(d.area, { maxlength: 120 }), da = A.input(d.quote_date, { type: 'date' });
    var va = A.input(d.valid_until, { type: 'date' }), no_ = A.area(d.notes, { maxlength: 2000, placeholder: 'For example: what is not included, payment stages, how long the work takes' });
    var grade = A.pick(GRADES, 'Medium'), pickRate = A.pick([['', 'Pick from my rates']].concat(rates.map(function (r, i) { return [String(i), (r.room ? r.room + ': ' : '') + r.service]; })), ''), table = h('div'), total = h('strong');
    function sum() { return items.reduce(function (s, i) { return s + Math.round(i.qty * i.rate * 100); }, 0) / 100; }
    function retotal() { total.textContent = 'Total: ' + A.rupees(sum()); }
    var boxes = [];   // the Quantity and Rate boxes of each item, checked when saving
    function draw() {
      boxes = [];
      table.replaceChildren.apply(table, items.map(function (it, n) {
        var amount = h('strong', {}, A.rupees(it.qty * it.rate));
        function upd(k) { return function () { var v = A.num(this.value); it[k] = Number.isFinite(v) ? v : 0; this.toggleAttribute('aria-invalid', Number.isNaN(v)); amount.textContent = A.rupees(it.qty * it.rate); retotal(); }; }
        var qb = A.input(it.qty, { inputmode: 'decimal', oninput: upd('qty') }), rb = A.input(it.rate, { inputmode: 'decimal', oninput: upd('rate') }); boxes.push({ qty: qb, rate: rb });
        return h('div', { class: 'box' }, h('div', { class: 'fields', style: 'margin:0' }, A.field('Item', A.input(it.name, { maxlength: 200, oninput: function () { it.name = this.value; } }), { wide: true }),
          A.field('Quantity', qb), A.field('Unit', A.input(it.unit, { maxlength: 20, oninput: function () { it.unit = this.value; } })), A.field('Rate ₹', rb, { hint: 'A minus amount is a discount.' })),
          h('div', { class: 'row spread', style: 'margin-top:.6rem' }, amount, A.btn('Remove', function () { items.splice(n, 1); draw(); }, 'btn-plain')));
      }));
      retotal();
    }
    async function store() {
      if (!cu.value.trim()) throw new Error('Please type the customer name.');
      if (!items.length) throw new Error('Please add at least one item.');
      if (items.some(function (i) { return !String(i.name).trim(); })) throw new Error('One item has no name.');
      items.forEach(function (it, n) {   // every quantity and rate must be a real number in range
        var b = boxes[n], label = 'item ' + (n + 1) + ' (' + String(it.name).trim().slice(0, 30) + ')';
        it.qty = A.checkNum(b.qty, { label: 'quantity of ' + label, min: 0.001, max: 100000, dp: 3, need: true, eg: '12.5' });
        it.rate = A.checkNum(b.rate, { label: 'rate of ' + label, min: -100000000, max: 100000000, dp: 2, need: true, eg: '1,249.60' });
      });
      if (sum() < 0) throw new Error('The total cannot be below zero.');
      if (sum() > 999999999) throw new Error('The total is too large. Please check the quantities and rates.');
      var pv = null;
      if (ph.value.trim()) { pv = A.e164(ph.value); if (!pv) { ph.focus(); throw new Error('This phone number does not look right. Type it with the country code, for example +91 98765 43210 or +65 9123 4567.'); } }
      if (em.value.trim() && !/^[^@\s<>"]+@[^@\s<>"]+\.[a-z]{2,}$/i.test(em.value.trim())) { em.focus(); throw new Error('Please check the email.'); }
      var v = { customer: cu.value.trim(), phone: pv ? pv.number : null, email: em.value.trim().toLowerCase() || null, area: ar.value.trim() || null, quote_date: da.value || A.today(), valid_until: va.value || null,
        notes: no_.value.trim() || null, enquiry_id: d.enquiry_id || null, items: items.map(function (i) { return { name: String(i.name).trim(), qty: Number(i.qty) || 0, unit: String(i.unit || 'each').trim(), rate: Number(i.rate) || 0 }; }) };
      if (q) q = await A.db(A.sb.from('quotations').update(v).eq('id', q.id).select().single());
      else q = await A.db(A.sb.from('quotations').insert(v).select().single());
      await refresh(); A.say('Saved as ' + A.qref(q) + ' (draft)'); return q;
    }
    root.replaceChildren(h('div', {}, h('h1', {}, q ? A.qref(q) + ' (draft)' : 'New quotation'), A.btn('Back to all quotations', function () { list(q && q.grp); }, 'btn-plain'),
      from && h('p', { class: 'note-box' }, 'For enquiry ' + from.ref + (from.service ? ' · ' + from.service : '') + (from.project_ref ? ' · liked project ' + from.project_ref : '') + ' · reply by ' + (from.reply_by === 'email' ? 'email' : from.reply_by === 'phone' ? 'phone call' : 'WhatsApp') + (from.message ? ' · "' + from.message + '"' : '')),
      h('div', { class: 'box' }, h('div', { class: 'fields', style: 'margin:0' }, A.field('Customer name', cu), A.field('Phone with country code', ph, { hint: 'For example +91 98765 43210 or +971 50 123 4567.' }), A.field('Email', em), A.field('Area', ar), A.field('Date', da),
        A.field('Valid until', va, { hint: 'Left empty: 30 days after the date, set when you mark it as sent.' }))),
      h('h2', {}, 'Items'), h('div', { class: 'box' }, h('div', { class: 'fields', style: 'margin:0' }, A.field('Grade', grade), A.field('Add from my rates', pickRate)),
        h('div', { class: 'row', style: 'margin-top:.8rem' }, A.btn('Add this item', function () {
          var r = rates[pickRate.value]; if (pickRate.value === '' || !r) throw new Error('Pick an item first.');
          items.push({ name: r.service + ' (' + grade.value + ')', qty: 1, unit: r.unit, rate: Number(r[grade.value.toLowerCase()]) || 0 }); draw();
        }), A.btn('Add a blank item', function () { items.push({ name: '', qty: 1, unit: 'each', rate: 0 }); draw(); }, 'btn-plain')),
        h('p', { class: 'small' }, 'For a discount, add an item called "Discount" and type the rate with a minus sign.')),
      table, h('div', { class: 'box' }, A.field('Notes for the customer', no_), h('p', { style: 'font-size:1.3rem;margin-top:.8rem' }, total),
        h('div', { class: 'row', style: 'margin-top:.8rem' }, A.btn('Save draft', async function () { await store(); list(q.grp); }, 'btn-berry'),
          A.btn('Save and print', async function () { print(await store()); }),
          A.btn('Save and send', async function () { var s = await store(); var go = share(s) || mail(s); if (go) location.href = go; else A.say('Saved. Add a phone number or email to send it, or print it.'); }))),
      h('p', { class: 'small' }, 'After sending it to the customer, come back and press "Mark as sent".')));
    draw(); window.scrollTo(0, 0);
  }

  await refresh();
  var from = A.param('from');
  if (from) {
    var e = (await A.db(A.sb.from('enquiries').select('*').eq('id', from)))[0];
    if (!e) throw new Error('That enquiry was not found.');
    var has = rows.find(function (q) { return q.enquiry_id === e.id; });
    if (has) return list(has.grp);
    return edit(null, e);
  }
  list(A.param('open'));
});
