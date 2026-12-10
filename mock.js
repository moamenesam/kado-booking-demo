/* Static demo shim: answers /api/* inside the browser with synthetic data.
   No server, no uploads, no personal data. Confirmation is simulated after 20s. */
(function () {
  var KEY = 'kado-demo-v1';
  var state = { seq: 100, bookings: [] };
  try { var saved = JSON.parse(localStorage.getItem(KEY) || 'null'); if (saved && saved.bookings) state = saved; } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  var CONFIG = {
    branches: [{ id: 'main', name: 'الفرع الرئيسي' }, { id: 'second', name: 'الفرع التاني' }],
    sessions: [{ id: 'solo', name: 'سيشن فردي', price: 350 }, { id: 'friends', name: 'سيشن أصدقاء أو عائلة', price: 450 }, { id: 'product', name: 'سيشن منتجات', price: 400 }],
    wallet: '01000000000', deposit: 100, holdMinutes: 15, graceMinutes: 15,
    openHour: 11, closeHour: 23, pushKey: '', demo: true
  };
  function pub(b) {
    var br = CONFIG.branches.filter(function (x) { return x.id === b.branch; })[0] || CONFIG.branches[0];
    var se = CONFIG.sessions.filter(function (x) { return x.id === b.session; })[0] || CONFIG.sessions[0];
    return { code: b.code, branch: b.branch, branchName: br.name, session: b.session, sessionName: se.name,
      date: b.date, start: b.start, hours: b.hours, total: b.total, deposit: b.deposit, status: b.status,
      phone: b.phone || '', submittedAt: b.submittedAt || 0, holdUntil: b.holdUntil || 0, reason: b.reason || '' };
  }
  function slotsFor(date, branch, hours) {
    var out = [];
    for (var h = CONFIG.openHour; h + hours <= CONFIG.closeHour; h++) {
      var time = (h < 10 ? '0' : '') + h + ':00';
      var taken = state.bookings.some(function (b) {
        return b.date === date && b.start === time && b.branch === branch && b.status !== 'rejected';
      });
      out.push({ time: time, available: !taken });
    }
    return out;
  }
  function reply(body, status) {
    return Promise.resolve(new Response(JSON.stringify(body), { status: status || 200, headers: { 'Content-Type': 'application/json' } }));
  }
  var realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    if (url.indexOf('/api/') !== 0) return realFetch(input, init);
    var u = new URL(url, location.origin), p = u.pathname, method = (init && init.method) || 'GET';
    function body() { try { return JSON.parse((init && init.body) || '{}'); } catch (e) { return {}; } }
    if (p === '/api/config') return reply(CONFIG);
    if (p === '/api/availability') {
      var date = u.searchParams.get('date'), branch = u.searchParams.get('branch') || 'main', hours = Number(u.searchParams.get('hours') || 2);
      return reply({ date: date, branch: branch, hours: hours, slots: slotsFor(date, branch, hours) });
    }
    if (p === '/api/bookings' && method === 'POST') {
      var b = body(), se = CONFIG.sessions.filter(function (x) { return x.id === b.session; })[0],
        br = CONFIG.branches.filter(function (x) { return x.id === b.branch; })[0], hrs = Number(b.hours);
      if (!se || !br || !b.date || !b.start || [1, 2, 3].indexOf(hrs) === -1) return reply({ error: 'بيانات الحجز ناقصة' }, 400);
      state.seq += 1;
      var booking = { code: 'K-' + state.seq, branch: b.branch, session: b.session, date: b.date, start: b.start,
        hours: hrs, total: se.price * hrs, deposit: CONFIG.deposit, phone: '', status: 'pending',
        createdAt: Date.now(), submittedAt: 0, holdUntil: Date.now() + CONFIG.holdMinutes * 60000, reason: '' };
      state.bookings.push(booking); save();
      return reply(pub(booking));
    }
    var m = p.match(/^\/api\/bookings\/([^/]+)(\/proof)?$/);
    if (m) {
      var code = decodeURIComponent(m[1]).toUpperCase();
      var bk = state.bookings.filter(function (x) { return x.code.toUpperCase() === code; })[0];
      if (!bk) return reply({ error: 'مفيش حجز بالكود ده' }, 404);
      if (m[2] && method === 'POST') {
        var pb = body(), phone = String(pb.phone || '').replace(/\D/g, '');
        if (phone.length < 11) return reply({ error: 'رقم الموبايل ناقص' }, 400);
        if (!pb.image || !/^data:image\/(png|jpe?g|webp);base64,/.test(pb.image)) return reply({ error: 'صورة التحويل ناقصة' }, 400);
        bk.phone = phone; bk.submittedAt = Date.now(); bk.status = 'pending'; save();
        setTimeout(function () { bk.status = 'confirmed'; bk.reason = ''; save(); }, 20000);
        var out = pub(bk); out.pushed = false; out.native = false;
        return reply(out);
      }
      return reply(pub(bk));
    }
    return reply({ error: 'not found' }, 404);
  };
  var HERO = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900"><defs><radialGradient id="a" cx="30%" cy="15%" r="85%"><stop offset="0" stop-color="#f7dcc0"/><stop offset="55%" stop-color="#b07a52"/><stop offset="100%" stop-color="#33251f"/></radialGradient></defs><rect width="1600" height="900" fill="url(#a)"/><ellipse cx="1200" cy="240" rx="400" ry="270" fill="#fff3e0" opacity="0.32"/><g fill="#0000001f"><rect x="140" y="610" width="380" height="200" rx="20"/><rect x="560" y="660" width="240" height="150" rx="16"/><circle cx="980" cy="690" r="70"/></g></svg>');
  document.addEventListener('error', function (e) {
    var t = e.target;
    if (t && t.tagName === 'IMG' && (t.getAttribute('src') || '').indexOf('/photos/') === 0) t.setAttribute('src', HERO);
  }, true);
})();
