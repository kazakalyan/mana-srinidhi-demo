/* Backup, and the owner's own login */
A.zip = function (files) {
  var enc = new TextEncoder(), table = [], parts = [], dir = [], at = 0;
  for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; }
  var now = new Date(), time = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1, date = now.getFullYear() - 1980 << 9 | now.getMonth() + 1 << 5 | now.getDate();
  function head(sig, size, f) { var d = new DataView(new ArrayBuffer(size)); d.setUint32(0, sig, true); f(d); return new Uint8Array(d.buffer); }
  files.forEach(function (f) {
    var name = enc.encode(f.name), data = f.bytes || enc.encode(f.text), crc = 0xFFFFFFFF;   // text, or the bytes of a photo
    for (var i = 0; i < data.length; i++) crc = table[(crc ^ data[i]) & 255] ^ (crc >>> 8);
    crc = (crc ^ 0xFFFFFFFF) >>> 0;
    function common(d, o) { d.setUint16(o, 20, true); d.setUint16(o + 2, 0x0800, true); d.setUint16(o + 6, time, true); d.setUint16(o + 8, date, true); d.setUint32(o + 10, crc, true); d.setUint32(o + 14, data.length, true); d.setUint32(o + 18, data.length, true); d.setUint16(o + 22, name.length, true); }
    parts.push(head(0x04034b50, 30, function (d) { common(d, 4); }), name, data);
    var start = at; at += 30 + name.length + data.length;
    dir.push(head(0x02014b50, 46, function (d) { d.setUint16(4, 20, true); common(d, 6); d.setUint32(42, start, true); }), name);
  });
  var size = dir.reduce(function (s, x) { return s + x.length; }, 0);
  return new Blob(parts.concat(dir, [head(0x06054b50, 22, function (d) { d.setUint16(8, files.length, true); d.setUint16(10, files.length, true); d.setUint32(12, size, true); d.setUint32(16, at, true); })]), { type: 'application/zip' });
};
A.add('account', 'Backup and login', async function (root) {
  var h = A.h, me = (await A.db(A.sb.auth.getUser())).user;
  var TABLES = [['enquiries'], ['projects'], ['project_photos'], ['rates'], ['reviews'], ['updates'], ['jobs'], ['quotations'], ['site_text', 'key'], ['site_settings', 'key'], ['enquiry_events'], ['orders'], ['order_updates'], ['order_payments'], ['order_expenses'], ['content_revisions'], ['clicks']];
  async function backup(photos) {
    var files = [], lists = {};
    for (var t of TABLES) { lists[t[0]] = await A.all(t[0], t[1] || 'id', true); files.push({ name: t[0] + '.csv', text: A.csv(lists[t[0]]) }); }
    if (photos) {
      var paths = lists.project_photos.map(function (p) { return p.path; }).concat(lists.updates.map(function (u) { return u.photo; }), lists.content_revisions.map(function (r) { return r.data && r.data.photo; }), lists.order_updates.map(function (u) { return u.photo; }), lists.order_expenses.map(function (x) { return x.photo; })).filter(Boolean);
      var missing = 0;
      for (var p of Array.from(new Set(paths))) for (var small of [false, true]) {
        var name = small ? p.replace(/\.(\w+)$/, '-s.$1') : p, r = await fetch(A.photo(p, small)).catch(function () { return null; });
        if (r && r.ok) files.push({ name: 'photos/' + name, bytes: new Uint8Array(await r.arrayBuffer()) }); else if (!small) missing++;
      }
      if (missing) A.say(missing + ' photo(s) could not be fetched. The rest are in the backup.');
    }
    A.save('mana-srinidhi-backup-' + A.today() + (photos ? '-with-photos' : '') + '.zip', A.zip(files)); if (!missing) A.say('Backup downloaded');
  }
  var em = A.input(me.email, { type: 'email', autocomplete: 'email' }), p1 = A.input('', { type: 'password', autocomplete: 'new-password', minlength: 8 }), p2 = A.input('', { type: 'password', autocomplete: 'new-password' });
  root.append(h('h1', {}, 'Backup and login'),
    h('div', { class: 'box' }, h('h3', {}, 'Backup'), h('p', { style: 'margin:.4rem 0 .8rem' }, 'Downloads every list (enquiries, projects, rates, quotations, orders, payments, expenses, sales, website text and versions) in one ZIP. "With photos" also puts every photo in it: bigger, but enough to rebuild the website after a loss. Do one with photos once a month and keep it safe: it has customer phone numbers.'),
      h('div', { class: 'row' }, A.btn('Download backup', function () { return backup(false); }, 'btn-berry'), A.btn('Download backup with photos', function () { return backup(true); }))),
    A.onSubmit(h('form', { class: 'box' }, h('h3', {}, 'Change password'), h('div', { class: 'fields' }, A.field('New password', p1, { hint: 'At least 8 letters or numbers.' }), A.field('Type it again', p2)), h('div', { class: 'row', style: 'margin-top:.8rem' }, A.submit('Change password'))), async function () {
      if (p1.value.length < 8) throw new Error('Please use at least 8 letters or numbers.');
      if (p1.value !== p2.value) throw new Error('The two passwords are not the same.');
      await A.db(A.sb.auth.updateUser({ password: p1.value })); p1.value = p2.value = ''; A.say('Password changed');
    }),
    A.onSubmit(h('form', { class: 'box' }, h('h3', {}, 'Change login email'), h('div', { class: 'fields' }, A.field('Email', em, { hint: 'You must open a link sent to the new email before it changes. Read the owner guide first: on the free plan the new email must be added to the Supabase team.' })), h('div', { class: 'row', style: 'margin-top:.8rem' }, A.submit('Change email'))), async function () {
      if (em.value.trim() === me.email) throw new Error('That is already your email.');
      await A.db(A.sb.auth.updateUser({ email: em.value.trim() }, { emailRedirectTo: location.origin + location.pathname })); A.say('Check your email for a link.');
    }),
    h('div', { class: 'box' }, h('p', { style: 'margin-bottom:.8rem' }, 'Logged in as ' + me.email), A.btn('Log out', async function () { await A.sb.auth.signOut({ scope: 'local' }); }, 'btn-plain')));
});
