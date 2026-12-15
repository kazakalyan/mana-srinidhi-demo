/* Family vote on the Style quiz page. No database: the votes travel in the link (#vote=...) and stay on this phone.
   Each family member adds a vote and shares the new link in the family group. */
(function () {
  'use strict';
  var M = window.MANA, h = M.h, form = document.getElementById('vote-form'), board = document.getElementById('v-board');
  if (!form) return;
  var STYLES = ['minimal', 'warm', 'classic', 'bold'], MAX = 15, NAME = /^[\p{L}\p{M}][\p{L}\p{M} .'-]{0,19}$/u;
  var votes = [], note = '';
  function clean(list) {
    var seen = {};
    return (Array.isArray(list) ? list : []).filter(function (v) {
      if (!Array.isArray(v) || typeof v[0] !== 'string' || STYLES.indexOf(v[1]) < 0) return false;
      var n = v[0].trim(); if (!NAME.test(n) || seen[n.toLowerCase()]) return false;
      seen[n.toLowerCase()] = 1; v[0] = n; return true;
    }).slice(-MAX);
  }
  function fromLink() {
    var m = /#vote=([^&]*)/.exec(location.hash);
    if (!m) return null;
    try { return clean(JSON.parse(decodeURIComponent(m[1]))); } catch (e) { return null; }
  }
  function link() { return location.origin + location.pathname + '#vote=' + encodeURIComponent(JSON.stringify(votes)); }
  function keep() {
    try { localStorage.setItem('mana-vote', JSON.stringify(votes)); } catch (e) {}
    history.replaceState(null, '', votes.length ? '#vote=' + encodeURIComponent(JSON.stringify(votes)) : location.pathname + location.search);
  }
  function enName(s) { return (window.MANA_TEXT && window.MANA_TEXT.en['x_qs_' + s]) || M.msg('x_qs_' + s); }
  function draw() {
    if (!votes.length) { board.replaceChildren(h('p', { class: 'small' }, M.msg('x_v_none'))); return; }
    var count = {}; votes.forEach(function (v) { count[v[1]] = (count[v[1]] || 0) + 1; });
    var best = Math.max.apply(null, STYLES.map(function (s) { return count[s] || 0; }));
    var top = STYLES.filter(function (s) { return count[s] === best; });
    var quote = '../?' + new URLSearchParams({ service: 'Help me decide', style: enName(top[0]) + ' (' + M.msg('x_v_family') + ')' }) + '#enquiry';
    board.replaceChildren(h('div', { class: 'card v-board' },
      note ? h('p', { class: 'sent' }, note) : null,
      h('p', { class: 'big' }, M.msg(top.length > 1 ? 'x_v_tie' : 'x_v_lead', top.map(function (s) { return M.msg('x_qs_' + s); }).join(', '))),
      h('ul', { class: 'v-list' }, STYLES.filter(function (s) { return count[s]; }).sort(function (a, b) { return count[b] - count[a]; }).map(function (s) {
        var who = votes.filter(function (v) { return v[1] === s; }).map(function (v) { return v[0]; });
        return h('li', {}, h('div', { class: 'v-row' }, h('strong', {}, M.msg('x_qs_' + s)), h('span', {}, count[s] === 1 ? M.msg('x_v_one') : M.msg('x_v_many', count[s]))),
          h('span', { class: 'v-bar', 'aria-hidden': 'true' }, h('i', { style: 'width:' + Math.round(100 * count[s] / votes.length) + '%' })),
          h('span', { class: 'small' }, who.join(', ')));
      })),
      h('div', { class: 'result-btns' },
        h('a', { class: 'btn btn-berry', href: 'https://wa.me/?text=' + encodeURIComponent(M.msg('m_vote') + ' ' + link()), target: '_blank', rel: 'noopener' }, M.svg('i-wa'), M.msg('x_v_share')),
        h('button', { type: 'button', class: 'btn btn-plain', onclick: function (e) {
          var b = e.currentTarget;
          (navigator.clipboard ? navigator.clipboard.writeText(link()) : Promise.reject()).then(function () { b.textContent = M.msg('x_v_copied'); }, function () { window.prompt('', link()); });
        } }, M.msg('x_v_copy')),
        h('a', { class: 'btn', href: quote }, M.msg('x_v_quote')),
        h('button', { type: 'button', class: 'btn btn-plain', onclick: function () { votes = []; note = ''; keep(); draw(); form.reset(); } }, M.msg('x_v_new')))));
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = document.getElementById('v-name'), n = name.value.trim(), s = (form.querySelector('input[name=v_style]:checked') || {}).value;
    document.getElementById('e-vname').textContent = NAME.test(n) ? '' : M.msg('e_v_name');
    document.getElementById('e-vstyle').textContent = s ? '' : M.msg('e_v_style');
    if (!NAME.test(n)) return name.focus();
    if (!s) return form.querySelector('input[name=v_style]').focus();
    votes = votes.filter(function (v) { return v[0].toLowerCase() !== n.toLowerCase(); });
    votes.push([n, s]); votes = votes.slice(-MAX);
    note = M.msg('x_v_added', n); keep(); form.reset(); draw();
    board.querySelector('.v-board').setAttribute('tabindex', '-1'); board.querySelector('.v-board').focus();
  });
  var fromUrl = fromLink();
  if (fromUrl) votes = fromUrl;
  else { try { votes = clean(JSON.parse(localStorage.getItem('mana-vote') || '[]')); } catch (e) { votes = []; } }
  draw();
  M.onLang(draw);
  window.addEventListener('hashchange', function () { var v = fromLink(); if (v) { votes = v; note = ''; draw(); } });
  if (fromUrl) document.getElementById('vote').scrollIntoView();
})();
