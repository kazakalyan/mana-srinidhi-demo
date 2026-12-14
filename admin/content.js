/* Words and contact details shown on the website */
A.add('content', 'Content', async function (root) {
  var h = A.h, own = {}, set = {};
  (await A.db(A.sb.from('site_text').select('*'))).forEach(function (t) { own[t.key] = t; });
  (await A.db(A.sb.from('site_settings').select('*'))).forEach(function (s) { set[s.key] = s.value; });
  var ph = A.input(set.phone || '+91 83744 36496', { type: 'tel' }), wa = A.input(set.whatsapp || '+91 83744 36496', { type: 'tel' }), em = A.input(set.email || 'umahendra1993@gmail.com', { type: 'email' }), ra = A.input(set.estimate_range || '15', { inputmode: 'decimal' });
  function editor(t) {
    var mine = own[t.k] || {}, en = A.area(mine.en || (t.fill ? '' : t.en), { rows: 2, maxlength: 2000 }), te = A.area(mine.te || (t.fill ? '' : t.te), { rows: 2, maxlength: 2000, lang: 'te' }), head = h('summary');
    function title() { head.textContent = (t.fill && !(own[t.k] || {}).en ? 'To fill in: ' : own[t.k] ? 'Changed: ' : '') + ((own[t.k] || {}).en || t.en); }
    title();
    return h('details', { class: 'box', 'data-words': (t.en + ' ' + t.te).toLowerCase() }, head, t.fill && h('p', {}, 'The website now asks: “' + t.en + '” Type your answer. To remove this box from the website, type only a dash (-).'),
      h('div', { class: 'fields' }, A.field('English', en, { wide: true }), A.field('Telugu', te, { wide: true })), h('div', { class: 'row', style: 'margin-top:.8rem' },
        A.btn('Save', async function () {
          var v = { key: t.k, en: en.value.trim() || null, te: te.value.trim() || null };
          if (!v.en) throw new Error('Please type the English words.');
          await A.db(A.sb.from('site_text').upsert(v)); own[t.k] = v; A.say('Saved. The website changes within a minute.'); title();
        }, 'btn-berry'), A.btn('Go back to the original', async function () { await A.db(A.sb.from('site_text').delete().eq('key', t.k)); delete own[t.k]; en.value = t.fill ? '' : t.en; te.value = t.fill ? '' : t.te; A.say('Back to the original'); title(); }, 'btn-plain')));
  }
  var groups = {};
  MANA_ADMIN.texts.forEach(function (t) { (groups[t.g] = groups[t.g] || []).push(t); });
  var lists = Object.keys(groups).map(function (g) { return h('section', {}, h('h2', {}, g), groups[g].map(editor)); });
  var find = A.input('', { type: 'search', oninput: function () {
    var q = this.value.trim().toLowerCase();
    lists.forEach(function (s) { var any = false; s.querySelectorAll('details').forEach(function (d) { d.hidden = !!q && d.dataset.words.indexOf(q) < 0; any = any || !d.hidden; }); s.hidden = !any; });
  } });
  root.append(h('h1', {}, 'Content'), h('h2', {}, 'Phone, WhatsApp and email'), h('div', { class: 'box' }, h('div', { class: 'fields', style: 'margin:0' }, A.field('Phone shown on the website', ph), A.field('WhatsApp number', wa), A.field('Email shown on the website', em), A.field('Estimate range, plus or minus %', ra, { hint: '15 means ₹1,00,000 shows as ₹85,000 to ₹1,15,000.' })),
    h('div', { class: 'row', style: 'margin-top:.8rem' }, A.btn('Save', async function () {
      var r = A.num(ra.value);
      if (!A.phone(ph.value) || !A.phone(wa.value)) throw new Error('Please type full 10-digit phone numbers.');
      if (!/^\S+@\S+\.\S+$/.test(em.value.trim())) throw new Error('Please type a correct email.');
      if (!(r >= 0 && r <= 50)) throw new Error('The range must be a number from 0 to 50.');
      function nice(p) { var d = A.phone(p).slice(2); return '+91 ' + d.slice(0, 5) + ' ' + d.slice(5); }
      await A.db(A.sb.from('site_settings').upsert([{ key: 'phone', value: nice(ph.value) }, { key: 'whatsapp', value: A.phone(wa.value) }, { key: 'email', value: em.value.trim() }, { key: 'estimate_range', value: String(r) }]));
      A.say('Saved. The website changes within a minute.');
    }, 'btn-berry'))), h('h2', {}, 'Words on the website'), A.field('Search', find), h('div', {}, lists));
});
