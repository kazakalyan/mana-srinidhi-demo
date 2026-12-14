/* Shared by every public page: language, WhatsApp links, menu, map,
   enquiry form, and the connection to the database. */
(function () {
  'use strict';
  var CFG = window.MANA_CONFIG || {}, TEXT = window.MANA_TEXT;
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
  function call(method, path, body, keep) {
    var stop = new AbortController(), timer = setTimeout(function () { stop.abort(); }, 10000);
    var head = { apikey: CFG.key };
    if (CFG.schema) head[method === 'GET' ? 'Accept-Profile' : 'Content-Profile'] = CFG.schema;   // tables kept in their own schema
    if (body) { head['Content-Type'] = 'application/json'; head.Prefer = 'return=minimal'; }
    return fetch(CFG.url.replace(/\/$/, '') + '/rest/v1/' + path, {
      method: method, headers: head, body: body ? JSON.stringify(body) : undefined, keepalive: !!keep, signal: stop.signal
    }).then(function (r) {
      if (!r.ok) throw new Error('database said ' + r.status);
      return r.text().then(function (t) { return t ? JSON.parse(t) : null; });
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
  var later = [];
  var labels = all('[data-t]').map(function (el) {
    var key = el.dataset.t, live = key + '_live';
    if (ready && TEXT.en[live]) return { el: el, key: live, en: TEXT.en[live] };
    return { el: el, key: key, en: el.textContent };
  });
  function msg(key, x) { return (TEXT[lang][key] || TEXT.en[key]).split('{x}').join(x || ''); }
  function nameOf(en) { var k = TEXT.names[en]; return lang === 'te' && k ? TEXT.te[k] : (k && TEXT.en[k]) || en; }
  function pick(row, field) { return (lang === 'te' && row[field + '_te']) || row[field + '_en'] || row[field + '_te'] || ''; }

  function setLang(next) {
    lang = next;
    document.documentElement.lang = lang;
    labels.forEach(function (l) { l.el.textContent = lang === 'te' ? (TEXT.te[l.key] || l.en) : l.en; });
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
    if (!a || !ready) return;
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
  function send(form, table, row, text, thanks) {
    if (!ready) { window.open(link(text), '_blank', 'noopener'); return; }
    var btn = form.querySelector('[type=submit]'), old = form.querySelector('.sent');
    if (old) old.remove();
    btn.disabled = true; btn.setAttribute('aria-busy', 'true');
    var note = h('div', { class: 'sent', role: 'status', tabindex: '-1' }, msg('x_busy'));
    btn.before(note);
    call('POST', table, row).then(function () {
      form.reset();
      note.replaceChildren(msg(thanks));
    }, function () {
      note.replaceChildren(msg('x_sorry'), h('a', { class: 'btn', href: link(text), target: '_blank', rel: 'noopener' }, svg('i-wa'), 'WhatsApp'));
    }).then(function () { btn.disabled = false; btn.removeAttribute('aria-busy'); note.focus(); });
  }

  var form = $('#form');
  if ($('#f-visit')) {   // a visit day can only be today or later
    var now = new Date(), two = function (n) { return (n < 10 ? '0' : '') + n; };
    $('#f-visit').min = now.getFullYear() + '-' + two(now.getMonth() + 1) + '-' + two(now.getDate());
  }
  if (form) {
    var name = $('#f-name'), phone = $('#f-phone');
    var checkName = function () { return fail(name, 'e-name', name.value.trim() ? '' : msg('e_name')); };
    var checkPhone = function () { return fail(phone, 'e-phone', /^(\+?91|0)?[6-9]\d{9}$/.test(cleanPhone(phone.value)) ? '' : msg('e_phone')); };
    name.addEventListener('input', function () { if ($('#e-name').textContent) checkName(); });
    phone.addEventListener('input', function () { if ($('#e-phone').textContent) checkPhone(); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var okName = checkName(), okPhone = checkPhone();
      if (!okName) return name.focus();
      if (!okPhone) return phone.focus();
      var service = $('#f-service').value, note = $('#f-msg').value.trim(), visit = $('#f-visit') ? $('#f-visit').value : '';
      var lines = [service ? msg('m_service', service) : msg('m_general'), '', 'Name: ' + name.value.trim(), 'Phone: ' + phone.value.trim()];
      if (visit) lines.push(msg('x_visit') + ': ' + new Date(visit + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }));
      if (note) lines.push('Message: ' + note);
      send(form, 'enquiries', {
        name: name.value.trim(), phone: cleanPhone(phone.value), service: service || null, message: note || null,
        source_page: location.pathname.slice(0, 80), lang: lang, visit_on: visit || null
      }, lines.join('\n'), 'x_thanks');
    });
  }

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
    // Google review, Facebook, Instagram, YouTube: a button works once the owner adds its link.
    // When at least one link is added, buttons without a link and the note for the owner are hidden.
    var soc = ['google_review', 'facebook', 'instagram', 'youtube'], any = soc.some(function (k) { return s[k]; });
    // The footer icons wait in a <template> until the owner adds a Facebook, Instagram or YouTube link.
    var fs = $('.foot-social'), tpl = $('#foot-social');
    if (fs && tpl && soc.slice(1).some(function (k) { return s[k]; })) { fs.append(tpl.content.cloneNode(true)); fs.hidden = false; }
    // A button without a link is a plain label, so search engines do not see a broken link. Give it one: it becomes a real link.
    all('[data-social]').forEach(function (b) {
      var url = s[b.dataset.social];
      if (url && /^https:\/\//.test(url)) {
        var a = document.createElement('a');
        a.className = b.className; a.classList.remove('off'); a.dataset.social = b.dataset.social;
        if (b.getAttribute('aria-label')) a.setAttribute('aria-label', b.getAttribute('aria-label'));
        a.href = url; a.target = '_blank'; a.rel = 'noopener';
        while (b.firstChild) a.appendChild(b.firstChild);
        b.replaceWith(a);
      } else if (any) b.hidden = true;
    });
    if (any) all('.socials ~ .slot').forEach(function (x) { x.hidden = true; });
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
          slot.hidden = t.en.trim() === '-';   // the owner chose to remove this box
          slot.classList.add('filled');
          if (!t.te) TEXT.te[l.key] = t.en;
        }
      });
    });
    // A question whose answer box the owner removed ("-") is hidden too
    all('details.faq').forEach(function (q) { var box = q.querySelector('.slot'); if (box) q.hidden = box.hidden; });
    setLang(lang);
    return d;
  });

  // Approved reviews, newest first
  function drawReviews(max) {
    data.then(function (d) {
      if (!d || !d.reviews.length) return;
      $('#review-list').replaceChildren.apply($('#review-list'), d.reviews.slice(0, max).map(function (r) {
        return h('article', { class: 'review' },
          h('p', { class: 'given' }, h('span', { 'aria-hidden': 'true' }, '★'.repeat(r.stars) + '☆'.repeat(5 - r.stars)), h('span', { class: 'vh' }, r.stars + ' / 5')),
          h('p', {}, r.comment), h('p', { class: 'meta' }, r.name));
      }));
    });
  }

  window.MANA = {
    h: h, svg: svg, msg: msg, link: link, nameOf: nameOf, pick: pick, fail: fail, send: send, call: call, photo: photo, drawReviews: drawReviews,
    ready: ready, data: data, lang: function () { return lang; }, onLang: function (f) { later.push(f); }
  };
  if (ready) document.documentElement.classList.add('live');
  if (lang === 'te' || ready) setLang(lang); else setLinks();
})();
