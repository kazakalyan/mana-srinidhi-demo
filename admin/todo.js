/* To do: every action waiting for the owner, in one list, by the day it is due.
   Overdue first, then today, the next 7 days and later. Each line says what to do, for whom, and opens the screen where it is done.
   Reads only; junk, not relevant and test records are left out. */
A.add('todo', 'To do', async function (root) {
  var h = A.h, today = A.today();
  var OPEN = ['New', 'Contacted', 'Qualified', 'Appointment requested', 'Appointment confirmed', 'Measured', 'Quote sent', 'Negotiating'];
  var r = await Promise.all([
    A.db(A.sb.from('enquiries').select('id,ref,name,phone_e164,phone,email,service,status,follow_up,visit_on,visit_time,created_at,source_page,junk')
      .in('status', OPEN).order('created_at', { ascending: false }).limit(3000)),
    A.db(A.sb.from('quotations').select('id,grp,revision,status,customer,phone,email,total,quote_date,valid_until,sent_at,enquiry_id')
      .in('status', ['Draft', 'Sent', 'Revision requested'])),
    A.db(A.sb.rpc('owner_orders')),
    A.db(A.sb.from('reviews').select('id,name,created_at').eq('status', 'waiting'))
  ]);
  var enq = r[0].filter(function (e) { return !e.junk; }), quotes = r[1], orders = r[2].filter(function (o) { return !o.junk && o.status === 'active'; }), reviews = r[3];
  var byEnq = {}; enq.forEach(function (e) { byEnq[e.id] = e; });

  function day(d) { return /T/.test(d) ? new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) : String(d).slice(0, 10); }
  function plus(d, n) { var x = new Date(day(d) + 'T12:00:00+05:30'); x.setDate(x.getDate() + n); return x.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); }
  var items = [];
  function add(due, kind, what, who, href, contact, extra) { items.push({ due: due, kind: kind, what: what, who: who, href: href, contact: contact, extra: extra }); }

  // Enquiries: reply to new ones within a day, follow-ups on their date, site visits the day before, service requests within 2 days
  enq.forEach(function (e) {
    var href = '#/enquiries?' + new URLSearchParams({ view: 'all', q: e.ref }), who = e.name + ' (' + e.ref + ')', c = { phone: e.phone_e164 || e.phone, email: e.email, name: e.name, ref: e.ref };
    var service = /^Service request/.test(e.source_page || '');
    if (e.status === 'New') add(plus(e.created_at, service ? 2 : 1), service ? 'Service' : 'Enquiry', service ? 'Service request: call and fix a visit' : 'Reply to a new enquiry', who, href, c, [e.service, 'came ' + A.day(e.created_at)].filter(Boolean).join(' · '));
    if (e.follow_up && e.status !== 'New') add(e.follow_up, 'Follow-up', 'Follow up (' + e.status + ')', who, href, c, e.service);
    if (e.visit_on && ['New', 'Contacted', 'Qualified', 'Appointment requested'].indexOf(e.status) >= 0) add(plus(e.visit_on, -1), 'Visit', 'Confirm the site visit ' + (e.visit_time ? 'booked for ' + A.day(e.visit_on) + ' at ' + e.visit_time : 'asked for ' + A.day(e.visit_on)), who, href, c, e.service);
  });
  // Quotations: finish drafts, make revisions, ask about sent ones after 3 days, and watch the last date
  quotes.forEach(function (q) {
    if (q.enquiry_id && !byEnq[q.enquiry_id]) return;   // its enquiry is won, lost or junk: nothing to do
    var e = byEnq[q.enquiry_id], href = '#/quotes?open=' + (q.grp || q.id), who = q.customer + ' (' + A.qref(q) + ')', c = { phone: (e && (e.phone_e164 || e.phone)) || q.phone, email: (e && e.email) || q.email, name: q.customer };
    if (q.status === 'Draft') add(plus(q.quote_date || today, 2), 'Quotation', 'Finish and send the quotation', who, href, c, A.rupees(q.total));
    if (q.status === 'Revision requested') add(today, 'Quotation', 'Make the revision the customer asked for', who, href, c, A.rupees(q.total));
    if (q.status === 'Sent') {
      add(plus(q.sent_at || q.quote_date, 3), 'Quotation', 'Ask if they have decided on the quotation', who, href, c, A.rupees(q.total) + ' · sent ' + A.day(q.sent_at || q.quote_date));
      if (q.valid_until && q.valid_until <= plus(today, 7)) add(q.valid_until, 'Quotation', q.valid_until < today ? 'The quotation has expired: send a new one or close it' : 'The quotation ends on ' + A.day(q.valid_until), who, href, c, A.rupees(q.total));
    }
  });
  // Orders: payments on their due date, news for the customer every 10 days, warranty card at handover
  orders.forEach(function (o) {
    var href = '#/orders', who = (o.name || A.oref(o.id)) + (o.ref ? ' (' + o.ref + ')' : ''), c = { phone: o.phone_e164 || o.phone, email: o.email, name: o.name };
    o.payments.forEach(function (p) { if (!p.paid_on && p.due_on) add(p.due_on, 'Payment', 'Collect ' + A.rupees(p.amount) + ' (' + p.label + ')', who, href, c, 'Order ' + A.oref(o.id)); });
    var unpaidNoDate = o.payments.filter(function (p) { return !p.paid_on && !p.due_on; });
    if (o.done && unpaidNoDate.length) add(plus(o.stage_at || o.accepted_at, 3), 'Payment', 'Handed over with ' + A.rupees(unpaidNoDate.reduce(function (s, p) { return s + Number(p.amount); }, 0)) + ' still to collect', who, href, c);
    if (!o.done) add(plus(o.stage_at || o.accepted_at, 10), 'Order', 'Post news or move the stage (now: ' + o.stage + ')', who, href, c, 'since ' + A.day(o.stage_at || o.accepted_at));
    if (!o.payments.length) add(plus(o.accepted_at, 2), 'Payment', 'Set the payment stages', who, href, c, A.rupees(o.value));
    if (o.done && !o.warranty_months) add(plus(o.stage_at || o.accepted_at, 3), 'Order', 'Give the warranty card', who, href, c);
  });
  if (reviews.length) add(day(reviews.reduce(function (m, x) { return x.created_at < m ? x.created_at : m; }, reviews[0].created_at)), 'Review', 'Approve or reject ' + reviews.length + (reviews.length === 1 ? ' review' : ' reviews'), 'Website visitors', '#/reviews');

  items.sort(function (a, b) { return a.due < b.due ? -1 : a.due > b.due ? 1 : a.kind < b.kind ? -1 : 1; });
  var week = plus(today, 7);
  var groups = [['Overdue', function (x) { return x.due < today; }, true], ['Today', function (x) { return x.due === today; }, true],
    ['Next 7 days', function (x) { return x.due > today && x.due <= week; }], ['Later', function (x) { return x.due > week; }]];
  var show = A.param('show') || 'all', kinds = ['All'].concat(['Enquiry', 'Follow-up', 'Visit', 'Service', 'Quotation', 'Payment', 'Order', 'Review'].filter(function (k) { return items.some(function (x) { return x.kind === k; }); }));
  var kind = A.param('kind') || 'All';

  function line(x) {
    var d = x.contact && A.phone(x.contact.phone), hello = x.contact ? 'Hello ' + (x.contact.name || '') + ', this is MANA SRINIDHI INFRA INTERIORS' + (x.contact.ref ? ' about your enquiry ' + x.contact.ref : '') + '.' : '';
    var late = x.due < today ? Math.round((new Date(today) - new Date(x.due)) / 864e5) : 0;
    return h('li', { class: 'box todo-item' + (late ? ' hot' : '') },
      h('div', { class: 'row spread' }, h('strong', {}, x.what), h('span', { class: 'pill' + (late ? ' on' : '') }, late ? late + (late === 1 ? ' day late' : ' days late') : x.due === today ? 'Today' : x.due === plus(today, 1) ? 'Tomorrow' : A.day(x.due))),
      h('p', {}, x.who, x.extra ? h('span', { class: 'quiet' }, ' · ' + x.extra) : null),
      h('div', { class: 'row' }, A.out('Open', x.href, 'btn-berry'),
        d ? A.out('Call ' + A.showPhone(x.contact.phone), 'tel:+' + d, 'btn-plain') : null,
        d ? A.out('WhatsApp', A.wa(x.contact.phone, hello), 'btn-plain') : null,
        !d && x.contact && x.contact.email ? A.out('Email', 'mailto:' + x.contact.email, 'btn-plain') : null));
  }
  var list = items.filter(function (x) { return kind === 'All' || x.kind === kind; });
  var counts = groups.map(function (g) { return list.filter(g[1]).length; });
  root.replaceChildren(h('div', {}, h('h1', { id: 'todo-h' }, 'To do'),
    h('p', { class: 'quiet' }, items.length ? items.length + ' things waiting. Overdue first. Junk, not relevant and test records are left out.' : 'Nothing waiting. Well done.'),
    h('div', { class: 'd-tiles' }, groups.map(function (g, i) {
      return h('a', { class: 'd-tile' + (g[2] && counts[i] ? ' hot' : ''), href: '#/todo?' + new URLSearchParams({ show: g[0], kind: kind }) }, h('b', {}, String(counts[i])), h('span', {}, g[0]));
    })),
    kinds.length > 2 ? h('nav', { class: 'row', 'aria-label': 'Kind of work' }, kinds.map(function (k) {
      return h('a', { class: 'btn ' + (k === kind ? 'btn-berry' : 'btn-plain'), href: '#/todo?' + new URLSearchParams({ show: show, kind: k }), 'aria-current': k === kind ? 'page' : null }, k);
    })) : null,
    h('div', {}, groups.filter(function (g) { return show === 'all' || show === g[0]; }).map(function (g) {
      var xs = list.filter(g[1]);
      if (!xs.length) return null;
      return h('section', {}, h('h2', {}, g[0] + ' (' + xs.length + ')'), h('ul', { class: 'todo' }, xs.slice(0, 200).map(line)));
    }).filter(Boolean)),
    show !== 'all' ? h('p', {}, h('a', { href: '#/todo?' + new URLSearchParams({ kind: kind }) }, 'Show everything')) : null));
});
