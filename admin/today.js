/* Today: the owner's first screen. What to do today, money to collect, homes in progress,
   this month and the last six months, in one place. Each box opens the screen where the work is done. */
A.add('today', 'Today', async function (root) {
  var h = A.h, today = A.today();
  var r = await Promise.all([
    A.db(A.sb.rpc('owner_enquiries', { p_view: 'today', p_q: null, p_limit: 5, p_offset: 0 })),
    A.db(A.sb.from('quotations').select('id,status,total,customer,sent_at')),
    A.db(A.sb.rpc('owner_orders')),
    A.db(A.sb.from('reviews').select('id').eq('status', 'waiting')),
    A.db(A.sb.from('enquiries').select('created_at').order('created_at', { ascending: false }).limit(3000)),
    A.db(A.sb.from('site_settings').select('key,value').in('key', ['owner_name', 'whatsapp']))
  ]);
  var enq = r[0], quotes = r[1], orders = r[2], waitingReviews = r[3].length, recent = r[4], set = {};
  r[5].forEach(function (x) { set[x.key] = x.value; });
  var c = enq.counts || {};
  function ist(d) { return new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); }
  function plusDays(n) { return new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); }
  var hour = Number(new Date().toLocaleString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hour12: false }));
  var hello = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  var name = set.owner_name || 'Vunnam Mahendra';

  // Money: payments not yet paid, due by the end of next week or already late
  var open = orders.filter(function (o) { return !o.done; }), week = plusDays(7), dueSoon = [], late = [];
  orders.forEach(function (o) {
    o.payments.forEach(function (p) {
      if (p.paid_on || !p.due_on) return;
      var row = { o: o, p: p };
      if (p.due_on < today) late.push(row); else if (p.due_on <= week) dueSoon.push(row);
    });
  });
  var toCollect = orders.reduce(function (s, o) { return s + o.payments.reduce(function (t, p) { return t + (p.paid_on ? 0 : Number(p.amount)); }, 0); }, 0);
  var waitingQuotes = quotes.filter(function (q) { return q.status === 'Sent' || q.status === 'Revision requested'; });
  var waitingValue = waitingQuotes.reduce(function (s, q) { return s + Number(q.total); }, 0);
  function sum(list) { return list.reduce(function (s, x) { return s + Number(x.p.amount); }, 0); }

  // This month and the six months before
  var month = today.slice(0, 7), months = [];
  for (var i = 5; i >= 0; i--) { var d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); months.push(d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(0, 7)); }
  function monthOf(t) { return ist(t).slice(0, 7); }
  var stats = months.map(function (m) {
    var won = orders.filter(function (o) { return monthOf(o.accepted_at) === m; });
    return { m: m, enq: recent.filter(function (e) { return monthOf(e.created_at) === m; }).length,
      sent: quotes.filter(function (q) { return q.sent_at && monthOf(q.sent_at) === m; }).length,
      won: won.length, value: won.reduce(function (s, o) { return s + Number(o.value); }, 0) };
  });
  var now = stats[stats.length - 1];
  function monthName(m) { return new Date(m + '-15').toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }); }

  function tile(n, label, href, hot, small) {
    return h('a', { class: 'd-tile' + (hot ? ' hot' : ''), href: href }, h('b', {}, String(n)), h('span', {}, label), small ? h('small', {}, small) : null);
  }
  function call(e) {
    var ph = e.phone_e164 || e.phone, wa = A.phone(ph) ? A.wa(ph, 'Hello ' + e.name + ', this is ' + name + ' from MANA SRINIDHI INFRA INTERIORS about your enquiry ' + e.ref + '.') : null;
    return h('li', { class: 'd-call' }, h('div', {}, h('strong', {}, e.name), h('span', { class: 'quiet' }, [e.service, e.property_city, e.status].filter(Boolean).join(' · '))),
      h('div', { class: 'row' }, ph ? A.out('Call', 'tel:' + ph, 'btn-plain') : null, wa ? A.out('WhatsApp', wa, 'btn-plain') : null,
        !ph && e.email ? A.out('Email', 'mailto:' + e.email, 'btn-plain') : null));
  }
  var STAGES = ['Design approved', 'Materials ordered', 'Making', 'Fitting at home', 'Finishing', 'Handed over'];
  function home(o) {
    var at = STAGES.indexOf(o.stage), next = o.payments.filter(function (p) { return !p.paid_on; }).sort(function (a, b) { return (a.due_on || '9') < (b.due_on || '9') ? -1 : 1; })[0];
    return h('li', { class: 'd-home' }, h('div', { class: 'row spread' }, h('strong', {}, o.name || A.oref(o.id)), h('span', { class: 'pill on' }, o.stage)),
      h('ol', { class: 'd-steps', 'aria-label': 'Stage ' + (at + 1) + ' of 6' }, STAGES.map(function (s, k) { return h('li', { class: k < at ? 'done' : k === at ? 'now' : '' , title: s }); })),
      h('p', { class: 'quiet' }, [o.service, A.rupees(o.value), next ? 'next payment ' + A.rupees(next.amount) + (next.due_on ? ' by ' + A.day(next.due_on) : '') : 'all paid'].filter(Boolean).join(' · ')));
  }

  // The day's list as a WhatsApp message to the owner's own number
  function summary() {
    var t = [hello + ', ' + name + '. Today, ' + A.day(today) + ':',
      '• ' + (c.new || 0) + ' new enquiries, ' + (c.due_today || 0) + ' follow-ups due, ' + (c.overdue || 0) + ' overdue',
      '• ' + waitingQuotes.length + ' quotations waiting for an answer (' + A.rupees(waitingValue) + ')',
      '• ' + open.length + ' homes in progress',
      '• To collect this week: ' + A.rupees(sum(dueSoon)) + (late.length ? ', late: ' + A.rupees(sum(late)) : '')];
    if (enq.rows.length) t.push('', 'Call today:'); enq.rows.forEach(function (e) { t.push('- ' + e.name + (e.service ? ', ' + e.service : '') + (e.phone_e164 ? ', ' + A.showPhone(e.phone_e164) : '')); });
    return t.join('\n');
  }

  root.append(
    h('h1', { id: 'today-h' }, hello + ', ' + name),
    h('p', { class: 'quiet' }, new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' })),
    A.onSubmit(h('form', { class: 'row d-find', role: 'search' }, 
      h('input', { id: 'find-c', type: 'search', 'aria-label': 'Find a customer by name or mobile number', maxlength: 80, placeholder: 'Find a customer: name or mobile number', autocomplete: 'off' }), A.submit('Find', 'btn-plain')),
      async function () { var v = document.getElementById('find-c').value.trim(); A.go('customers', v ? { q: v } : null); }),
    h('h2', {}, 'To do today'),
    h('div', { class: 'd-tiles' },
      tile(c.new || 0, 'New enquiries', '#/enquiries?view=New', c.new > 0),
      tile(c.due_today || 0, 'Follow-ups due today', '#/enquiries?view=due', c.due_today > 0),
      tile(c.overdue || 0, 'Overdue follow-ups', '#/enquiries?view=overdue', c.overdue > 0),
      tile(waitingQuotes.length, 'Quotations waiting', '#/quotes', false, waitingQuotes.length ? A.rupees(waitingValue) : null),
      tile(waitingReviews, 'Reviews to approve', '#/reviews', waitingReviews > 0)),
    enq.rows.length ? h('div', { class: 'box' }, h('h3', {}, 'Call these first'), h('ul', { class: 'd-calls' }, enq.rows.map(call)),
      h('p', {}, h('a', { href: '#/enquiries' }, 'All of today\'s enquiries (' + enq.total + ')'))) : h('p', { class: 'box' }, 'Nothing waiting today. New enquiries from the website appear here.'),
    h('h2', {}, 'Money'),
    h('div', { class: 'd-tiles' },
      tile(A.rupees(sum(dueSoon)), 'To collect in the next 7 days', '#/orders', dueSoon.length > 0, dueSoon.length + (dueSoon.length === 1 ? ' payment' : ' payments')),
      tile(A.rupees(sum(late)), 'Late payments', '#/orders', late.length > 0, late.length ? late.map(function (x) { return x.o.name; }).join(', ') : 'none'),
      tile(A.rupees(toCollect), 'Still to collect on all orders', '#/orders')),
    h('h2', {}, 'Homes in progress (' + open.length + ')'),
    open.length ? h('ul', { class: 'd-homes' }, open.map(home)) : h('p', { class: 'box' }, 'No homes in progress. When a customer accepts a quotation, the order appears here.'),
    h('h2', {}, 'This month'),
    h('div', { class: 'd-tiles' }, tile(now.enq, 'Enquiries', '#/enquiries?view=all'), tile(now.sent, 'Quotations sent', '#/quotes'), tile(now.won, 'Orders won', '#/orders', false, now.value ? A.rupees(now.value) : null)),
    h('details', { class: 'box' }, h('summary', {}, 'The last six months'),
      h('table', { class: 'd-table' }, h('thead', {}, h('tr', {}, h('th', {}, 'Month'), h('th', { class: 'n' }, 'Enquiries'), h('th', { class: 'n' }, 'Quotations sent'), h('th', { class: 'n' }, 'Orders'), h('th', { class: 'n' }, 'Order value'))),
        h('tbody', {}, stats.slice().reverse().map(function (s) { return h('tr', {}, h('td', {}, monthName(s.m)), h('td', { class: 'n' }, String(s.enq)), h('td', { class: 'n' }, String(s.sent)), h('td', { class: 'n' }, String(s.won)), h('td', { class: 'n' }, A.rupees(s.value))); })))),
    h('div', { class: 'row', style: 'margin-top:1rem' }, A.out('Send me this list on WhatsApp', A.wa(set.whatsapp || '918374436496', summary()), 'btn-berry')),
    h('p', { class: 'small' }, 'Opens WhatsApp with today\'s list addressed to your own number. Nothing is sent until you press send.'));
});
