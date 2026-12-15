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
  function share(q) {
    var t = ['Hello ' + q.customer + ',', 'Quotation ' + A.qref(q) + ' from ' + company(q).name + ', ' + A.day(q.quote_date) + ':', ''].concat(q.items.map(lineText),
      ['', 'Total: ' + A.rupees(q.total)], q.valid_until ? ['Valid until ' + A.day(q.valid_until) + '.'] : [], q.notes ? ['', q.notes] : []);
    return A.phone(q.phone) ? A.wa(q.phone, t.join('\n')) : 'https://wa.me/?text=' + encodeURIComponent(t.join('\n'));
  }
  function print(q) {
    var c = company(q), p = document.getElementById('print');
    p.replaceChildren(h('div', { class: 'q-head' }, h('div', {},
      h('img', { src: '../assets/img/logo-full.webp', alt: c.name, class: 'q-logo' }), c.owner, h('br'), c.phone, h('br'), c.email),
      h('div', {}, h('h1', {}, q.status === 'Draft' ? 'Quotation (draft)' : 'Quotation'), A.qref(q), h('br'), A.day(q.quote_date), q.valid_until ? h('div', {}, 'Valid until ' + A.day(q.valid_until)) : '')),
      h('p', {}, 'For: ', h('strong', {}, q.customer), q.area ? ', ' + q.area : '', q.phone ? ', ' + A.showPhone(q.phone) : ''),
      h('table', { style: 'margin-top:5mm' }, h('thead', {}, h('tr', {}, h('th', {}, 'Item'), h('th', { class: 'n' }, 'Quantity'), h('th', { class: 'n' }, 'Rate'), h('th', { class: 'n' }, 'Amount'))),
        h('tbody', {}, q.items.map(function (i) { return h('tr', {}, h('td', {}, i.name), h('td', { class: 'n' }, i.qty + ' ' + i.unit), h('td', { class: 'n' }, A.rupees(i.rate)), h('td', { class: 'n' }, A.rupees(i.qty * i.rate))); }),
          h('tr', { class: 'q-total' }, h('td', { colspan: 3, class: 'n' }, 'Total'), h('td', { class: 'n' }, A.rupees(q.total))))), q.notes ? h('p', { class: 'words' }, q.notes) : '');
    var old = document.title; document.title = 'Quotation ' + A.qref(q) + ' ' + q.customer; window.print(); document.title = old;
  }

  async function markSent(q) {
    if (!confirm('Mark ' + A.qref(q) + ' as sent to ' + q.customer + '?\n\nDo this after you have sent it (WhatsApp, email or by hand). After this it cannot be changed. To change it later you make a new version.')) return;
    await A.db(A.sb.rpc('mark_quote_sent', { p_id: q.id }));
    A.say(A.qref(q) + ' is marked as sent'); await refresh(); list(q.grp);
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
    var order = orders.find(function (o) { return o.quote_id === q.id; }), place = h('div'), e = q.enquiry_id && enq[q.enquiry_id];
    var acts = [A.btn(q.status === 'Draft' ? 'Print draft' : 'Print or save PDF', function () { print(q); }, 'btn-plain')];
    if (q.status === 'Draft') acts.unshift(A.btn('Edit', function () { edit(q); }), A.out('WhatsApp', share(q), 'btn-plain'), A.btn('Mark as sent', function () { return markSent(q); }, 'btn-berry'));
    if (q.status === 'Sent' || q.status === 'Revision requested') acts.push(A.out('WhatsApp', share(q), 'btn-plain'),
      A.btn('Customer accepted', function () { acceptForm(q, place); }, 'btn-berry'),
      A.btn('Make a revision', async function () { var n = await A.db(A.sb.rpc('revise_quote', { p_id: q.id })); await refresh(); edit(n); }),
      A.btn('Declined', async function () { if (!confirm('Mark ' + A.qref(q) + ' as declined?')) return; await A.db(A.sb.rpc('set_quote_status', { p_id: q.id, p_status: 'Declined' })); await refresh(); list(q.grp); }, 'btn-plain'));
    if ((q.status === 'Declined' || q.status === 'Expired') && latest) acts.push(A.btn('Make a revision', async function () { var n = await A.db(A.sb.rpc('revise_quote', { p_id: q.id })); await refresh(); edit(n); }));
    if (q.status === 'Draft') acts.push(A.btn('Delete draft', async function () {
      if (!confirm('Delete the draft ' + A.qref(q) + '?')) return;
      await A.db(A.sb.from('quotations').delete().eq('id', q.id)); A.say('Deleted'); await refresh(); list();
    }, 'btn-plain'));
    var late = (q.status === 'Sent' || q.status === 'Revision requested') && q.valid_until && q.valid_until < A.today();
    return h('div', { class: latest ? '' : 'older' },
      h('div', { class: 'row spread' }, h('h3', {}, A.qref(q) + ' · ' + q.customer), h('div', { class: 'row' }, pill(q), h('strong', {}, A.rupees(q.total)))),
      h('p', { class: 'quiet' }, [A.day(q.quote_date), q.area, q.items.length + (q.items.length === 1 ? ' item' : ' items'), q.valid_until && 'valid until ' + A.day(q.valid_until), q.sent_at && 'sent ' + A.day(q.sent_at)].filter(Boolean).join(' · ')),
      e && h('p', {}, 'From enquiry ', h('a', { href: '#/enquiries?view=all&q=' + encodeURIComponent(e.ref) }, e.ref), ' (' + e.name + ')'),
      late && h('p', { class: 'visit' }, 'The validity date has passed. Make a revision with a new date before the customer accepts.'),
      order && h('p', { class: 'won' }, 'Order ' + A.oref(order.id) + ' · ' + order.method + ' · ' + A.day(order.accepted_at) + ' · "' + order.evidence + '"'),
      h('div', { class: 'row', style: 'margin-top:.6rem' }, acts), place);
  }
  function list(openGrp) {
    var gs = groups();
    root.replaceChildren(h('h1', {}, 'Quotations'),
      h('p', {}, 'To start one for a customer, open the enquiry and press "Make a quotation". It fills in the name, number and area.'),
      A.btn('New quotation without an enquiry', function () { edit(null); }, 'btn-plain'),
      h('div', {}, gs.length ? gs.map(function (vs) {
        var open = String(vs[0].grp) === String(openGrp);
        return h('article', { class: 'box' + (open ? ' hot' : ''), id: 'q' + vs[0].grp }, version(vs[0], true),
          vs.length > 1 && h('details', { open: open && vs.length > 1 }, h('summary', {}, 'Earlier versions (' + (vs.length - 1) + ')'),
            vs.slice(1).map(function (q) { return h('div', { class: 'box' }, version(q, false)); })));
      }) : h('p', { class: 'box' }, 'No quotations yet.')));
    if (openGrp && document.getElementById('q' + openGrp)) setTimeout(function () { document.getElementById('q' + openGrp).scrollIntoView({ block: 'start' }); });
  }

  function edit(q, from) {
    var d = q || { quote_date: A.today(), items: [], customer: from && from.name, phone: from && (from.phone_e164 || from.phone), area: from && from.property_city, enquiry_id: from && from.id };
    var items = d.items.map(function (i) { return Object.assign({}, i); });
    var cu = A.input(d.customer, { maxlength: 80 }), ph = A.input(d.phone, { type: 'tel', maxlength: 20 }), ar = A.input(d.area, { maxlength: 120 }), da = A.input(d.quote_date, { type: 'date' });
    var va = A.input(d.valid_until, { type: 'date' }), no_ = A.area(d.notes, { maxlength: 2000, placeholder: 'For example: what is not included, payment stages, how long the work takes' });
    var grade = A.pick(GRADES, 'Medium'), pickRate = A.pick([['', 'Pick from my rates']].concat(rates.map(function (r, i) { return [String(i), (r.room ? r.room + ': ' : '') + r.service]; })), ''), table = h('div'), total = h('strong');
    function sum() { return items.reduce(function (s, i) { return s + Math.round(i.qty * i.rate * 100); }, 0) / 100; }
    function retotal() { total.textContent = 'Total: ' + A.rupees(sum()); }
    function draw() {
      table.replaceChildren.apply(table, items.map(function (it, n) {
        var amount = h('strong', {}, A.rupees(it.qty * it.rate));
        function upd(k) { return function () { var v = A.num(this.value); it[k] = Number.isFinite(v) ? v : 0; amount.textContent = A.rupees(it.qty * it.rate); retotal(); }; }
        return h('div', { class: 'box' }, h('div', { class: 'fields', style: 'margin:0' }, A.field('Item', A.input(it.name, { maxlength: 200, oninput: function () { it.name = this.value; } }), { wide: true }),
          A.field('Quantity', A.input(it.qty, { inputmode: 'decimal', oninput: upd('qty') })), A.field('Unit', A.input(it.unit, { maxlength: 20, oninput: function () { it.unit = this.value; } })), A.field('Rate ₹', A.input(it.rate, { inputmode: 'decimal', oninput: upd('rate') }))),
          h('div', { class: 'row spread', style: 'margin-top:.6rem' }, amount, A.btn('Remove', function () { items.splice(n, 1); draw(); }, 'btn-plain')));
      }));
      retotal();
    }
    async function store() {
      if (!cu.value.trim()) throw new Error('Please type the customer name.');
      if (!items.length) throw new Error('Please add at least one item.');
      if (items.some(function (i) { return !String(i.name).trim(); })) throw new Error('One item has no name.');
      if (sum() < 0) throw new Error('The total cannot be below zero.');
      var v = { customer: cu.value.trim(), phone: ph.value.trim() || null, area: ar.value.trim() || null, quote_date: da.value || A.today(), valid_until: va.value || null,
        notes: no_.value.trim() || null, enquiry_id: d.enquiry_id || null, items: items.map(function (i) { return { name: String(i.name).trim(), qty: Number(i.qty) || 0, unit: String(i.unit || 'each').trim(), rate: Number(i.rate) || 0 }; }) };
      if (q) q = await A.db(A.sb.from('quotations').update(v).eq('id', q.id).select().single());
      else q = await A.db(A.sb.from('quotations').insert(v).select().single());
      await refresh(); A.say('Saved as ' + A.qref(q) + ' (draft)'); return q;
    }
    root.replaceChildren(h('div', {}, h('h1', {}, q ? A.qref(q) + ' (draft)' : 'New quotation'), A.btn('Back to all quotations', function () { list(q && q.grp); }, 'btn-plain'),
      from && h('p', { class: 'note-box' }, 'For enquiry ' + from.ref + (from.service ? ' · ' + from.service : '') + (from.message ? ' · "' + from.message + '"' : '')),
      h('div', { class: 'box' }, h('div', { class: 'fields', style: 'margin:0' }, A.field('Customer name', cu), A.field('Phone', ph), A.field('Area', ar), A.field('Date', da),
        A.field('Valid until', va, { hint: 'Left empty: 30 days after the date, set when you mark it as sent.' }))),
      h('h2', {}, 'Items'), h('div', { class: 'box' }, h('div', { class: 'fields', style: 'margin:0' }, A.field('Grade', grade), A.field('Add from my rates', pickRate)),
        h('div', { class: 'row', style: 'margin-top:.8rem' }, A.btn('Add this item', function () {
          var r = rates[pickRate.value]; if (pickRate.value === '' || !r) throw new Error('Pick an item first.');
          items.push({ name: r.service + ' (' + grade.value + ')', qty: 1, unit: r.unit, rate: Number(r[grade.value.toLowerCase()]) || 0 }); draw();
        }), A.btn('Add a blank item', function () { items.push({ name: '', qty: 1, unit: 'each', rate: 0 }); draw(); }, 'btn-plain')),
        h('p', { class: 'small' }, 'For a discount, add an item called "Discount" and type the rate with a minus sign.')),
      table, h('div', { class: 'box' }, A.field('Notes for the customer', no_), h('p', { style: 'font-size:1.3rem;margin-top:.8rem' }, total),
        h('div', { class: 'row', style: 'margin-top:.8rem' }, A.btn('Save draft', async function () { await store(); list(q.grp); }, 'btn-berry'),
          A.btn('Save and print', async function () { print(await store()); }), A.btn('Save and WhatsApp', async function () { var s = await store(); location.href = share(s); }))),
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
