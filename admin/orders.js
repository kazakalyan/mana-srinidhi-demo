/* Orders: work in progress. The owner moves each home through its stages, posts news and photos,
   and keeps the payment stages. The customer sees all of it on the website's "Track my home" page. */
A.add('orders', 'Orders', async function (root) {
  var h = A.h, STAGES = ['Design approved', 'Materials ordered', 'Making', 'Fitting at home', 'Finishing', 'Handed over'];
  var CUSTOMER = { 'Design approved': 'Design approved', 'Materials ordered': 'Materials ordered', 'Making': 'Being made', 'Fitting at home': 'Fitting at your home', 'Finishing': 'Finishing touches', 'Handed over': 'Handed over' };
  var list = [], links = {};
  function trackLink(o) { return new URL('../track/?ref=' + encodeURIComponent(o.ref), location.href).href; }
  async function load() {
    var r = await Promise.all([A.db(A.sb.rpc('owner_orders')), A.db(A.sb.from('site_settings').select('key,value').in('key', ['google_review', 'facebook', 'justdial', 'sulekha', 'owner_name', 'phone', 'email']))]);
    list = r[0]; links = {}; r[1].forEach(function (x) { links[x.key] = x.value; }); draw();
  }
  // Asks every customer the same way, happy or not: review sites do not allow asking only happy customers
  function reviewAsk(o) {
    var where = [['Google', links.google_review], ['Facebook', links.facebook], ['Justdial', links.justdial], ['Sulekha', links.sulekha]].filter(function (x) { return x[1]; });
    return 'Hello ' + (o.name || '') + ', thank you for choosing us for your ' + (o.service || 'home') + '. We would like to hear how it went. Please write a few words here: ' + new URL('../reviews/', location.href).href +
      (where.length ? '\nOr on ' + where.map(function (x) { return x[0] + ': ' + x[1]; }).join('\n') : '');
  }
  // A receipt for one payment received: printed or saved as PDF, or sent on WhatsApp or email. Not a tax invoice.
  function paidSoFar(o) { return o.payments.reduce(function (s, p) { return s + (p.paid_on ? Number(p.amount) : 0); }, 0); }
  function receiptText(o, p) {
    return ['Payment receipt ' + A.rno(p.id) + ' from MANA SRINIDHI INFRA INTERIORS', 'Date: ' + A.day(p.paid_on), 'Received from: ' + (o.name || '') + (o.ref ? ' (' + o.ref + ')' : ''),
      'Amount: ' + A.rupees(p.amount) + ' (' + A.words(Number(p.amount)) + ')', 'For: ' + p.label + (p.part_of ? ' (part payment)' : '') + (o.service ? ', ' + o.service : ''),
      p.paid_by ? 'Paid by: ' + p.paid_by + (p.paid_ref ? ', transaction ID ' + p.paid_ref : '') : null,
      'Paid so far: ' + A.rupees(paidSoFar(o)) + ' of ' + A.rupees(o.value) + '. Still to pay: ' + A.rupees(Math.max(0, o.value - paidSoFar(o))) + '.', '', 'Thank you. ' + (links.owner_name || 'Vunnam Mahendra') + ', ' + (links.phone || '+91 83744 36496')].filter(function (x) { return x !== null; }).join('\n');
  }
  function printReceipt(o, p) {
    var pr = document.getElementById('print'), paid = paidSoFar(o);
    pr.replaceChildren(h('div', { class: 'q-head' }, h('div', {}, h('img', { src: '../assets/img/logo-full.webp', alt: 'MANA SRINIDHI INFRA INTERIORS', class: 'q-logo' }),
        links.owner_name || 'Vunnam Mahendra', h('br'), links.phone || '+91 83744 36496', h('br'), links.email || 'umahendra1993@gmail.com'),
        h('div', {}, h('h1', {}, 'Payment receipt'), 'No. ' + A.rno(p.id), h('br'), A.day(p.paid_on))),
      h('p', {}, 'Received from ', h('strong', {}, o.name || ''), o.ref ? ', reference ' + o.ref : '', o.service ? ', ' + o.service : '', '.'),
      h('p', { style: 'font-size:20pt;font-weight:800;margin:4mm 0 0' }, A.rupees(p.amount)), h('p', {}, A.words(Number(p.amount))),
      h('table', { style: 'margin-top:5mm' }, h('tbody', {}, [['For', p.label + (p.part_of ? ' (part payment)' : '')], ['Paid by', (p.paid_by || 'Not recorded') + (p.paid_ref ? ', transaction ID ' + p.paid_ref : '')],
        ['Order', A.oref(o.id) + ', value ' + A.rupees(o.value)], ['Paid so far', A.rupees(paid)], ['Still to pay', A.rupees(Math.max(0, o.value - paid))]].map(function (x) { return h('tr', {}, h('th', {}, x[0]), h('td', {}, x[1])); }))),
      h('p', { class: 'words' }, 'This is a receipt for a payment received. It is not a tax invoice.'));
    var old = document.title; document.title = 'Receipt ' + A.rno(p.id) + ' ' + (o.name || ''); window.print(); document.title = old;
  }
  // ---- Site expenses: what each home cost, with a photo of each bill, and the real profit
  var KINDS = ['Material', 'Labour', 'Transport', 'Other'];
  function expenses(o) {
    var spent = o.expenses.reduce(function (s, x) { return s + Number(x.amount); }, 0), profit = Number(o.value) - spent;
    function by(k) { return o.expenses.filter(function (x) { return x.kind === k; }).reduce(function (s, x) { return s + Number(x.amount); }, 0); }
    var dt = A.input(A.today(), { type: 'date' }), kd = A.pick(KINDS, 'Material'), wh = A.input('', { maxlength: 120, placeholder: 'For example: Plywood 18 mm, 10 sheets' }),
      am = A.input('', { inputmode: 'decimal' }), to = A.input('', { maxlength: 80, placeholder: 'Shop or person' }), file = h('input', { type: 'file', accept: 'image/*' });
    function tile(n, label, hot) { return h('div', { class: 'd-tile' + (hot ? ' hot' : '') }, h('b', {}, n), h('span', {}, label)); }
    return h('details', { class: 'box' }, h('summary', {}, 'Expenses and profit: spent ' + A.rupees(spent) + ', profit ' + A.rupees(profit)),
      h('div', { class: 'd-tiles' }, tile(A.rupees(by('Material')), 'Material'), tile(A.rupees(by('Labour')), 'Labour'), tile(A.rupees(by('Transport') + by('Other')), 'Transport and other'),
        tile(A.rupees(spent), 'Spent so far'), tile(A.rupees(profit), 'Profit' + (Number(o.value) ? ' (' + Math.round(profit * 100 / Number(o.value)) + '%)' : ''), profit < 0)),
      h('p', { class: 'small' }, 'Only you see this. The job in Sales takes these costs, so your monthly profit there is the real one.'),
      A.onSubmit(h('form', { class: 'box' }, h('h4', {}, 'Add an expense'), h('div', { class: 'fields', style: 'margin:0' }, A.field('Date', dt), A.field('Kind', kd), A.field('What', wh, { wide: true }),
          A.field('Amount ₹', am), A.field('Paid to (optional)', to), A.field('Photo of the bill (optional)', file, { wide: true, hint: 'Take a photo with the camera or pick one. Bills are shown only in this app, never on the website.' })),
        h('div', { class: 'row', style: 'margin-top:.6rem' }, A.submit('Add expense', 'btn-berry'))), async function () {
        if (!wh.value.trim()) { wh.focus(); throw new Error('Please write what it was for.'); }
        var v = A.checkNum(am, { label: 'amount', min: 1, max: 99999999, dp: 2, need: true, eg: '30,000' });
        if (dt.value && dt.value > A.today()) { dt.focus(); throw new Error('The date cannot be in the future.'); }
        var ph = file.files[0] ? await A.upload(file.files[0], 'bills/' + o.id + '/' + (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2))) : null;
        await A.db(A.sb.from('order_expenses').insert({ order_id: o.id, spent_on: dt.value || A.today(), kind: kd.value, what: wh.value.trim(), amount: v, paid_to: to.value.trim() || null,
          photo: ph && ph.path, width: ph && ph.width, height: ph && ph.height }));
        A.say('Expense added'); await load();
      }),
      o.expenses.length ? h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Date'), h('th', {}, 'What'), h('th', { class: 'n' }, 'Amount'), h('th', {}, 'Bill'), h('th', {}))),
        h('tbody', {}, o.expenses.map(function (x) {
          return h('tr', {}, h('td', {}, A.day(x.spent_on)), h('td', {}, h('strong', {}, x.what), h('div', { class: 'small' }, [x.kind, x.paid_to].filter(Boolean).join(' · '))),
            h('td', { class: 'n' }, A.rupees(x.amount)),
            h('td', {}, x.photo ? h('a', { href: A.photo(x.photo), target: '_blank', rel: 'noopener' }, h('img', { class: 'thumb', src: A.photo(x.photo, true), alt: 'Bill: ' + x.what })) : '-'),
            h('td', {}, A.btn('Delete', async function () {
              if (!confirm('Delete this expense' + (x.photo ? ' and its bill photo' : '') + '?')) return;
              await A.db(A.sb.from('order_expenses').delete().eq('id', x.id)); if (x.photo) await A.removePhotos([x.photo]); A.say('Deleted'); await load();
            }, 'btn-plain')));
        })))) : h('p', { class: 'quiet' }, 'No expenses yet.'));
  }

  // ---- Warranty card at handover: the owner's own months and words, printed or sent
  function warrantyEnd(o) {
    if (!o.warranty_months || !o.stage_at) return null;
    var d = new Date(new Date(o.stage_at).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) + 'T00:00:00+05:30'); d.setMonth(d.getMonth() + o.warranty_months);
    return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  }
  function warrantyText(o) {
    return ['Warranty card from MANA SRINIDHI INFRA INTERIORS', 'For: ' + (o.name || '') + (o.ref ? ' (' + o.ref + ')' : ''), 'Work: ' + (o.service || 'Interiors') + (o.property_city ? ', ' + o.property_city : ''),
      'Handed over: ' + A.day(o.stage_at), 'Warranty: ' + o.warranty_months + ' months, until ' + A.day(warrantyEnd(o)), o.warranty_note ? 'Covers: ' + o.warranty_note : null,
      o.ref ? 'To ask for a service visit: ' + trackLink(o) : null, '', (links.owner_name || 'Vunnam Mahendra') + ', ' + (links.phone || '+91 83744 36496')].filter(function (x) { return x !== null; }).join('\n');
  }
  function printWarranty(o) {
    var pr = document.getElementById('print');
    pr.replaceChildren(h('div', { class: 'q-head' }, h('div', {}, h('img', { src: '../assets/img/logo-full.webp', alt: 'MANA SRINIDHI INFRA INTERIORS', class: 'q-logo' }),
        links.owner_name || 'Vunnam Mahendra', h('br'), links.phone || '+91 83744 36496', h('br'), links.email || 'umahendra1993@gmail.com'),
        h('div', {}, h('h1', {}, 'Warranty card'), o.ref || A.oref(o.id), h('br'), 'Handed over ' + A.day(o.stage_at))),
      h('p', {}, 'For ', h('strong', {}, o.name || ''), o.property_city ? ', ' + o.property_city : '', '.'),
      h('table', { style: 'margin-top:5mm' }, h('tbody', {}, [['Work', o.service || 'Interiors'], ['Warranty', o.warranty_months + ' months, until ' + A.day(warrantyEnd(o))], ['Covers', o.warranty_note || '']]
        .map(function (x) { return h('tr', {}, h('th', {}, x[0]), h('td', {}, x[1])); }))),
      o.items && o.items.length ? h('div', {}, h('h3', {}, 'What was done'), h('ul', {}, o.items.map(function (i) { return h('li', {}, i.name + ' · ' + i.qty + ' ' + i.unit); }))) : null,
      h('p', { class: 'words' }, 'For a service visit, call ' + (links.phone || '+91 83744 36496') + (o.ref ? ', or open Track my home on our website with your reference ' + o.ref + '.' : '.')));
    var old = document.title; document.title = 'Warranty card ' + (o.ref || A.oref(o.id)) + ' ' + (o.name || ''); window.print(); document.title = old;
  }
  function warranty(o) {
    var mo = A.input(o.warranty_months || '', { inputmode: 'numeric', maxlength: 3 }), nt = A.area(o.warranty_note || '', { maxlength: 600, rows: 2, placeholder: 'In your own words, for example what parts and what kind of faults' });
    var d = A.phone(o.phone_e164 || o.phone), set = o.warranty_months && o.stage_at;
    return h('details', { class: 'box', open: !set }, h('summary', {}, set ? 'Warranty: ' + o.warranty_months + ' months, until ' + A.day(warrantyEnd(o)) : 'Warranty card (not set yet)'),
      h('div', { class: 'fields', style: 'margin:0' }, A.field('Warranty in months', mo, { hint: 'Your own warranty. The card shows the end date from the handover date.' }), A.field('What it covers', nt, { wide: true })),
      h('div', { class: 'row', style: 'margin-top:.6rem' }, A.btn('Save warranty', async function () {
        var m = parseInt(mo.value, 10); if (!(m >= 1 && m <= 240)) { mo.focus(); throw new Error('Please type the months, 1 to 240.'); }
        if (!nt.value.trim()) { nt.focus(); throw new Error('Please write what the warranty covers.'); }
        await A.db(A.sb.rpc('set_warranty', { p_order: o.id, p_months: m, p_note: nt.value.trim() })); A.say('Warranty saved. The customer sees it on Track my home.'); await load();
      }, 'btn-berry'),
        set ? A.btn('Print warranty card', function () { printWarranty(o); }, 'btn-plain') : null,
        set && d ? A.out('Send warranty on WhatsApp', A.wa(o.phone_e164 || o.phone, warrantyText(o)), 'btn-plain') : null,
        set && !d && o.email ? A.out('Send warranty by email', 'mailto:' + o.email + '?subject=' + encodeURIComponent('Your warranty card') + '&body=' + encodeURIComponent(warrantyText(o)), 'btn-plain') : null));
  }

  function news(o) {
    var en = A.area('', { maxlength: 400, rows: 2 }), te = A.area('', { maxlength: 600, rows: 2, lang: 'te' }), file = h('input', { type: 'file', accept: 'image/*' });
    return h('details', { class: 'box' }, h('summary', {}, 'News and photos for the customer (' + o.updates.length + ')'),
      A.onSubmit(h('form', { class: 'fields' }, A.field('What happened? (short)', en, { wide: true, hint: 'For example: Kitchen cabinets are ready in the workshop. Fitting starts on Monday.' }),
        A.field('In Telugu (optional)', te, { wide: true }), A.field('Photo (optional)', file, { wide: true }), h('div', { class: 'row wide' }, A.submit('Post for the customer', 'btn-berry'))), async function () {
        if (!en.value.trim()) { en.focus(); throw new Error('Please write a short note.'); }
        var ph = file.files[0] ? await A.upload(file.files[0], 'track/' + o.id) : null;
        await A.db(A.sb.from('order_updates').insert({ order_id: o.id, note_en: en.value.trim(), note_te: te.value.trim() || null, photo: ph && ph.path, width: ph && ph.width, height: ph && ph.height }));
        A.say('Posted: the customer can see it'); await load();
      }),
      h('div', {}, o.updates.map(function (u) {
        return h('article', { class: 'box' }, h('div', { class: 'row', style: 'flex-wrap:nowrap' }, u.photo && h('img', { class: 'thumb', src: A.photo(u.photo, true), alt: '' }),
          h('div', {}, h('p', { class: 'quiet' }, A.day(u.at)), h('p', { class: 'words' }, u.note_en), u.note_te && h('p', { lang: 'te' }, u.note_te))),
          h('div', { class: 'row' }, A.btn('Delete', async function () {
            if (!confirm('Delete this news for the customer?')) return;
            await A.db(A.sb.from('order_updates').delete().eq('id', u.id)); if (u.photo) await A.removePhotos([u.photo]);
            A.say('Deleted'); await load();
          }, 'btn-plain')));
      })));
  }

  // The customer paid only part of a stage: the amount received becomes its own paid line with a receipt, and the stage keeps the balance
  function partBox(o, p) {
    var am = A.input('', { inputmode: 'decimal' }), pd = A.input(A.today(), { type: 'date', max: A.today() }),
      by = A.pick([['', 'Choose'], 'UPI', 'Cash', 'Bank transfer', 'Cheque', 'Card'], ''), tx = A.input('', { maxlength: 60, autocomplete: 'off' });
    return h('div', { class: 'part-pay', hidden: true }, h('h4', {}, 'Record a part payment for ' + p.label),
      h('p', { class: 'hint' }, 'The customer paid only part of ' + A.rupees(p.amount) + '? Type what arrived. It gets its own receipt, and this stage keeps the balance still to pay.'),
      h('div', { class: 'fields', style: 'margin:0' }, A.field('Amount received ₹', am), A.field('Day the money arrived', pd), A.field('How it was paid', by),
        A.field('Payment reference (optional)', tx, { hint: 'For UPI, the 12-digit UTR from the payment message. For a cheque, its number.' })),
      h('div', { class: 'row', style: 'margin-top:.6rem' }, A.btn('Save part payment', async function () {
        var amt = A.checkNum(am, { label: 'amount', min: 1, max: 999999999, dp: 2, need: true, eg: '25,000' });
        if (amt > Number(p.amount)) { am.focus(); throw new Error('That is more than this stage (' + A.rupees(p.amount) + '). Please check the amount.'); }
        if (!pd.value) { pd.focus(); throw new Error('Please choose the day the money arrived.'); }
        if (pd.value > A.today()) { pd.focus(); throw new Error('The paid date cannot be in the future.'); }
        if (tx.value.trim() && !/^[A-Za-z0-9 \/-]{4,60}$/.test(tx.value.trim())) { tx.focus(); throw new Error('The transaction ID can have only letters, numbers and - or /.'); }
        await A.db(A.sb.rpc('record_part_payment', { p_id: p.id, p_amount: amt, p_on: pd.value, p_by: by.value || null, p_ref: tx.value.trim() || null }));
        A.say(amt === Number(p.amount) ? 'Saved: the whole stage is now paid' : 'Saved: ' + A.rupees(amt) + ' received, ' + A.rupees(Number(p.amount) - amt) + ' still to pay'); await load();
      }, 'btn-berry')));
  }

  function pays(o) {
    var paid = o.payments.reduce(function (s, p) { return s + (p.paid_on ? Number(p.amount) : 0); }, 0);
    function row(p) {
      var lb = A.input(p.label || '', { maxlength: 80 }), am = A.input(p.amount === undefined ? '' : p.amount, { inputmode: 'decimal' }),
        du = A.input(p.due_on || '', { type: 'date' }), pd = A.input(p.paid_on || '', { type: 'date' }),
        by = A.pick([['', 'Choose'], 'UPI', 'Cash', 'Bank transfer', 'Cheque', 'Card'], p.paid_by || ''), tx = A.input(p.paid_ref || '', { maxlength: 60, autocomplete: 'off' });
      var d = A.phone(o.phone_e164 || o.phone);
      // Paid in parts: what already came in for this stage (each part is its own paid line with a receipt)
      var parts = p.id ? o.payments.filter(function (x) { return x.part_of === p.id; }) : [], inParts = parts.reduce(function (s, x) { return s + Number(x.amount); }, 0);
      var part = p.id && !p.paid_on ? partBox(o, p) : null;
      return h('div', { class: 'box' }, p.part_of ? h('p', { class: 'pill done' }, 'Part payment') : null,
        parts.length && !p.paid_on ? h('p', { class: 'part-sum' }, 'Paid in parts: ' + A.rupees(inParts) + ' of ' + A.rupees(inParts + Number(p.amount)) + '. The amount below is the balance still due.') : null,
        h('div', { class: 'fields', style: 'margin:0' }, A.field('Stage', lb), A.field('Amount ₹', am), A.field('Due by', du), A.field('Paid on (leave empty if not paid)', pd),
          A.field('Paid by', by), A.field('Transaction ID or cheque number (optional)', tx, { hint: 'For UPI, the 12-digit UTR from the payment message.' })),
        h('div', { class: 'row', style: 'margin-top:.6rem' }, A.btn(p.id ? 'Save' : 'Add', async function () {
          var amt = A.checkNum(am, { label: 'amount', min: 1, max: 999999999, dp: 2, need: true, eg: '24,560' });
          var others = o.payments.reduce(function (s, x) { return s + (x.id === p.id ? 0 : Number(x.amount)); }, 0);
          if (Number(o.value) && others + amt > Number(o.value)) { am.focus(); throw new Error('The stages would add up to ' + A.rupees(others + amt) + ', more than the order value ' + A.rupees(o.value) + '. Please check the amount.'); }
          if (pd.value && pd.value > A.today()) { pd.focus(); throw new Error('The paid date cannot be in the future.'); }
          if (pd.value && tx.value.trim() && !/^[A-Za-z0-9 \/-]{4,60}$/.test(tx.value.trim())) { tx.focus(); throw new Error('The transaction ID can have only letters, numbers and - or /.'); }
          var v = { label: lb.value.trim(), amount: amt, due_on: du.value || null, paid_on: pd.value || null, paid_by: pd.value ? by.value || null : null, paid_ref: pd.value ? tx.value.trim() || null : null };
          if (!v.label) { lb.focus(); throw new Error('Please name this stage, for example Booking advance.'); }
          if (p.id) await A.db(A.sb.from('order_payments').update(v).eq('id', p.id));
          else await A.db(A.sb.from('order_payments').insert(Object.assign({ order_id: o.id, sort: o.payments.length }, v)));
          A.say('Saved'); await load();
        }, 'btn-berry'), part && A.btn('Record a part payment', function () { part.hidden = !part.hidden; if (!part.hidden) part.querySelector('input').focus(); }, 'btn-plain'),
          p.id && A.btn('Delete', async function () { if (!confirm('Delete this payment stage?')) return; await A.db(A.sb.from('order_payments').delete().eq('id', p.id)); A.say('Deleted'); await load(); }, 'btn-plain')),
        part,
        p.id && p.paid_on ? h('div', { class: 'row', style: 'margin-top:.5rem' }, h('span', { class: 'pill done' }, 'Receipt ' + A.rno(p.id)),
          A.btn('Print or save receipt', function () { printReceipt(o, p); }, 'btn-plain'),
          d ? A.out('Send receipt on WhatsApp', A.wa(o.phone_e164 || o.phone, receiptText(o, p)), 'btn-plain')
            : o.email ? A.out('Send receipt by email', 'mailto:' + o.email + '?subject=' + encodeURIComponent('Receipt ' + A.rno(p.id)) + '&body=' + encodeURIComponent(receiptText(o, p)), 'btn-plain') : null) : null);
    }
    return h('details', { class: 'box' }, h('summary', {}, 'Payments: ' + A.rupees(paid) + ' paid of ' + A.rupees(o.value)),
      !o.payments.length && h('div', { class: 'row', style: 'margin:.6rem 0' }, A.btn('Add the usual 3 stages (10%, 50%, 40%)', async function () {
        var v = Number(o.value), a = Math.round(v * .1), b = Math.round(v * .5);
        await A.db(A.sb.from('order_payments').insert([{ order_id: o.id, label: 'Booking advance', amount: a, sort: 0 }, { order_id: o.id, label: 'When work starts', amount: b, sort: 1 }, { order_id: o.id, label: 'At handover', amount: v - a - b, sort: 2 }]));
        A.say('Added. Change any amount or date, then Save.'); await load();
      }, 'btn-plain')),
      h('div', {}, o.payments.map(row)), h('h4', {}, 'Add a payment stage'), row({}));
  }

  function card(o) {
    var stage = A.pick(STAGES.map(function (s) { return [s, s + ' (customer sees: ' + CUSTOMER[s] + ')']; }), o.stage);
    var hello = 'Hello ' + (o.name || '') + ', you can follow the work on your home here: ' + trackLink(o) + ' Type your reference ' + o.ref + ' and the last 4 digits of your phone number.';
    var d = A.phone(o.phone_e164 || o.phone);
    var late = o.stage === 'Finishing' || o.stage === 'Handed over';
    return h('article', { class: 'box' + (o.done || o.junk ? '' : ' hot') },
      h('div', { class: 'row spread' }, h('h3', {}, o.name || 'Order ' + A.oref(o.id), ' ', h('span', { class: 'quiet ref-no' }, o.ref || '')), h('span', { class: 'pill' + (o.done ? '' : ' on') }, o.stage)),
      h('p', { class: 'quiet' }, ['Order ' + A.oref(o.id), A.rupees(o.value), o.service, o.property_city, 'since ' + A.day(o.accepted_at)].filter(Boolean).join(' · ')),
      o.junk ? h('p', { class: 'visit' }, 'Marked as ' + o.junk + ' in Enquiries: left out of Today, Sales and Customers totals.') : null,
      h('div', { class: 'fields' }, A.field('Stage of the work', stage)),
      h('div', { class: 'row', style: 'margin-top:.6rem' },
        A.btn('Save stage', async function () { await A.db(A.sb.rpc('set_order_stage', { p_order: o.id, p_stage: stage.value })); A.say('Saved: the customer sees ' + CUSTOMER[stage.value]); await load(); }, 'btn-berry'),
        o.ref && d && A.out('Send tracking link on WhatsApp', A.wa(o.phone_e164 || o.phone, hello)),
        o.ref && !d && o.email && A.out('Send tracking link by email', 'mailto:' + o.email + '?subject=' + encodeURIComponent('Your home ' + o.ref) + '&body=' + encodeURIComponent(hello)),
        o.ref && A.out('Open the customer page', trackLink(o), 'btn-plain'),
        A.out('All work for this customer', '#/customers?' + new URLSearchParams({ q: o.ref || o.name || '' }), 'btn-plain')),
      late && h('div', { class: 'row', style: 'margin-top:.6rem' },
        d ? A.out('Ask for a review on WhatsApp', A.wa(o.phone_e164 || o.phone, reviewAsk(o))) : o.email && A.out('Ask for a review by email', 'mailto:' + o.email + '?subject=' + encodeURIComponent('How was your ' + (o.service || 'home') + '?') + '&body=' + encodeURIComponent(reviewAsk(o)))),
      !o.ref && h('p', { class: 'visit' }, 'This order was made without an enquiry, so it has no reference to track. Make quotations from an enquiry to use tracking.'),
      news(o), pays(o), expenses(o), o.done ? warranty(o) : null);
  }

  function draw() {
    var open = list.filter(function (o) { return !o.done; }).length;
    root.replaceChildren(h('h1', {}, 'Orders'),
      h('p', {}, 'Each order comes from a quotation the customer accepted. Keep the stage, news and payments up to date: the customer sees them on the website under Track my home, with their reference and the last 4 digits of their phone.'),
      list.length ? h('p', { class: 'quiet' }, open + ' in progress, ' + (list.length - open) + ' handed over') : h('p', { class: 'box' }, 'No orders yet. When a customer accepts a quotation, the order appears here.'),
      h('div', {}, list.map(card)));
  }
  await load();
});
