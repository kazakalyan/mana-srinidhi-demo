/* Login, password reset, then the admin screens */
(function () {
  'use strict';
  var h = A.h, app = document.getElementById('app'), nav = document.getElementById('tabs'), inside = false;
  function screen() { inside = false; nav.hidden = true; app.replaceChildren(h('div', { class: 'login' }, Array.prototype.slice.call(arguments))); var i = app.querySelector('input'); if (i) i.focus(); }

  if (!A.connected) return screen(h('h1', {}, 'Not connected yet'), h('p', {}, 'The database is not set up. Follow the setup guide (docs/SETUP.md).'));

  function login(note) {
    var em = A.input('', { type: 'email', autocomplete: 'username', required: true }), pw = A.input('', { type: 'password', autocomplete: 'current-password', required: true });
    screen(h('h1', {}, 'Owner login'), note && h('p', { role: 'alert', class: 'err' }, note),
      A.onSubmit(h('form', {}, A.field('Email', em), A.field('Password', pw), A.submit('Log in', 'btn-berry')), async function () {
        await A.db(A.sb.auth.signInWithPassword({ email: em.value.trim(), password: pw.value })); await enter();
      }),
      h('p', { style: 'margin-top:1rem' }, A.btn('I forgot my password', async function () {
        if (!em.value.trim()) { em.focus(); throw new Error('Type your email first.'); }
        await A.db(A.sb.auth.resetPasswordForEmail(em.value.trim(), { redirectTo: location.origin + location.pathname }));
        A.say('If that email is the owner’s, a reset link is on its way. Check spam too.');
      }, 'btn-plain')));
  }
  function newPassword() {
    var a = A.input('', { type: 'password', autocomplete: 'new-password', minlength: 8 }), b = A.input('', { type: 'password', autocomplete: 'new-password' });
    screen(h('h1', {}, 'Choose a new password'), A.onSubmit(h('form', {}, A.field('New password', a, { hint: 'At least 8 letters or numbers.' }), A.field('Type it again', b), A.submit('Save password', 'btn-berry')), async function () {
      if (a.value.length < 8) throw new Error('Please use at least 8 letters or numbers.');
      if (a.value !== b.value) throw new Error('The two passwords are not the same.');
      await A.db(A.sb.auth.updateUser({ password: a.value })); A.say('Password saved'); await enter();
    }));
  }
  async function enter() {
    if (!await A.db(A.sb.rpc('is_owner'))) { await A.sb.auth.signOut({ scope: 'local' }); return login('This login is not the owner of this website.'); }
    inside = true;
    if (!/^#\//.test(location.hash)) history.replaceState(null, '', '#/enquiries');
    await A.show();
  }
  window.addEventListener('hashchange', function () { if (inside) A.show(); });
  A.sb.auth.onAuthStateChange(function (event) { if (event === 'SIGNED_OUT' && inside) login(); });

  (async function () {
    try {
      var session = (await A.db(A.sb.auth.getSession())).session;
      if (/error_description=/.test(A.arrived)) return login('That link has expired. Please ask for a new one.');
      if (!session) return login();
      if (/type=recovery/.test(A.arrived)) return newPassword();
      await enter();
    } catch (e) { login(A.explain(e)); }
  })();
})();
