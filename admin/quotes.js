/* Quotation maker */
A.add('quotes', 'Quotations', async function (root) {
  var h = A.h, rows = await A.all('quotations'), rates = await A.all('rates', 'id', true), GRADES = ['Base', 'Medium', 'Premium'];
  function no(q) { return 'Q-' + String(q.id).padStart(4, '0'); }
  function sum(items) { return Math.round(items.reduce(function (s, i) { return s + i.qty * i.rate; }, 0) * 100) / 100; }
  function list() {
    root.replaceChildren(h('h1', {}, 'Quotations'), A.btn('New quotation', function () { edit(null); }, 'btn-berry'), h('div', {}, rows.length ? rows.map(function (q) {
      return h('article', { class: 'box' }, h('div', { class: 'row spread' }, h('h3', {}, no(q) + ' · ' + q.customer), h('strong', {}, A.rupees(q.total))), h('p', { class: 'quiet' }, [A.day(q.quote_date), q.area, q.items.length + ' items'].filter(Boolean).join(' · ')),
        h('div', { class: 'row', style: 'margin-top:.6rem' }, A.btn('Open', function () { edit(q); }), A.btn('Print or save PDF', function () { print(q); }, 'btn-plain'), A.out('WhatsApp', share(q), 'btn-plain'),
          A.btn('Delete', async function () { if (!confirm('Delete ' + no(q) + '?')) return; await A.db(A.sb.from('quotations').delete().eq('id', q.id)); rows.splice(rows.indexOf(q), 1); A.say('Deleted'); list(); }, 'btn-plain')));
    }) : h('p', { class: 'box' }, 'No quotations yet.')));
  }
  function share(q) {
    var t = ['Hello ' + q.customer + ',', 'Quotation ' + no(q) + ' from MANA SRINIDHI INFRA INTERIORS, ' + A.day(q.quote_date) + ':', ''].concat(q.items.map(function (i) { return '• ' + i.name + ': ' + i.qty + ' ' + i.unit + ' × ' + A.rupees(i.rate) + ' = ' + A.rupees(i.qty * i.rate); }), ['', 'Total: ' + A.rupees(q.total)], q.notes ? ['', q.notes] : []);
    return q.phone && A.phone(q.phone) ? A.wa(q.phone, t.join('\n')) : 'https://wa.me/?text=' + encodeURIComponent(t.join('\n'));
  }
  function print(q) {
    var p = document.getElementById('print');
    p.replaceChildren(h('div', { class: 'q-head' }, h('div', {},
      h('img', { src: '../assets/img/logo-full.webp', alt: 'MANA SRINIDHI INFRA INTERIORS', class: 'q-logo' }), 'Vunnam Mahendra', h('br'), '+91 83744 36496', h('br'), 'umahendra1993@gmail.com'), h('div', {}, h('h1', {}, 'Quotation'), no(q), h('br'), A.day(q.quote_date))),
      h('p', {}, 'For: ', h('strong', {}, q.customer), q.area ? ', ' + q.area : '', q.phone ? ', ' + q.phone : ''),
      h('table', { style: 'margin-top:5mm' }, h('thead', {}, h('tr', {}, h('th', {}, 'Item'), h('th', { class: 'n' }, 'Quantity'), h('th', { class: 'n' }, 'Rate'), h('th', { class: 'n' }, 'Amount'))),
        h('tbody', {}, q.items.map(function (i) { return h('tr', {}, h('td', {}, i.name), h('td', { class: 'n' }, i.qty + ' ' + i.unit), h('td', { class: 'n' }, A.rupees(i.rate)), h('td', { class: 'n' }, A.rupees(i.qty * i.rate))); }),
          h('tr', { class: 'q-total' }, h('td', { colspan: 3, class: 'n' }, 'Total'), h('td', { class: 'n' }, A.rupees(q.total))))), q.notes ? h('p', { class: 'words' }, q.notes) : '');
    var old = document.title; document.title = 'Quotation ' + no(q) + ' ' + q.customer; window.print(); document.title = old;
  }
  function edit(q) {
    var d = q || { quote_date: A.today(), items: [] }, items = d.items.map(function (i) { return Object.assign({}, i); });
    var cu = A.input(d.customer, { maxlength: 80 }), ph = A.input(d.phone, { type: 'tel', maxlength: 20 }), ar = A.input(d.area, { maxlength: 120 }), da = A.input(d.quote_date, { type: 'date' }), no_ = A.area(d.notes, { maxlength: 2000, placeholder: 'For example: payment terms, how long the work takes' });
    var grade = A.pick(GRADES, 'Medium'), from = A.pick([['', 'Pick from my rates']].concat(rates.map(function (r, i) { return [String(i), (r.room ? r.room + ': ' : '') + r.service]; })), ''), table = h('div'), total = h('strong');
    function retotal() { total.textContent = 'Total: ' + A.rupees(sum(items)); }
    function draw() {
      table.replaceChildren.apply(table, items.map(function (it, n) {
        var amount = h('strong', {}, A.rupees(it.qty * it.rate));
        function upd(k) { return function () { var v = A.num(this.value); it[k] = Number.isFinite(v) ? v : 0; amount.textContent = A.rupees(it.qty * it.rate); retotal(); }; }
        return h('div', { class: 'box' }, h('div', { class: 'fields', style: 'margin:0' }, A.field('Item', A.input(it.name, { maxlength: 200, oninput: function () { it.name = this.value; } }), { wide: true }), A.field('Quantity', A.input(it.qty, { inputmode: 'decimal', oninput: upd('qty') })), A.field('Unit', A.input(it.unit, { maxlength: 20, oninput: function () { it.unit = this.value; } })), A.field('Rate ₹', A.input(it.rate, { inputmode: 'decimal', oninput: upd('rate') }))),
          h('div', { class: 'row spread', style: 'margin-top:.6rem' }, amount, A.btn('Remove', function () { items.splice(n, 1); draw(); }, 'btn-plain')));
      }));
      retotal();
    }
    async function store() {
      if (!cu.value.trim()) throw new Error('Please type the customer name.');
      if (!items.length) throw new Error('Please add at least one item.');
      if (items.some(function (i) { return !i.name.trim(); })) throw new Error('One item has no name.');
      var v = { customer: cu.value.trim(), phone: ph.value.trim() || null, area: ar.value.trim() || null, quote_date: da.value || A.today(), notes: no_.value.trim() || null, items: items, total: sum(items) };
      if (q) { await A.db(A.sb.from('quotations').update(v).eq('id', q.id)); Object.assign(q, v); }
      else { q = await A.db(A.sb.from('quotations').insert(v).select().single()); rows.unshift(q); }
      A.say('Saved as ' + no(q)); return q;
    }
    root.replaceChildren(h('h1', {}, q ? no(q) : 'New quotation'), A.btn('Back to all quotations', list, 'btn-plain'),
      h('div', { class: 'box' }, h('div', { class: 'fields', style: 'margin:0' }, A.field('Customer name', cu), A.field('Phone', ph), A.field('Area', ar), A.field('Date', da))),
      h('h2', {}, 'Items'), h('div', { class: 'box' }, h('div', { class: 'fields', style: 'margin:0' }, A.field('Grade', grade), A.field('Add from my rates', from)),
        h('div', { class: 'row', style: 'margin-top:.8rem' }, A.btn('Add this item', function () {
          var r = rates[from.value]; if (from.value === '' || !r) throw new Error('Pick an item first.');
          items.push({ name: r.service + ' (' + grade.value + ')', qty: 1, unit: r.unit, rate: Number(r[grade.value.toLowerCase()]) || 0 }); draw();
        }), A.btn('Add a blank item', function () { items.push({ name: '', qty: 1, unit: 'each', rate: 0 }); draw(); }, 'btn-plain')), h('p', { class: 'small' }, 'For a discount, add a blank item and type the rate with a minus sign.')),
      table, h('div', { class: 'box' }, A.field('Notes for the customer', no_), h('p', { style: 'font-size:1.3rem;margin-top:.8rem' }, total),
        h('div', { class: 'row', style: 'margin-top:.8rem' }, A.btn('Save', store, 'btn-berry'), A.btn('Save and print', async function () { print(await store()); }), A.btn('Save and WhatsApp', async function () { var s = await store(); location.href = share(s); }))));
    draw(); window.scrollTo(0, 0);
  }
  list();
});
