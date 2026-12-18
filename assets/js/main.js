/* Shared by every public page: language, WhatsApp links, menu, map,
   enquiry form, and the connection to the database. */
(function () {
  'use strict';
  var CFG = window.MANA_CONFIG || {}, TEXT = window.MANA_TEXT, HERE = (document.currentScript || {}).src || '';
  var ready = /^https?:\/\//.test(CFG.url || '') && !!CFG.key;
  var contact = { whatsapp: '918374436496', phone: '+91 83744 36496' };
  var $ = function (s) { return document.querySelector(s); };
  var all = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  // Private browsing can block storage, so never let it stop the page
  function load(box, k) { try { return window[box].getItem(k); } catch (e) { return null; } }
  function save(box, k, v) { try { window[box].setItem(k, v); } catch (e) {} }

  // Opened by double-click on a computer: folders need the file name added
  if (location.protocol === 'file:') all('a[href]').forEach(function (a) {
    if (a.protocol === 'file:' && /\/$/.test(a.pathname)) a.pathname += 'index.html';
  });

  /* ---------- Building page pieces safely (never as raw HTML) ---------- */
  function h(tag, attrs) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else if (v !== false && v !== null && v !== undefined) e.setAttribute(k, v === true ? '' : v);
    });
    Array.prototype.slice.call(arguments, 2).flat().forEach(function (c) {
      if (c !== null && c !== undefined && c !== false) e.append(c);
    });
    return e;
  }
  function svg(id, cls, box) {
    var ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), u = document.createElementNS(ns, 'use');
    s.setAttribute('viewBox', box || '0 0 24 24'); s.setAttribute('class', cls === undefined ? 'icon' : cls); s.setAttribute('aria-hidden', 'true');
    u.setAttribute('href', '#' + id); s.append(u); return s;
  }

  /* ---------- Database (plain web requests, no library) ---------- */
  function call(method, path, body, keep, extra) {
    var stop = new AbortController(), timer = setTimeout(function () { stop.abort(); }, 10000);
    var head = Object.assign({ apikey: CFG.key }, extra || {});
    if (CFG.schema) head[method === 'GET' ? 'Accept-Profile' : 'Content-Profile'] = CFG.schema;   // tables kept in their own schema
    if (body) { head['Content-Type'] = 'application/json'; if (path.indexOf('rpc/') !== 0) head.Prefer = 'return=minimal'; }
    return fetch(CFG.url.replace(/\/$/, '') + '/rest/v1/' + path, {
      method: method, headers: head, body: body ? JSON.stringify(body) : undefined, keepalive: !!keep, signal: stop.signal
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok) { var err = new Error('database said ' + r.status); err.status = r.status; err.detail = (j && j.message) || ''; throw err; }
        return j;
      });
    }).finally(function () { clearTimeout(timer); });
  }
  function photo(path, small) {
    if (small) path = path.replace(/\.(\w+)$/, '-s.$1');
    return CFG.url.replace(/\/$/, '') + '/storage/v1/object/public/' + (CFG.bucket || 'photos') + '/' + path.split('/').map(encodeURIComponent).join('/');
  }
  // Everything public in one request, kept for a minute so page changes are instant
  function getData() {
    if (!ready) return Promise.resolve(null);
    try {
      var kept = JSON.parse(load('sessionStorage', 'data') || 'null');
      if (kept && Date.now() - kept.at < 60000) return Promise.resolve(kept.data);
    } catch (e) {}
    return call('GET', 'rpc/site_data').then(function (d) {
      save('sessionStorage', 'data', JSON.stringify({ at: Date.now(), data: d }));
      return d;
    }).catch(function () { return null; });   // the page still works with its built-in words
  }

  /* ---------- English / Telugu ---------- */
  var lang = load('localStorage', 'lang') === 'te' ? 'te' : 'en';
  // A customer's "Refer a friend" link ends in ?by=R-XXXXXX. This phone remembers it for 60 days and sends it with the enquiry.
  var byCode = (new URLSearchParams(location.search).get('by') || '').toUpperCase();
  if (/^R-[2-9A-HJ-NP-Z]{6}$/.test(byCode)) save('localStorage', 'ref_by', byCode + '|' + Date.now());
  function referredBy() { var v = String(load('localStorage', 'ref_by') || '').split('|'); return /^R-/.test(v[0]) && Date.now() - Number(v[1]) < 60 * 864e5 ? v[0] : null; }
  var later = [];
  var labels = all('[data-t]').map(function (el) {
    var key = el.dataset.t, live = key + '_live';
    if (ready && TEXT.en[live]) return { el: el, key: live, en: TEXT.en[live] };
    return { el: el, key: key, en: el.textContent };
  });
  function msg(key, x) { return (TEXT[lang][key] || TEXT.en[key] || '').split('{x}').join(x || ''); }
  function nameOf(en) { var k = TEXT.names[en]; return lang === 'te' && k ? TEXT.te[k] : (k && TEXT.en[k]) || en; }
  function pick(row, field) { return (lang === 'te' && row[field + '_te']) || row[field + '_en'] || row[field + '_te'] || ''; }

  function setLang(next) {
    lang = next;
    document.documentElement.lang = lang;
    labels.forEach(function (l) { l.el.textContent = (lang === 'te' ? (TEXT.te[l.key] || l.en) : l.en) + (l.after ? ' (' + msg(l.after) + ')' : ''); });
    var b = $('.lang');
    b.textContent = lang === 'te' ? 'English' : 'తెలుగు';
    b.lang = lang === 'te' ? 'en' : 'te';
    all('.err').forEach(function (e) { e.textContent = ''; });
    setLinks();
    later.forEach(function (f) { f(); });
  }
  $('.lang').addEventListener('click', function () {
    setLang(lang === 'te' ? 'en' : 'te');
    save('localStorage', 'lang', lang);
  });

  /* ---------- WhatsApp messages name what the visitor is looking at ---------- */
  var pageService = document.body.dataset.pageService || null;
  var chosen = load('sessionStorage', 'service'), onScreen = null;
  function link(text) { return 'https://wa.me/' + contact.whatsapp + '?text=' + encodeURIComponent(text); }
  function viewing() { return onScreen || pageService || chosen; }
  function setLinks() {
    all('[data-wa]').forEach(function (a) {
      if (a.dataset.wa === 'design') a.href = link(msg('m_design', a.dataset.item));
      else a.href = link(viewing() ? msg('m_service', viewing()) : msg('m_general'));
    });
    // "Share this website": sends the home page address, wherever the site is hosted
    all('[data-share]').forEach(function (a) { a.href = 'https://wa.me/?text=' + encodeURIComponent(msg('m_share') + ' ' + $('.brand').href); });
  }
  function preset(name) { var s = $('#f-service'); if (s && name) s.value = name; if (s && s.selectedIndex < 0) s.value = ''; }
  all('[data-enquire]').forEach(function (a) {
    a.addEventListener('click', function () {
      chosen = a.dataset.enquire;
      save('sessionStorage', 'service', chosen);
      preset(chosen);
      setLinks();
    });
  });
  preset(pageService || chosen);

  if ('IntersectionObserver' in window) {
    // The service in the middle of the screen is the one "being viewed"
    var cards = all('.svc');
    if (!cards.length && matchMedia('(max-width: 599px)').matches) cards = all('.service');
    var mid = new IntersectionObserver(function (list) {
      list.forEach(function (e) {
        var name = e.target.dataset.service;
        if (e.isIntersecting) onScreen = name;
        else if (onScreen === name) onScreen = null;
      });
      setLinks();
    }, { rootMargin: '-50% 0px -50% 0px' });
    cards.forEach(function (c) { mid.observe(c); });
    // The bottom bar appears once the same three buttons in the hero scroll away
    if ($('.hero-btns')) new IntersectionObserver(function (list) {
      $('.bar').classList.toggle('away', list[0].isIntersecting);
    }).observe($('.hero-btns'));
  }

  /* ---------- Count taps on Call and WhatsApp ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="tel:"],a[href*="wa.me/"]');
    if (!a || !ready || a.hasAttribute('data-share')) return;   // sharing the website is not a customer contacting us
    call('POST', 'clicks', {
      kind: a.href.indexOf('tel:') === 0 ? 'call' : 'whatsapp',
      page: location.pathname.slice(0, 80), service: viewing()
    }, true).catch(function () {});
  });

  /* ---------- Menu ---------- */
  var menuBtn = $('.menu-btn'), nav = $('#nav');
  function menu(open) { nav.classList.toggle('open', open); menuBtn.setAttribute('aria-expanded', open); }
  menuBtn.addEventListener('click', function () { menu(!nav.classList.contains('open')); });
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) menu(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('open')) { menu(false); menuBtn.focus(); }
  });

  /* ---------- Map loads only when asked, to keep the page light ---------- */
  all('.map button').forEach(function (b) {
    b.addEventListener('click', function () {
      var f = h('iframe', { src: 'https://maps.google.com/maps?q=Hyderabad,%20Telangana&z=10&output=embed', title: 'Map of Hyderabad', tabindex: 0 });
      b.parentNode.replaceChildren(f);
      f.focus();
    });
  });

  /* ---------- Forms ---------- */
  function fail(input, errId, text) {
    $('#' + errId).textContent = text;
    if (input) { if (text) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid'); }
    return !text;
  }
  function cleanPhone(v) { return v.replace(/[\s().-]/g, ''); }
  // Saves to the database when connected. If that is not possible, WhatsApp carries the message.
  function send(form, table, row, text, thanks, after) {
    if (!ready) { window.open(link(text), '_blank', 'noopener'); return; }
    var btn = form.querySelector('[type=submit]'), old = form.querySelector('.sent');
    if (old) old.remove();
    btn.disabled = true; btn.setAttribute('aria-busy', 'true');
    var note = h('div', { class: 'sent', role: 'status', tabindex: '-1' }, msg('x_busy'));
    btn.before(note);
    call('POST', table, row).then(function () {
      form.reset();
      note.replaceChildren(msg(thanks));
      if (after) after(note);
    }, function () {
      note.replaceChildren(msg('x_sorry'), h('a', { class: 'btn', href: link(text), target: '_blank', rel: 'noopener' }, svg('i-wa'), 'WhatsApp'));
    }).then(function () { btn.disabled = false; btn.removeAttribute('aria-busy'); note.focus(); });
  }

  var form = $('#form');
  if ($('#f-visit')) {   // a visit day can only be today or later
    var now = new Date(), two = function (n) { return (n < 10 ? '0' : '') + n; };
    $('#f-visit').min = now.getFullYear() + '-' + two(now.getMonth() + 1) + '-' + two(now.getDate());
  }
  // The phone checker covers every country. It loads only when someone starts the form.
  var lib = null;
  function phoneLib() {
    if (window.libphonenumber) return Promise.resolve(window.libphonenumber);
    if (!lib) lib = new Promise(function (done) {
      var sc = document.createElement('script');
      sc.src = HERE.replace(/main\.js(\?.*)?$/, 'vendor/libphonenumber-min.js');
      sc.onload = function () { done(window.libphonenumber || null); };
      sc.onerror = function () { done(null); };   // the simple check below still works
      document.head.append(sc);
    });
    return lib;
  }
  // A first guess for the country code from the phone's time zone. The visitor can change it.
  var ZONES = { 'Asia/Dubai': 'AE', 'Asia/Riyadh': 'SA', 'Asia/Qatar': 'QA', 'Asia/Kuwait': 'KW', 'Asia/Muscat': 'OM', 'Asia/Bahrain': 'BH',
    'Asia/Singapore': 'SG', 'Asia/Kuala_Lumpur': 'MY', 'Europe/London': 'GB', 'Europe/Dublin': 'IE', 'Europe/Berlin': 'DE', 'Europe/Amsterdam': 'NL',
    'Australia/Sydney': 'AU', 'Australia/Melbourne': 'AU', 'Australia/Perth': 'AU', 'Australia/Brisbane': 'AU', 'Pacific/Auckland': 'NZ', 'America/Toronto': 'CA', 'America/Vancouver': 'CA',
    'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US', 'America/Phoenix': 'US', 'America/Los_Angeles': 'US', 'America/Anchorage': 'US',
    'America/Detroit': 'US', 'America/Indiana/Indianapolis': 'US', 'America/Boise': 'US', 'Pacific/Honolulu': 'US', 'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN' };
  var zone = ''; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
  // Returns { e164, country } or null. Never guesses a country from the digits alone.
  function readPhone(raw, cc, L) {
    raw = raw.trim(); if (!raw) return null;
    if (L) {
      var p = L.parsePhoneNumberFromString(raw, cc === 'ZZ' ? undefined : cc);
      if (!p || !p.isValid()) return null;
      return { e164: p.number, country: p.country || (cc === 'ZZ' ? 'ZZ' : cc) };
    }
    var d = raw.replace(/[^\d+]/g, '');
    if (cc === 'IN') { var m = d.match(/^(?:\+?91|0)?([2-9]\d{9})$/); return m ? { e164: '+91' + m[1], country: 'IN' } : null; }
    if (d[0] === '+') return /^\+[1-9]\d{6,14}$/.test(d) ? { e164: d, country: cc } : null;
    if (cc === 'ZZ') return null;
    var code = ($('#f-cc').selectedOptions[0] || {}).dataset.code, n = code + d.replace(/^0+/, '');
    return /^[1-9]\d{6,14}$/.test(n) ? { e164: '+' + n, country: cc } : null;
  }
  function newKey() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, function () { return (Math.random() * 16 | 0).toString(16); });
  }
  var showProject = function () {};
  if (form) {
    var name = $('#f-name'), phone = $('#f-phone'), cc = $('#f-cc'), email = $('#f-email'), city = $('#f-city');
    var replyBy = function () { var r = form.querySelector('[name=reply]:checked'); return r ? r.value : 'whatsapp'; };
    // The country code follows the visitor's time zone. Outside India with no match, ask for the +code rather than assume +91.
    if (ZONES[zone]) cc.value = ZONES[zone]; else if (zone && zone !== 'UTC' && !/^Etc\//.test(zone)) cc.value = 'ZZ';
    function showReply() {
      var byEmail = replyBy() === 'email';
      $('#g-email').hidden = !byEmail; email.required = byEmail;
      $('#g-phone').hidden = byEmail; phone.required = !byEmail;
      fail(phone, 'e-phone', ''); fail(email, 'e-email', '');
    }
    all('[name=reply]').forEach(function (r) { r.addEventListener('change', showReply); });
    showReply();
    cc.addEventListener('change', function () { phone.placeholder = cc.value === 'ZZ' ? '+65 9123 4567' : ''; if ($('#e-phone').textContent) checkPhone(); });
    // The quick question against junk (checked by the server, one try each). Asked only when the form saves to the database.
    var chk = null, chkWait = null, box = $('#f-check');
    function askCheck() {
      chk = null; box.value = ''; $('#f-check-q').removeAttribute('data-ready');
      chkWait = call('POST', 'rpc/enquiry_check', {}).then(function (r) { chk = r && r.id ? { id: r.id, q: r.a + ' + ' + r.b, at: Date.now() } : null; drawCheck(); return chk; }, function () { return null; });
      return chkWait;
    }
    function drawCheck() { if (chk) { $('#f-check-q').textContent = msg('x_check_q', chk.q); $('#f-check-q').removeAttribute('data-t'); $('#f-check-q').dataset.ready = '1'; } }
    if (ready) $('#g-check').hidden = false;
    later.push(drawCheck);
    form.addEventListener('focusin', function () { phoneLib(); if (ready && !chkWait) askCheck(); }, { once: true });
    // Booking a site-visit time: the free times come from the database (the owner sets them in admin > Get more work)
    var slotBox = $('#g-slot'), slots = null, slotWait = null, visitDiv = $('#f-visit') && $('#f-visit').parentNode;
    function slotDay() { var r = form.querySelector('input[name=slot_d]:checked'); return r ? r.value : ''; }
    function slotTime() { var r = form.querySelector('input[name=slot_t]:checked'); return r && slotDay() ? r.value : ''; }
    function niceDay(d) { return new Date(d + 'T00:00').toLocaleDateString(lang === 'te' ? 'te-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short' }); }
    function niceTime(t) { var p = t.split(':'), hh = +p[0]; return (hh % 12 || 12) + ':' + p[1] + (hh < 12 ? ' am' : ' pm'); }
    function drawTimes() {
      var d = slotDay(), day = slots && (slots.days || []).find(function (x) { return x.d === d; }), tb = $('#slot-times');
      $('#slot-clear').hidden = !d;
      if (!day) { tb.hidden = true; tb.replaceChildren(); return; }
      var keep = (form.querySelector('input[name=slot_t]:checked') || {}).value;
      tb.replaceChildren.apply(tb, day.t.map(function (t) { return h('label', { class: 'choice' }, h('input', { type: 'radio', name: 'slot_t', value: t, checked: t === keep }), niceTime(t)); }));
      tb.hidden = false;
    }
    function drawSlots() {
      var on = !!(slots && slots.on && slots.days && slots.days.length);
      slotBox.hidden = !on;
      if (visitDiv) visitDiv.hidden = on;   // the free-times picker takes the place of the plain day box
      if (!on) return;
      $('#f-visit').value = '';
      var keep = slotDay(), row = $('#slot-days');
      row.replaceChildren.apply(row, slots.days.map(function (x) { return h('label', { class: 'choice' }, h('input', { type: 'radio', name: 'slot_d', value: x.d, checked: x.d === keep }), niceDay(x.d)); }));
      drawTimes();
    }
    function loadSlots() {
      if (!ready || !slotBox) return Promise.resolve();
      slotWait = call('POST', 'rpc/visit_slots', {}).then(function (r) { slots = r; drawSlots(); }, function () { slots = null; drawSlots(); });
      return slotWait;
    }
    if (slotBox && ready) {
      $('#slot-days').addEventListener('change', function () { $('#e-slot').textContent = ''; drawTimes(); });
      $('#slot-clear').addEventListener('click', function () { form.querySelectorAll('input[name=slot_d],input[name=slot_t]').forEach(function (r) { r.checked = false; }); drawTimes(); });
      if ('IntersectionObserver' in window) {
        var seen = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { seen.disconnect(); if (!slotWait) loadSlots(); } }, { rootMargin: '400px' });
        seen.observe(form);
      }
      form.addEventListener('focusin', function () { if (!slotWait) loadSlots(); }, { once: true });
      later.push(function () { if (slots) drawSlots(); });
    }
    var checkBox = function () { return fail(box, 'e-check', !ready || /^\s*\d{1,3}\s*$/.test(box.value) ? '' : msg('e_check')); };
    box.addEventListener('input', function () { if ($('#e-check').textContent) checkBox(); });
    var got = null;
    // The same junk rules as the server, so a person sees the problem at once
    var LINK = /(https?:\/\/|www\.|\.(com|net|org|in|xyz|ru|info|biz|io)(\/|\s|$))/i;
    var checkName = function () {
      var v = name.value.trim();
      if (!v) return fail(name, 'e-name', msg('e_name'));
      return fail(name, 'e-name', v.length < 2 || !/\p{L}/u.test(v) || LINK.test(v) || /[@<>{}\[\]]/.test(v) || /\d.*\d.*\d/.test(v) || /(.)\1{4,}/.test(v) ? msg('e_junk_name') : '');
    };
    var checkCity = function () {
      var v = city.value.trim();
      if (!v) return fail(city, 'e-city', msg('e_city'));
      return fail(city, 'e-city', v.length < 2 || !/\p{L}/u.test(v) || LINK.test(v) || /[<>{}]/.test(v) ? msg('e_junk_city') : '');
    };
    var checkEmail = function () {
      if (replyBy() !== 'email') return fail(email, 'e-email', '');   // the email box is hidden: never block on it
      return fail(email, 'e-email', /^[^@\s<>"]+@[^@\s<>"]+\.[a-z]{2,}$/i.test(email.value.trim()) ? '' : msg('e_email'));
    };
    var checkPhone = function () {
      if (replyBy() === 'email') { got = null; return fail(phone, 'e-phone', ''); }
      got = readPhone(phone.value, cc.value, window.libphonenumber);
      if (got && /(\d)\1{7}|(0123456789|1234567890|9876543210|123456789|987654321)$/.test(got.e164.slice(1))) { got = null; return fail(phone, 'e-phone', msg('e_junk_phone')); }
      return fail(phone, 'e-phone', got ? '' : msg(cc.value === 'ZZ' ? 'e_phone_zz' : 'e_phone'));
    };
    [[name, 'e-name', checkName], [phone, 'e-phone', checkPhone], [email, 'e-email', checkEmail], [city, 'e-city', checkCity]].forEach(function (x) {
      x[0].addEventListener('input', function () { if ($('#' + x[1]).textContent) x[2](); });
    });

    // "Get a quote for something similar" on a project brings its reference here
    var q = new URLSearchParams(location.search), project = /^p\d{1,10}$/.test(q.get('project') || '') ? q.get('project') : null;
    if (q.get('service')) preset(q.get('service'));
    if (q.get('style') && $('#f-msg') && !$('#f-msg').value) {   // from the style quiz: the style goes into the message
      $('#f-msg').value = msg('x_style_msg', q.get('style').slice(0, 60));
      var open1 = $('#f-msg').closest('details'); if (open1) open1.open = true;
    }
    if (q.get('est') && $('#f-msg') && !$('#f-msg').value) {   // from the Estimate page: the estimate goes into the message
      $('#f-msg').value = msg('x_est_msg', q.get('est').slice(0, 600));
      var more = $('#f-msg').closest('details'); if (more) more.open = true;
    }
    showProject = function (d) {
      var chip = $('#f-project'), p = project && d && (d.projects || []).find(function (x) { return x.id === project; });
      if (!p) { project = null; chip.hidden = true; return; }
      chip.firstChild.textContent = msg('x_project', pick(p, 'title'));
      chip.hidden = false;
    };
    $('#f-project button').addEventListener('click', function () { project = null; $('#f-project').hidden = true; name.focus(); });

    function whatsappText() {
      var service = $('#f-service').value, note = $('#f-msg').value.trim(), visit = slotDay() || $('#f-visit').value;
      var lines = [service ? msg('m_service', service) : msg('m_general'), '', 'Name: ' + name.value.trim(), 'Home in: ' + city.value.trim()];
      if (replyBy() === 'email') lines.push('Email: ' + email.value.trim()); else lines.push('Phone: ' + (got ? got.e164 : phone.value.trim()));
      if (visit) lines.push(msg('x_visit') + ': ' + new Date(visit + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) + (slotTime() ? ', ' + niceTime(slotTime()) : ''));
      if (note) lines.push('Message: ' + note);
      return lines.join('\n');
    }
    function submit() {
      var btn = form.querySelector('[type=submit]'), old = form.querySelector('.sent');
      if (old) old.remove();
      var by = replyBy(), key = load('sessionStorage', 'enq_key') || newKey();
      save('sessionStorage', 'enq_key', key);   // the same key until it is saved: a retry or a double tap cannot save twice
      var row = {
        key: key, name: name.value.trim(), reply_by: by, phone: by === 'email' || !got ? null : got.e164, phone_country: by === 'email' || !got ? null : got.country,
        email: by === 'email' ? email.value.trim() : null, city: city.value.trim(), service: $('#f-service').value || null, residence: $('#f-res').value || null,
        timezone: zone || null, project_ref: project, message: $('#f-msg').value.trim() || null, visit_on: slotDay() || $('#f-visit').value || null, visit_time: slotTime() || null,
        lang: lang, source_page: location.pathname.slice(0, 80), notice_version: form.dataset.notice, referred_by: referredBy(),
        website: $('#f-web').value, check_id: chk ? chk.id : null, check_answer: box.value.trim()
      };
      btn.disabled = true; btn.setAttribute('aria-busy', 'true');
      var note = h('div', { class: 'sent', role: 'status', tabindex: '-1' }, msg('x_busy'));
      btn.before(note);
      var wait = chk ? Math.max(0, 3200 - (Date.now() - chk.at)) : 0;   // a person needs a few seconds; the server refuses faster forms
      new Promise(function (ok) { setTimeout(ok, wait); }).then(function () { return call('POST', 'rpc/submit_enquiry', { p: row }); }).then(function (r) {
        if (r && r.error === 'check') { note.remove(); askCheck().then(function () { fail(box, 'e-check', msg('e_check_wrong')); box.focus(); }); return; }
        if (r && r.error === 'slow') { note.remove(); setTimeout(function () { form.requestSubmit(); }, 1500); return; }
        if (!r || !r.ref) throw new Error('no reference');
        try { sessionStorage.removeItem('enq_key'); } catch (e) {}
        form.reset(); showReply(); project = null; $('#f-project').hidden = true; if (slots) loadSlots();
        var parts = (TEXT[lang].x_ref || TEXT.en.x_ref).split('{x}');
        note.replaceChildren(h('p', {}, parts[0], h('strong', { class: 'ref' }, r.ref), parts[1] || ''), h('p', {}, msg('x_by_' + by)));
        askCheck();   // a new question for the next enquiry
      }, function (e) {
        var junk = /junk: (\w+)/.exec(e.detail || e.message || '');
        if (junk && junk[1] === 'name') { note.remove(); fail(name, 'e-name', msg('e_junk_name')); askCheck(); return name.focus(); }
        if (junk && junk[1] === 'city') { note.remove(); fail(city, 'e-city', msg('e_junk_city')); askCheck(); return city.focus(); }
        if (junk && junk[1] === 'phone') { note.remove(); fail(phone, 'e-phone', msg('e_junk_phone')); askCheck(); return phone.focus(); }
        if (junk && junk[1] === 'email') { note.remove(); fail(email, 'e-email', msg('e_junk_email')); askCheck(); return email.focus(); }
        if (junk) { askCheck(); return note.replaceChildren(h('p', {}, msg('e_junk_msg'))); }
        if (/slot: \w+|bad: visit_time/.test(e.detail || e.message || '')) {   // the time was taken a moment ago: show the free times again
          note.remove(); return loadSlots().then(function () { $('#e-slot').textContent = msg('e_slot_taken'); var r = form.querySelector('#slot-days input'); if (r) r.focus(); });
        }
        var bad = /bad: (\w+)/.exec(e.detail || '');
        if (bad && /^(phone|phone_country|contact)$/.test(bad[1]) && by !== 'email') { note.remove(); fail(phone, 'e-phone', msg('e_phone')); return phone.focus(); }
        if (bad && /^(email|contact)$/.test(bad[1])) { note.remove(); fail(email, 'e-email', msg('e_email')); return email.focus(); }
        if (bad && bad[1] === 'city') { note.remove(); fail(city, 'e-city', msg('e_city')); return city.focus(); }
        if (bad && bad[1] === 'name') { note.remove(); fail(name, 'e-name', msg('e_name')); return name.focus(); }
        var wa = h('a', { class: 'btn', href: link(whatsappText()), target: '_blank', rel: 'noopener' }, svg('i-wa'), 'WhatsApp');
        if (/Too many/.test(e.detail || '')) return note.replaceChildren(h('p', {}, msg('e_many')), wa);
        note.replaceChildren(h('p', {}, msg('x_retry')), h('div', { class: 'row' },
          h('button', { type: 'button', class: 'btn btn-berry', onclick: function () { form.requestSubmit(); } }, msg('x_try')), wa));
      }).then(function () { btn.disabled = false; btn.removeAttribute('aria-busy'); if (note.isConnected) note.focus(); });
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (form.querySelector('[aria-busy]')) return;   // already sending
      function go() {
        var okName = checkName(), okCity = checkCity(), okPhone = checkPhone(), okEmail = checkEmail();
        if (!okName) return name.focus();
        if (!okCity) return city.focus();
        if (!okPhone) return phone.focus();
        if (!okEmail) return email.focus();
        if (!ready) return window.open(link(whatsappText()), '_blank', 'noopener');
        // Wait for the question; if it could not load (no signal, database down), send anyway: the answer then offers WhatsApp or a new question
        (chkWait || askCheck()).then(function () { if (chk && !checkBox()) return box.focus(); submit(); });
      }
      // Without the database, WhatsApp must open straight from the tap (phones block it later), so use the simple check
      if (window.libphonenumber || !ready) go(); else phoneLib().then(go);
    });
  }
  // Privacy link works from every page, wherever the website is hosted
  all('[data-priv]').forEach(function (a) { a.href = $('.brand').href.replace(/index\.html$/, '') + 'privacy/'; });
  // The bottom bar steps aside while typing
  // (it comes back a moment later, so a tap on Send is never caught by the bar sliding back under the finger)
  var typing = 'input:not([type=radio]):not([type=checkbox]):not([type=range]),textarea,select', back;
  document.addEventListener('focusin', function (e) { if (e.target.matches(typing)) { clearTimeout(back); document.documentElement.classList.add('typing'); } });
  document.addEventListener('focusout', function () {
    clearTimeout(back);
    back = setTimeout(function () { if (!document.activeElement || !document.activeElement.matches(typing)) document.documentElement.classList.remove('typing'); }, 600);
  });
  // Demo copy: say so on every page
  if (CFG.env === 'demo' && msg('x_demo')) document.body.prepend(h('p', { class: 'ribbon', 'data-t': 'x_demo' }, msg('x_demo')));

  /* ---------- What the owner typed in admin replaces the built-in words ---------- */
  var data = getData().then(function (d) {
    if (!d) return d;
    var s = d.settings || {};
    if (s.whatsapp) contact.whatsapp = s.whatsapp.replace(/\D/g, '');
    if (s.phone) all('a[href^="tel:"]').forEach(function (a) {
      a.href = 'tel:' + s.phone.replace(/[^\d+]/g, '');
      var last = a.lastChild;
      if (last.nodeType === 3 && last.nodeValue.trim()) last.nodeValue = s.phone;
    });
    // Google review, Facebook, Justdial, Sulekha, Instagram, YouTube: a button works once the owner adds its link.
    // When at least one link is added, buttons without a link and the note for the owner are hidden.
    var soc = ['google_review', 'facebook', 'justdial', 'sulekha', 'instagram', 'youtube'], any = soc.some(function (k) { return s[k]; });
    // The footer icons wait in a <template> until the owner adds a Facebook, Instagram or YouTube link.
    var fs = $('.foot-social'), tpl = $('#foot-social');
    if (fs && tpl && ['facebook', 'instagram', 'youtube'].some(function (k) { return s[k]; })) { fs.append(tpl.content.cloneNode(true)); fs.hidden = false; }
    // Instagram: show "Tag us: @name" when the link is to a page (instagram.com/name)
    var ig = /^https:\/\/(?:www\.)?instagram\.com\/([A-Za-z0-9._]{1,30})\/?(?:\?.*)?$/.exec(s.instagram || '');
    if (ig && !/^(p|reel|reels|explore|stories|accounts)$/.test(ig[1])) all('[data-ig]').forEach(function (x) { x.dataset.handle = '@' + ig[1]; x.textContent = msg('x_ig_tag', '@' + ig[1]); x.hidden = false; });
    // A button without a link is a plain label, so search engines do not see a broken link. Give it one: it becomes a real link.
    all('[data-social]').forEach(function (b) {
      var url = s[b.dataset.social];
      if (url && /^https:\/\//.test(url)) {
        var a = document.createElement('a');
        a.className = b.className; a.classList.remove('off'); a.dataset.social = b.dataset.social;
        if (b.getAttribute('aria-label')) a.setAttribute('aria-label', b.getAttribute('aria-label'));
        a.href = url; a.target = '_blank'; a.rel = 'noopener';
        while (b.firstChild) a.appendChild(b.firstChild);
        // Demo only: a link to a site's front page (not the owner's own page) is marked as a sample
        if (msg('x_sample_link') && b.classList.contains('btn') && /^https:\/\/[^\/]+\/?$/.test(url)) a.append(h('small', { class: 'sample-link' }, msg('x_sample_link')));
        b.replaceWith(a);
      } else if (any) b.hidden = true;
    });
    later.push(function () {
      all('[data-ig]').forEach(function (x) { if (x.dataset.handle) x.textContent = msg('x_ig_tag', x.dataset.handle); });
      all('.sample-link').forEach(function (x) { x.textContent = msg('x_sample_link'); });
    });
    if (any) all('.socials ~ .slot').forEach(function (x) { x.hidden = true; });
    // A block of links shows only when it has a working link (a release build hides it from the start)
    if (any) all('[data-social-box]').forEach(function (x) { x.hidden = !x.querySelector('a[data-social]'); });
    if (s.email) all('a[href^="mailto:"]').forEach(function (a) { a.href = 'mailto:' + s.email; a.lastChild.nodeValue = s.email; });
    (d.text || []).forEach(function (t) {
      if (t.te) TEXT.te[t.key] = t.te;
      if (t.en && TEXT.en[t.key]) TEXT.en[t.key] = t.en;
      labels.forEach(function (l) {
        if (l.key.replace(/_live$/, '') !== t.key) return;
        if (t.en) l.en = t.en;
        if (t.te) TEXT.te[l.key] = t.te;
        var slot = l.el.closest('.slot');
        if (slot && l.el.tagName === 'P' && t.en) {
          slot.hidden = t.en.trim() === '-';   // the owner chose to remove this box (a release build hides unanswered boxes from the start)
          slot.classList.add('filled');
          if (!t.te) TEXT.te[l.key] = t.en;
          if (msg('x_sample_ans')) {   // demo copies only: a filled box still says it is a sample answer
            slot.classList.add('demo-ans');
            var tag = function () { slot.dataset.tag = msg('x_sample_ans'); }; tag(); later.push(tag);
          }
        }
      });
    });
    // Where the online estimate cannot price anything yet, the "range in a minute" promises change to "request an estimate";
    // on the Estimate page, a room without a full price list says "price after visit"
    if (Array.isArray(d.priced)) labels.forEach(function (l) {
      var alt = 'x_alt_' + l.key.replace(/_live$/, '');
      if (!d.priced.length && TEXT.en[alt]) { l.key = alt; l.en = TEXT.en[alt]; }
      if (d.priced.length && l.el.tagName === 'OPTION' && l.el.closest('#s-room') && d.priced.indexOf(l.el.value) < 0) l.after = 'x_no_price_opt';
    });
    (d.blocks || []).forEach(function (b) { if (b.page === 'home' && b.block === 'hero') hero(b.data); });
    showProject(d);
    // A question whose answer box the owner removed ("-") is hidden too
    all('details.faq').forEach(function (q) { var box = q.querySelector('.slot'); if (box) q.hidden = box.hidden; });
    all('[data-slots]').forEach(function (s) { s.hidden = !s.querySelector('.slot:not([hidden])'); });   // a part with no answers left is hidden
    setLang(lang);
    return d;
  });

  // The home page banner: the owner's published version replaces the built-in one
  function hero(v) {
    if (!$('#hero') || !v) return;
    labels.forEach(function (l) {
      var k = l.key.replace(/_live$/, '');
      if (k === 'h1') { l.en = v.title_en; TEXT.te[l.key] = v.title_te || v.title_en; }
      if (k === 'sub') { l.en = v.lede_en || ''; TEXT.te[l.key] = v.lede_te || v.lede_en || ''; l.el.hidden = !v.lede_en; }
      if (k === 'x_idea' && l.el.closest('.hero-pic')) l.el.hidden = String(v.illustrative) === 'false';
    });
    if (v.photo) {
      var img = $('.hero-pic img'), src = $('.hero-pic source');
      if (src) src.remove();
      img.src = photo(v.photo); img.srcset = photo(v.photo, true) + ' 640w, ' + photo(v.photo) + ' 1600w';
      img.sizes = '(min-width: 960px) 56vw, 100vw';
      if (v.width && v.height) { img.width = v.width; img.height = v.height; }
      var alt = function () { img.alt = (lang === 'te' && v.alt_te) || v.alt_en || ''; };
      alt(); later.push(alt);
    }
  }
  var preview = new URLSearchParams(location.search).get('preview');
  if (preview && ready) {
    document.head.append(h('meta', { name: 'robots', content: 'noindex' }));
    var token = null;
    try {
      Object.keys(localStorage).forEach(function (k) {
        if (/^sb-.+-auth-token$/.test(k)) { var j = JSON.parse(localStorage.getItem(k)); token = (j && (j.access_token || (j.currentSession || {}).access_token)) || token; }
      });
    } catch (e) {}
    var ribbon = function (key) { document.body.prepend(h('p', { class: 'ribbon preview', role: 'status', 'data-t': key }, msg(key))); };
    if (!token || !/^\d+$/.test(preview)) ribbon('x_preview_no');
    else data.then(function () {
      return call('POST', 'rpc/preview_revision', { p_id: Number(preview) }, false, { Authorization: 'Bearer ' + token });
    }).then(function (r) { if (!r) throw 0; if (r.block === 'hero') hero(r.data); ribbon('x_preview'); setLang(lang); }, function () { ribbon('x_preview_no'); });
  }

  // Approved reviews, newest first
  // The Reviews page keeps the boxes under the list out of sight until the list is drawn, so nothing jumps on the screen
  function shown() { all('.rv-wait').forEach(function (x) { x.classList.remove('rv-wait'); }); }
  function drawReviews(max) {
    setTimeout(shown, 4000);
    data.then(function (d) {
      setTimeout(shown);
      if (!d || !d.reviews.length) return;
      $('#review-list').replaceChildren.apply($('#review-list'), d.reviews.slice(0, max).map(function (r) {
        return h('article', { class: 'review' },
          h('p', { class: 'given' }, h('span', { 'aria-hidden': 'true' }, '★'.repeat(r.stars) + '☆'.repeat(5 - r.stars)), h('span', { class: 'vh' }, r.stars + ' / 5')),
          h('p', {}, r.comment), h('p', { class: 'meta' }, r.name));
      }));
    }, shown);
  }

  // Numbers typed by visitors, read one strict way (the owner app uses the same rule): 1,200 or 1200 or 120.5.
  // Empty gives null; 1,2,0 or 1e3 or 12abc gives NaN.
  function num(v) {
    v = String(v == null ? '' : v).trim().replace(/\s+/g, '');
    if (v === '') return null;
    if (!/^(\d+|\d{1,2}(,\d{2})*,\d{3}|\d{1,3}(,\d{3})+)(\.\d+)?$/.test(v)) return NaN;
    return Number(v.replace(/,/g, ''));
  }
  window.MANA = {
    num: num, h: h, svg: svg, msg: msg, link: link, nameOf: nameOf, pick: pick, fail: fail, send: send, call: call, photo: photo, drawReviews: drawReviews,
    ready: ready, data: data, lang: function () { return lang; }, onLang: function (f) { later.push(f); }
  };
  if (ready) document.documentElement.classList.add('live');
  if (lang === 'te' || ready) setLang(lang); else setLinks();
})();
