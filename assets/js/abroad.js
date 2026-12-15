/* Planning from abroad: the time in Hyderabad and the visitor's own time, side by side */
(function () {
  'use strict';
  var M = window.MANA, box = document.getElementById('clocks');
  if (!box || !window.Intl) return;
  var zone = ''; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
  function fmt(tz) {
    return new Date().toLocaleTimeString(M.lang() === 'te' ? 'te-IN' : 'en-IN', { timeZone: tz, weekday: 'short', hour: 'numeric', minute: '2-digit' });
  }
  function draw() {
    document.getElementById('clock-hyd').textContent = fmt('Asia/Kolkata');
    var here = zone && zone !== 'Asia/Kolkata' && zone !== 'Asia/Calcutta';
    document.getElementById('clock-you-p').hidden = !here;
    if (here) document.getElementById('clock-you').textContent = fmt(zone) + ' (' + zone.split('/').pop().replace(/_/g, ' ') + ')';
    box.hidden = false;
  }
  draw(); setInterval(draw, 30000); M.onLang(draw);
})();
