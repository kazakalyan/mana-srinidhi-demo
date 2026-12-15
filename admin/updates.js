/* Short news that scrolls across the top of the Home page */
A.add('updates', 'Updates', async function (root) {
  var h = A.h, rows = await A.all('updates');
  // Change the words or the photo of an update already posted
  function editor(u) {
    var en = A.input(u.text_en, { maxlength: 160, required: true }), te = A.input(u.text_te || '', { maxlength: 160, lang: 'te' }), file = h('input', { type: 'file', accept: 'image/*' }), drop = false;
    var dropBox = u.photo && A.check('Remove the photo', false, function () { drop = this.checked; });
    return h('div', { class: 'fields' }, A.field('Your update', en, { wide: true }), A.field('In Telugu (optional)', te, { wide: true }),
      A.field(u.photo ? 'New photo (optional)' : 'Photo (optional)', file, { wide: true }), dropBox || '',
      h('div', { class: 'row wide' }, A.btn('Save', async function () {
        if (!en.value.trim()) { en.focus(); throw new Error('Please type an update.'); }
        var v = { text_en: en.value.trim(), text_te: te.value.trim() || null }, old = u.photo;
        if (file.files[0]) v.photo = (await A.upload(file.files[0], 'updates')).path; else if (drop) v.photo = null;
        await A.db(A.sb.from('updates').update(v).eq('id', u.id));
        if (old && 'photo' in v && v.photo !== old) await A.removePhotos([old]);
        Object.assign(u, v); u.editing = false; A.say('Saved'); draw();
      }, 'btn-berry'), A.btn('Cancel', function () { u.editing = false; draw(); }, 'btn-plain')));
  }
  function draw() {
    var en = A.input('', { maxlength: 160, required: true }), te = A.input('', { maxlength: 160, lang: 'te' }), file = h('input', { type: 'file', accept: 'image/*' });
    root.replaceChildren(h('h1', {}, 'Updates'), h('p', {}, 'A short update scrolls across the top of the Home page. It shows NEW for 7 days.'),
      A.onSubmit(h('form', { class: 'box' }, h('div', { class: 'fields', style: 'margin:0' }, A.field('Your update', en, { wide: true }), A.field('In Telugu (optional)', te, { wide: true }), A.field('Photo (optional)', file, { wide: true })),
        h('div', { class: 'row', style: 'margin-top:1rem' }, A.submit('Post update', 'btn-berry'))), async function () {
        if (!en.value.trim()) throw new Error('Please type an update.');
        var photo = file.files[0] ? (await A.upload(file.files[0], 'updates')).path : null;
        rows.unshift(await A.db(A.sb.from('updates').insert({ text_en: en.value.trim(), text_te: te.value.trim() || null, photo: photo }).select().single()));
        A.say('Posted'); draw();
      }),
      h('div', {}, rows.map(function (u) {
        return h('article', { class: 'box' }, h('div', { class: 'row', style: 'flex-wrap:nowrap' }, u.photo && h('img', { class: 'thumb', src: A.photo(u.photo, true), alt: '' }), h('div', {}, h('p', { class: 'words' }, u.text_en), u.text_te && h('p', { lang: 'te' }, u.text_te))),
          h('p', { class: 'quiet' }, A.day(u.created_at) + (u.visible ? '' : ' · hidden')),
          u.editing && editor(u),
          !u.editing && h('div', { class: 'row' }, A.btn('Edit', function () { u.editing = true; draw(); }, 'btn-plain'), A.btn(u.visible ? 'Hide' : 'Show', async function () { await A.db(A.sb.from('updates').update({ visible: !u.visible }).eq('id', u.id)); u.visible = !u.visible; A.say('Saved'); draw(); }, 'btn-plain'),
            A.btn('Delete', async function () {
              if (!confirm('Delete this update?')) return;
              if (u.photo) await A.removePhotos([u.photo]);
              await A.db(A.sb.from('updates').delete().eq('id', u.id)); rows.splice(rows.indexOf(u), 1); A.say('Deleted'); draw();
            }, 'btn-plain')));
      })));
  }
  draw();
});
