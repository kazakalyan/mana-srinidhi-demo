/* Enquiries, follow-ups and the Call / WhatsApp counter */
A.add('enquiries', 'Enquiries', async function (root) {
  var h = A.h, STATUS = ['New', 'Called', 'Quote sent', 'Won', 'Lost'];
  var rows = await A.all('enquiries', 'created_at'), taps = await A.db(A.sb.rpc('click_totals'));
  var today = A.today(), filter = 'Open';
  function isOpen(r) { return r.status !== 'Won' && r.status !== 'Lost'; }
  function due(r) { return isOpen(r) && r.follow_up && r.follow_up <= today; }

  function card(r) {
    var status = A.pick(STATUS, r.status), date = A.input(r.follow_up, { type: 'date' }), notes = A.area(r.notes, { maxlength: 4000, rows: 2 });
    var hello = 'Hello ' + r.name + ', this is MANA SRINIDHI INFRA INTERIORS. Thank you for your enquiry' + (r.service ? ' about ' + r.service : '') + '.';
    return h('article', { class: 'box' + (due(r) ? ' hot' : '') },
      h('div', { class: 'row spread' }, h('h3', {}, r.name), h('span', { class: 'pill' + (r.status === 'New' ? ' on' : '') }, r.status)),
      h('p', { class: 'quiet' }, A.day(r.created_at) + ' · ' + r.phone + (r.service ? ' · ' + r.service : '') + (r.source_page ? ' · page ' + r.source_page : '') + (r.lang === 'te' ? ' · Telugu' : '')),
      r.visit_on && h('p', { class: 'visit' }, 'Wants a site visit on ' + A.day(r.visit_on)),
      r.message && h('p', { class: 'words' }, r.message),
      h('div', { class: 'row', style: 'margin-top:.6rem' }, A.out('Call', 'tel:+' + A.phone(r.phone)), A.out('WhatsApp', A.wa(r.phone, hello))),
      h('div', { class: 'fields' }, A.field('Status', status), A.field('Follow up on', date), A.field('Notes', notes, { wide: true })),
      h('div', { class: 'row', style: 'margin-top:.8rem' },
        A.btn('Save', async function () {
          var v = { status: status.value, follow_up: date.value || null, notes: notes.value.trim() || null };
          await A.db(A.sb.from('enquiries').update(v).eq('id', r.id));
          Object.assign(r, v); A.say('Saved'); draw();
        }, 'btn-berry'),
        A.btn('Delete', async function () {
          if (!confirm('Delete the enquiry from ' + r.name + '? This cannot be undone.')) return;
          await A.db(A.sb.from('enquiries').delete().eq('id', r.id));
          rows.splice(rows.indexOf(r), 1); A.say('Deleted'); draw();
        }, 'btn-plain')));
  }

  function count(kind, from) { return taps.filter(function (t) { return t.kind === kind && t.day >= from; }).reduce(function (s, t) { return s + Number(t.taps); }, 0); }
  function tile(label, v) { return h('div', { class: 'tile' }, h('b', {}, v), label); }
  function tapTable(len, head, max) {
    var sums = {};
    taps.forEach(function (t) { var k = t.day.slice(0, len); sums[k] = sums[k] || { call: 0, whatsapp: 0 }; sums[k][t.kind] += Number(t.taps); });
    var keys = Object.keys(sums).sort().reverse().slice(0, max);
    return keys.length ? h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, head), h('th', { class: 'n' }, 'Call'), h('th', { class: 'n' }, 'WhatsApp'))),
      h('tbody', {}, keys.map(function (k) { return h('tr', {}, h('td', {}, len === 7 ? A.month(k) : A.day(k)), h('td', { class: 'n' }, sums[k].call), h('td', { class: 'n' }, sums[k].whatsapp)); })))) : h('p', {}, 'No taps yet.');
  }

  var list = h('div');
  function draw() {
    var hot = rows.filter(due).sort(function (a, b) { return a.follow_up < b.follow_up ? -1 : 1; });
    var rest = rows.filter(function (r) { return hot.indexOf(r) < 0 && (filter === 'All' || (filter === 'Open' ? isOpen(r) : r.status === filter)); });
    list.replaceChildren.apply(list, [].concat(
      hot.length ? [h('h2', {}, 'Follow up today (' + hot.length + ')')].concat(hot.map(card)) : [],
      [h('h2', {}, 'Enquiries (' + rest.length + ')'),
        A.field('Show', A.pick(['Open', 'All'].concat(STATUS), filter, { onchange: function () { filter = this.value; draw(); } }))],
      rest.length ? rest.slice(0, 200).map(card) : [h('p', { class: 'box' }, 'Nothing here.')],
      rest.length > 200 ? [h('p', {}, 'Showing the newest 200. Use Backup to see them all.')] : []));
  }
  draw();
  root.append(h('h1', {}, 'Enquiries'),
    h('div', { class: 'tiles' }, tile('Calls today', count('call', today)), tile('WhatsApp today', count('whatsapp', today)), tile('Calls this month', count('call', today.slice(0, 7))), tile('WhatsApp this month', count('whatsapp', today.slice(0, 7)))),
    h('details', {}, h('summary', {}, 'Taps on Call and WhatsApp, day by day'), tapTable(10, 'Day', 14), h('h2', {}, 'By month'), tapTable(7, 'Month', 12)),
    list);
});
