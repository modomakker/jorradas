// Ícones em pixel art desenhados como vetor (SVG). Cada letra é uma cor;
// os números são partes animadas (viram <g class="aN"> para o CSS animar).
(() => {
  const PAL = {
    k: '#14141f', r: '#e01212', R: '#8a0000', o: '#ff8d8d', y: '#ffd400', w: '#f4f4fa',
    g: '#9aa1c0', G: '#4a5078', n: '#1fbf6b', p: '#4a3aa0', b: '#5fd0ff',
    1: '#ffd400', 2: '#ffd400', 3: '#ffd400', 4: '#1fbf6b', 5: '#ffd400', 6: '#e01212', 7: '#e01212', 9: '#f4f4fa'
  };
  const ICONS = {
    siren: [
      '..1....11....1..', '...1........1...', '.....kkkkkk.....', '....kroorrrk....',
      '...krorrrrrrk...', '...kror22rrRk...', '1..krr2222rRk..1', '...krr2222rRk...',
      '...krrr22rrRk...', '...krrrrrrrRk...', '..kkkkkkkkkkkk..', '..kggggggggGGk..',
      '..kkkkkkkkkkkk..', '.kGGGGGGGGGGGGk.', '.kkkkkkkkkkkkkk.', '................'
    ],
    calendar: [
      '................', '....k......k....', '...kgk....kgk...', '.kkkgkkkkkkgkkk.',
      '.krrrrrrrrrrrrk.', '.krrrrrrrrrrrrk.', '.kkkkkkkkkkkkkk.', '.kwwwwwwwwwwwwk.',
      '.kwGwGwGwGwGwwk.', '.kwwwwwwwwwwwwk.', '.kwGwGw33wGwwwk.', '.kwwwww33wwwwwk.',
      '.kwGwGwGwGwGwwk.', '.kwwwwwwwwwwwwk.', '.kkkkkkkkkkkkkk.', '................'
    ],
    gamepad: [
      '................', '................', '................', '................',
      '...kkk....kkk...', '..kpppkkkkpppk..', '.kppppppppppppk.', '.kpprpppppp4ppk.',
      '.kprrrpppp5p6pk.', '.kpprppggppbppk.', '.kppppppppppppk.', '.kpppkkkkkkpppk.',
      '.kppk......kppk.', '..kk........kk..', '................', '................'
    ],
    news: [
      '...........77...', '..........7777..', '.kkkkkkkkk7777..', '.kwwwwwwwww77k..',
      '.kwkkkkkkkkwkwk.', '.kwkkkkkkkkwkwk.', '.kwwwwwwwwwwkwk.', '.kwGGGGwGGGwkwk.',
      '.kwwwwwwwwwwkwk.', '.kwgggwGGGGwkwk.', '.kwgggwwwwwwkwk.', '.kwgggwGGGGwkwk.',
      '.kwwwwwwwwwwkwk.', '.kkkkkkkkkkkkkk.', '................', '................'
    ],
    gear: [
      '................', '......kkkk......', '..kk..kggk..kk..', '.kggkkkggkkkggk.',
      '.kgggggggggggGk.', '..kgggGyyGggGk..', '.kkggGy..yGggkk.', 'kgggGy....ygggGk',
      'kgggGy....ygggGk', '.kkggGy..yGggkk.', '..kgggGyyGggGk..', '.kgggggggggggGk.',
      '.kGGkkkGGkkkGGk.', '..kk..kGGk..kk..', '......kkkk......', '................'
    ],
    heart: ['.kk...kk.', 'krrk.krrk', 'krorkrrrk', 'krrrrrrrk', '.krrrrrk.', '..krrrk..', '...krk...', '....k....'],
    rebate: [
      'GGGGGGGGGGGGGGGG', 'G..............G', 'G.w............G', 'G.w....9.......G', 'G.w............G',
      'G............y.G', 'G............y.G', 'G............y.G', 'G..............G', 'GGGGGGGGGGGGGGGG'
    ],
    velha: [
      'y.yG.b.G...', '.y.Gb.bG...', 'y.yG.b.G...', 'GGGGGGGGGGG', '...Gy.yG.b.', '...G.y.Gb.b',
      '...Gy.yG.b.', 'GGGGGGGGGGG', '.b.G...Gy.y', 'b.bG...G.y.', '.b.G...Gy.y'
    ],
    cobrinha: [
      '..........n.', '.........77.', '.........77.', '.nnnnnn.....', '.n....n.....',
      '.n....nnnn..', '.n.......n..', '.nnn.....y..', '............'
    ],
    avatar: ['.hhhhhh.', 'hhhhhhhh', 'hssssssh', 'skssssks', 'ssssssss', 'sskkkkss', '.ssssss.', '..cccc..']
  };

  function px(name, colors) {
    const rows = ICONS[name], w = rows[0].length, pal = { ...PAL, ...colors }, groups = {};
    let out = '';
    rows.forEach((row, y) => {
      let x = 0;
      while (x < w) {
        const c = row[x];
        if (c === '.' || !c) { x++; continue; }
        let e = x; while (e < w && row[e] === c) e++;
        const rect = `<rect x="${x}" y="${y}" width="${e - x}" height="1" fill="${pal[c]}"/>`;
        if (c >= '0' && c <= '9') groups[c] = (groups[c] || '') + rect; else out += rect;
        x = e;
      }
    });
    for (const c in groups) out += `<g class="a${c}">${groups[c]}</g>`;
    return `<svg class="pxi pxi-${name}" viewBox="0 0 ${w} ${rows.length}" shape-rendering="crispEdges" aria-hidden="true" focusable="false">${out}</svg>`;
  }

  // Avatar pixelado com cores derivadas do apelido (sempre o mesmo para o mesmo nome).
  const HAIR = ['#3b2414', '#14141f', '#c98a00', '#b3261e', '#5fd0ff', '#7a4ad8'];
  const SKIN = ['#f6c9a0', '#e0a676', '#b97a4c', '#8a5a36'];
  const SHIRT = ['#e01212', '#ffd400', '#1fbf6b', '#5fd0ff', '#7a4ad8', '#f4f4fa'];
  function avatar(nick) {
    let h = 0; for (const ch of String(nick)) h = (h * 31 + ch.codePointAt(0)) >>> 0;
    return px('avatar', { h: HAIR[h % HAIR.length], s: SKIN[(h >> 3) % SKIN.length], c: SHIRT[(h >> 5) % SHIRT.length] });
  }

  function mount(root = document) { root.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = px(el.dataset.icon); }); }
  window.PX = { px, avatar, mount, ICONS };
})();
