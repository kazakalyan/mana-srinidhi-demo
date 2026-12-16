/* Shared tools for the admin screens */
window.A = (function () {
  'use strict';
  var CFG = window.MANA_CONFIG || {}, A = { tabs: [] };
  A.connected = /^https?:\/\//.test(CFG.url || '') && !!CFG.key;
  // Reset links from email arrive with this in the address. Read it before the login code clears it.
  A.arrived = location.hash;
  A.sb = A.connected ? window.supabase.createClient(CFG.url, CFG.key, CFG.schema ? { db: { schema: CFG.schema } } : undefined) : null;

  /* Builds page pieces safely: text from visitors is never treated as code */
  A.h = function (tag, attrs) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else if (k === 'value') e.value = v === null || v === undefined ? '' : v;
      else if (k === 'checked') e.checked = !!v;
      else if (v !== false && v !== null && v !== undefined) e.setAttribute(k, v === true ? '' : v);
    });
    Array.prototype.slice.call(arguments, 2).flat(3).forEach(function (c) {
      if (c !== null && c !== undefined && c !== false) e.append(c);
    });
    return e;
  };
  var h = A.h, n = 0;

  A.field = function (label, input, opt) {
    opt = opt || {};
    if (!input.id) input.id = 'a' + (++n);
    return h('div', { class: opt.wide ? 'wide' : null }, h('label', { for: input.id }, label), input, opt.hint && h('p', { class: 'small' }, opt.hint));
  };
  A.input = function (value, attrs) { return h('input', Object.assign({ value: value }, attrs)); };
  A.area = function (value, attrs) { var t = h('textarea', attrs); t.value = value || ''; return t; };
  A.pick = function (options, value, attrs) {
    var s = h('select', attrs, options.map(function (o) { var p = Array.isArray(o) ? o : [o, o]; return h('option', { value: p[0] }, p[1]); }));
    s.value = value === null || value === undefined ? '' : value;
    if (s.selectedIndex < 0) s.selectedIndex = 0;
    return s;
  };
  A.check = function (label, on, change) {
    var i = h('input', { type: 'checkbox', checked: on, onchange: change });
    var l = h('label', { class: 'check' }, i, label); l.box = i; return l;
  };
  // A button that cannot be pressed twice, and reports any problem in plain words
  A.btn = function (text, act, cls) {
    var b = h('button', { type: 'button', class: 'btn ' + (cls || '') }, text);
    b.addEventListener('click', function () { A.busy(b, act); });
    return b;
  };
  A.busy = async function (b, act) {
    b.disabled = true;
    try { await act(); } catch (e) { A.say(A.explain(e), true); } finally { b.disabled = false; }
  };
  A.onSubmit = function (form, act) {
    form.addEventListener('submit', function (e) { e.preventDefault(); A.busy(form.querySelector('[type=submit]'), act); });
    return form;
  };
  A.submit = function (text, cls) { return h('button', { type: 'submit', class: 'btn ' + (cls || '') }, text); };

  var timer;
  A.say = function (text, bad) {
    var t = document.getElementById('toast');
    t.className = 'toast no-print' + (bad ? ' err-toast' : ''); t.textContent = text;
    clearTimeout(timer); timer = setTimeout(function () { t.textContent = ''; }, bad ? 8000 : 3500);
  };
  A.explain = function (e) {
    var m = String((e && e.message) || e);
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'No internet, or the database is asleep. Please try again.';
    if (/JWT|not authenticated|permission denied/i.test(m)) return 'Please log in again.';
    if (/check constraint|invalid input|value too long|out of range|overflow/i.test(m)) return 'One of the boxes has something that cannot be saved. Please check and try again.';
    if (/Invalid login/i.test(m)) return 'That email or password is not right.';
    return m;
  };
  // Waits for the database and stops on any error
  A.db = async function (q) { var r = await q; if (r.error) throw r.error; return r.data; };
  // The database gives at most 1000 rows at a time, so keep asking until there are no more
  A.all = async function (table, order, up) {
    var rows = [], got;
    do {
      got = await A.db(A.sb.from(table).select('*').order(order || 'id', { ascending: !!up }).range(rows.length, rows.length + 999));
      rows = rows.concat(got);
    } while (got.length === 1000);
    return rows;
  };

  A.today = function () { return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); };
  A.day = function (d) {
    if (!d) return '';
    var x = /^\d{4}-\d\d-\d\d$/.test(d) ? new Date(d + 'T00:00:00+05:30') : new Date(d);
    return x.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
  };
  A.month = function (ym) { return new Date(ym + '-01T00:00:00+05:30').toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }); };
  var inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 });
  A.rupees = function (x) { return inr.format(Number(x) || 0); };
  // Amount in words, Indian style, for receipts: "Rupees one lakh twenty thousand only"
  A.words = function (x) {
    var a = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'],
      t = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
    function two(n) { return n < 20 ? a[n] : t[Math.floor(n / 10)] + (n % 10 ? '-' + a[n % 10] : ''); }
    function three(n) { return n >= 100 ? a[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + two(n % 100) : '') : two(n); }
    var r = Math.floor(x), p = Math.round((x - r) * 100), out = [];
    if (r >= 1e7) out.push(three(Math.floor(r / 1e7)) + ' crore');
    if (Math.floor(r / 1e5) % 100) out.push(two(Math.floor(r / 1e5) % 100) + ' lakh');
    if (Math.floor(r / 1000) % 100) out.push(two(Math.floor(r / 1000) % 100) + ' thousand');
    if (r % 1000) out.push(three(r % 1000));
    return 'Rupees ' + (out.join(' ') || 'zero') + (p ? ' and ' + two(p) + ' paise' : '') + ' only';
  };
  A.rno = function (id) { return 'R-' + String(id).padStart(5, '0'); };
  // Numbers typed by the owner, read one strict way everywhere: 1,20,000 or 120000 or 120000.50.
  // Empty gives null. Anything else (1,2,0 or 1e5 or 12abc) gives NaN, so the screen can say what is wrong.
  A.num = function (v) {
    v = String(v == null ? '' : v).trim().replace(/^₹\s*/, '').replace(/\s+/g, '');
    if (v === '') return null;
    if (!/^-?(\d+|\d{1,2}(,\d{2})*,\d{3}|\d{1,3}(,\d{3})+)(\.\d+)?$/.test(v)) return NaN;
    return Number(v.replace(/,/g, ''));
  };
  // A number from a box, checked: o = { label, min, max, dp (decimals allowed), need (true when it cannot be empty) }.
  // Puts the cursor in the box and says what is wrong, in words the owner can act on.
  A.checkNum = function (box, o) {
    var v = A.num(box.value), dp = o.dp == null ? 2 : o.dp, frac = (String(box.value).split('.')[1] || '').replace(/\D/g, '');
    function bad(t) { box.focus(); box.setAttribute('aria-invalid', 'true'); throw new Error(t); }
    box.removeAttribute('aria-invalid');
    if (v === null) { if (o.need) bad('Please type the ' + o.label + '.'); return null; }
    if (Number.isNaN(v)) bad('The ' + o.label + ' "' + box.value.trim() + '" is not a number. Type digits only, for example ' + (o.eg || '1,20,000') + '.');
    if (frac.length > dp) bad('The ' + o.label + ' can have at most ' + dp + (dp === 1 ? ' digit' : ' digits') + ' after the point.');
    if (v < o.min || v > o.max) bad('The ' + o.label + ' must be from ' + A.fmt(o.min) + ' to ' + A.fmt(o.max) + '.');
    return v;
  };
  A.fmt = function (n) { return Number(n).toLocaleString('en-IN', { maximumFractionDigits: 3 }); };
  // A phone number with its country code (+91 98765 43210, +65 9123 4567). Without a + it is read as Indian.
  // Gives { number: '+919876543210', country: 'IN' }, or null when it is not a real number (too short, 0000000000, 1234567890 ...).
  A.e164 = function (raw) {
    raw = String(raw || '').trim(); if (!raw) return null;
    var lib = window.libphonenumber, p = null;
    try { p = lib && lib.parsePhoneNumberFromString(raw, 'IN'); } catch (e) {}
    if (!p || !p.isValid()) return null;
    var nat = String(p.nationalNumber);
    if (/^(\d)\1+$/.test(nat) || '01234567890123456789'.indexOf(nat) >= 0 || '98765432109876543210'.indexOf(nat) >= 0) return null;
    return { number: p.number, country: p.country || null };
  };
  // Phone numbers, in one place for every screen. New enquiries keep the country code (+65…).
  // Older ones were Indian mobiles typed as 10 digits; only those get 91 in front. Nothing else is guessed.
  A.phone = function (p) {
    var s = String(p || '').trim(), plus = s.replace(/[\s().-]/g, '');
    if (/^\+[1-9]\d{6,14}$/.test(plus)) return plus.slice(1);
    var m = s.replace(/\D/g, '').match(/^(?:91|0)?([6-9]\d{9})$/);
    return m ? '91' + m[1] : '';
  };
  A.showPhone = function (p) {   // +65 9123 4567, when the checker is loaded
    var d = A.phone(p);
    if (!d) return String(p || '');
    try { var x = window.libphonenumber && libphonenumber.parsePhoneNumberFromString('+' + d); if (x) return x.formatInternational(); } catch (e) {}
    return '+' + d;
  };
  // Links between screens, such as #/quotes?from=12
  A.param = function (k) { var m = location.hash.match(/\?(.*)$/); return m ? new URLSearchParams(m[1]).get(k) : null; };
  A.go = function (tab, params) { location.hash = '#/' + tab + (params ? '?' + new URLSearchParams(params) : ''); };
  A.qref = function (q) { return 'Q-' + String(q.grp || q.id).padStart(4, '0') + (q.revision > 1 ? '-R' + q.revision : ''); };
  A.oref = function (id) { return 'O-' + String(id).padStart(4, '0'); };
  A.wa = function (p, text) { return 'https://wa.me/' + A.phone(p) + '?text=' + encodeURIComponent(text); };
  A.out = function (text, href, cls) { return h('a', { class: 'btn ' + (cls || ''), href: href, target: /^http/.test(href) ? '_blank' : null, rel: 'noopener' }, text); };

  /* Photos: made smaller on the phone before they are sent */
  A.photo = function (path, small) {
    if (small) path = path.replace(/\.(\w+)$/, '-s.$1');
    return CFG.url.replace(/\/$/, '') + '/storage/v1/object/public/' + (CFG.bucket || 'photos') + '/' + path.split('/').map(encodeURIComponent).join('/');
  };
  function toBlob(canvas, type, q) { return new Promise(function (done) { canvas.toBlob(done, type, q); }); }
  async function shrink(bmp, max, q) {
    var k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    var b = await toBlob(c, 'image/webp', q);
    if (!b || b.type !== 'image/webp') b = await toBlob(c, 'image/jpeg', q);   // older iPhones
    return { blob: b, width: c.width, height: c.height };
  }
  A.upload = async function (file, folder) {
    var bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch (e) { throw new Error('This photo type cannot be read: ' + file.name + '. Take a new photo or use a JPEG.'); }
    var big = await shrink(bmp, 1600, .8), small = await shrink(bmp, 640, .75);
    bmp.close();
    var ext = big.blob.type === 'image/webp' ? 'webp' : 'jpg';
    var base = folder + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
    var store = A.sb.storage.from(CFG.bucket || 'photos'), opt = { contentType: big.blob.type, cacheControl: '31536000' };
    await A.db(store.upload(base + '.' + ext, big.blob, opt));
    await A.db(store.upload(base + '-s.' + ext, small.blob, opt));
    return { path: base + '.' + ext, width: big.width, height: big.height };
  };
  A.removePhotos = async function (paths) {
    var both = paths.map(function (p) { return [p, p.replace(/\.(\w+)$/, '-s.$1')]; }).flat();
    if (both.length) await A.db(A.sb.storage.from(CFG.bucket || 'photos').remove(both));
  };

  /* CSV files. A leading = + - @ is neutralised so a spreadsheet cannot run it. */
  A.csv = function (rows, cols) {
    cols = cols || Object.keys(rows[0] || {});
    function cell(v) {
      if (v === null || v === undefined) return '';
      var s = typeof v === 'object' ? JSON.stringify(v) : String(v);
      if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
      return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }
    return '﻿' + [cols.join(',')].concat(rows.map(function (r) { return cols.map(function (c) { return cell(r[c]); }).join(','); })).join('\r\n') + '\r\n';
  };
  A.readCsv = function (text) {
    var rows = [[]], cell = '', inside = false;
    text = text.replace(/^﻿/, '');
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (inside) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') inside = false; else cell += c; }
      else if (c === '"') inside = true;
      else if (c === ',') { rows[rows.length - 1].push(cell); cell = ''; }
      else if (c === '\n') { rows[rows.length - 1].push(cell.replace(/\r$/, '')); cell = ''; rows.push([]); }
      else cell += c;
    }
    rows[rows.length - 1].push(cell.replace(/\r$/, ''));
    return rows.filter(function (r) { return r.some(function (x) { return x.trim(); }); });
  };
  A.save = function (name, blob) {
    var a = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
  };

  A.add = function (id, label, render) { A.tabs.push({ id: id, label: label, render: render }); };
  var turn = 0;
  A.show = async function () {
    var id = (location.hash.match(/^#\/(\w+)/) || [])[1], tab = A.tabs.find(function (t) { return t.id === id; }) || A.tabs.find(function (t) { return t.id === 'today'; }) || A.tabs[0], mine = ++turn;
    var nav = document.getElementById('tabs'), app = document.getElementById('app');
    nav.hidden = false;
    // Tabs in three groups: daily work first, then the website, then settings
    var GROUPS = [['Work', ['today', 'todo', 'customers', 'enquiries', 'quotes', 'orders', 'sales']], ['Website', ['projects', 'updates', 'reviews', 'website', 'ideas', 'content', 'rates']], ['Grow', ['grow']], ['Settings', ['account', 'help']]];
    var placed = [], items = [];
    GROUPS.forEach(function (g) {
      var ts = g[1].map(function (id) { return A.tabs.find(function (t) { return t.id === id; }); }).filter(Boolean);
      if (!ts.length) return;
      items.push(h('span', { class: 'a-group', 'aria-hidden': 'true' }, g[0]));
      ts.forEach(function (t) { placed.push(t); items.push(h('a', { href: '#/' + t.id, 'aria-current': t === tab ? 'page' : null }, t.label)); });
    });
    A.tabs.forEach(function (t) { if (placed.indexOf(t) < 0) items.push(h('a', { href: '#/' + t.id, 'aria-current': t === tab ? 'page' : null }, t.label)); });
    nav.replaceChildren.apply(nav, items);
    nav.querySelector('[aria-current]').scrollIntoView({ block: 'nearest', inline: 'center' });
    app.replaceChildren(h('p', {}, 'Loading…'));
    var root = h('div');
    try { await tab.render(root); } catch (e) { root.replaceChildren(h('h1', {}, tab.label), h('p', {}, A.explain(e)), A.btn('Try again', A.show)); }
    if (mine === turn) { app.replaceChildren(root); window.scrollTo(0, 0); }
  };
  return A;
})();
