/* Reviews page: the form, and the list of approved reviews */
(function () {
  'use strict';
  var M = window.MANA, $ = function (i) { return document.getElementById(i); };
  var form = $('review-form');
  M.drawReviews(60);
  // After a review is saved: offer to post the same words on Google, Facebook, Justdial or Sulekha.
  // Offered to everyone, whatever the stars (review sites do not allow asking only happy customers).
  function share(note, words) {
    var links = [].slice.call(document.querySelectorAll('.also a[data-social]:not([hidden])'));
    if (!links.length) return;
    var copy = M.h('button', { type: 'button', class: 'btn btn-plain' }, M.svg('i-copy'), M.h('span', {}, M.msg('x_copy')));
    copy.addEventListener('click', function () {
      var said = copy.querySelector('span');
      (navigator.clipboard ? navigator.clipboard.writeText(words) : Promise.reject()).then(function () { said.textContent = M.msg('x_copied'); }, function () { said.textContent = M.msg('x_copy_no'); });
    });
    note.append(M.h('p', {}, M.msg('x_rshare')), M.h('blockquote', {}, words), copy,
      M.h('div', { class: 'socials' }, links.map(function (a) { return a.cloneNode(true); })));
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('v-name'), text = $('v-text'), stars = form.elements.stars.value;
    var a = M.fail(name, 'e-vname', name.value.trim() ? '' : M.msg('e_name'));
    var b = M.fail(null, 'e-stars', stars ? '' : M.msg('e_stars'));
    var c = M.fail(text, 'e-vtext', text.value.trim().length > 2 ? '' : M.msg('e_text'));
    if (!a) return name.focus();
    if (!b) return form.querySelector('[name=stars]').focus();
    if (!c) return text.focus();
    var words = text.value.trim();
    M.send(form, 'reviews', { name: name.value.trim(), stars: Number(stars), comment: words },
      [M.msg('m_review'), '', 'Name: ' + name.value.trim(), 'Stars: ' + stars + ' / 5', words].join('\n'), 'x_rthanks', function (note) { share(note, words); });
  });
})();
