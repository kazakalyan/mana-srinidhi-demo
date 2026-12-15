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
      var p1 = A.e164(ph.value), p2 = A.e164(wa.value);   // any country: stored with its country code
      if (!p1) { ph.focus(); throw new Error('The phone number does not look right. Type it with the country code, for example +91 83744 36496.'); }
      if (!p2) { wa.focus(); throw new Error('The WhatsApp number does not look right. Type it with the country code, for example +91 83744 36496.'); }
      if (!/^[^@\s<>"]+@[^@\s<>"]+\.[a-z]{2,}$/i.test(em.value.trim())) { em.focus(); throw new Error('Please type a correct email.'); }
      var r = A.checkNum(ra, { label: 'estimate range', min: 0, max: 50, dp: 1, need: true, eg: '15' });
      await A.db(A.sb.from('site_settings').upsert([{ key: 'phone', value: A.showPhone(p1.number) }, { key: 'whatsapp', value: p2.number.slice(1) }, { key: 'email', value: em.value.trim() }, { key: 'estimate_range', value: String(r) }]));
      A.say('Saved. The website changes within a minute.');
    }, 'btn-berry'))), h('h2', {}, 'Your pages online'), (function () {
      // Buttons on the website ("Review us on Google", Facebook, Justdial, Sulekha, Instagram, YouTube) work once a link is saved here
      var L = [['google_review', 'Google review link', 'On Google, open your Business Profile, tap "Ask for reviews" and copy the link.'],
        ['facebook', 'Facebook page', 'Open your Facebook page and copy the address, such as https://www.facebook.com/yourpage. Turn on Reviews (Recommendations) in its settings.'],
        ['justdial', 'Justdial page', 'Open your business on Justdial and copy the address from the top of the page (it starts with https://www.justdial.com/Hyderabad/).'],
        ['sulekha', 'Sulekha page', 'Open your business profile on Sulekha and copy its address (it starts with https://www.sulekha.com/).'],
        ['instagram', 'Instagram page', 'Such as https://www.instagram.com/yourpage. The Reviews page then asks customers to tag @yourpage in photos of their new home.'],
        ['youtube', 'YouTube channel', 'Such as https://www.youtube.com/@yourchannel']];
      var boxes = L.map(function (l) { return A.input(set[l[0]] || '', { type: 'url', inputmode: 'url', placeholder: 'https://', maxlength: 200 }); });
      return h('div', { class: 'box' }, h('p', { class: 'quiet', style: 'margin-bottom:.6rem' }, 'Paste a link and press Save. Leave a box empty to hide that button.'),
        h('div', { class: 'fields', style: 'margin:0' }, A.field(L[0][1], boxes[0], { hint: L[0][2] }), A.field(L[1][1], boxes[1], { hint: L[1][2] }), A.field(L[2][1], boxes[2], { hint: L[2][2] }),
          A.field(L[3][1], boxes[3], { hint: L[3][2] }), A.field(L[4][1], boxes[4], { hint: L[4][2] }), A.field(L[5][1], boxes[5], { hint: L[5][2] })),
        h('div', { class: 'row', style: 'margin-top:.8rem' }, A.btn('Save', async function () {
          var keep = [], drop = [];
          L.forEach(function (l, i) {
            var v = boxes[i].value.trim();
            if (v && !/^https:\/\/[^\s<>"]+$/.test(v)) throw new Error(l[1] + ': please paste a full link that starts with https://');
            if (v) keep.push({ key: l[0], value: v }); else drop.push(l[0]);
          });
          if (keep.length) await A.db(A.sb.from('site_settings').upsert(keep));
          if (drop.length) await A.db(A.sb.from('site_settings').delete().in('key', drop));
          A.say('Saved. The website changes within a minute.');
        }, 'btn-berry')));
    })(), h('h2', {}, 'Payments by UPI'), (function () {
      // Customers see "Pay by UPI" for their next payment on Track my home. The ID is not shown anywhere else on the website.
      var up = A.input(set.upi || '', { maxlength: 130, autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', placeholder: 'For example: 9876543210@ybl' });
      return h('div', { class: 'box' }, h('div', { class: 'fields', style: 'margin:0' }, A.field('Your UPI ID', up, { wide: true,
          hint: 'Customers then see "Pay by UPI" for their next payment on Track my home, with the amount filled in. A business UPI ID (Google Pay for Business, PhonePe Business or Paytm for Business, all free) works best. Pay yourself ₹1 from Track my home first to check it. Leave empty to hide the button.' })),
        h('div', { class: 'row', style: 'margin-top:.8rem' }, A.btn('Save', async function () {
          var v = up.value.trim();
          if (v && !/^[A-Za-z0-9._-]{2,64}@[A-Za-z0-9.-]{2,64}$/.test(v)) throw new Error('That does not look like a UPI ID. It has one @, like 9876543210@ybl or name@okaxis.');
          if (v) await A.db(A.sb.from('site_settings').upsert([{ key: 'upi', value: v }])); else await A.db(A.sb.from('site_settings').delete().eq('key', 'upi'));
          A.say(v ? 'Saved. Customers see Pay by UPI on Track my home.' : 'Removed. The Pay by UPI button is hidden.');
        }, 'btn-berry')));
    })(), h('h2', {}, 'Words on the website'), A.field('Search', find), h('div', {}, lists));
});
