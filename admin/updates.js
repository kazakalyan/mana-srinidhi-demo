/* Short news that scrolls across the top of the Home page */
A.add('updates', 'Updates', async function (root) {
  var h = A.h, rows = await A.all('updates');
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
          h('div', { class: 'row' }, A.btn(u.visible ? 'Hide' : 'Show', async function () { await A.db(A.sb.from('updates').update({ visible: !u.visible }).eq('id', u.id)); u.visible = !u.visible; A.say('Saved'); draw(); }, 'btn-plain'),
            A.btn('Delete', async function () {
              if (!confirm('Delete this update?')) return;
              if (u.photo) await A.removePhotos([u.photo]);
              await A.db(A.sb.from('updates').delete().eq('id', u.id)); rows.splice(rows.indexOf(u), 1); A.say('Deleted'); draw();
            }, 'btn-plain')));
      })));
  }
  draw();
});
