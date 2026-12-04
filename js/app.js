(() => {
  const CFG = window.JORRADAS_CONFIG;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const LS = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem('jorradas.' + k)); return v ?? d; } catch { return d; } },
    set(k, v) { localStorage.setItem('jorradas.' + k, JSON.stringify(v)); }
  };

  let toastTimer;
  function toast(msg, ms = 2600) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), ms);
  }

  // ---------- Abas ----------
  function showTab(t) {
    if (!$('#tab-' + t)) t = 'chamar';
    $$('.tab').forEach(s => (s.hidden = s.id !== 'tab-' + t));
    $$('#nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
    history.replaceState(null, '', '#' + t);
    if (t === 'noticias') loadNews();
    window.scrollTo(0, 0);
  }
  $('#nav').addEventListener('click', e => { const b = e.target.closest('button[data-tab]'); if (b) showTab(b.dataset.tab); });

  // ---------- Apelido ----------
  let nick = LS.get('nick', '');
  function renderMe() { $('#hud-avatar').innerHTML = PX.avatar(nick || '?'); $('#hud-nick').textContent = nick || 'Visitante'; }
  function setNick(v) {
    v = v.trim().slice(0, 20); if (!v) return false;
    nick = v; LS.set('nick', v); $('#nick-input').value = v; renderMe(); renderFeed(); return true;
  }
  $('#nick-input').value = nick;

  // ---------- HUD ----------
  PX.mount();
  $('#hud-hearts').innerHTML = '<i></i><i></i><i></i>';
  $$('#hud-hearts i').forEach(i => (i.innerHTML = PX.px('heart')));
  $('#hud-energy').innerHTML = '<i></i>'.repeat(10);
  function setHearts(n) { $$('#hud-hearts i').forEach((h, i) => h.classList.toggle('off', i >= n)); $('#hud-hearts').setAttribute('aria-label', `Avisos enviados: ${n} de 3`); }
  function setEnergy(n) {
    $$('#hud-energy i').forEach((s, i) => s.classList.toggle('on', i < n));
    $('#hud-energy').classList.toggle('low', n < 10);
    $('#hud-energy').setAttribute('aria-label', n >= 10 ? 'Botão pronto' : `Botão recarregando: ${n * 10}%`);
  }
  setHearts(3); setEnergy(10);
  $('#nick-save').onclick = () => toast(setNick($('#nick-input').value) ? 'Apelido salvo' : 'Digite um apelido');
  $('#nick-form').addEventListener('submit', e => { if (!setNick($('#nick-first').value)) e.preventDefault(); });
  $('#nick-dialog').addEventListener('cancel', e => e.preventDefault());
  if (!nick) $('#nick-dialog').showModal();

  // ---------- Som próprio (sirene) ----------
  let actx;
  function unlockAudio() {
    try {
      actx ??= new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
    } catch { /* sem áudio */ }
  }
  document.addEventListener('pointerdown', unlockAudio, { passive: true });
  function siren(sec = 2.4) {
    if (!actx || actx.state !== 'running') return;
    const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(600, t);
    for (let k = 0; k * 0.6 < sec; k++) {
      o.frequency.linearRampToValueAtTime(1300, t + k * 0.6 + 0.3);
      o.frequency.linearRampToValueAtTime(600, t + k * 0.6 + 0.6);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.3, t + 0.05);
    g.gain.setValueAtTime(0.3, t + sec - 0.1);
    g.gain.exponentialRampToValueAtTime(0.0001, t + sec);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + sec);
  }

  // ---------- Notificações (ntfy) ----------
  const topicUrl = `${CFG.ntfyServer}/${CFG.ntfyTopic}`;
  const siteUrl = location.origin + location.pathname;
  async function publish(o) {
    const r = await fetch(CFG.ntfyServer, { method: 'POST', keepalive: true, body: JSON.stringify({ topic: CFG.ntfyTopic, ...o }) });
    if (!r.ok) throw new Error('ntfy ' + r.status);
  }

  async function sysNotify(title, body, tag) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const opts = { body, tag, icon: 'icon.svg', vibrate: [300, 150, 300, 150, 300] };
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) await reg.showNotification(title, opts); else new Notification(title, opts);
    } catch { /* ignorado */ }
  }

  const feed = [], seen = new Set();
  let ownUntil = 0, quietUntil = 0;
  const isCall = m => (m.tags || []).includes('rotating_light');
  const replyKind = m => { const t = m.tags || []; return t.includes('white_check_mark') ? 'yes' : t.includes('hourglass_flowing_sand') ? 'later' : t.includes('x') ? 'no' : null; };
  const replyNick = m => (m.title || '').split(': ')[0];
  const LABEL = { yes: 'Tô dentro', later: 'Daqui a pouco', no: 'Hoje não' };
  const icon = m => isCall(m) ? PX.px('siren') : replyKind(m) ? PX.avatar(replyNick(m)) : (m.tags || []).includes('calendar') ? PX.px('calendar') : PX.px('news');
  const hhmm = t => new Date(t * 1000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  // Painel "Quem vem?": última chamada e a resposta mais recente de cada um
  function renderRoster() {
    const calls = feed.filter(isCall), el = $('#roster'), head = $('#roster-call');
    if (!calls.length) { head.textContent = 'Nenhuma chamada nas últimas 12 horas.'; el.innerHTML = ''; $('#hud-in').textContent = '0'; return; }
    const last = calls.reduce((a, b) => (a.time > b.time ? a : b)), by = {};
    const caller = (last.message || '').split(' está chamando')[0];
    if (caller) by[caller] = 'yes';
    feed.filter(m => m.time >= last.time && replyKind(m)).sort((a, b) => a.time - b.time).forEach(m => { by[replyNick(m)] = replyKind(m); });
    head.textContent = `${last.message} (${hhmm(last.time)})`;
    el.innerHTML = Object.entries(by).map(([n, k]) => `<li><i>${PX.avatar(n)}</i><b>${esc(n)}</b><span class="tag ${k}">${LABEL[k]}</span></li>`).join('');
    $('#hud-in').textContent = Object.values(by).filter(k => k === 'yes').length;
  }

  function renderFeed() {
    const el = $('#feed');
    renderRoster();
    if (!feed.length) { el.innerHTML = '<li class="muted">Ninguém chamou ainda. Aperte o botão!</li>'; return; }
    feed.sort((a, b) => b.time - a.time);
    el.innerHTML = feed.slice(0, 30).map(m => `<li><span class="ico">${icon(m)}</span>
      <div class="body"><b>${esc((m.title || 'Aviso').replace(' (1/3)', ''))}</b><span>${esc(m.message)}</span></div>
      <time>${hhmm(m.time)}</time></li>`).join('');
  }

  function alarm(m) {
    siren();
    navigator.vibrate?.([300, 150, 300, 150, 300]);
    sysNotify(m.title || 'BORA JOGAR!', m.message, m.id);
    if (Date.now() < quietUntil) return;
    $('#alarm-title').textContent = (m.title || 'BORA JOGAR!').replace(/ \(\d\/3\)/, '');
    $('#alarm-msg').textContent = m.message;
    $('#alarm').hidden = false;
  }
  function closeAlarm() { $('#alarm').hidden = true; quietUntil = Date.now() + 15000; }
  $('#alarm-close').onclick = closeAlarm;

  function onMessage(m, live) {
    if (m.event !== 'message' || seen.has(m.id)) return;
    seen.add(m.id);
    const repeat = isCall(m) && /\((2|3)\/3\)/.test(m.title || '');
    if (!repeat) { feed.push(m); renderFeed(); }
    if (live && isCall(m) && Date.now() > ownUntil) alarm(m);
  }

  async function loadFeed() {
    try {
      const r = await fetch(`${topicUrl}/json?poll=1&since=12h`);
      (await r.text()).split('\n').filter(Boolean).forEach(l => { try { onMessage(JSON.parse(l), false); } catch { /* linha inválida */ } });
    } catch { /* offline */ }
    renderFeed();
  }
  function listen() {
    const es = new EventSource(`${topicUrl}/sse`);
    es.onmessage = e => { try { onMessage(JSON.parse(e.data), true); } catch { /* ignorado */ } };
  }

  // Botão de emergência: envia a mesma chamada 3 vezes
  const panic = $('#panic'), pStatus = $('#panic-status');
  // Só aceita links do próprio Discord
  const discord = /^https:\/\/(discord\.gg|discord\.com|discordapp\.com)\//.test(CFG.discordUrl || '') ? CFG.discordUrl : '';
  panic.onclick = async () => {
    if (!nick) { $('#nick-dialog').showModal(); return; }
    const game = $('#call-game').value.trim() || 'Fortnite', when = $('#call-when').value, note = $('#call-note').value.trim();
    const message = `${nick} está chamando pra jogar ${game} ${when}.${note ? ' ' + note : ''}`;
    const wrap = $('#panic-wrap');
    panic.disabled = true; ownUntil = Date.now() + 15000; siren(1.2);
    wrap.classList.add('firing'); setHearts(0); setEnergy(0);
    const send = (i, delay) => publish({ title: `BORA JOGAR! (${i}/3)`, message, priority: 5, tags: ['rotating_light'], click: siteUrl, ...(delay ? { delay } : {}) });
    try {
      if (discord) {
        // O Discord precisa abrir no próprio clique (senão o navegador bloqueia) e isso
        // tira o app da frente. Por isso os 3 avisos saem já: o 2º e o 3º ficam agendados
        // no ntfy, que entrega sozinho em 10 s e 20 s.
        ownUntil = Date.now() + 30000;
        const all = Promise.all([send(1), send(2, '10s'), send(3, '20s')]);
        window.open(discord, '_blank', 'noopener');
        pStatus.textContent = 'Enviando avisos e abrindo o Discord…';
        await all; setHearts(3);
        pStatus.textContent = 'Chamada enviada: avisos agora, em 10 s e em 20 s ✔';
      } else {
        for (let i = 1; i <= 3; i++) {
          pStatus.textContent = `Enviando aviso ${i} de 3…`;
          await send(i);
          setHearts(i);
          if (i < 3) await sleep(2500);
        }
        pStatus.textContent = 'Chamada enviada 3 vezes ✔';
      }
    } catch {
      pStatus.textContent = 'Não consegui enviar. Confira a internet e tente de novo.';
    }
    wrap.classList.remove('firing'); wrap.classList.add('cool');
    for (let e = 1; e <= 10; e++) { await sleep(2000); setEnergy(e); }
    wrap.classList.remove('cool'); setHearts(3);
    panic.disabled = false; pStatus.innerHTML = '&nbsp;';
  };

  const REPLIES = {
    yes: ['tô dentro!', 'white_check_mark'],
    later: ['daqui a pouco', 'hourglass_flowing_sand'],
    no: ['hoje não', 'x']
  };
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-reply]'); if (!b) return;
    if (!nick) { $('#nick-dialog').showModal(); return; }
    const [txt, tag] = REPLIES[b.dataset.reply];
    closeAlarm();
    try { await publish({ title: `${nick}: ${txt}`, message: 'Resposta à chamada', tags: [tag], click: siteUrl }); toast('Resposta enviada'); }
    catch { toast('Não consegui enviar a resposta'); }
  });

  // ---------- Agenda ----------
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  let events = [], db = null, view = new Date(); view.setDate(1);

  const loadScript = src => new Promise((ok, err) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = err; document.head.append(s); });
  async function initStore() {
    const note = $('#sync-note');
    if (CFG.firebase) {
      try {
        const v = 'https://www.gstatic.com/firebasejs/10.12.2/';
        await loadScript(v + 'firebase-app-compat.js'); await loadScript(v + 'firebase-firestore-compat.js');
        firebase.initializeApp(CFG.firebase); db = firebase.firestore();
        db.collection('events').onSnapshot(s => { events = s.docs.map(d => ({ id: d.id, ...d.data() })); renderAgenda(); },
          () => { note.hidden = false; note.textContent = 'Não consegui ler a agenda compartilhada. Confira as regras do Firestore.'; });
        return;
      } catch { db = null; note.hidden = false; note.textContent = 'Falha ao conectar na agenda compartilhada. Mostrando só os eventos deste aparelho.'; }
    } else {
      note.hidden = false; note.textContent = 'A agenda está salva só neste aparelho. Para todos verem os mesmos eventos, configure o Firebase (passo 3 do README).';
    }
    events = LS.get('events', []); renderAgenda();
  }
  function saveEvent(ev) {
    if (db) return db.collection('events').doc(ev.id).set(ev, { merge: true });
    const i = events.findIndex(e => e.id === ev.id);
    if (i >= 0) events[i] = { ...events[i], ...ev, rsvp: { ...events[i].rsvp, ...ev.rsvp } }; else events.push(ev);
    LS.set('events', events); renderAgenda();
  }
  function removeEvent(id) {
    if (db) return db.collection('events').doc(id).delete();
    events = events.filter(e => e.id !== id); LS.set('events', events); renderAgenda();
  }

  function renderAgenda() {
    const y = view.getFullYear(), m = view.getMonth(), today = iso(new Date());
    $('#cal-title').textContent = view.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    const first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate();
    let h = '<span></span>'.repeat(first);
    for (let d = 1; d <= days; d++) {
      const ds = iso(new Date(y, m, d)), n = events.filter(e => e.date === ds).length;
      h += `<button class="day${ds === today ? ' today' : ''}${n ? ' has' : ''}" data-d="${ds}" aria-label="${d}${n ? `, ${n} evento(s)` : ''}">${d}${n ? '<i></i>' : ''}</button>`;
    }
    $('#cal-grid').innerHTML = h;

    const up = events.filter(e => e.date >= today).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
    const names = (e, v) => Object.entries(e.rsvp || {}).filter(([, x]) => x === v).map(([n]) => n);
    const who = (k, label, list) => list.length ? `<p class="ev-who"><span class="tag ${k}">${label} ${list.length}</span>${list.map(n => `<i>${PX.avatar(n)}</i>${esc(n)}`).join(' ')}</p>` : '';
    $('#ev-list').innerHTML = up.length ? up.map(e => {
      const when = new Date(e.date + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });
      const mine = (e.rsvp || {})[nick], yes = names(e, 'yes'), maybe = names(e, 'maybe'), no = names(e, 'no');
      return `<div class="ev" data-id="${esc(e.id)}">
        <div class="ev-top"><div><b>${esc(e.title)}</b><div class="ev-when">${esc(when)}${e.time ? ' · ' + esc(e.time) : ''}${e.place ? ' · ' + esc(e.place) : ''}</div></div>
          <button class="ev-del" title="Excluir evento" aria-label="Excluir evento">✕</button></div>
        <div class="ev-rsvp">
          <button class="btn ok${mine === 'yes' ? ' sel' : ''}" data-rsvp="yes">Vou</button>
          <button class="btn${mine === 'maybe' ? ' sel' : ''}" data-rsvp="maybe">Talvez</button>
          <button class="btn no${mine === 'no' ? ' sel' : ''}" data-rsvp="no">Não vou</button>
        </div>
        ${who('yes', 'Vão', yes)}${who('maybe', 'Talvez', maybe)}${who('no', 'Não vão', no)}
        <p class="ev-who">Criado por ${esc(e.by || '?')}</p></div>`;
    }).join('') : '<p class="muted">Nenhum evento marcado. Crie o primeiro em “Novo evento”.</p>';
  }

  $('#cal-prev').onclick = () => { view.setMonth(view.getMonth() - 1); renderAgenda(); };
  $('#cal-next').onclick = () => { view.setMonth(view.getMonth() + 1); renderAgenda(); };
  $('#cal-grid').addEventListener('click', e => {
    const b = e.target.closest('.day'); if (!b) return;
    $('#ev-form').date.value = b.dataset.d; $('#ev-details').open = true; $('#ev-form').title.focus();
  });
  $('#ev-form').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target;
    const ev = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), title: f.title.value.trim(), date: f.date.value, time: f.time.value, place: f.place.value.trim(), by: nick, rsvp: { [nick]: 'yes' } };
    if (!ev.title || !ev.date) return;
    await saveEvent(ev); f.reset(); $('#ev-details').open = false; toast('Evento salvo');
    const d = new Date(ev.date + 'T12:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    publish({ title: `Novo evento: ${ev.title}`, message: `${nick} marcou para ${d}${ev.time ? ' às ' + ev.time : ''}${ev.place ? ' em ' + ev.place : ''}. Confirme no app.`, tags: ['calendar'], click: siteUrl + '#agenda' }).catch(() => {});
  });
  $('#ev-list').addEventListener('click', e => {
    const card = e.target.closest('.ev'); if (!card) return;
    const id = card.dataset.id, r = e.target.closest('[data-rsvp]');
    if (r) saveEvent({ id, rsvp: { [nick]: r.dataset.rsvp } });
    else if (e.target.closest('.ev-del') && confirm('Excluir este evento para todos?')) removeEvent(id);
  });

  // ---------- Notícias do Fortnite ----------
  let newsLoaded = false;
  async function loadNews() {
    if (newsLoaded) return;
    const el = $('#news'); el.innerHTML = '<p class="muted">Carregando…</p>';
    try {
      const j = await (await fetch('https://fortnite-api.com/v2/news?language=pt-BR')).json();
      const items = [...(j.data?.br?.motds || []), ...(j.data?.stw?.messages || [])];
      if (!items.length) throw new Error('vazio');
      el.innerHTML = items.map(n => `<article>${n.image ? `<img src="${esc(n.image)}" alt="" loading="lazy">` : ''}<div><b>${esc(n.title)}</b><p>${esc(n.body)}</p></div></article>`).join('');
      newsLoaded = true;
    } catch {
      el.innerHTML = '<p class="muted">Não consegui carregar as notícias agora.</p><button class="btn" id="news-retry">Tentar de novo</button>';
      $('#news-retry').onclick = loadNews;
    }
  }

  // ---------- Ajustes ----------
  $('#topic-name').textContent = CFG.ntfyTopic;
  $('#topic-copy').onclick = async () => { try { await navigator.clipboard.writeText(CFG.ntfyTopic); toast('Tópico copiado'); } catch { toast('Copie manualmente o nome do tópico'); } };
  $('#siren-test').onclick = () => { unlockAudio(); siren(); };
  function notifStatus() {
    $('#notif-status').textContent = !('Notification' in window) ? 'Este navegador não mostra notificações. Use o app ntfy.'
      : Notification.permission === 'granted' ? 'Notificações do navegador ativadas.'
      : Notification.permission === 'denied' ? 'Notificações bloqueadas nas permissões do navegador.' : 'Notificações do navegador ainda não ativadas.';
  }
  $('#notif-enable').onclick = async () => { if ('Notification' in window) await Notification.requestPermission(); notifStatus(); };
  notifStatus();

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

  window.J = { $, $$, esc, LS, toast };
  renderMe();
  addEventListener('hashchange', () => showTab(location.hash.slice(1)));
  showTab(location.hash.slice(1) || 'chamar');
  initStore(); loadFeed().then(listen);
})();
