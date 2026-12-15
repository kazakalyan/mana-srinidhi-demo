/* Price list. Used by the Estimate page and the quotation maker. */
A.add('rates', 'Rates', async function (root) {
  var h = A.h, COLS = ['room', 'service', 'unit', 'base', 'medium', 'premium'], rows = await A.all('rates', 'id', true);
  var roomList = [['', 'Not used for estimates']].concat(MANA_ADMIN.rooms), UNITS = ['sq ft', 'running ft', 'each', 'fixed'];
  var MONEY = ['base', 'medium', 'premium'], LABEL = { base: 'Base ₹', medium: 'Medium ₹', premium: 'Premium ₹' };
  function price(v) { var x = A.num(v); if (x === null) return null; if (!(x >= 0 && x < 1e8)) throw new Error('Prices must be plain numbers, like 1,250 or 1250.'); return x; }

  function editor(r) {
    var room = A.pick(roomList, r.room), service = A.input(r.service, { maxlength: 80 }), unit = A.pick(UNITS.indexOf(r.unit) < 0 && r.unit ? UNITS.concat(r.unit) : UNITS, r.unit || 'sq ft');
    var m = MONEY.map(function (k) { return A.input(r[k], { inputmode: 'decimal' }); });
    return h('article', { class: 'box' }, h('div', { class: 'fields', style: 'margin:0' }, A.field('Item', service), A.field('Estimate room', room), A.field('Unit', unit), MONEY.map(function (k, i) { return A.field(LABEL[k], m[i]); })),
      h('div', { class: 'row', style: 'margin-top:.8rem' }, A.btn(r.id ? 'Save' : 'Add', async function () {
        var v = { room: room.value || null, service: service.value.trim(), unit: unit.value };
        MONEY.forEach(function (k, i) { v[k] = A.checkNum(m[i], { label: LABEL[k].replace(' ₹', '') + ' price', min: 0, max: 99999999, dp: 2, eg: '1,250' }); });
        if (!v.service) throw new Error('Please type the item name.');
        if (r.id) { await A.db(A.sb.from('rates').update(v).eq('id', r.id)); Object.assign(r, v); A.say('Saved'); }
        else { rows.push(await A.db(A.sb.from('rates').insert(v).select().single())); A.say('Added'); draw(); }
      }, 'btn-berry'), r.id && A.btn('Delete', async function () { if (!confirm('Delete ' + r.service + '?')) return; await A.db(A.sb.from('rates').delete().eq('id', r.id)); rows.splice(rows.indexOf(r), 1); A.say('Deleted'); draw(); }, 'btn-plain')));
  }

  var preview = h('div');
  function check(text) {
    var all = A.readCsv(text), head = (all.shift() || []).map(function (x) { return x.trim().toLowerCase(); });
    var lost = COLS.filter(function (c) { return head.indexOf(c) < 0; });
    if (lost.length) throw new Error('The file needs these columns in its first row: ' + COLS.join(', ') + '. Missing: ' + lost.join(', '));
    return all.map(function (line) {
      var r = {}, why = '';
      COLS.forEach(function (c) { r[c] = (line[head.indexOf(c)] || '').trim(); });
      if (!r.service) why = 'No item name';
      if (!r.unit) r.unit = 'sq ft';
      if (r.room && !MANA_ADMIN.rooms.some(function (x) { return x === r.room; })) why = 'Unknown room';
      MONEY.forEach(function (k) { try { r[k] = price(r[k]); if (Number.isNaN(r[k])) throw 0; } catch (e) { why = 'Price is not a number'; } });
      r.room = r.room || null;
      return { row: r, why: why };
    });
  }
  function showPreview(list) {
    var bad = list.filter(function (x) { return x.why; }).length;
    preview.replaceChildren(h('div', { class: 'box hot' }, h('h3', {}, 'Check before saving'), h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, ['Room', 'Item', 'Unit', 'Base', 'Medium', 'Premium', 'Problem'].map(function (x) { return h('th', {}, x); }))),
      h('tbody', {}, list.map(function (x) { return h('tr', { class: x.why ? 'bad' : null }, COLS.map(function (c) { return h('td', {}, x.row[c] === null ? '' : String(x.row[c])); }), h('td', {}, x.why)); })))),
      h('p', { style: 'margin:.8rem 0' }, bad ? bad + ' rows have a problem. Fix the file and choose it again.' : 'Saving replaces all ' + rows.length + ' rates you have now with these ' + list.length + '.'),
      h('div', { class: 'row' }, !bad && list.length ? A.btn('Replace my rates', async function () {
        var old = rows.map(function (r) { return r.id; });
        var fresh = await A.db(A.sb.from('rates').insert(list.map(function (x) { return x.row; })).select());
        if (old.length) await A.db(A.sb.from('rates').delete().in('id', old));
        rows = fresh; preview.replaceChildren(); A.say('Rates replaced'); draw();
      }, 'btn-berry') : '', A.btn('Cancel', function () { preview.replaceChildren(); }, 'btn-plain'))));
  }
  // See exactly what a visitor would see for a room, before telling customers about it
  function tryIt() {
    var room = A.pick(MANA_ADMIN.rooms, MANA_ADMIN.rooms[0]), size = A.input('120', { inputmode: 'decimal' }), grade = A.pick(['Base', 'Medium', 'Premium'], 'Medium'), shown = h('p', { class: 'note-box', hidden: true, role: 'status' });
    return h('details', { class: 'box' }, h('summary', {}, 'Try the estimate (what visitors see)'),
      h('div', { class: 'fields' }, A.field('Room', room), A.field('Size in sq ft', size), A.field('Finish', grade)),
      h('div', { class: 'row', style: 'margin-top:.6rem' }, A.btn('Show the estimate', async function () {
        var n = A.num(size.value); if (!(n >= 10 && n <= 20000)) { size.focus(); throw new Error('Type a size from 10 to 20,000 sq ft.'); }
        var r = await A.db(A.sb.rpc('get_estimate', { p_room: room.value, p_size: n, p_grade: grade.value }));
        shown.hidden = false;
        shown.textContent = r ? room.value + ', ' + n + ' sq ft, ' + grade.value + ': visitors see ' + A.rupees(r.low) + ' to ' + A.rupees(r.high) + '.'
          : 'Visitors see "We do not have a ready price for this yet" and are asked to request an estimate. To show a range, give every ' + room.value + ' item a Base, Medium and Premium price.';
      })), shown);
  }
  function draw() {
    root.replaceChildren(h('h1', {}, 'Rates'), h('p', {}, 'The Estimate page adds up every item for the room the visitor picks. Items in sq ft are multiplied by the room size. Other items are added once. Visitors only see a price range.'),
      h('h2', {}, 'Use a spreadsheet'), h('div', { class: 'box' }, h('div', { class: 'row' }, A.btn('Download my rates (CSV)', function () { A.save('rates.csv', new Blob([A.csv(rows, COLS)], { type: 'text/csv' })); }, 'btn-plain')),
        h('div', { class: 'fields' }, A.field('Upload a rates file (CSV)', h('input', { type: 'file', accept: '.csv,text/csv', onchange: async function () { try { if (this.files[0]) showPreview(check(await this.files[0].text())); } catch (e) { A.say(A.explain(e), true); } this.value = ''; } }), { hint: 'Rooms you can use: ' + MANA_ADMIN.rooms.join(', ') })), preview),
      tryIt(), h('h2', {}, 'Add an item'), editor({}), h('h2', {}, 'My rates (' + rows.length + ')'), h('div', {}, rows.length ? rows.map(editor) : h('p', { class: 'box' }, 'No rates yet. Until you add some, the Estimate page asks visitors to request an estimate.')));
  }
  draw();
});
