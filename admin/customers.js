/* Customers: find anyone by name or mobile number, and see everything done for them in one place:
   enquiries, quotations, homes in progress and handed over, payments, and sales entered by hand.
   The summary can be printed (or saved as PDF) or sent on WhatsApp for the customer: it never shows costs or profit. */
A.add('customers', 'Customers', async function (root) {
  var h = A.h, settings = {};
  (await A.db(A.sb.from('site_settings').select('key,value'))).forEach(function (s) { settings[s.key] = s.value; });
  var STAGES = ['Design approved', 'Materials ordered', 'Making', 'Fitting at home', 'Finishing', 'Handed over'];
  var COMPANY = { name: 'MANA SRINIDHI INFRA INTERIORS', owner: settings.owner_name || 'Vunnam Mahendra', phone: settings.phone || '+91 83744 36496', email: settings.email || 'umahendra1993@gmail.com' };

  // Puts a screen together: lists are opened out and empty parts left out (replaceChildren would print them as text)
  function put() { root.replaceChildren.apply(root, Array.prototype.slice.call(arguments).flat(2).filter(function (x) { return x !== null && x !== undefined && x !== false; })); }
  function paid(o) { return o.payments.reduce(function (s, p) { return s + (p.paid_on ? Number(p.amount) : 0); }, 0); }
  // Still to pay: the order value less what is paid (payment stages may not be set up yet)
  function owed(o) { return Math.max(0, Number(o.value) - paid(o)); }
  function done(o) { return o.stage === 'Handed over'; }
  function sum(list, f) { return list.reduce(function (s, x) { return s + f(x); }, 0); }
  function tile(n, label, small) { return h('div', { class: 'd-tile' }, h('b', {}, String(n)), h('span', {}, label), small ? h('small', {}, small) : null); }
  function contact(c, name) {
    var ph = c.phone, wa = A.phone(ph);
    return [ph ? A.out('Call', 'tel:' + ph, 'btn-plain') : null, wa ? A.out('WhatsApp', A.wa(ph, 'Hello ' + name + ', this is ' + COMPANY.owner + ' from ' + COMPANY.name + '.'), 'btn-plain') : null,
      c.email ? A.out('Email', 'mailto:' + c.email, 'btn-plain') : null];
  }

  /* ---- The search and the list ---- */
  async function search(q) {
    var box = A.input(q, { type: 'search', maxlength: 80, autocomplete: 'off', placeholder: 'For example: Lakshmi, or 0015' });
    var r = await A.db(A.sb.rpc('owner_customers', { p_q: q || null, p_limit: 30 }));
    if (q && r.rows.length === 1) return open(r.rows[0].key, '');   // one match: straight to them
    put(h('h1', {}, 'Customers'),
      A.onSubmit(h('form', { class: 'box', role: 'search' }, h('div', { class: 'fields' }, A.field('Name or mobile number', box, { wide: true, hint: 'Part of a name, 4 or more digits of the number (any part of it), an email, or a reference like MS-BD7YLE.' })),
        h('div', { class: 'row', style: 'margin-top:.6rem' }, A.submit('Search', 'btn-berry'), q ? A.btn('Show everyone', function () { A.go('customers'); }, 'btn-plain') : null)),
        async function () { A.go('customers', box.value.trim() ? { q: box.value.trim() } : null); }),
      h('h2', {}, q ? (r.total ? r.total + (r.total === 1 ? ' customer found' : ' customers found') : 'Nobody found') : 'Latest customers'),
      r.rows.length ? h('ul', { class: 'c-list' }, r.rows.map(function (c) {
        var bits = [c.enquiries && c.enquiries + (c.enquiries === 1 ? ' enquiry' : ' enquiries'), c.quotations && c.quotations + (c.quotations === 1 ? ' quotation' : ' quotations'),
          c.orders && c.orders + (c.orders === 1 ? ' home' : ' homes') + (c.handed_over ? ' (' + c.handed_over + ' handed over)' : ''), c.sales && c.sales + (c.sales === 1 ? ' sale' : ' sales'), Number(c.value) ? A.rupees(c.value) : null].filter(Boolean);
        return h('li', {}, h('a', { class: 'c-card', href: '#/customers?' + new URLSearchParams({ k: c.key, q: q || '' }) },
          h('strong', {}, c.name), h('span', { class: 'quiet' }, [c.phone && A.showPhone(c.phone), c.email].filter(Boolean).join(' · ') || 'No phone or email'),
          h('span', {}, bits.join(' · ')), h('small', { class: 'quiet' }, 'Last: ' + A.day(c.last_at))));
      })) : h('p', { class: 'box' }, q ? 'Check the spelling, or try the last 4 digits of their number.' : 'No customers yet. Enquiries, quotations and sales appear here.'),
      r.total > r.rows.length ? h('p', { class: 'small' }, 'Showing the ' + r.rows.length + ' most recent. Type a name or number to find the others.') : null);
  }

  /* ---- One customer ---- */
  async function open(key, q) {
    var c = await A.db(A.sb.rpc('owner_customer', { p_key: key }));
    if (!c) throw new Error('That customer was not found. They may have been deleted.');
    var name = c.name, orders = c.orders, sales = c.sales;
    var value = sum(orders, function (o) { return Number(o.value); }) + sum(sales, function (j) { return Number(j.sale); });
    var gotPaid = sum(orders, paid), stillOwed = sum(orders, owed);
    var cost = sum(orders, function (o) { return Number(o.material || 0) + Number(o.labour || 0); }) + sum(sales, function (j) { return Number(j.material) + Number(j.labour); });
    var handed = orders.filter(done), going = orders.filter(function (o) { return !done(o); });

    function orderBox(o) {
      var at = STAGES.indexOf(o.stage);
      return h('article', { class: 'box' + (done(o) ? '' : ' hot') },
        h('div', { class: 'row spread' }, h('h3', {}, o.service || 'Order ' + A.oref(o.id)), h('span', { class: 'pill' + (done(o) ? ' done' : ' on') }, o.stage)),
        h('ol', { class: 'd-steps', 'aria-label': 'Stage ' + (at + 1) + ' of 6' }, STAGES.map(function (s, k) { return h('li', { class: k < at ? 'done' : k === at ? 'now' : '', title: s }); })),
        h('p', { class: 'quiet' }, ['Order ' + A.oref(o.id), o.ref, o.city, 'started ' + A.day(o.accepted_at), done(o) && o.stage_at ? 'handed over ' + A.day(o.stage_at) : null].filter(Boolean).join(' · ')),
        h('p', {}, 'Value ' + A.rupees(o.value) + ' · paid ' + A.rupees(paid(o)) + ' · ', owed(o) ? h('strong', {}, 'still to pay ' + A.rupees(owed(o))) : 'fully paid'),
        (o.material || o.labour) ? h('p', { class: 'small' }, 'Your costs (not shown to the customer): material ' + A.rupees(o.material) + ', labour ' + A.rupees(o.labour) + ', profit ' + A.rupees(o.value - o.material - o.labour)) : null,
        o.items && o.items.length ? h('details', {}, h('summary', {}, 'What was done (' + o.items.length + (o.items.length === 1 ? ' item)' : ' items)')),
          h('ul', {}, o.items.map(function (i) { return h('li', {}, i.name + ' · ' + i.qty + ' ' + i.unit); }))) : null,
        h('div', { class: 'row', style: 'margin-top:.5rem' }, A.out('Open in Orders', '#/orders', 'btn-plain'), A.out('Quotation', '#/quotes?open=' + o.grp, 'btn-plain'), o.news ? h('span', { class: 'quiet' }, o.news + ' news posted') : null));
    }

    // What the customer is sent or handed: the work, its value and payments. Never costs or profit.
    function message() {
      var t = ['Hello ' + name + ',', 'Here is a summary of the work ' + COMPANY.name + ' has done for you, as of ' + A.day(A.today()) + ':', ''];
      orders.slice().reverse().forEach(function (o) {
        t.push('• ' + (o.service || 'Order ' + A.oref(o.id)) + (o.city ? ', ' + o.city : '') + (o.ref ? ' (' + o.ref + ')' : '') + ': ' + (done(o) ? 'handed over ' + A.day(o.stage_at) : 'in progress, ' + o.stage.toLowerCase()));
        t.push('  Value ' + A.rupees(o.value) + ', paid ' + A.rupees(paid(o)) + (owed(o) ? ', still to pay ' + A.rupees(owed(o)) : ', fully paid'));
      });
      sales.slice().reverse().forEach(function (j) { t.push('• ' + (j.service || 'Work') + ', ' + A.day(j.job_date) + ': ' + A.rupees(j.sale)); });
      t.push('', 'Total work: ' + A.rupees(value) + (stillOwed ? '. Still to pay: ' + A.rupees(stillOwed) + '.' : '.'), '', 'Thank you. ' + COMPANY.owner + ', ' + COMPANY.phone);
      return t.join('\n');
    }
    function print() {
      var p = document.getElementById('print');
      var rows = orders.slice().reverse().map(function (o) {
        return h('tr', {}, h('td', {}, h('strong', {}, o.service || 'Order ' + A.oref(o.id)), o.city ? ', ' + o.city : '', o.ref ? h('div', { class: 'small' }, o.ref) : null,
            o.items && o.items.length ? h('div', { class: 'small' }, o.items.map(function (i) { return i.name; }).join(', ')) : null),
          h('td', {}, 'Started ' + A.day(o.accepted_at), h('br'), done(o) ? 'Handed over ' + A.day(o.stage_at) : 'In progress: ' + o.stage),
          h('td', { class: 'n' }, A.rupees(o.value)), h('td', { class: 'n' }, A.rupees(paid(o))), h('td', { class: 'n' }, A.rupees(owed(o))));
      }).concat(sales.slice().reverse().map(function (j) {
        return h('tr', {}, h('td', {}, h('strong', {}, j.service || 'Work')), h('td', {}, A.day(j.job_date)), h('td', { class: 'n' }, A.rupees(j.sale)), h('td', { class: 'n' }, '-'), h('td', { class: 'n' }, '-'));
      }));
      p.replaceChildren(h('div', { class: 'q-head' }, h('div', {},
          h('img', { src: '../assets/img/logo-full.webp', alt: COMPANY.name, class: 'q-logo' }), COMPANY.owner, h('br'), COMPANY.phone, h('br'), COMPANY.email),
          h('div', {}, h('h1', {}, 'Work summary'), A.day(A.today()))),
        h('p', {}, 'For: ', h('strong', {}, name), c.phone ? ', ' + A.showPhone(c.phone) : '', c.email ? ', ' + c.email : ''),
        h('table', { style: 'margin-top:5mm' }, h('thead', {}, h('tr', {}, h('th', {}, 'Work'), h('th', {}, 'Dates'), h('th', { class: 'n' }, 'Value'), h('th', { class: 'n' }, 'Paid'), h('th', { class: 'n' }, 'Still to pay'))),
          h('tbody', {}, rows, h('tr', { class: 'q-total' }, h('td', { colspan: 2, class: 'n' }, 'Total'), h('td', { class: 'n' }, A.rupees(value)), h('td', { class: 'n' }, A.rupees(gotPaid)), h('td', { class: 'n' }, A.rupees(stillOwed))))),
        h('p', { class: 'words' }, 'Thank you for choosing ' + COMPANY.name + '.'));
      var old = document.title; document.title = 'Work summary ' + name; window.print(); document.title = old;
    }

    var wa = A.phone(c.phone);
    put(
      h('p', { class: 'no-print' }, h('a', { href: '#/customers' + (q ? '?' + new URLSearchParams({ q: q }) : '') }, q ? '← Back to the search' : '← All customers')),
      h('h1', { id: 'cust-h' }, name),
      h('p', { class: 'quiet' }, [c.phone && A.showPhone(c.phone), c.email].filter(Boolean).join(' · ') || 'No phone or email saved'),
      h('div', { class: 'row' }, contact(c, name)),
      h('h2', {}, 'Summary'),
      h('div', { class: 'd-tiles' },
        tile(handed.length + sales.length, 'Work handed over', sales.length ? handed.length + ' homes, ' + sales.length + ' by hand' : null),
        tile(going.length, 'In progress'),
        tile(A.rupees(value), 'Total work value'),
        tile(A.rupees(gotPaid), 'Paid'),
        h('div', { class: 'd-tile' + (stillOwed ? ' hot' : '') }, h('b', {}, A.rupees(stillOwed)), h('span', {}, 'Still to pay')),
        cost ? tile(A.rupees(value - cost), 'Your profit', 'from your costs in Sales') : null),
      (orders.length || sales.length) ? h('div', { class: 'row', style: 'margin-top:1rem' },
        A.btn('Print or save PDF for the customer', print, 'btn-berry'),
        wa ? A.out('Send the summary on WhatsApp', A.wa(c.phone, message())) : c.email ? A.out('Send the summary by email', 'mailto:' + c.email + '?subject=' + encodeURIComponent('Your work summary from ' + COMPANY.name) + '&body=' + encodeURIComponent(message())) : null) : null,
      (orders.length || sales.length) ? h('p', { class: 'small' }, 'The customer copy shows the work, dates, value and payments. Your costs and profit are never in it.') : null,
      h('h2', {}, 'Homes and work (' + (orders.length + sales.length) + ')'),
      orders.length ? orders.map(orderBox) : null,
      sales.length ? h('div', { class: 'box' }, h('h3', {}, 'Sales entered by hand'), h('div', { class: 'scroll' }, h('table', {},
        h('thead', {}, h('tr', {}, h('th', {}, 'Date'), h('th', {}, 'Work'), h('th', { class: 'n' }, 'Sale'), h('th', { class: 'n' }, 'Profit'))),
        h('tbody', {}, sales.map(function (j) { return h('tr', {}, h('td', {}, A.day(j.job_date)), h('td', {}, j.service || ''), h('td', { class: 'n' }, A.rupees(j.sale)), h('td', { class: 'n' }, A.rupees(j.sale - j.material - j.labour))); })))),
        h('p', { class: 'small' }, 'From the Sales tab. These are matched by the name only, so check they are the same person.')) : null,
      !orders.length && !sales.length ? h('p', { class: 'box' }, 'No work yet. When this customer accepts a quotation, the home appears here.') : null,
      c.referred_by ? h('p', { class: 'box' }, 'Came through the "Refer a friend" link of ', h('a', { href: '#/customers?' + new URLSearchParams({ q: c.referred_by.ref }) }, c.referred_by.name + ' (' + c.referred_by.ref + ')'), '.') : null,
      c.referred.length ? h('div', { class: 'box' }, h('h3', {}, 'Sent you ' + c.referred.length + (c.referred.length === 1 ? ' new customer' : ' new customers')),
        h('ul', { class: 'c-rows' }, c.referred.map(function (r) {
          return h('li', {}, h('a', { href: '#/customers?' + new URLSearchParams({ q: r.ref }) }, r.name), ' · ' + [r.ref, A.day(r.at), r.service, r.status].filter(Boolean).join(' · '));
        })),
        wa ? h('div', { class: 'row', style: 'margin-top:.6rem' }, A.out('Say thank you on WhatsApp', A.wa(c.phone, 'Hello ' + name + ', thank you for recommending ' + COMPANY.name + ' to ' +
          c.referred.map(function (r) { return r.name; }).join(', ') + '. It means a lot to us. ' + COMPANY.owner), 'btn-plain')) : null) : null,
      h('h2', {}, 'Quotations (' + c.quotations.length + ')'),
      c.quotations.length ? h('ul', { class: 'c-rows' }, c.quotations.map(function (x) {
        return h('li', {}, h('a', { href: '#/quotes?open=' + x.grp }, A.qref(x)), ' · ', h('span', { class: 'pill' + (x.status === 'Accepted' ? ' done' : x.status === 'Sent' ? ' sent' : '') }, x.status), ' · ' + A.rupees(x.total) + ' · ' + A.day(x.quote_date));
      })) : h('p', { class: 'quiet' }, 'None.'),
      h('h2', {}, 'Enquiries (' + c.enquiries.length + ')'),
      c.enquiries.length ? h('ul', { class: 'c-rows' }, c.enquiries.map(function (e) {
        return h('li', {}, h('a', { href: '#/enquiries?' + new URLSearchParams({ view: 'all', q: e.ref }) }, e.ref), ' · ' + [A.day(e.at), e.service, e.city, e.status].filter(Boolean).join(' · '));
      })) : h('p', { class: 'quiet' }, 'None. This customer came through a quotation or sale entered by hand.'));
  }

  var key = A.param('k'), q = A.param('q') || '';
  if (key) return open(key, q);
  return search(q);
});
