(() => {
  const { $, LS, toast } = window.J;
  const lobby = $('#lobby'), stage = $('#stage');
  let current = null;

  // ---------- Sala por código (WebRTC via PeerJS) ----------
  const PREFIX = 'jorradas-sala-';
  const Room = {
    peer: null, conn: null, host: false, code: '',
    get connected() { return !!(this.conn && this.conn.open); },
    ui(status, showCode) {
      $('#room-status').textContent = status;
      $('#room-code').hidden = !showCode; $('#room-code').textContent = this.code;
      $('#room-actions').hidden = !!this.peer; $('#room-leave').hidden = !this.peer;
    },
    start(onOpen, id) {
      if (typeof Peer === 'undefined') { toast('Sem conexão com o servidor de salas'); return false; }
      this.peer = id ? new Peer(id) : new Peer();
      this.peer.on('open', onOpen);
      this.peer.on('error', e => {
        const msg = e.type === 'peer-unavailable' ? 'Sala não encontrada. Confira o código.'
          : e.type === 'unavailable-id' ? 'Esse código já está em uso. Tente criar de novo.' : 'Erro de conexão na sala.';
        this.leave(); this.ui(msg, false);
      });
      return true;
    },
    create() {
      const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      this.code = Array.from({ length: 4 }, () => abc[Math.floor(Math.random() * abc.length)]).join('');
      this.host = true;
      if (!this.start(() => this.ui('Sala criada. Passe o código para o amigo:', true), PREFIX + this.code)) return;
      this.peer.on('connection', c => { if (this.conn) { c.close(); return; } this.attach(c); });
      this.ui('Criando sala…', false);
    },
    join(code) {
      code = code.trim().toUpperCase();
      if (code.length !== 4) { toast('O código tem 4 caracteres'); return; }
      this.code = code; this.host = false;
      if (!this.start(() => this.attach(this.peer.connect(PREFIX + code, { reliable: true })))) return;
      this.ui('Entrando na sala…', false);
    },
    attach(c) {
      this.conn = c;
      c.on('open', () => this.ui('Conectados! Escolha um jogo com “Na sala”.', true));
      c.on('data', d => onData(d));
      c.on('close', () => { this.conn = null; closeGame(false); this.leave(); this.ui('O outro jogador saiu da sala.', false); });
    },
    send(d) { if (this.connected) this.conn.send(d); },
    leave() {
      try { this.peer?.destroy(); } catch { /* já fechado */ }
      this.peer = null; this.conn = null; this.code = '';
      this.ui('Crie uma sala e passe o código para o amigo, ou entre com o código dele.', false);
    }
  };
  $('#room-create').onclick = () => Room.create();
  $('#room-join').onclick = () => Room.join($('#room-input').value);
  $('#room-input').addEventListener('keydown', e => { if (e.key === 'Enter') Room.join(e.target.value); });
  $('#room-leave').onclick = () => { closeGame(false); Room.leave(); };

  function onData(d) {
    if (!d || typeof d !== 'object') return;
    if (d.t === 'start' && GAMES[d.g]) openGame(d.g, 'online');
    else if (d.t === 'exit') { closeGame(false); toast('O outro jogador saiu do jogo'); }
    else current?.onMsg?.(d);
  }

  // ---------- Palco ----------
  const NAMES = { rebate: 'Rebate', velha: 'Jogo da velha', cobrinha: 'Cobrinha' };
  function openGame(g, mode) {
    current?.stop();
    lobby.hidden = true; stage.hidden = false;
    stage.innerHTML = `<div class="stage-bar"><button class="btn sm" id="g-exit">← Sair</button><b>${NAMES[g]}</b><span id="g-info"></span></div><div id="g-body"></div>`;
    $('#g-exit').onclick = () => closeGame(mode === 'online');
    current = GAMES[g]($('#g-body'), mode, $('#g-info'));
  }
  function closeGame(notify) {
    if (!current) return;
    current.stop(); current = null;
    stage.hidden = true; stage.innerHTML = ''; lobby.hidden = false;
    if (notify) Room.send({ t: 'exit' });
  }
  lobby.addEventListener('click', e => {
    const b = e.target.closest('[data-game]'); if (!b) return;
    const { game, mode } = b.dataset;
    if (mode === 'online') {
      if (!Room.connected) { toast('Crie ou entre numa sala primeiro'); return; }
      Room.send({ t: 'start', g: game });
    }
    openGame(game, mode);
  });

  // ---------- Rebate ----------
  function rebate(body, mode, info) {
    const W = 360, H = 540, PW = 78, PH = 12, R = 7, WIN = 7, Y0 = H - 24, Y1 = 24;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.className = 'game-cv';
    body.append(cv);
    const c = cv.getContext('2d');
    const online = mode === 'online', auth = !online || Room.host, flip = online && !Room.host, me = flip ? 1 : 0;
    const s = { bx: W / 2, by: H / 2, vx: 0, vy: 0, p: [W / 2, W / 2], sc: [0, 0], pause: 1, over: false };
    const keys = {};
    let speed = 300, raf, last = performance.now(), acc = 0;
    info.textContent = online ? 'Você é a raquete de baixo' : 'Mouse, dedo ou setas';

    const clamp = x => Math.max(PW / 2, Math.min(W - PW / 2, x));
    function serve(dir) {
      s.bx = W / 2; s.by = H / 2; speed = 300;
      const a = Math.random() * 0.8 - 0.4;
      s.vx = Math.sin(a) * speed; s.vy = Math.cos(a) * speed * dir; s.pause = 0.9;
    }
    function restart() { s.sc = [0, 0]; s.over = false; serve(Math.random() < 0.5 ? 1 : -1); }
    function hit(i) {
      speed = Math.min(620, speed * 1.05);
      const a = Math.max(-1, Math.min(1, (s.bx - s.p[i]) / (PW / 2)));
      s.vx = Math.sin(a) * speed; s.vy = Math.cos(a) * speed * (i === 0 ? -1 : 1);
    }
    function point(i) { s.sc[i]++; if (s.sc[i] >= WIN) s.over = true; else serve(i === 0 ? -1 : 1); }
    function update(dt) {
      if (s.over) return;
      if (!online) {
        const d = (s.vy < 0 ? s.bx : W / 2) - s.p[1];
        s.p[1] = clamp(s.p[1] + Math.sign(d) * Math.min(Math.abs(d), 205 * dt));
      }
      if (s.pause > 0) { s.pause -= dt; return; }
      s.bx += s.vx * dt; s.by += s.vy * dt;
      if (s.bx < R) { s.bx = R; s.vx = Math.abs(s.vx); }
      if (s.bx > W - R) { s.bx = W - R; s.vx = -Math.abs(s.vx); }
      if (s.vy > 0 && s.by + R >= Y0 && s.by + R <= Y0 + PH + 14 && Math.abs(s.bx - s.p[0]) <= PW / 2 + R) hit(0);
      if (s.vy < 0 && s.by - R <= Y1 && s.by - R >= Y1 - PH - 14 && Math.abs(s.bx - s.p[1]) <= PW / 2 + R) hit(1);
      if (s.by > H + R) point(1); else if (s.by < -R) point(0);
    }
    function draw() {
      c.fillStyle = '#0d0f1a'; c.fillRect(0, 0, W, H);
      c.save();
      if (flip) { c.translate(W, H); c.rotate(Math.PI); }
      c.strokeStyle = '#2a3050'; c.lineWidth = 2; c.setLineDash([8, 8]);
      c.beginPath(); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke(); c.setLineDash([]);
      c.fillStyle = me === 0 ? '#ffd400' : '#9aa1c0'; c.fillRect(s.p[0] - PW / 2, Y0, PW, PH);
      c.fillStyle = me === 1 ? '#ffd400' : '#9aa1c0'; c.fillRect(s.p[1] - PW / 2, Y1 - PH, PW, PH);
      c.fillStyle = '#fff'; c.beginPath(); c.arc(s.bx, s.by, R, 0, Math.PI * 2); c.fill();
      c.restore();
      c.fillStyle = '#3d456e'; c.font = '900 34px system-ui'; c.textAlign = 'right';
      c.fillText(s.sc[1 - me], W - 14, H / 2 - 16); c.fillText(s.sc[me], W - 14, H / 2 + 42);
      if (s.over) {
        c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(0, 0, W, H);
        c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '900 30px system-ui';
        c.fillText(s.sc[me] >= WIN ? 'Você venceu! 🎉' : 'Você perdeu 😵', W / 2, H / 2 - 8);
        c.font = '16px system-ui'; c.fillText('Toque para jogar de novo', W / 2, H / 2 + 24);
      }
    }
    function loop(t) {
      const dt = Math.min(0.033, (t - last) / 1000); last = t;
      const dx = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0);
      if (dx) s.p[me] = clamp(s.p[me] + (flip ? -dx : dx) * 430 * dt);
      acc += dt;
      if (auth) {
        update(dt);
        if (online && acc > 0.033) { acc = 0; Room.send({ t: 'st', s: [Math.round(s.bx), Math.round(s.by), Math.round(s.p[0]), s.sc[0], s.sc[1], s.over ? 1 : 0] }); }
      } else if (acc > 0.033) { acc = 0; Room.send({ t: 'pad', x: Math.round(s.p[1]) }); }
      draw(); raf = requestAnimationFrame(loop);
    }
    function onPointer(e) {
      const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W;
      s.p[me] = clamp(flip ? W - x : x);
    }
    function onDown(e) { onPointer(e); if (s.over) { if (auth) restart(); else Room.send({ t: 'rs' }); } }
    const kd = e => { if (e.key.startsWith('Arrow')) e.preventDefault(); keys[e.key] = true; };
    const ku = e => { keys[e.key] = false; };
    cv.addEventListener('pointermove', onPointer); cv.addEventListener('pointerdown', onDown);
    addEventListener('keydown', kd); addEventListener('keyup', ku);
    serve(Math.random() < 0.5 ? 1 : -1);
    raf = requestAnimationFrame(loop);
    return {
      stop() { cancelAnimationFrame(raf); removeEventListener('keydown', kd); removeEventListener('keyup', ku); },
      onMsg(d) {
        if (d.t === 'pad' && auth) s.p[1] = clamp(+d.x || 0);
        else if (d.t === 'rs' && auth && s.over) restart();
        else if (d.t === 'st' && !auth && Array.isArray(d.s)) { [s.bx, s.by, s.p[0], s.sc[0], s.sc[1]] = d.s; s.over = !!d.s[5]; }
      }
    };
  }

  // ---------- Jogo da velha ----------
  function velha(body, mode, info) {
    const online = mode === 'online', my = online ? (Room.host ? 'X' : 'O') : null;
    const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
    let b = Array(9).fill(''), turn = 'X';
    body.innerHTML = `<p id="v-st" class="center" aria-live="polite"></p><div class="velha">${'<button></button>'.repeat(9)}</div><button id="v-rs" class="btn">Reiniciar</button>`;
    const cells = [...body.querySelectorAll('.velha button')], st = body.querySelector('#v-st');
    info.textContent = online ? `Você é o ${my}` : '2 jogadores';
    const winner = () => { for (const [x, y, z] of LINES) if (b[x] && b[x] === b[y] && b[x] === b[z]) return b[x]; return b.every(Boolean) ? 'E' : ''; };
    function render() {
      cells.forEach((el, i) => { el.textContent = b[i]; el.className = b[i]; el.setAttribute('aria-label', `Casa ${i + 1} ${b[i] || 'vazia'}`); });
      const w = winner();
      st.textContent = w === 'E' ? 'Empate!' : w ? (online ? (w === my ? 'Você venceu! 🎉' : 'Você perdeu 😵') : `${w} venceu! 🎉`)
        : online ? (turn === my ? 'Sua vez' : 'Vez do adversário…') : `Vez do ${turn}`;
    }
    function play(i, remote) {
      if (!(i >= 0 && i < 9) || b[i] || winner()) return;
      if (online && !remote && turn !== my) return;
      b[i] = turn; turn = turn === 'X' ? 'O' : 'X';
      if (online && !remote) Room.send({ t: 'mv', i });
      render();
    }
    function reset(remote) { b = Array(9).fill(''); turn = 'X'; if (online && !remote) Room.send({ t: 'rs' }); render(); }
    cells.forEach((el, i) => (el.onclick = () => play(i, false)));
    body.querySelector('#v-rs').onclick = () => reset(false);
    render();
    return { stop() {}, onMsg(d) { if (d.t === 'mv') play(d.i, true); else if (d.t === 'rs') reset(true); } };
  }

  // ---------- Cobrinha ----------
  function cobrinha(body, mode, info) {
    const N = 18, S = 20;
    const cv = document.createElement('canvas'); cv.width = cv.height = N * S; cv.className = 'game-cv';
    body.append(cv);
    const c = cv.getContext('2d');
    let snake, dir, q, food, score, dead, origin = null;
    function place() { do { food = { x: Math.floor(Math.random() * N), y: Math.floor(Math.random() * N) }; } while (snake.some(p => p.x === food.x && p.y === food.y)); }
    function reset() { snake = [{ x: 9, y: 9 }, { x: 8, y: 9 }, { x: 7, y: 9 }]; dir = { x: 1, y: 0 }; q = []; score = 0; dead = false; place(); draw(); }
    function turn(x, y) {
      const l = q.length ? q[q.length - 1] : dir;
      if ((l.x === -x && l.y === -y) || (l.x === x && l.y === y)) return;
      if (q.length < 2) q.push({ x, y });
    }
    function tick() {
      if (dead) return;
      if (q.length) dir = q.shift();
      const h = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
      if (h.x < 0 || h.y < 0 || h.x >= N || h.y >= N || snake.some(p => p.x === h.x && p.y === h.y)) {
        dead = true; if (score > LS.get('snakeBest', 0)) LS.set('snakeBest', score);
      } else {
        snake.unshift(h);
        if (h.x === food.x && h.y === food.y) { score++; place(); } else snake.pop();
      }
      draw();
    }
    function draw() {
      c.fillStyle = '#0d0f1a'; c.fillRect(0, 0, N * S, N * S);
      c.fillStyle = '#e01212'; c.beginPath(); c.arc(food.x * S + S / 2, food.y * S + S / 2, S / 2 - 3, 0, Math.PI * 2); c.fill();
      snake.forEach((p, i) => { c.fillStyle = i ? '#1fbf6b' : '#ffd400'; c.fillRect(p.x * S + 1, p.y * S + 1, S - 2, S - 2); });
      info.textContent = `Pontos: ${score} · Recorde: ${Math.max(score, LS.get('snakeBest', 0))}`;
      if (dead) {
        c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(0, 0, N * S, N * S);
        c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '900 28px system-ui'; c.fillText('Fim de jogo', N * S / 2, N * S / 2 - 6);
        c.font = '16px system-ui'; c.fillText('Toque ou Enter para recomeçar', N * S / 2, N * S / 2 + 22);
      }
    }
    const KEYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
    const kd = e => {
      if (dead && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); reset(); return; }
      const k = KEYS[e.key]; if (!k) return;
      e.preventDefault(); turn(k[0], k[1]);
    };
    cv.addEventListener('pointerdown', e => { if (dead) { reset(); return; } origin = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => {
      if (!origin) return;
      const dx = e.clientX - origin.x, dy = e.clientY - origin.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
      if (Math.abs(dx) > Math.abs(dy)) turn(Math.sign(dx), 0); else turn(0, Math.sign(dy));
      origin = { x: e.clientX, y: e.clientY };
    });
    cv.addEventListener('pointerup', () => (origin = null));
    addEventListener('keydown', kd);
    reset();
    const timer = setInterval(tick, 130);
    return { stop() { clearInterval(timer); removeEventListener('keydown', kd); } };
  }

  const GAMES = { rebate, velha, cobrinha };
  window.JGames = { Room, onData };
})();
