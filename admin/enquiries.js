/* Enquiries: today's work first, every enquiry findable, one record from first message to order */
A.add('enquiries', 'Enquiries', async function (root) {
  var h = A.h, PAGE = 25;
  var STAGES = ['New', 'Contacted', 'Qualified', 'Appointment requested', 'Appointment confirmed', 'Measured', 'Quote sent', 'Negotiating', 'Won', 'Lost'];
  var VIEWS = [['today', 'Today: new and due'], ['overdue', 'Overdue follow-ups'], ['due', 'Follow-ups due today'], ['open', 'All open'], ['all', 'Everything'], ['junk', 'Junk and not relevant']].concat(STAGES.map(function (s) { return [s, 'Stage: ' + s]; }));
  var REPLY = { whatsapp: 'WhatsApp', phone: 'a phone call', email: 'email' };
  var view = A.param('view') || 'today', q = A.param('q') || '', offset = 0, got = null;
  var taps = await A.db(A.sb.rpc('click_totals'));
  var countryName = function (c) { try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(c); } catch (e) { return c; } };

  async function load() {
    got = await A.db(A.sb.rpc('owner_enquiries', { p_view: view, p_q: q || null, p_limit: PAGE, p_offset: offset }));
    draw();
  }

  function contactLine(r) {
    var bits = [];
    if (r.phone_e164 || r.phone) bits.push(A.showPhone(r.phone_e164 || r.phone));
    if (r.email) bits.push(r.email);
    if (r.reply_by) bits.push('wants ' + REPLY[r.reply_by]);
    return bits.join(' · ');
  }
  function theirTime(r) {
    if (!r.timezone || r.timezone === 'Asia/Kolkata' || r.timezone === 'Asia/Calcutta') return null;
    try {
      var t = new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: r.timezone });
      return 'Their time now: ' + t + ' (' + r.timezone.replace(/_/g, ' ') + ')';
    } catch (e) { return null; }
  }

  // The owner can correct the customer's details (a wrong digit, a new email, the right service)
  // r without an id: a new enquiry the owner adds by hand (a phone call, a WhatsApp chat, a referral, a visit)
  function editDetails(r, box) {
    var fresh = !r.id, how = A.pick([['', 'Choose'], 'Phone call', 'WhatsApp chat', 'Referral', 'Visited us', 'Other'], '');
    var svc = [['', 'Not chosen']].concat(MANA_ADMIN.services);
    if (r.service && !svc.some(function (s) { return (Array.isArray(s) ? s[0] : s) === r.service; })) svc.push(r.service);
    var nm = A.input(r.name, { maxlength: 80, required: true, autocomplete: 'off' }),
      ph = A.input(r.phone_e164 ? A.showPhone(r.phone_e164) : (r.phone || ''), { type: 'tel', maxlength: 24, autocomplete: 'off' }),
      em = A.input(r.email || '', { type: 'email', maxlength: 120, autocomplete: 'off' }),
      rb = A.pick([['whatsapp', 'WhatsApp'], ['phone', 'Phone call'], ['email', 'Email']], r.reply_by || (r.phone_e164 || r.phone ? 'whatsapp' : 'email')),
      city = A.input(r.property_city || '', { maxlength: 80 }), sv = A.pick(svc, r.service || ''),
      msg = A.area(r.message, { maxlength: 800, rows: 3 });
    box.replaceChildren(h('div', { class: 'box', style: 'margin-top:.8rem' }, h('h4', {}, fresh ? 'Add an enquiry by hand' : 'Change customer details'),
      h('div', { class: 'fields', style: 'margin:0' }, fresh && A.field('How did it come?', how), A.field('Name', nm), A.field('Phone with country code', ph, { hint: 'For example +91 98765 43210 or +65 9123 4567. Indian mobiles can be typed without +91.' }),
        A.field('Email', em), A.field('Reply by', rb), A.field('Home is in (city or area)', city), A.field('Service', sv), A.field('Message', msg, { wide: true })),
      h('div', { class: 'row', style: 'margin-top:.8rem' },
        A.btn(fresh ? 'Add enquiry' : 'Save details', async function () {
          if (fresh && !how.value) { how.focus(); throw new Error('Choose how the enquiry came.'); }
          var v = { name: nm.value.trim(), email: em.value.trim().toLowerCase() || null, reply_by: rb.value, property_city: city.value.trim() || null, service: sv.value || null, message: msg.value.trim() || null };
          if (!v.name) { nm.focus(); throw new Error('Please type the customer name.'); }
          var raw = ph.value.trim();
          if (raw) {
            var p = A.e164(raw);
            if (!p) { ph.focus(); throw new Error('This phone number does not look right. Type it with the country code, for example +44 7400 123456.'); }
            v.phone_e164 = p.number; v.phone_country = p.country; v.phone = p.number; v.phone_review = false;
          } else { v.phone_e164 = null; v.phone_country = null; v.phone = null; }
          if (v.email && !/^[^@\s<>"]+@[^@\s<>"]+\.[a-z]{2,}$/i.test(v.email)) { em.focus(); throw new Error('This email does not look right.'); }
          if (!v.phone_e164 && !v.email) throw new Error('Keep a phone number or an email, so you can reach the customer.');
          if (v.reply_by === 'email' && !v.email) v.reply_by = 'whatsapp';
          if (v.reply_by !== 'email' && !v.phone_e164) v.reply_by = 'email';
          if (fresh) {
            v.source_page = 'Added by owner: ' + how.value; v.follow_up = A.today();
            var made = await A.db(A.sb.from('enquiries').insert(v).select('ref').single());
            box.replaceChildren(); A.say('Added as ' + made.ref + '. It is in Today.'); q = ''; view = 'today'; offset = 0; await load(); return;
          }
          await A.db(A.sb.from('enquiries').update(v).eq('id', r.id));
          A.say('Saved'); await load();
        }, 'btn-berry'),
        A.btn('Cancel', function () { box.replaceChildren(); }, 'btn-plain'))));
    nm.focus();
  }

  function card(r) {
    var stage = A.pick(STAGES, r.status), date = A.input(r.follow_up, { type: 'date' }), notes = A.area(r.notes, { maxlength: 4000, rows: 2 });
    var lost = A.input(r.lost_reason, { maxlength: 200, placeholder: 'For example: went with another firm, budget, timing' });
    var lostBox = A.field('Why was it lost?', lost, { wide: true }); lostBox.hidden = r.status !== 'Lost';
    stage.addEventListener('change', function () { lostBox.hidden = stage.value !== 'Lost'; });
    var today = A.today(), late = r.follow_up && r.follow_up < today && r.status !== 'Won' && r.status !== 'Lost';
    var hello = 'Hello ' + r.name + ', this is MANA SRINIDHI INFRA INTERIORS. Thank you for your enquiry ' + r.ref + (r.service && r.service !== 'Help me decide' ? ' about ' + r.service : '') + '.';
    var d = A.phone(r.phone_e164 || r.phone), history = h('div'), details = h('div'), junkBox = h('div');
    // Junk or not relevant: out of every list, count and total (the Junk view keeps it, and it can be put back)
    function junkForm() {
      var why = A.pick([['', 'Choose why'], 'Spam', 'Not relevant', 'Duplicate', 'Outside our area', 'Wrong number', 'Test record'], ''), nt = A.input('', { maxlength: 300, placeholder: 'Optional, for example: asked for office work in Pune' });
      junkBox.replaceChildren(h('div', { class: 'box' }, h('div', { class: 'fields', style: 'margin:0' }, A.field('Why', why), A.field('Note', nt, { wide: true })),
        h('p', { class: 'small' }, 'It leaves every list, count and total, but is kept under Junk and not relevant, where you can put it back. A test record also takes its order and sales out of the totals.'),
        h('div', { class: 'row', style: 'margin-top:.6rem' }, A.btn('Move to junk', async function () {
          if (!why.value) { why.focus(); throw new Error('Choose why it is junk or not relevant.'); }
          await A.db(A.sb.rpc('set_junk', { p_id: r.id, p_reason: why.value, p_note: nt.value.trim() || null })); A.say('Moved to Junk and not relevant'); await load();
        }, 'btn-berry'))));
    }
    var where = [r.property_city && 'Home in ' + r.property_city, r.residence && r.residence !== 'IN' && 'lives in ' + countryName(r.residence)].filter(Boolean).join(', ');
    return h('article', { class: 'box' + (late || (r.follow_up === today && r.status !== 'Won' && r.status !== 'Lost') ? ' hot' : '') },
      h('div', { class: 'row spread' }, h('h3', {}, r.name, ' ', h('span', { class: 'quiet ref-no' }, r.ref)), h('span', { class: 'pill' + (r.status === 'New' ? ' on' : '') }, r.status)),
      r.junk ? h('p', { class: 'visit' }, 'Junk: ' + r.junk + (r.junk_note ? '. ' + r.junk_note : '') + (r.junk_at ? ' (' + A.day(r.junk_at) + ')' : '')) : null,
      r.referrer ? h('p', { class: 'won' }, 'Referred by ', h('a', { href: '#/customers?' + new URLSearchParams({ q: r.referrer.ref }) }, r.referrer.name + ' (' + r.referrer.ref + ')')) : null,
      h('p', { class: 'quiet' }, [A.day(r.created_at), r.service, r.source_page && (/^(Added by owner|Service request)/.test(r.source_page) ? r.source_page : 'page ' + r.source_page), r.lang === 'te' && 'Telugu'].filter(Boolean).join(' · ')),
      h('p', {}, contactLine(r)),
      r.phone_review && h('p', { class: 'visit' }, 'Please check this number: it is not in the usual form.'),
      where && h('p', {}, where), theirTime(r) && h('p', { class: 'quiet' }, theirTime(r)),
      r.project_ref && h('p', {}, 'Looked at ', h('a', { href: '../projects/#' + r.project_ref, target: '_blank', rel: 'noopener' }, 'project ' + r.project_ref)),
      r.visit_on && h('p', { class: 'visit' }, r.visit_time ? 'Booked a site visit on the website: ' + A.day(r.visit_on) + ' at ' + r.visit_time + '. Call to confirm it.' : 'Asked for a site visit on ' + A.day(r.visit_on) + '. Not confirmed yet: call to agree a time.'),
      late && h('p', { class: 'visit' }, 'Follow-up was due on ' + A.day(r.follow_up) + '.'),
      r.message && h('p', { class: 'words' }, r.message),
      r.quote && h('p', {}, 'Quotation ' + A.qref(r.quote) + ': ' + r.quote.status + ', ' + A.rupees(r.quote.total)),
      r.order_info && h('p', { class: 'won' }, 'Order ' + A.oref(r.order_info.id) + ': ' + A.rupees(r.order_info.value)),
      h('div', { class: 'row', style: 'margin-top:.6rem' },
        d && A.out('Call', 'tel:+' + d), d && A.out('WhatsApp', A.wa(r.phone_e164 || r.phone, hello)),
        r.email && A.out('Email', 'mailto:' + r.email + '?subject=' + encodeURIComponent('Your enquiry ' + r.ref) + '&body=' + encodeURIComponent(hello))),
      h('div', { class: 'fields' }, A.field('Stage', stage), A.field('Follow up on', date), lostBox, A.field('Notes', notes, { wide: true })),
      h('div', { class: 'row', style: 'margin-top:.8rem' },
        A.btn('Save', async function () {
          if (stage.value === 'Lost' && !lost.value.trim()) { lost.focus(); throw new Error('Please write why it was lost. It helps you later.'); }
          var v = { status: stage.value, follow_up: date.value || null, notes: notes.value.trim() || null, lost_reason: stage.value === 'Lost' ? lost.value.trim() : null };
          await A.db(A.sb.from('enquiries').update(v).eq('id', r.id));
          A.say('Saved'); await load();
        }, 'btn-berry'),
        r.quote ? A.btn('Open quotation', function () { A.go('quotes', { open: r.quote.grp }); })
          : A.btn('Make a quotation', function () { A.go('quotes', { from: r.id }); }),
        A.out('All work for this customer', '#/customers?' + new URLSearchParams({ q: r.ref }), 'btn-plain'),
        A.btn('Change details', function () { if (details.childNodes.length) details.replaceChildren(); else editDetails(r, details); }, 'btn-plain'),
        r.junk ? A.btn('Not junk: put it back', async function () { await A.db(A.sb.rpc('set_junk', { p_id: r.id, p_reason: null, p_note: null })); A.say('Put back in the lists'); await load(); }, 'btn-plain')
          : A.btn('Junk or not relevant', function () { if (junkBox.childNodes.length) junkBox.replaceChildren(); else junkForm(); }, 'btn-plain'),
        A.btn('History', async function () {
          if (history.childNodes.length) return history.replaceChildren();
          var ev = await A.db(A.sb.from('enquiry_events').select('*').eq('enquiry_id', r.id).order('at'));
          history.replaceChildren(h('ol', { class: 'history' }, ev.map(function (e) {
            var x = e.detail || {}, what = e.kind === 'created' ? 'Enquiry received' + (x.source && x.source !== 'admin' ? ' from page ' + x.source : '')
              : e.kind === 'stage' ? 'Stage: ' + x.from + ' → ' + x.to + (x.reason ? ' (' + x.reason + ')' : '')
              : e.kind === 'follow_up' ? (x.on ? 'Follow-up set for ' + A.day(x.on) : 'Follow-up removed')
              : e.kind === 'quote' ? 'Quotation ' + A.qref({ grp: x.grp, revision: x.revision }) + ' marked as sent, ' + A.rupees(x.total)
              : e.kind === 'junk' ? (x.reason === 'Not junk' ? 'Put back: not junk' : 'Moved to junk: ' + x.reason + (x.note ? ' (' + x.note + ')' : ''))
              : e.kind === 'order' ? 'Order ' + A.oref(x.order) + ' from ' + A.qref({ grp: x.grp, revision: x.revision }) + ' (' + x.method + '), ' + A.rupees(x.value) : e.kind;
            return h('li', {}, h('span', { class: 'quiet' }, new Date(e.at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) + ' '), what);
          })));
        }, 'btn-plain'),
        A.btn('Delete', async function () {
          if (r.order_info) throw new Error('This enquiry has an order, so it is kept.');
          if (!confirm('Delete the enquiry from ' + r.name + ' (' + r.ref + ')? This cannot be undone.')) return;
          await A.db(A.sb.from('enquiries').delete().eq('id', r.id));
          A.say('Deleted'); await load();
        }, 'btn-plain')),
      junkBox, details, history);
  }

  function count(kind, from) { return taps.filter(function (t) { return t.kind === kind && t.day >= from; }).reduce(function (s, t) { return s + Number(t.taps); }, 0); }
  function tapTable(len, head, max) {
    var sums = {};
    taps.forEach(function (t) { var k = t.day.slice(0, len); sums[k] = sums[k] || { call: 0, whatsapp: 0 }; sums[k][t.kind] += Number(t.taps); });
    var keys = Object.keys(sums).sort().reverse().slice(0, max);
    return keys.length ? h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, head), h('th', { class: 'n' }, 'Call'), h('th', { class: 'n' }, 'WhatsApp'))),
      h('tbody', {}, keys.map(function (k) { return h('tr', {}, h('td', {}, len === 7 ? A.month(k) : A.day(k)), h('td', { class: 'n' }, sums[k].call), h('td', { class: 'n' }, sums[k].whatsapp)); })))) : h('p', {}, 'No taps yet.');
  }
  // Each number opens exactly the list it counts
  function tile(label, v, to) {
    return h('button', { type: 'button', class: 'tile' + (view === to ? ' on' : ''), onclick: function () { view = to; q = ''; offset = 0; A.busy(this, load); } }, h('b', {}, v), label);
  }

  var search = A.input(q, { type: 'search', placeholder: 'Name, reference, phone or email', maxlength: 80 });
  var pick = A.pick(VIEWS, view, { onchange: function () { view = this.value; offset = 0; A.busy(this, load); } });
  var list = h('div'), tiles = h('div', { class: 'tiles' });
  function draw() {
    var c = got.counts, from = got.total ? offset + 1 : 0, to = Math.min(offset + PAGE, got.total);
    tiles.replaceChildren(tile('Overdue', c.overdue, 'overdue'), tile('Due today', c.due_today, 'due'), tile('New', c.new, 'New'), tile('Open', c.open, 'open'));
    pick.value = view;
    list.replaceChildren(
      h('h2', {}, (q ? 'Found' : VIEWS.find(function (v) { return v[0] === view; })[1]) + ' (' + got.total + ')'),
      got.rows.length ? h('div', {}, got.rows.map(card)) : h('p', { class: 'box' }, q ? 'Nothing found. Try part of the name, or the last 4 digits of the number.' : 'Nothing here.'),
      got.total > PAGE ? h('nav', { class: 'row spread pager', 'aria-label': 'Pages' },
        A.btn('Newer', async function () { offset = Math.max(0, offset - PAGE); await load(); window.scrollTo(0, list.offsetTop); }, 'btn-plain' + (offset ? '' : ' hide')),
        h('span', { class: 'quiet' }, from + '–' + to + ' of ' + got.total),
        A.btn(view === 'today' ? 'More' : 'Older', async function () { offset += PAGE; await load(); window.scrollTo(0, list.offsetTop); }, 'btn-plain' + (to < got.total ? '' : ' hide'))) : '');
  }
  await load();
  var addBox = h('div');
  root.append(h('div', { class: 'row spread' }, h('h1', {}, 'Enquiries'), A.btn('Add an enquiry by hand', function () { editDetails({}, addBox); }, 'btn-plain')), addBox, tiles,
    A.onSubmit(h('form', { class: 'row find', role: 'search' }, A.field('Find', search), A.field('Show', pick), A.submit('Search')), async function () { q = search.value.trim(); offset = 0; if (q && view === 'today') view = 'all'; await load(); }),   // a search looks through everything
    list,
    h('details', { class: 'box' }, h('summary', {}, 'Marketing: taps on Call and WhatsApp (not the same as enquiries)'),
      h('p', { class: 'small' }, 'Today: ' + count('call', A.today()) + ' calls, ' + count('whatsapp', A.today()) + ' WhatsApp. This month: ' + count('call', A.today().slice(0, 7)) + ' calls, ' + count('whatsapp', A.today().slice(0, 7)) + ' WhatsApp.'),
      tapTable(10, 'Day', 14), h('h2', {}, 'By month'), tapTable(7, 'Month', 12)));
});
