/* Orders: work in progress. The owner moves each home through its stages, posts news and photos,
   and keeps the payment stages. The customer sees all of it on the website's "Track my home" page. */
A.add('orders', 'Orders', async function (root) {
  var h = A.h, STAGES = ['Design approved', 'Materials ordered', 'Making', 'Fitting at home', 'Finishing', 'Handed over'];
  var CUSTOMER = { 'Design approved': 'Design approved', 'Materials ordered': 'Materials ordered', 'Making': 'Being made', 'Fitting at home': 'Fitting at your home', 'Finishing': 'Finishing touches', 'Handed over': 'Handed over' };
  var list = [], links = {};
  function trackLink(o) { return new URL('../track/?ref=' + encodeURIComponent(o.ref), location.href).href; }
  async function load() {
    var r = await Promise.all([A.db(A.sb.rpc('owner_orders')), A.db(A.sb.from('site_settings').select('key,value').in('key', ['google_review', 'facebook', 'justdial', 'sulekha']))]);
    list = r[0]; links = {}; r[1].forEach(function (x) { links[x.key] = x.value; }); draw();
  }
  // Asks every customer the same way, happy or not: review sites do not allow asking only happy customers
  function reviewAsk(o) {
    var where = [['Google', links.google_review], ['Facebook', links.facebook], ['Justdial', links.justdial], ['Sulekha', links.sulekha]].filter(function (x) { return x[1]; });
    return 'Hello ' + (o.name || '') + ', thank you for choosing us for your ' + (o.service || 'home') + '. We would like to hear how it went. Please write a few words here: ' + new URL('../reviews/', location.href).href +
      (where.length ? '\nOr on ' + where.map(function (x) { return x[0] + ': ' + x[1]; }).join('\n') : '');
  }
  function money(v) { var x = A.num(v); if (x === null || !(x >= 0 && x < 1e9)) throw new Error('Amounts must be numbers.'); return x; }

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

  function pays(o) {
    var paid = o.payments.reduce(function (s, p) { return s + (p.paid_on ? Number(p.amount) : 0); }, 0);
    function row(p) {
      var lb = A.input(p.label || '', { maxlength: 80 }), am = A.input(p.amount === undefined ? '' : p.amount, { inputmode: 'decimal' }),
        du = A.input(p.due_on || '', { type: 'date' }), pd = A.input(p.paid_on || '', { type: 'date' });
      return h('div', { class: 'box' }, h('div', { class: 'fields', style: 'margin:0' }, A.field('Stage', lb), A.field('Amount ₹', am), A.field('Due by', du), A.field('Paid on (leave empty if not paid)', pd)),
        h('div', { class: 'row', style: 'margin-top:.6rem' }, A.btn(p.id ? 'Save' : 'Add', async function () {
          var v = { label: lb.value.trim(), amount: money(am.value), due_on: du.value || null, paid_on: pd.value || null };
          if (!v.label) { lb.focus(); throw new Error('Please name this stage, for example Booking advance.'); }
          if (p.id) await A.db(A.sb.from('order_payments').update(v).eq('id', p.id));
          else await A.db(A.sb.from('order_payments').insert(Object.assign({ order_id: o.id, sort: o.payments.length }, v)));
          A.say('Saved'); await load();
        }, 'btn-berry'), p.id && A.btn('Delete', async function () { if (!confirm('Delete this payment stage?')) return; await A.db(A.sb.from('order_payments').delete().eq('id', p.id)); A.say('Deleted'); await load(); }, 'btn-plain')));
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
    return h('article', { class: 'box' + (o.done ? '' : ' hot') },
      h('div', { class: 'row spread' }, h('h3', {}, o.name || 'Order ' + A.oref(o.id), ' ', h('span', { class: 'quiet ref-no' }, o.ref || '')), h('span', { class: 'pill' + (o.done ? '' : ' on') }, o.stage)),
      h('p', { class: 'quiet' }, ['Order ' + A.oref(o.id), A.rupees(o.value), o.service, o.property_city, 'since ' + A.day(o.accepted_at)].filter(Boolean).join(' · ')),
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
      news(o), pays(o));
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
