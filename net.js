// Yangi Shahar — Supabase orqali onlayn: akkaunt, umumiy shahar, chat, o'yinchilar.
// O'yin kodi window.claude.use('db'|'room'|'user') ni chaqiradi; bu fayl shu interfeysni Supabase'da beradi.
(() => {
  const ok = window.SB_URL && window.SB_KEY && !/XXXX/.test(window.SB_URL) && window.supabase;
  const sb = ok ? supabase.createClient(SB_URL, SB_KEY, { realtime: { worker: true } }) : null;
  const $ = id => document.getElementById(id);
  let uid = null, myName = '', room = null, going = null;

  // ---------- db ----------
  const DB = {
    doc(p) {
      const [c, id] = p.split('/');
      return {
        async get() { const { data, error } = await sb.from('docs').select('data').eq('col', c).eq('id', id).maybeSingle(); if (error) throw error; return { exists: !!data, data: () => data && data.data }; },
        async set(d) { const { error } = await sb.from('docs').upsert({ col: c, id, data: d }); if (error) throw error; },
        async update(pt) { const { error } = await sb.rpc('doc_merge', { c, i: id, p: pt }); if (error) throw error; },
        async acquire() { return { acquired: true }; }, // egasi bor-yo'qligi claim() ichida get() bilan tekshiriladi
        async delete() { const { error } = await sb.from('docs').delete().eq('col', c).eq('id', id); if (error) throw error; },
      };
    },
    collection(c) {
      let filt = null;
      const api = {
        where(f, _op, v) { filt = [f, v]; return api; },
        async add(d) { const { error } = await sb.from('docs').insert({ col: c, id: crypto.randomUUID(), data: d }); if (error) throw error; },
        onSnapshot(cb, err) {
          const rows = new Map(), match = r => !filt || (r.data && r.data[filt[0]] === filt[1]);
          const emit = ch => cb({ docs: [...rows.values()].map(r => ({ id: r.id, data: () => r.data })), docChanges: () => ch.map(x => ({ type: x.type, doc: { id: x.r.id, data: () => x.r.data } })) });
          sb.channel('docs-' + c + '-' + Math.random().toString(36).slice(2))
            .on('postgres_changes', { event: '*', schema: 'public', table: 'docs', filter: 'col=eq.' + c }, pl => {
              if (pl.eventType === 'DELETE') { if (pl.old && pl.old.col === c && rows.delete(pl.old.id)) emit([]); return; }
              const r = pl.new; if (!match(r)) return;
              const type = rows.has(r.id) ? 'modified' : 'added'; rows.set(r.id, r); emit([{ type, r }]);
            }).subscribe();
          let q = sb.from('docs').select('id,data').eq('col', c);
          if (filt) q = q.eq('data->>' + filt[0], String(filt[1]));
          q.then(({ data, error }) => { if (error) return err && err(error); for (const r of data) rows.set(r.id, r); emit(data.map(r => ({ type: 'added', r }))); });
          return () => {};
        },
      };
      return api;
    },
  };

  // ---------- room (chat, jarima, yangilik, o'yinchilar joylashuvi) ----------
  function makeRoom() {
    const tab = uid + ':' + Math.random().toString(36).slice(2, 8), hs = {}, pos = {};
    let peersCb = null, last = 0, lastT = 0, pend = null, tm = null, ch, ready;
    // Joylashuv broadcast orqali (presence sekin yangilanadi), oraliqda tezlik bo'yicha oldinga hisoblanadi.
    const live = (k, d) => {
      const o = pos[k], t = Date.now();
      if (o && Number.isFinite(d.x) && Number.isFinite(o.d.x)) { const dt = (t - o.t) / 1000; if (dt > .02 && dt < 1) { o.vx = (d.x - o.d.x) / dt; o.vz = (d.z - o.d.z) / dt; } }
      pos[k] = { d, t, vx: o ? o.vx || 0 : 0, vz: o ? o.vz || 0 : 0 };
    };
    const view = k => { const o = pos[k]; if (!o) return null; const v = Object.create(o.d), f = () => Math.min((Date.now() - o.t) / 1000, .5);
      Object.defineProperty(v, 'x', { get: () => o.d.x + o.vx * f() }); Object.defineProperty(v, 'z', { get: () => o.d.z + o.vz * f() }); return v; };
    const emitPeers = () => {
      if (!peersCb) return; const st = ch.presenceState(), now = Date.now(), ks = new Set(Object.keys(st));
      for (const k in pos) if (now - pos[k].t < 5000) ks.add(k); else if (!st[k]) delete pos[k];
      peersCb({ peers: [...ks].map(k => ({ peer: k, by: k.split(':')[0], isMe: k.startsWith(uid + ':'), sameTab: k === tab, presence: view(k) || (st[k] && st[k][st[k].length - 1]) || {} })) });
    };
    const join = () => { // fon tabda ulanish uzilsa, qayta ulanadi
      ch = sb.channel('city', { config: { presence: { key: tab }, broadcast: { self: true } } });
      ch.on('broadcast', { event: '*' }, ({ event, payload }) => {
        if (event === '_p') { if (payload.k !== tab) { live(payload.k, payload.d); emitPeers(); } return; }
        (hs[event] || []).forEach(f => f({ data: payload.d, by: payload.by, isMe: payload.by === uid }));
      });
      ch.on('presence', { event: 'sync' }, emitPeers);
      const me = ch;
      ready = new Promise(r => ch.subscribe(s => {
        if (s === 'SUBSCRIBED') { r(); if (pend) me.track(pend); }
        else if (me === ch) setTimeout(() => { if (me === ch) { sb.removeChannel(me); join(); } }, 2000);
      }));
    };
    join();
    return {
      get _ch() { return ch; },
      async emit(t, d) { await ready; const r = await ch.send({ type: 'broadcast', event: t, payload: { by: uid, d } }); if (r !== 'ok') throw new Error(r); },
      on(t, f) { (hs[t] = hs[t] || []).push(f); },
      onPeers(f) { peersCb = f; },
      async presence(p) { // joylashuv ~7 marta/soniya, "kim onlayn" har 3 soniyada
        pend = { ...p, n: myName }; if (tm) return;
        tm = setTimeout(async () => {
          await ready; tm = null; last = Date.now();
          ch.send({ type: 'broadcast', event: '_p', payload: { k: tab, d: pend } });
          if (last - lastT > 3000) { lastT = last; ch.track(pend); }
        }, Math.max(0, 150 - (Date.now() - last)));
      },
    };
  }

  const USR = {
    async id() { return uid; },
    async profiles(ids) { const { data } = await sb.from('profiles').select('id,full_name').in('id', ids); const o = {}; (data || []).forEach(r => o[r.id] = { name: r.full_name }); return o; },
  };

  // ---------- kirish oynasi ----------
  function authUI() {
    return new Promise(done => {
      const m = document.createElement('div'); m.className = 'modal'; m.id = 'auth';
      m.innerHTML = `<div class="sheet" style="max-width:420px"><p class="hero" style="font-size:28px">🌐 Onlayn shahar</p>
        <div class="seg"><button class="btn on" data-t="in">Kirish</button><button class="btn" data-t="up">Ro'yxatdan o'tish</button></div>
        <div id="upF" hidden><input id="aFn" placeholder="Ism" autocomplete="given-name"><input id="aLn" placeholder="Familiya" autocomplete="family-name"></div>
        <input id="aEm" type="email" placeholder="Email" autocomplete="email"><input id="aPw" type="password" placeholder="Parol (kamida 6 belgi)" autocomplete="current-password">
        <p class="mut" id="aMsg"></p><button class="btn y" id="aGo" style="width:100%;min-height:48px">Kirish</button>
        <button class="btn" id="aX" style="width:100%;margin-top:8px">Orqaga</button></div>`;
      document.body.appendChild(m);
      let mode = 'in';
      m.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { mode = b.dataset.t; m.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('on', x === b)); $('upF').hidden = mode !== 'up'; $('aGo').textContent = mode === 'up' ? "Ro'yxatdan o'tish" : 'Kirish'; });
      $('aX').onclick = () => { m.remove(); done(null); };
      $('aGo').onclick = async () => {
        const em = $('aEm').value.trim(), pw = $('aPw').value, msg = t => $('aMsg').textContent = t;
        if (!em || pw.length < 6) return msg("Email va kamida 6 belgili parol kiriting");
        $('aGo').disabled = true;
        try {
          if (mode === 'up') {
            const fn = $('aFn').value.trim(), ln = $('aLn').value.trim();
            if (fn.length < 2 || ln.length < 2) { $('aGo').disabled = false; return msg('Ism va familiyani to\'liq yozing'); }
            const { data, error } = await sb.auth.signUp({ email: em, password: pw, options: { data: { full_name: fn + ' ' + ln } } });
            if (error) throw error;
            if (!data.session) { $('aGo').disabled = false; return msg("Emailingizga tasdiqlash xati yuborildi. Havolani bosing, keyin «Kirish» qiling."); }
          } else {
            const { error } = await sb.auth.signInWithPassword({ email: em, password: pw });
            if (error) throw error;
          }
          m.remove(); done(true);
        } catch (e) { $('aGo').disabled = false; msg(/Invalid login/i.test(e.message) ? "Email yoki parol noto'g'ri" : /registered/i.test(e.message) ? "Bu email allaqachon ro'yxatdan o'tgan. «Kirish» ni tanlang" : e.message); }
      };
    });
  }

  async function useSession() {
    const { data: { session } } = await sb.auth.getSession(); if (!session) return false;
    uid = session.user.id; myName = (session.user.user_metadata || {}).full_name || '';
    room = room || makeRoom();
    window.claude = { use: async k => k === 'db' ? DB : k === 'room' ? room : k === 'user' ? USR : null };
    return true;
  }

  // ---------- lobbi: hozir kim onlayn ----------
  function lobby() {
    if (!sb) { $('lobby').textContent = "Onlayn rejim hali sozlanmagan."; $('goOn').disabled = true; return; }
    const ch = sb.channel('city');
    const show = () => { const st = ch.presenceState(), ps = [...new Map(Object.keys(st).map(k => [k.split(':')[0], st[k][st[k].length - 1]])).values()]; $('lobby').innerHTML = ps.length ? `🟢 Hozir onlayn: <b>${ps.length}</b> o'yinchi — ${ps.slice(0, 8).map(p => esc(p.n || "O'yinchi")).join(', ')}${ps.length > 8 ? '…' : ''}` : "Hozir onlayn hech kim yo'q. Kirsangiz, shahar sizni kutadi — keyin kirganlar shu shaharga qo'shiladi."; };
    ch.on('presence', { event: 'sync' }, show).subscribe();
    window._lobbyCh = ch;
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function goOnline(auto) { return going || (going = goOnline1(auto).finally(() => going = null)); }
  async function goOnline1(auto) {
    if (!sb) return false;
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { if (auto) return false; if (!(await authUI())) return false; }
    if (window._lobbyCh) { await sb.removeChannel(window._lobbyCh); window._lobbyCh = null; }
    if (!(await useSession())) return false;
    if (window.claude._init) return true; window.claude._init = 1;
    localStorage.setItem('ys-mode', 'on');
    await window.initNet();
    return true;
  }

  // ---------- o'yinga kirish to'lovi (owner va to'laganlar o'tadi) ----------
  async function gate() {
    if (!sb) return true;
    if (!(await sb.auth.getSession()).data.session && !(await authUI())) return false;
    const me = (await sb.auth.getSession()).data.session.user.id;
    const isPaid = async () => !!(await sb.from('paid').select('uid').eq('uid', me).maybeSingle()).data;
    if (await isPaid()) return true;
    const { data: r, error } = await sb.functions.invoke('pay');
    if (error || !r) { alert("To'lov tizimiga ulanib bo'lmadi. Keyinroq urinib ko'ring."); return false; }
    if (r.paid || r.off) return true;
    if (!r.card) { alert(r.error || "To'lov yaratilmadi"); return false; }
    return new Promise(done => {
      const m = document.createElement('div'); m.className = 'modal';
      m.innerHTML = `<div class="sheet" style="max-width:420px"><p class="hero" style="font-size:26px">🎟 O'yinga kirish</p>
        <p>Bir martalik to'lov. Quyidagi kartaga <b>aynan</b> shu summani o'tkazing:</p>
        <p style="font-size:28px;font-weight:800;color:var(--y);margin:6px 0">${Number(r.amount).toLocaleString('ru')} so'm</p>
        <p style="font-size:22px;letter-spacing:1px">${esc(r.card)} <button class="btn" id="pCp">Nusxa</button></p>
        <p style="color:#ff8a80">⚠️ Summani yaxlitlamang: bir so'm farq qilsa ham to'lov tanilmaydi.</p><p class="mut" id="pMsg">To'lov kutilmoqda… <b id="pT"></b></p><button class="btn" id="pX" style="width:100%">Orqaga</button></div>`;
      document.body.appendChild(m);
      const end = v => { clearInterval(iv); m.remove(); done(v); };
      $('pCp').onclick = () => navigator.clipboard.writeText(String(r.card).replace(/\s/g, ''));
      $('pX').onclick = () => end(false);
      const iv = setInterval(async () => {
        const left = Math.round(r.expire_at - Date.now() / 1000);
        if (await isPaid()) { alert("To'lov qabul qilindi! Yaxshi o'yin."); return end(true); }
        if (left < -60) { $('pMsg').textContent = "Vaqt tugadi. «Orqaga» bosib qaytadan urinib ko'ring."; clearInterval(iv); return; }
        $('pT').textContent = left > 0 ? Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') : '';
      }, 3000);
    });
  }
  async function logout() { if (sb) await sb.auth.signOut(); localStorage.setItem('ys-mode', 'off'); location.reload(); }

  window.NET = { ok: !!sb, lobby, goOnline, logout, gate, _room: async (u, n) => { if (window._lobbyCh) { await sb.removeChannel(window._lobbyCh); window._lobbyCh = null; } uid = u; myName = n; return makeRoom(); } };
})();
