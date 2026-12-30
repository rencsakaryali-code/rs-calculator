'use strict';
const E = Engine, $ = s => document.querySelector(s), esc = E.esc;
const lcdBody = $('#body'), statusEl = $('#status'), native = window.Android;
const COLORS = ['#1c5fd4', '#d6242f', '#111318', '#b01fa8', '#1f8a35', '#e07a00', '#0b8f9c', '#7a4a1e'], CNAMES = ['Blue', 'Red', 'Black', 'Magenta', 'Green', 'Orange', 'Teal', 'Brown'];
const STYLES = ['Line', 'Thick', 'Shade above', 'Shade below', 'Dotted'];
const color = c => c === 2 && S.lcd === 'dark' ? '#f2f4f8' : S.lcd === 'dark' && c === 0 ? '#5b9bff' : COLORS[c];

/* ---------- saved state ---------- */
const proto = {
  fn(k) { const f = this.fns[k]; return f && f.e ? compiled(f.e) : null; },
  setFn(k, e) { this.fns[k] = { on: 1, st: 0, c: E.SUBS.indexOf(k[1]) % 8, ...this.fns[k], e }; },
  draw(d) { this.draws.push(d); }, cmd(n) { if (n === 'ClrDraw') this.draws = []; else home.clearHist = true; },
};
const cache = new Map();
const compiled = e => { let f = cache.get(e); if (!f) { try { f = E.compile(e); } catch (x) { f = () => { throw x; }; } if (cache.size > 300) cache.clear(); cache.set(e, f); } return f; };
const fresh = () => Object.assign(Object.create(proto), {
  v: 1, vars: {}, lists: {}, mats: {}, fns: {}, draws: [], hist: [], progs: { ...SAMPLES }, forms: {}, stat: {}, regeq: '',
  win: { Xmin: -10, Xmax: 10, Xscl: 1, Ymin: -10, Ymax: 10, Yscl: 1, Tmin: 0, Tmax: 2 * Math.PI, Tstep: Math.PI / 48, 'θmin': 0, 'θmax': 2 * Math.PI, 'θstep': Math.PI / 48, TblStart: 0, 'ΔTbl': 1 },
  mode: { notation: 'NORMAL', dec: 'FLOAT', ang: 'RADIAN', cplx: 'REAL', graph: 'FUNC', split: 'FULL', ans: 'DEC' },
  fmt: { grid: 1, axes: 1, labels: 1, poi: 1 }, plots: [0, 1, 2].map(i => ({ on: 0, type: 'scatter', x: 'L₁', y: 'L₂', c: [1, 0, 4][i] })), tblAsk: 0, asks: [], case: 'black', lcd: 'light', buzz: 1,
});
const revive = (k, v) => { if (v && typeof v === 'object' && !Array.isArray(v)) { const q = Object.keys(v); if (q.length === 2 && 're' in v && 'im' in v) return new E.Cx(v.re, v.im); if (q.length === 1 && q[0] === 'm' && Array.isArray(v.m)) return new E.Mat(v.m); } return v; };
let S = fresh();
try { const s = JSON.parse((native && native.saved) || localStorage.getItem('spectra') || 'null', revive); if (s && s.v === 1) { const f = fresh(); for (const k of ['win', 'mode', 'fmt']) s[k] = { ...f[k], ...s[k] }; S = Object.assign(f, s); } } catch (e) { /* start clean */ }
let saveT; const save = () => { clearTimeout(saveT); saveT = setTimeout(saveNow, 250); };
const saveNow = () => { try { const { src, depth, ...o } = S; const t = JSON.stringify(o); if (native && native.save) native.save(t); else localStorage.setItem('spectra', t); } catch (e) { /* storage unavailable */ } };
addEventListener('pagehide', saveNow); document.addEventListener('visibilitychange', () => document.hidden && saveNow());
const looks = () => { document.documentElement.dataset.case = S.case; document.documentElement.dataset.lcd = S.lcd; };

/* ---------- helpers ---------- */
const fmt = (x, m = S.mode) => E.fmt(x, m), n2s = v => v === undefined || v === null || Number.isNaN(v) ? '' : typeof v === 'number' ? String(+v.toPrecision(14)).replace(/^-/, '⁻').replace(/e\+?(-?)/, (_, s) => 'ᴇ' + (s ? '⁻' : '')) : E.show(v, { ...S.mode, notation: 'NORMAL', dec: 'FLOAT' });
const short = (x, d = 6) => { if (x === undefined || x === null || Number.isNaN(x)) return 'ERROR'; if (typeof x !== 'number') return E.show(x, S.mode); if (S.mode.dec !== 'FLOAT') return fmt(x); const y = +x.toPrecision(d); return E.fmt(Math.abs(y) < 1e-12 ? 0 : y); };
const val = s => E.evaluate(s, S).value;
const numv = s => { const v = val(s); if (typeof v !== 'number') throw new E.CalcError('DATA TYPE'); return v; };
const listv = s => { const v = val(s); if (!Array.isArray(v)) throw new E.CalcError('DATA TYPE'); return v.map(x => typeof x === 'number' ? x : (() => { throw new E.CalcError('DATA TYPE'); })()); };
const sel = v => (E.isC(v) ? 1 : 0);
const buzz = () => { if (!S.buzz) return; if (native && native.tick) native.tick(); else if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(8); };

let mod = '', over = false; // '', '2', 'A' (alpha once), 'L' (alpha lock)
class Line {
  constructor(s = '') { this.set(s); }
  set(s) { this.t = E.split(s); this.c = this.t.length; }
  get text() { return this.t.join(''); }
  ins(tok) { const t = E.split(tok); this.t.splice(this.c, over && this.c < this.t.length ? t.length : 0, ...t); this.c += t.length; }
  del() { if (this.c) this.t.splice(--this.c, 1); else this.t.splice(0, 1); }
  key(a) { switch (a) { case '@left': if (!this.c) return false; this.c--; return true; case '@right': if (this.c >= this.t.length) return false; this.c++; return true; case '@home': this.c = 0; return true; case '@end': this.c = this.t.length; return true; case '@del': this.del(); return true; case '@clear': if (!this.t.length) return false; this.set(''); return true; } return false; }
  html(act = true) { const cur = `<span class="cur ${mod ? 'm' + mod : over ? 'ov' : ''}">${mod === '2' ? '↑' : mod ? 'A' : ''}</span>`; return `<span class="ln" data-ln>${this.t.map((t, i) => (act && i === this.c ? cur : '') + `<i data-i="${i}">${/^(and|x?or|n[PC]r)$/.test(t) ? ` ${t} ` : esc(t)}</i>`).join('')}${act && this.c >= this.t.length ? cur : ''}</span>`; }
  tap(ev) { const i = ev.target.closest('[data-i]'); if (i) { const r = i.getBoundingClientRect(); this.c = +i.dataset.i + (ev.clientX > r.left + r.width / 2 ? 1 : 0); } else this.c = this.t.length; }
}

let scr;
const go = (s) => { if (scr && scr.jump && mod === 'L') mod = ''; if (scr && scr !== s && scr.leave) scr.leave(); scr = s; lcdBody.dataset.s = ''; if (!s.canBig) document.body.classList.remove('bigs'); render(); };
const render = () => {
  const m = S.mode; statusEl.innerHTML = (mod ? `<b class="${mod === '2' ? 'm2' : 'mA'}">${{ 2: '2ND', A: 'ALPHA', L: 'A-LOCK' }[mod]}</b>` : '') + [m.notation, m.dec === 'FLOAT' ? 'FLOAT' : 'FIX' + m.dec, m.cplx.toUpperCase().replace('^ΘI', '^θi'), m.ang, m.graph].join(' ');
  document.querySelectorAll('.k.two,.k.alf').forEach(k => k.classList.toggle('held', k.dataset.k === '2nd' ? mod === '2' : mod === 'A' || mod === 'L'));
  if (scr.live && lcdBody.dataset.s === scr.id) scr.after(); else {
    const old = lcdBody.querySelector('.pane'), top = old && lcdBody.dataset.s === scr.id ? old.scrollTop : 0;
    lcdBody.innerHTML = scr.html(); const p = lcdBody.querySelector('.pane'); if (p && top) p.scrollTop = top; lcdBody.dataset.s = scr.id; if (scr.after) scr.after();
  }
  $('#big').style.visibility = scr.canBig ? '' : 'hidden'; save();
};
const seen = (el) => { if (!el) return; const p = el.closest('.pane'); if (!p) return; const a = el.getBoundingClientRect(), b = p.getBoundingClientRect(), h = p.querySelector('.tabs,.ttl'), t = b.top + (h ? h.offsetHeight : 0); if (a.top < t) p.scrollTop -= t - a.top; else if (a.bottom > b.bottom) p.scrollTop += a.bottom - b.bottom; };

/* ---------- errors ---------- */
const WHY = { SYNTAX: 'Something is missing or out of place in the expression.', 'DIVIDE BY 0': 'The calculation divides by zero.', DOMAIN: 'A value is outside what this function accepts.', 'NONREAL ANS': 'The answer is a complex number. Choose a+bi in MODE to see it.', 'DATA TYPE': 'A number, list or matrix was used where another kind of value is needed.', 'DIM MISMATCH': 'The lists or matrices have different sizes.', ARGUMENT: 'The function has too few or too many arguments.', UNDEFINED: 'That list, matrix, function or program is empty.', 'SINGULAR MATRIX': 'This matrix has no inverse, or the data does not determine an answer.', OVERFLOW: 'The number is too large.', 'INVALID DIM': 'That position or size does not exist.', 'NO SIGN CHANGE': 'No solution was found near the guess.', STAT: 'There are not enough data points.', RECURSION: 'Functions refer to each other in a loop.', BREAK: 'Stopped.', LABEL: 'Goto points to a label that does not exist.', NONLINEAR: 'These equations are not linear.' };
const oops = (e, back, line) => {
  if (!(e instanceof E.CalcError)) { console.error(e); e = new E.CalcError(e instanceof RangeError ? 'RECURSION' : 'SYNTAX'); }
  const can = line && e.pos !== undefined;
  go({ id: 'err', i: can ? 1 : 0, back,
    html() { return `<div class="pane err"><b>ERR: ${esc(e.type)}</b><div class="note">${esc(WHY[e.type] || '')}${e.line !== undefined ? ` (line ${e.line + 1})` : ''}</div>${['Quit', ...(can ? ['Go to the error'] : [])].map((l, i) => `<button class="it ${i === this.i ? 'on' : ''}" data-a="${i}"><u>${i + 1}</u><b>${l}</b></button>`).join('')}</div>`; },
    act(a) { if (+a === 1 && can) { let n = 0, i = 0; while (i < line.t.length && n < e.pos) n += line.t[i++].length; line.c = i; } go(back); },
    key(a) { if (a === '@up' || a === '@down') this.i = can ? 1 - this.i : 0; else if (a === '@enter') this.act(this.i); else if (a === '1' || (a === '2' && can)) this.act(a - 1); else if (a === '@clear') go(back); return true; } });
};

/* ---------- home screen ---------- */
const POSTOPS = new Set(['+', '−', '×', '÷', '^', '²', '³', '⁻¹', '!', '→', 'nPr', 'nCr', 'ˣ√', '%', '▸Frac', '▸Dec', '▸DMS', '▸Rect', '▸Polar', '=', '≠', '<', '>', '≤', '≥']);
const home = {
  id: 'home', L: new Line(), sel: -1,
  html() {
    const h = S.hist, cells = h.map((x, i) => { let e; try { e = E.html(E.parse(x.e)); } catch (z) { e = esc(x.e); } const m = x.p ? { ...S.mode, cplx: x.p } : S.mode, hasX = canExact(x.v);
      return `<div class="e ${this.sel === i * 2 ? 'on' : ''}" data-a="e${i}">${e}</div><div class="r ${this.sel === i * 2 + 1 ? 'on' : ''} ${hasX ? 'x' : ''}" data-a="r${i}">${E.valueH(x.v, m, x.x)}</div><hr>`; }).join('');
    return `<div class="pane home">${cells || '<div class="tip">Type an expression and press enter.<br>Tap an answer to switch between decimal and exact.<br>apps has loans, solvers, units and the elements.</div>'}<div class="in" data-a="in">${this.L.html(this.sel < 0)}</div><div class="live">${this.preview()}</div></div>`;
  },
  preview() {
    const s = this.L.text; if (!s || /→|rand|Sort|Clr|^[⁻\d.]+$|"/.test(s) || /^(Line|Circle|Tangent|Draw|Shade|Horiz|Vert|Pt)/.test(s) || /Σ|Π|fnInt|seq|solve|factor|isPrime/.test(s)) return '';
    try { const v = val(s); return typeof v === 'string' ? '' : '= ' + E.valueH(v, S.mode, S.mode.ans === 'EXACT'); } catch (e) { return ''; }
  },
  after() { const p = lcdBody.querySelector('.pane'); if (this.sel < 0) p.scrollTop = p.scrollHeight; else seen(p.querySelector('.on')); },
  ins(t) { this.sel = -1; if (!this.L.t.length && POSTOPS.has(t) && S.ans !== undefined) this.L.ins('Ans'); this.L.ins(t); },
  run() {
    const s = this.L.text || (S.hist.length ? S.hist[S.hist.length - 1].e : ''); if (!s) return;
    this.clearHist = false; let r; try { r = E.evaluate(s, S); } catch (e) { return oops(e, home, this.L.text ? this.L : null); }
    this.L.set(''); if (this.clearHist) { S.hist = []; return; }
    const op = r.node.t === 'conv' ? r.node.op : ''; let v = r.value;
    S.hist.push({ e: s, v, x: op === '▸Frac' || (op !== '▸Dec' && S.mode.ans === 'EXACT') ? 1 : 0, ...(op === '▸Polar' ? { p: 're^θi' } : op === '▸Rect' ? { p: 'a+bi' } : {}) });
    if (S.hist.length > 60) S.hist.shift(); if (typeof v !== 'string') S.ans = v;
    if (/^(Line|Circle|Tangent|Draw|Shade|Horiz|Vert|Pt)/.test(s)) go(graph);
  },
  toggle(i) { const x = S.hist[i]; if (x && canExact(x.v)) x.x = x.x ? 0 : 1; },
  act(a, ev) {
    if (a === 'in') { this.sel = -1; this.L.tap(ev); } else { const i = +a.slice(1); if (a[0] === 'e') { this.sel = -1; this.L.ins(S.hist[i].e); } else if (canExact(S.hist[i].v)) this.toggle(i); else if (typeof S.hist[i].v !== 'string') this.L.ins(n2s(S.hist[i].v)); } render();
  },
  key(a) {
    const n = S.hist.length * 2;
    if (a === '@up') { this.sel = this.sel < 0 ? n - 1 : Math.max(0, this.sel - 1); return true; } if (a === '@down') { if (this.sel >= 0 && ++this.sel >= n) this.sel = -1; return true; }
    if (a === '@enter') { if (this.sel >= 0) { const x = S.hist[this.sel >> 1]; this.L.ins(this.sel % 2 ? (typeof x.v === 'string' ? '' : n2s(x.v)) : x.e); this.sel = -1; } else this.run(); return true; }
    if (a === '@del' && this.sel >= 0) { S.hist.splice(this.sel >> 1, 1); this.sel = -1; return true; }
    if (a === '@clear' && !this.L.t.length) { S.hist = []; this.sel = -1; return true; } if (a === '@clear') this.sel = -1;
    if (a === '@entry') { const h = S.hist; if (h.length) { this.back = this.L.text && this.back > 0 ? this.back - 1 : h.length - 1; this.L.set(h[Math.min(this.back, h.length - 1)].e); } return true; }
    if (a === '@fd') { this.toggle(S.hist.length - 1); return true; }
    return this.L.key(a);
  },
};
const canExact = v => typeof v === 'number' ? !!E.exact(v) : E.isC(v) ? !!(E.exact(v.re) || E.exact(v.im)) : v instanceof E.Mat ? v.m.flat().some(canExact) : Array.isArray(v) ? v.some(canExact) : false;

/* ---------- menus ---------- */
const HOT = '1234567890ABCDEFGHIJKLMNOPQRSTUVWXYZ';
class Menu {
  constructor(tabs, t = 0) { this.id = 'menu'; this.tabs = tabs; this.t = t; this.i = 0; }
  html() { const T = this.tabs[this.t]; return `<div class="pane"><div class="tabs">${this.tabs.map((x, i) => `<button class="${i === this.t ? 'on' : ''}" data-a="t${i}">${x[0]}</button>`).join('')}</div>${T[1].map((x, i) => `<button class="it ${i === this.i ? 'on' : ''}" data-a="${i}"><u>${HOT[i] || ' '}</u><b>${esc(x[0])}</b><small>${esc(x[2] || '')}</small></button>`).join('')}</div>`; }
  after() { seen(lcdBody.querySelector('.it.on')); const t = lcdBody.querySelector('.tabs .on'); if (t && t.scrollIntoView) { const b = t.parentNode; if (t.offsetLeft + t.offsetWidth > b.scrollLeft + b.clientWidth || t.offsetLeft < b.scrollLeft) b.scrollLeft = t.offsetLeft - 20; } }
  act(a) { if (a[0] === 't') { this.t = +a.slice(1); this.i = 0; lcdBody.dataset.s = ''; render(); } else this.pick(+a); }
  pick(i) { const x = this.tabs[this.t][1][i]; if (!x) return; if (typeof x[1] === 'function') x[1](); else paste(x[1], this.from); }
  key(a) {
    const n = this.tabs[this.t][1].length, N = this.tabs.length;
    if (a === '@up') this.i = (this.i + n - 1) % n; else if (a === '@down') this.i = (this.i + 1) % n; else if (a === '@pgup') this.i = Math.max(0, this.i - 6); else if (a === '@pgdn') this.i = Math.min(n - 1, this.i + 6);
    else if (a === '@left' || a === '@right') { this.t = (this.t + (a === '@left' ? N - 1 : 1)) % N; this.i = 0; lcdBody.dataset.s = ''; }
    else if (a === '@enter') this.pick(this.i); else if (a === '@clear' || a === '@del') go(this.from || home);
    else if (this.jump && /^[A-Z]$/.test(a)) { const j = this.tabs[0][1].findIndex(x => x[0].replace(/^[^A-Za-z]+/, '').toUpperCase() >= a); if (j >= 0) this.i = j; }
    else { const j = HOT.indexOf(a); if (a.length === 1 && j >= 0 && j < n) this.pick(j); } return true;
  }
}
const from = () => scr.id === 'menu' ? scr.from : scr.id === 'err' ? scr.back : scr;
const menu = (tabs, t) => { const m = new Menu(tabs, t); m.from = from(); go(m); return m; };
const paste = (tok, to) => { const t = to && to.ins && !(to.closed && to.closed()) ? to : home; if (t === home && scr !== home) home.sel = -1; if (scr !== t) go(t); t.ins(tok); render(); };
const f = k => { const d = E.F[k] || null; if (d) return [k, k, d[4]]; if (E.LAZY[k]) return [k, k, E.LAZY[k][3]]; return [k, k, E.CMD[k][3]]; };
const M = {
  math: () => menu([
    ['MATH', [['▸Frac', '▸Frac', 'Show as exact value'], ['▸Dec', '▸Dec', 'Show as decimal'], ['³', '³', 'Cube'], f('³√('), ['ˣ√', 'ˣ√', 'Any root: 3 ˣ√ 8'], f('fMin('), f('fMax('), f('nDeriv('), f('fnInt('), f('Σ('), f('Π('), f('logBASE('), f('solve('), ['Equation solver…', () => openSolver(), 'Solve any equation']]],
    ['NUM', [f('abs('), f('round('), f('iPart('), f('fPart('), f('int('), f('min('), f('max('), f('lcm('), f('gcd('), f('remainder('), f('factor('), f('isPrime('), ['%', '%', 'Percent']]],
    ['CMPLX', [f('conj('), f('real('), f('imag('), f('angle('), f('abs('), ['▸Rect', '▸Rect', 'Show as a+bi'], ['▸Polar', '▸Polar', 'Show as re^θi']]],
    ['PROB', [['rand', 'rand', 'Random from 0 to 1'], ['nPr', 'nPr', 'Permutations'], ['nCr', 'nCr', 'Combinations'], ['!', '!', 'Factorial'], f('randInt('), f('randNorm('), f('randBin(')]],
    ['TRIG', ['sinh(', 'cosh(', 'tanh(', 'sinh⁻¹(', 'cosh⁻¹(', 'tanh⁻¹(', 'sec(', 'csc(', 'cot('].map(f)]]),
  test: () => menu([['TEST', [['=', '='], ['≠', '≠'], ['>', '>'], ['≥', '≥'], ['<', '<'], ['≤', '≤']]], ['LOGIC', [['and', ' and '.trim()], ['or', 'or'], ['xor', 'xor'], f('not(')]]]),
  angle: () => menu([['ANGLE', [['°', '°', 'Degrees'], ['ʳ', 'ʳ', 'Radians'], ['▸DMS', '▸DMS', 'Degrees, minutes, seconds'], f('R▸Pr('), f('R▸Pθ('), f('P▸Rx('), f('P▸Ry(')]]]),
  draw: () => menu([['DRAW', [['ClrDraw', () => { S.draws = []; go(graph); }, 'Erase drawings'], ...['Line(', 'Horizontal(', 'Vertical(', 'Tangent(', 'DrawF(', 'DrawInv(', 'Shade(', 'Circle(', 'Pt('].map(f)]]]),
  distr: () => menu([['DISTR', ['normalpdf(', 'normalcdf(', 'invNorm(', 'invT(', 'tpdf(', 'tcdf(', 'χ²pdf(', 'χ²cdf(', 'Fpdf(', 'Fcdf(', 'binompdf(', 'binomcdf(', 'poissonpdf(', 'poissoncdf(', 'geometpdf(', 'geometcdf('].map(k => [k, k, (E.F[k][3].match(/\((.*)\)/) || [])[1]])]]),
  vars: () => menu([
    ['Y-VARS', [...E.SUBS].map(s => ['Y' + s, 'Y' + s, (S.fns['Y' + s] || {}).e || ''])], ['PARAM', [...E.SUBS].slice(0, 6).flatMap(s => ['X' + s + 'ᴛ', 'Y' + s + 'ᴛ']).map(k => [k, k, (S.fns[k] || {}).e || ''])], ['POLAR', [...E.SUBS].slice(0, 6).map(s => ['r' + s, 'r' + s, (S.fns['r' + s] || {}).e || ''])],
    ['WINDOW', Object.keys(S.win).map(k => [k, k, fmt(S.win[k])])], ['STATS', ['n', 'x̄', 'Sx', 'σx', 'Σx', 'Σx²', 'ȳ', 'Sy', 'σy', 'Σy', 'Σy²', 'Σxy', 'RegEQ', 'a', 'b', 'c', 'd', 'r', 'r²'].map(k => [k, k, k === 'RegEQ' ? 'Regression equation' : S.stat[k] === undefined ? '' : short(S.stat[k])])]]),
  list: () => menu([['NAMES', [...E.SUBS].slice(0, 6).map(s => ['L' + s, 'L' + s, (S.lists['L' + s] || []).length + ' values'])], ['OPS', ['SortA(', 'SortD(', 'dim(', 'seq(', 'cumSum(', 'ΔList(', 'augment('].map(f)], ['MATH', ['min(', 'max(', 'mean(', 'median(', 'sum(', 'prod(', 'stdDev(', 'variance('].map(f)]]),
  stat: () => menu([
    ['EDIT', [['Edit lists…', () => go(listEd), 'Enter data'], f('SortA('), f('SortD('), ['Clear all lists', () => { S.lists = {}; go(listEd); }]]],
    ['CALC', [['1-Var Stats', () => varStats(1), 'Mean, deviation, quartiles'], ['2-Var Stats', () => varStats(2), 'Paired data'], ...Object.entries(REG).map(([k, v]) => [v[0], () => openReg(k), v[1]])]],
    ['TESTS', Object.keys(TESTS).map(k => [k, () => openTest(k), TESTS[k].d])]]),
  matrix: () => menu([['NAMES', [...'ABCDEF'].map(c => [`[${c}]`, `[${c}]`, mdim(`[${c}]`)])], ['MATH', [f('det('), ['ᵀ', 'ᵀ', 'Transpose'], f('dim('), f('identity('), f('augment('), f('ref('), f('rref('), ['⁻¹', '⁻¹', 'Inverse']]], ['EDIT', [...'ABCDEF'].map(c => [`[${c}]`, () => { matEd.k = `[${c}]`; matEd.r = matEd.c = 0; go(matEd); }, mdim(`[${c}]`)])]]),
  apps: () => menu([['APPS', [['Finance', () => openTVM(), 'Loans, savings, interest'], ['Equation solver', () => openSolver(), 'Solve for any letter'], ['Polynomial roots', () => openPoly(), 'Up to degree 6'], ['Systems of equations', () => openSys(), 'Up to 4 unknowns'], ['Unit converter', () => openUnits(), '13 kinds of unit'], ['Periodic table', () => go(ptable), '118 elements'], ['Constants', () => { const F = scr.from, m = new Menu([['CONSTANTS', CONSTANTS.map(c => [c[0], c[2], c[1] + ', ' + c[3]])]]); m.from = F; go(m); }, 'Physics and chemistry'], ['Appearance', () => go(looksForm), 'Case color, dark screen'], ['User manual', () => { go(home); openManual(); }, 'Help and examples']]]]),
  prgm: () => { const n = Object.keys(S.progs).sort(); menu([['RUN', n.map(k => [k, () => runProg(k)])], ['EDIT', n.map(k => [k, () => editProg(k)])], ['NEW', [['New program…', () => editProg(null)]]], ['DELETE', n.map(k => [k, () => confirmBox(`Delete ${k}?`, 'Delete', () => { delete S.progs[k]; go(home); })])]].filter(x => x[1].length)); },
  progCmds: () => menu([['CTL', ['If ', 'Then', 'Else', 'For(', 'While ', 'Repeat ', 'End', 'Pause', 'Lbl ', 'Goto ', 'prgm', 'Return', 'Stop'].map(k => [k, k])], ['I/O', ['Input ', 'Prompt ', 'Disp ', 'ClrHome'].map(k => [k, k])]]),
  zoom: () => menu([['ZOOM', [['Zoom in', () => zoom(.5)], ['Zoom out', () => zoom(2)], ['Standard', () => win(-10, 10, -10, 10), '⁻10 to 10'], ['Square', () => square(), 'Equal scales'], ['Decimal', () => win(-6.6, 6.6, -4.1, 4.1, 1, 1), 'Steps of 0.1'], ['Trig', () => S.mode.ang === 'DEGREE' ? win(-360, 360, -4, 4, 90, 1) : win(-2 * Math.PI, 2 * Math.PI, -4, 4, Math.PI / 2, 1), '⁻2π to 2π'], ['Fit', () => zoomFit(), 'Fit curves vertically'], ['Stat', () => zoomStat(), 'Fit the plotted data'], ['Quadrant 1', () => win(0, 10, 0, 10)], ['Previous', () => { if (S.prev) { const p = S.prev; S.prev = { ...S.win }; Object.assign(S.win, p); } go(graph); }]]]]),
  calc: () => menu([['CALCULATE', [['value', () => graph.calc('value'), 'y at any x'], ['zero', () => graph.calc('Zero'), 'Nearest crossing'], ['minimum', () => graph.calc('Minimum'), 'Nearest low point'], ['maximum', () => graph.calc('Maximum'), 'Nearest high point'], ['intersect', () => graph.calc('Intersection'), 'Where two curves meet'], ['dy/dx', () => graph.calc('dy/dx'), 'Slope at the cursor'], ['∫f(x)dx', () => graph.calc('∫'), 'Area under the curve']]]]),
  splot: () => menu([['STAT PLOTS', [...S.plots.map((p, i) => [`Plot${i + 1}`, () => openPlot(i), (p.on ? 'On' : 'Off') + ', ' + p.type]), ['Plots off', () => { S.plots.forEach(p => p.on = 0); go(home); }]]]]),
  mem: () => menu([['MEMORY', [['Clear history', () => { S.hist = []; go(home); }], ['Clear lists', () => { S.lists = {}; go(home); }], ['Clear matrices', () => { S.mats = {}; go(home); }], ['Clear Y= functions', () => { S.fns = {}; go(home); }], ['Reset calculator…', () => confirmBox('Erase everything, including programs?', 'Reset', () => { S = fresh(); home.L.set(''); looks(); go(home); })]]], ['ABOUT', [['RS Calculator 1.1', () => { }, 'Works fully offline'], ['User manual', () => { go(home); openManual(); }]]]]),
  catalog: () => { const a = [...Object.keys(E.F), ...Object.keys(E.LAZY), ...Object.keys(E.CMD)].map(k => { const d = E.F[k] ? [E.F[k][3], E.F[k][4]] : (E.LAZY[k] || E.CMD[k]).slice(2); return [d[0], k, d[1]]; }).concat([['nPr', 'nPr', 'Permutations'], ['nCr', 'nCr', 'Combinations'], ['rand', 'rand', 'Random from 0 to 1'], ['ClrDraw', 'ClrDraw', 'Erase drawings'], ['ClrHome', 'ClrHome', 'Clear the home screen']]); const key = x => x[0].replace(/^[^A-Za-z]+/, '').toUpperCase(); a.sort((x, y) => key(x) < key(y) ? -1 : 1); menu([['CATALOG', a]]).jump = true; mod = 'L'; render(); },
};
const mdim = k => S.mats[k] ? `${S.mats[k].length}×${S.mats[k][0].length}` : '';
const confirmBox = (q, yes, fn) => { const m = new Menu([['SURE?', [['Cancel', () => go(home)], [yes, fn]]]]); const h = m.html; m.html = function () { return h.call(this).replace('</div><button', `</div><div class="note">${esc(q)}</div><button`); }; m.from = home; go(m); };

/* ---------- forms ---------- */
class Form {
  constructor(o) { this.id = 'form'; this.i = 0; this.res = null; Object.assign(this, o); this.L = null; }
  fs() { return typeof this.f === 'function' ? this.f() : this.f; }
  html() {
    const F = this.fs(); this.i = Math.min(this.i, F.length - 1);
    return `<div class="pane"><div class="ttl">${this.t}</div>${F.map((x, i) => { const on = i === this.i; let b;
      if (x.opts) b = x.opts.map((o, j) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<button class="ch ${x.get() === v ? 'on' : ''}" data-a="o${i}.${j}">${esc(l)}</button>`; }).join('');
      else if (x.acts) b = x.acts.map((o, j) => `<button class="ch ${on && j === (this.aj || 0) ? 'on' : ''}" data-a="b${i}.${j}">${esc(o[0])}</button>`).join('');
      else if (x.btn) b = `<button class="go" data-a="g${i}">${x.l}</button>`; else b = on ? this.line(x).html() : new Line(this.txt(x)).html(false);
      return `<div class="fd ${on ? 'on' : ''}" data-a="f${i}">${x.btn ? '' : `<label>${esc(x.l)}${x.opts || x.acts ? '' : '='}</label>`}${b}</div>`; }).join('')}<div class="res">${this.res ? rows(this.res) : ''}</div>${this.note ? `<div class="note">${this.note}</div>` : ''}</div>`;
  }
  txt(x) { return x.raw ? x.get() || '' : n2s(x.get()); }
  line(x) { if (!this.L) { this.L = new Line(this.txt(x)); this.was = this.L.text; this.fresh = true; } return this.L; }
  after() { if (this.show) { const r = lcdBody.querySelector('.res'); if (r) { const p = r.closest('.pane'); p.scrollTop = r.offsetTop - 40; } this.show = false; } else seen(lcdBody.querySelector('.fd.on')); }
  commit() { const x = this.fs()[this.i], L = this.L; this.L = null; if (!L || !x || L.text === this.was) return true; if (x.raw) { x.set(L.text); this.res = null; return true; } if (!L.text) return true; try { x.set(numv(L.text)); this.res = null; return true; } catch (e) { this.L = L; this.was = null; oops(e, this, L); return false; } }
  leave() { if (this.L && this.L.text !== this.was) { const x = this.fs()[this.i], L = this.L; this.L = null; try { if (x.raw) x.set(L.text); else if (L.text) x.set(numv(L.text)); } catch (e) { /* keep the old value */ } } else this.L = null; }
  move(d) { if (!this.commit()) return; const n = this.fs().length; this.i = Math.max(0, Math.min(n - 1, this.i + d)); this.aj = 0; }
  closed() { const x = this.fs()[this.i]; return !!(x.opts || x.btn || x.acts); }
  ins(t) { const x = this.fs()[this.i]; if (x.opts || x.btn || x.acts) return; const L = this.line(x); if (this.fresh && !POSTOPS.has(t)) L.set(''); this.fresh = false; L.ins(t); }
  press(x) { if (!this.commit()) return; try { x.btn(); } catch (e) { oops(e, this); } if (this.res && scr === this) { this.show = true; } }
  act(a, ev) {
    const [i, j] = a.slice(1).split('.').map(Number), x = this.fs()[i];
    if (a[0] === 'o') { if (!this.commit()) return; this.i = i; const o = x.opts[j]; x.set(Array.isArray(o) ? o[0] : o); } else if (a[0] === 'g') { if (!this.commit()) return; this.i = i; this.press(x); } else if (a[0] === 'b') { if (!this.commit()) return; this.i = i; this.aj = j; this.press({ btn: x.acts[j][1] }); }
    else if (i !== this.i) { if (!this.commit()) return; this.i = i; } else if (!x.opts && !x.btn && !x.acts) { this.line(x).tap(ev); this.fresh = false; }
    if (scr === this) render();
  }
  key(a) {
    const x = this.fs()[this.i];
    if (a === '@up') this.move(-1); else if (a === '@down') this.move(1);
    else if (a === '@enter' || a === '@solve') { if (a === '@solve' && this.solve) { if (this.commit()) this.solve(x); if (this.res) this.show = true; } else if (x.btn) this.press(x); else if (x.acts) this.press({ btn: x.acts[this.aj || 0][1] }); else this.move(1); }
    else if (x.opts && (a === '@left' || a === '@right')) { const v = x.opts.map(o => Array.isArray(o) ? o[0] : o), k = v.indexOf(x.get()); x.set(v[Math.max(0, Math.min(v.length - 1, k + (a === '@left' ? -1 : 1)))]); }
    else if (x.acts && (a === '@left' || a === '@right')) this.aj = Math.max(0, Math.min(x.acts.length - 1, (this.aj || 0) + (a === '@left' ? -1 : 1)));
    else if (!x.opts && !x.btn && !x.acts) { const L = this.line(x); if (a[0] !== '@') return false; this.fresh = false; L.key(a); } else if (a[0] !== '@') return true;
    return true;
  }
}
const rows = r => r.map(([a, b]) => `<div class="rs"><span>${esc(a)}</span><span>${b instanceof Object && b.h ? b.h : esc(typeof b === 'string' ? b : b === undefined || Number.isNaN(b) ? '' : E.show(b, S.mode))}</span></div>`).join('');
/* quick form: defs = [key, label, default, options?]; string defaults make text fields */
const store = (name, defs) => { const s = S.forms[name] = S.forms[name] || {}; defs.forEach(d => { if (s[d[0]] === undefined) s[d[0]] = d[2]; }); return s; };
const field = (s, [k, l, d, opts]) => ({ l, opts, raw: typeof d === 'string', get: () => s[k], set: v => { s[k] = v; } });
const quick = (name, defs, label, run, note) => { const s = store(name, defs), F = new Form({ t: name, note }); F.f = [...defs.map(d => field(s, d)), { l: label, btn: () => { F.res = run(s); } }]; go(F); return F; };

const windowForm = new Form({ t: 'WINDOW', f() { const w = ['Xmin', 'Xmax', 'Xscl', 'Ymin', 'Ymax', 'Yscl'], p = { PARAM: ['Tmin', 'Tmax', 'Tstep'], POLAR: ['θmin', 'θmax', 'θstep'] }[S.mode.graph] || []; return [...p, ...w].map(k => ({ l: k, get: () => S.win[k], set: v => { keepWin(); S.win[k] = v; } })); } });
const tblForm = new Form({ t: 'TABLE SETUP', f: [{ l: 'TblStart', get: () => S.win.TblStart, set: v => S.win.TblStart = v }, { l: 'ΔTbl', get: () => S.win['ΔTbl'], set: v => S.win['ΔTbl'] = v }, { l: 'Input', opts: [[0, 'Auto'], [1, 'Ask']], get: () => S.tblAsk, set: v => S.tblAsk = v }] });
const mo = (l, k, opts) => ({ l, opts, get: () => S.mode[k], set: v => { S.mode[k] = v; cache.clear(); } });
const modeForm = new Form({ t: 'MODE', f: [mo('Numbers', 'notation', ['NORMAL', 'SCI', 'ENG']), mo('Decimals', 'dec', ['FLOAT', ...'0123456789']), mo('Angle', 'ang', ['RADIAN', 'DEGREE']), mo('Graph', 'graph', [['FUNC', 'FUNCTION'], ['PARAM', 'PARAMETRIC'], 'POLAR']), mo('Complex', 'cplx', [['REAL', 'REAL'], 'a+bi', 're^θi']), mo('Answers', 'ans', [['DEC', 'DECIMAL'], ['EXACT', 'EXACT']]), mo('Screen', 'split', ['FULL', ['GT', 'GRAPH-TABLE']])] });
const fo = (l, k) => ({ l, opts: [[1, 'On'], [0, 'Off']], get: () => S.fmt[k], set: v => S.fmt[k] = v });
const formatForm = new Form({ t: 'GRAPH FORMAT', f: [fo('Grid', 'grid'), fo('Axes', 'axes'), fo('Scale numbers', 'labels'), fo('Mark key points', 'poi')] });
const looksForm = new Form({ t: 'APPEARANCE', f: [{ l: 'Case', opts: [['black', 'Black'], ['red', 'Red'], ['blue', 'Blue'], ['mint', 'Mint'], ['white', 'White']], get: () => S.case, set: v => { S.case = v; looks(); } }, { l: 'Screen', opts: [['light', 'Light'], ['dark', 'Dark']], get: () => S.lcd, set: v => { S.lcd = v; looks(); } }, ...((native && native.tick) || navigator.vibrate ? [{ l: 'Key vibration', opts: [[1, 'On'], [0, 'Off']], get: () => S.buzz, set: v => S.buzz = v }] : [])] });
const openPlot = i => { const p = S.plots[i]; go(new Form({ t: `PLOT ${i + 1}`, f: () => [{ l: 'Plot', opts: [[1, 'On'], [0, 'Off']], get: () => p.on, set: v => p.on = v }, { l: 'Type', opts: ['scatter', 'line', 'histogram', 'box'], get: () => p.type, set: v => p.type = v }, { l: 'Xlist', raw: 1, get: () => p.x, set: v => p.x = v }, ...(p.type === 'scatter' || p.type === 'line' ? [{ l: 'Ylist', raw: 1, get: () => p.y, set: v => p.y = v }] : []), { l: 'Color', opts: CNAMES.map((n, j) => [j, n]), get: () => p.c, set: v => p.c = v }, { l: 'Graph it', btn: () => { p.on = 1; zoomStat(); } }] })); };

/* ---------- statistics ---------- */
const REG = { lin: ['LinReg', 'ax+b'], p2: ['QuadReg', 'ax²+bx+c'], p3: ['CubicReg', 'ax³+…'], p4: ['QuartReg', 'ax⁴+…'], ln: ['LnReg', 'a+b ln(x)'], exp: ['ExpReg', 'a×b^x'], pwr: ['PwrReg', 'a×x^b'], log: ['Logistic', 'c/(1+ae^⁻bx)'], sin: ['SinReg', 'a sin(bx+c)+d'] };
const setStat = (o, y) => { const v = y || o, m = y ? ['ȳ', 'Σy', 'Σy²', 'Sy', 'σy'] : ['x̄', 'Σx', 'Σx²', 'Sx', 'σx']; ['mean', 'sum', 'sum2', 'Sx', 'sx'].forEach((k, i) => S.stat[m[i]] = v[k]); S.stat.n = v.n; };
const varStats = two => quick(two === 1 ? '1-VAR STATS' : '2-VAR STATS', two === 1 ? [['x', 'List', 'L₁'], ['f', 'FreqList', '']] : [['x', 'Xlist', 'L₁'], ['y', 'Ylist', 'L₂']], 'Calculate', s => {
  let x = listv(s.x); if (two === 1 && s.f) { const q = listv(s.f); if (q.length !== x.length) throw new E.CalcError('DIM MISMATCH'); x = x.flatMap((v, i) => Array(Math.max(0, Math.round(q[i]))).fill(v)); }
  const o = E.oneVar(x); S.stat = {}; setStat(o); const R = (o, l) => [[l === 'x' ? 'x̄' : 'ȳ', o.mean], ['Σ' + l, o.sum], [`Σ${l}²`, o.sum2], ['S' + l, o.Sx], ['σ' + l, o.sx]];
  if (two === 1) return [...R(o, 'x'), ['n', o.n], ['minX', o.min], ['Q1', o.q1], ['Med', o.med], ['Q3', o.q3], ['maxX', o.max]];
  const y = listv(s.y); if (y.length !== x.length) throw new E.CalcError('DIM MISMATCH'); const p = E.oneVar(y); setStat(p, p); const xy = S.stat['Σxy'] = x.reduce((t, v, i) => t + v * y[i], 0);
  return [...R(o, 'x'), ['n', o.n], ...R(p, 'y'), ['Σxy', xy], ['minX', o.min], ['maxX', o.max], ['minY', p.min], ['maxY', p.max]];
}, 'Enter data in stat, Edit lists.');
const openReg = k => {
  const defs = [['x', 'Xlist', 'L₁'], ['y', 'Ylist', 'L₂'], ['to', 'Store in', 'Y₁', ['None', 'Y₁', 'Y₂', 'Y₃', 'Y₄']]], s = store('REG', defs), F = new Form({ t: REG[k][0] + '  ' + REG[k][1] });
  const run = () => { const r = E.regress(k, listv(s.x), listv(s.y)); S.regeq = r.eqn; S.stat = { ...S.stat, a: undefined, b: undefined, c: undefined, d: undefined, r: r.r, 'r²': r.r2 }; r.c.forEach((v, i) => { if (i < 4) S.stat['abcd'[i]] = v; }); if (s.to !== 'None') S.setFn(s.to, r.eqn); F.res = [['', r.form], ...r.c.map((v, i) => ['abcde'[i], v]), [k[0] === 'p' && k !== 'pwr' ? 'R²' : 'r²', r.r2], ...(r.r === undefined ? [] : [['r', r.r]])]; };
  F.f = [...defs.map(d => field(s, d)), { l: 'Calculate', btn: run }, { l: 'Graph with data', btn: () => { if (s.to === 'None') s.to = 'Y₁'; run(); S.mode.graph = 'FUNC'; Object.assign(S.plots[0], { on: 1, type: 'scatter', x: s.x, y: s.y }); zoomStat(); } }]; go(F);
};
const ALT = [['≠', '≠'], ['<', '<'], ['>', '>']], tail = (up, z, alt) => alt === '≠' ? 2 * up(Math.abs(z)) : alt === '>' ? up(z) : up(-z), pos = (...v) => { if (v.some(x => !(x > 0))) throw new E.CalcError('DOMAIN'); };
const D = E.D, ci = (m, e) => `(${short(m - e, 8)}, ${short(m + e, 8)})`;
const TESTS = {
  'Z-Test': { d: 'One mean, σ known', f: [['m0', 'μ0', 0], ['s', 'σ', 1], ['x', 'x̄', 0], ['n', 'n', 30], ['alt', 'μ vs μ0', '≠', ALT]], run: v => { pos(v.s, v.n); const z = (v.x - v.m0) / (v.s / Math.sqrt(v.n)); return [['z', z], ['p', tail(D.nup, z, v.alt)]]; } },
  'T-Test': { d: 'One mean', f: [['m0', 'μ0', 0], ['x', 'x̄', 0], ['s', 'Sx', 1], ['n', 'n', 30], ['alt', 'μ vs μ0', '≠', ALT]], run: v => { pos(v.s, v.n - 1); const t = (v.x - v.m0) / (v.s / Math.sqrt(v.n)); return [['t', t], ['df', v.n - 1], ['p', tail(q => D.tup(q, v.n - 1), t, v.alt)]]; } },
  '2-SampTTest': { d: 'Two means', f: [['x', 'x̄1', 0], ['s', 'Sx1', 1], ['n', 'n1', 30], ['y', 'x̄2', 0], ['q', 'Sx2', 1], ['m', 'n2', 30], ['alt', 'μ1 vs μ2', '≠', ALT], ['pl', 'Pooled', 0, [[0, 'No'], [1, 'Yes']]]], run: v => { pos(v.s, v.q, v.n - 1, v.m - 1); const a = v.s ** 2 / v.n, b = v.q ** 2 / v.m, sp = ((v.n - 1) * v.s ** 2 + (v.m - 1) * v.q ** 2) / (v.n + v.m - 2), df = v.pl ? v.n + v.m - 2 : (a + b) ** 2 / (a * a / (v.n - 1) + b * b / (v.m - 1)), t = (v.x - v.y) / Math.sqrt(v.pl ? sp * (1 / v.n + 1 / v.m) : a + b); return [['t', t], ['df', df], ['p', tail(q => D.tup(q, df), t, v.alt)]]; } },
  '1-PropZTest': { d: 'One proportion', f: [['p', 'p0', .5], ['x', 'x', 50], ['n', 'n', 100], ['alt', 'p vs p0', '≠', ALT]], run: v => { pos(v.n, v.p, 1 - v.p); const h = v.x / v.n, z = (h - v.p) / Math.sqrt(v.p * (1 - v.p) / v.n); return [['z', z], ['p', tail(D.nup, z, v.alt)], ['p̂'.normalize('NFD').replace(/\u0302/, ' hat'), h]]; } },
  '2-PropZTest': { d: 'Two proportions', f: [['x', 'x1', 50], ['n', 'n1', 100], ['y', 'x2', 50], ['m', 'n2', 100], ['alt', 'p1 vs p2', '≠', ALT]], run: v => { pos(v.n, v.m); const a = v.x / v.n, b = v.y / v.m, h = (v.x + v.y) / (v.n + v.m); pos(h, 1 - h); const z = (a - b) / Math.sqrt(h * (1 - h) * (1 / v.n + 1 / v.m)); return [['z', z], ['p', tail(D.nup, z, v.alt)], ['p1 hat', a], ['p2 hat', b], ['pooled', h]]; } },
  'ZInterval': { d: 'Mean, σ known', f: [['s', 'σ', 1], ['x', 'x̄', 0], ['n', 'n', 30], ['c', 'C-Level', .95]], run: v => { pos(v.s, v.n, v.c, 1 - v.c); const e = D.invN((1 + v.c) / 2) * v.s / Math.sqrt(v.n); return [['interval', ci(v.x, e)], ['margin', e]]; } },
  'TInterval': { d: 'Mean', f: [['x', 'x̄', 0], ['s', 'Sx', 1], ['n', 'n', 30], ['c', 'C-Level', .95]], run: v => { pos(v.s, v.n - 1, v.c, 1 - v.c); const e = D.invT((1 + v.c) / 2, v.n - 1) * v.s / Math.sqrt(v.n); return [['interval', ci(v.x, e)], ['margin', e], ['df', v.n - 1]]; } },
  '1-PropZInt': { d: 'Proportion', f: [['x', 'x', 50], ['n', 'n', 100], ['c', 'C-Level', .95]], run: v => { pos(v.n, v.c, 1 - v.c); const h = v.x / v.n, e = D.invN((1 + v.c) / 2) * Math.sqrt(h * (1 - h) / v.n); return [['interval', ci(h, e)], ['margin', e], ['p hat', h]]; } },
  'χ²GOF-Test': { d: 'Goodness of fit', f: [['o', 'Observed', 'L₁'], ['e', 'Expected', 'L₂']], run: v => { const o = listv(v.o), e = listv(v.e); if (o.length !== e.length) throw new E.CalcError('DIM MISMATCH'); const x = o.reduce((s, a, i) => s + (a - e[i]) ** 2 / e[i], 0); return [['χ²', x], ['df', o.length - 1], ['p', D.xcdf(x, Infinity, o.length - 1)]]; } },
  'χ²-Test': { d: 'Table in a matrix', f: [['m', 'Observed', '[A]']], run: v => { const m = val(v.m); if (!(m instanceof E.Mat)) throw new E.CalcError('DATA TYPE'); const r = m.m.map(q => q.reduce((a, b) => a + b, 0)), c = m.m[0].map((_, j) => m.m.reduce((a, q) => a + q[j], 0)), t = r.reduce((a, b) => a + b, 0); let x = 0; m.m.forEach((q, i) => q.forEach((o, j) => { const e = r[i] * c[j] / t; x += (o - e) ** 2 / e; })); const df = (r.length - 1) * (c.length - 1); pos(df); return [['χ²', x], ['df', df], ['p', D.xcdf(x, Infinity, df)]]; } },
};
const openTest = k => quick(k, TESTS[k].f, 'Calculate', TESTS[k].run);

/* ---------- apps ---------- */
const openTVM = () => {
  const d = [['N', 'N', 360], ['I', 'I%', 6], ['PV', 'PV', 200000], ['PMT', 'PMT', 0], ['FV', 'FV', 0], ['PY', 'P/Y', 12], ['CY', 'C/Y', 12], ['BEG', 'Pay at', 0, [[0, 'END'], [1, 'BEGIN']]]], s = store('TVM', d), F = new Form({ t: 'FINANCE', note: 'Money you receive is positive, money you pay is negative. Pick what to solve for.' });
  const go1 = k => { s[k] = E.nice(E.tvm(k, s)); const paid = s.PMT * s.N; F.res = [[d.find(x => x[0] === k)[1], short(s[k], 10)], ...(s.PMT ? [['Total of payments', short(Math.abs(paid), 10)], ['Total interest', short(Math.abs(s.PV + paid + s.FV), 10)]] : [])]; };
  F.f = [...d.map(x => field(s, x)), { l: 'Solve for', acts: ['N', 'I', 'PV', 'PMT', 'FV'].map(k => [k === 'I' ? 'I%' : k, () => go1(k)]) }]; F.solve = x => { const e = d.find(q => q[1] === x.l); if (e && !e[3] && !/Y$/.test(e[0])) try { go1(e[0]); } catch (z) { oops(z, F); } }; go(F);
};
const letters = s => [...new Set(E.split(s).filter(t => /^[A-Zθ]$/.test(t)))];
const openSolver = () => { const s = store('SOLVER', [['l', 'Left', 'X²'], ['r', 'Right', '2X+3'], ['v', 'X', 'X'], ['g', 'Guess', 1]]), F = new Form({ t: 'EQUATION SOLVER' }); F.f = () => { const v = letters(s.l + s.r); if (v.length && !v.includes(s.v)) s.v = v[0]; return [{ l: 'Left', raw: 1, get: () => s.l, set: x => s.l = x }, { l: 'Right', raw: 1, get: () => s.r, set: x => s.r = x }, ...(v.length > 1 ? [{ l: 'Solve for', opts: v, get: () => s.v, set: x => s.v = x }] : []), ...v.filter(k => k !== s.v).map(k => ({ l: k, get: () => S.vars[k] || 0, set: x => S.vars[k] = x })), { l: 'Guess', get: () => s.g, set: x => s.g = x }, { l: 'Solve', btn: () => { const f = E.compile(`(${s.l || 0})−(${s.r || 0})`), o = S.vars[s.v]; let x; try { x = E.solve(t => { S.vars[s.v] = t; const y = f(S); return typeof y === 'number' ? y : NaN; }, s.g); } finally { S.vars[s.v] = o; } S.vars[s.v] = x; F.res = [[s.v, { h: E.valueH(x, S.mode) }], ...(E.exact(x) ? [['exact', { h: E.valueH(x, S.mode, 1) }]] : [])]; } }]; }; F.note = 'Finds the solution nearest your guess. Change the guess to look for others.'; go(F); };
const openPoly = () => { const s = store('POLY', [['d', '', 2], ...[1, -5, 6, 0, 0, 0, 0].map((v, i) => ['c' + i, '', v])]), F = new Form({ t: 'POLYNOMIAL ROOTS' }); F.f = () => [{ l: 'Degree', opts: [2, 3, 4, 5, 6].map(n => [n, String(n)]), get: () => s.d, set: v => { s.d = v; F.res = null; } }, ...[...Array(s.d + 1)].map((_, i) => ({ l: s.d - i > 1 ? 'x^' + (s.d - i) : s.d - i ? 'x' : 'constant', get: () => s['c' + i], set: v => s['c' + i] = v })), { l: 'Find roots', btn: () => { F.res = E.polyRoots([...Array(s.d + 1)].map((_, i) => s['c' + i])).map((r, i) => ['x' + (i + 1), { h: E.valueH(r, { ...S.mode, cplx: S.mode.cplx === 'REAL' ? 'a+bi' : S.mode.cplx }) + (canExact(r) ? ' = ' + E.valueH(r, { ...S.mode, cplx: 'a+bi' }, 1) : '') }]); } }]; go(F); };
const openSys = () => {
  const s = store('SYS', [['n', '', 2], ['e0', '', '2X+3Y=12'], ['e1', '', 'X−Y=1'], ['e2', '', ''], ['e3', '', '']]), F = new Form({ t: 'SYSTEM OF EQUATIONS', note: 'Type linear equations with any letters. The = sign is alpha then (−).' });
  F.f = () => [{ l: 'Equations', opts: [2, 3, 4].map(n => [n, String(n)]), get: () => s.n, set: v => { s.n = v; F.res = null; } }, ...[...Array(s.n)].map((_, i) => ({ l: String(i + 1), raw: 1, get: () => s['e' + i], set: v => s['e' + i] = v })), { l: 'Solve', btn: () => {
    const eq = [...Array(s.n)].map((_, i) => s['e' + i]).filter(Boolean), vs = letters(eq.join('')).sort(), fs = eq.map(e => { const p = e.split('='); if (p.length !== 2) throw new E.CalcError('SYNTAX'); return E.compile(`(${p[0]})−(${p[1]})`); }), old = { ...S.vars };
    try { const at = x => { vs.forEach((v, i) => S.vars[v] = x[i]); return fs.map(f => { const y = f(S); return typeof y === 'number' ? y : NaN; }); }, z = at(vs.map(() => 0)), cols = vs.map((_, j) => at(vs.map((_, i) => +(i === j))).map((y, i) => y - z[i])), t = vs.map((_, i) => 2.5 + i * 1.7), chk = at(t);
      chk.forEach((y, i) => { const w = z[i] + cols.reduce((a, c, j) => a + c[i] * t[j], 0); if (!(Math.abs(y - w) < 1e-9 * (1 + Math.abs(w)))) throw new E.CalcError('NONLINEAR'); });
      const r = E.elim(new E.Mat(fs.map((_, i) => [...cols.map(c => c[i]), -z[i]])), true), p = r.piv; if (p.includes(vs.length)) F.res = [['', 'No solution']]; else if (p.length < vs.length) F.res = [['', 'Infinitely many solutions']]; else { F.res = vs.map((v, i) => { const x = r.m.m[i][vs.length]; old[v] = x; return [v, { h: E.valueH(x, S.mode) + (E.exact(x) ? ' = ' + E.valueH(x, S.mode, 1) : '') }]; }); }
    } finally { S.vars = old; } } }]; go(F);
};
const openUnits = () => menu([['CONVERT', Object.keys(UNITS).map(g => [g === 'Temp' ? 'Temperature' : g, () => unitForm(g), Object.keys(UNITS[g]).slice(0, 3).join(', ')])]]);
const unitForm = g => { const s = store('UNITS', [['g', '', 'Length'], ['v', '', 1], ['a', '', 'mi'], ['b', '', 'km']]), F = new Form({ t: (g === 'Temp' ? 'Temperature' : g).toUpperCase() }); s.g = g; F.f = () => { const u = Object.keys(UNITS[s.g]); if (!u.includes(s.a)) { s.a = u[0]; s.b = u[1]; } const r = convertUnit(s.g, s.v, s.a, s.b); F.res = [[`${short(s.v, 10)} ${s.a}`, `${short(r, 10)} ${s.b}`]]; return [{ l: 'Value', get: () => s.v, set: v => s.v = v }, { l: 'From', opts: u, get: () => s.a, set: v => s.a = v }, { l: 'To', opts: u, get: () => s.b, set: v => s.b = v }, { l: 'Swap', acts: [['⇄ Swap units', () => { [s.a, s.b] = [s.b, s.a]; }], ['Use result', () => { S.ans = E.nice(convertUnit(s.g, s.v, s.a, s.b)); home.L.set('Ans'); go(home); }]] }]; };
  F.html = function () { return Form.prototype.html.call(this).replace(/<div class="res">.*?<\/div>(?=<\/div>$)/, '').replace(/(<div class="ttl">.*?<\/div>)/, (_, t) => t + rows(F.res)); }; F.press = function (x) { if (this.commit()) x.btn(); }; go(F); };
const ptable = {
  id: 'pt', z: 6,
  html() { const e = ELEMENTS[this.z - 1], k = elementKind(this.z); return `<div class="pane"><div class="pt">${ELEMENTS.map(x => { const [r, c] = elementAt(x.z); return `<button class="${x.z === this.z ? 'on' : ''}" style="grid-area:${r}/${c};--c:${elementKind(x.z)[1]}" data-a="${x.z}" aria-label="${x.name}">${x.sym}</button>`; }).join('')}<div class="det"><b>${e.z} ${e.name}</b><br>Mass ${e.mass}<br>${k[0]}</div></div><div class="note">Press enter to use the atomic mass in a calculation.</div></div>`; },
  act(a) { this.z = +a; render(); },
  key(a) { if (a === '@enter') { paste(ELEMENTS[this.z - 1].mass, home); return true; } if (a === '@left') this.z = Math.max(1, this.z - 1); if (a === '@right') this.z = Math.min(118, this.z + 1); if (a === '@up' || a === '@down') { const [r, c] = elementAt(this.z), d = a === '@up' ? -1 : 1; let b = null; for (let q = r + d; q > 0 && q < 10 && !b; q += d) b = ELEMENTS.find(x => { const p = elementAt(x.z); return p[0] === q && p[1] === c; }); if (b) this.z = b.z; } return true; },
};

/* ---------- list and matrix editors ---------- */
const gridEd = o => Object.assign({
  c: 0, r: 0, L: null, live: false,
  html() { const nc = this.cols().length, nr = this.nrows(); this.c = Math.min(this.c, nc - 1); this.r = Math.min(this.r, nr - 1);
    return `<div class="tw pane free"><table><tr>${this.cols().map((h, i) => `<th class="${this.r < 0 && i === this.c ? 'on' : ''}" data-a="h${i}">${h}</th>`).join('')}</tr>${[...Array(nr)].map((_, r) => `<tr>${[...Array(nc)].map((_, c) => { const v = this.get(c, r); return `<td class="${r === this.r && c === this.c ? 'on' : ''}" data-a="${r}.${c}">${v === undefined ? (r === this.r && c === this.c ? '&nbsp;' : '') : esc(short(v))}</td>`; }).join('')}</tr>`).join('')}</table></div><div class="tf"><span>${this.name()}=</span>${this.L ? this.L.html() : esc(this.r < 0 ? '' : n2s(this.get(this.c, this.r)))}${this.extra ? this.extra() : ''}</div>`; },
  after() { const t = lcdBody.querySelector('td.on'); if (t) { const p = t.closest('.tw'), a = t.getBoundingClientRect(), b = p.getBoundingClientRect(), hh = 26; if (a.top < b.top + hh) p.scrollTop -= b.top + hh - a.top; if (a.bottom > b.bottom) p.scrollTop += a.bottom - b.bottom; if (a.left < b.left) p.scrollLeft -= b.left - a.left; if (a.right > b.right) p.scrollLeft += a.right - b.right; } },
  ins(t) { if (!this.L) this.L = new Line(); this.L.ins(t); },
  commit() { const L = this.L; if (!L) return true; this.L = null; if (!L.text) return true; try { if (this.r < 0) this.setCol(this.c, val(L.text)); else { const v = val(L.text); if (typeof v !== 'number' && !E.isC(v)) throw new E.CalcError('DATA TYPE'); this.set(this.c, this.r, v); } return true; } catch (e) { this.L = L; oops(e, this, L); return false; } },
  act(a) { if (!this.commit()) return; if (a[0] === 'h') { this.c = +a.slice(1); this.r = this.setCol ? -1 : 0; } else if (a[0] === 'x') this.x(a.slice(1)); else [this.r, this.c] = a.split('.').map(Number); render(); },
  key(a) {
    if (this.L && this.L.t.length && (a === '@left' || a === '@right')) { this.L.key(a); return true; } if (this.L && (a === '@del' || a === '@clear')) { this.L.key(a); if (!this.L.t.length) this.L = null; return true; }
    if (a === '@enter') { if (!this.commit()) return true; if (this.r < 0) this.r = 0; else this.next(); return true; }
    const mv = { '@up': [0, -1], '@down': [0, 1], '@left': [-1, 0], '@right': [1, 0], '@pgup': [0, -5], '@pgdn': [0, 5] }[a];
    if (mv) { if (!this.commit()) return true; this.c = Math.max(0, Math.min(this.cols().length - 1, this.c + mv[0])); this.r = Math.max(this.setCol ? -1 : 0, Math.min(this.nrows() - 1, this.r + mv[1])); return true; }
    if (a === '@del') { this.rm(this.c, this.r); return true; } if (a === '@clear') { if (this.r < 0) this.setCol(this.c, []); else return false; return true; }
    if (a === '@ins') { this.insRow && this.insRow(this.c, this.r); return true; } return false;
  },
  leave() { const L = this.L; this.L = null; if (L && L.text && this.r >= 0) try { const v = val(L.text); if (typeof v === 'number') this.set(this.c, this.r, v); } catch (e) { /* discard */ } },
}, o);
const LN = i => 'L' + E.SUBS[i], LL = i => S.lists[LN(i)] = S.lists[LN(i)] || [];
const listEd = gridEd({ id: 'lists', cols: () => [0, 1, 2, 3, 4, 5].map(LN), nrows() { return Math.max(0, ...[0, 1, 2, 3, 4, 5].map(i => LL(i).length)) + 1; }, get: (c, r) => LL(c)[r], name() { return LN(this.c) + (this.r < 0 ? '' : `(${this.r + 1})`); }, set(c, r, v) { const l = LL(c); if (r > l.length) { this.r = r = l.length; } l[r] = v; }, setCol(c, v) { if (!Array.isArray(v)) throw new E.CalcError('DATA TYPE'); S.lists[LN(c)] = [...v]; }, next() { this.r++; }, rm: (c, r) => { if (r >= 0) LL(c).splice(r, 1); }, insRow: (c, r) => { if (r >= 0 && r < LL(c).length) LL(c).splice(r, 0, 0); } });
const matEd = gridEd({ id: 'mat', k: '[A]', m() { return S.mats[this.k] = S.mats[this.k] || [[0, 0], [0, 0]]; }, cols() { return this.m()[0].map((_, i) => i + 1); }, nrows() { return this.m().length; }, get(c, r) { return this.m()[r][c]; }, name() { return `${this.k}(${this.r + 1},${this.c + 1})`; }, set(c, r, v) { this.m()[r][c] = v; }, next() { if (++this.c >= this.cols().length) { this.c = 0; if (++this.r >= this.nrows()) this.r = 0; } }, rm(c, r) { this.m()[r][c] = 0; },
  extra: () => ['+row', '−row', '+col', '−col'].map(x => `<button class="ch" data-a="x${x}">${x}</button>`).join(''), x(a) { const m = this.m(); if (a === '+row' && m.length < 12) m.push(m[0].map(() => 0)); if (a === '−row' && m.length > 1) m.pop(); if (a === '+col' && m[0].length < 12) m.forEach(r => r.push(0)); if (a === '−col' && m[0].length > 1) m.forEach(r => r.pop()); } });

/* ---------- Y= editor ---------- */
const fnKeys = () => S.mode.graph === 'FUNC' ? [...E.SUBS].map(s => 'Y' + s) : S.mode.graph === 'POLAR' ? [...E.SUBS].slice(0, 6).map(s => 'r' + s) : [...E.SUBS].slice(0, 6).flatMap(s => ['X' + s + 'ᴛ', 'Y' + s + 'ᴛ']);
const FN = k => S.fns[k] || (S.fns[k] = { e: '', on: 1, st: 0, c: E.SUBS.indexOf(k[1]) % 8 });
const lead = k => k.endsWith('ᴛ') ? 'X' + k.slice(1) : k;
const icon = (st, c) => `<svg width="26" height="18" viewBox="0 0 26 18">${st === 2 ? `<path d="M1 1h24L1 17z" fill="${c}" opacity=".45"/>` : st === 3 ? `<path d="M25 1v16H1z" fill="${c}" opacity=".45"/>` : ''}<path d="M2 16 24 2" stroke="${c}" stroke-width="${st === 1 ? 5 : 2.5}" ${st === 4 ? 'stroke-dasharray="3 3"' : ''}/></svg>`;
const yed = {
  id: 'yed', i: 0, col: 1, L: null, // col 0 = the equals sign
  html() { const K = fnKeys(); this.i = Math.min(this.i, K.length - 1); return `<div class="pane"><div class="tabs">${S.plots.map((p, i) => `<button class="${p.on ? 'on' : ''}" data-a="p${i}">Plot${i + 1}</button>`).join('')}</div>${K.map((k, i) => { const F = FN(k), h = FN(lead(k)), on = i === this.i; return `<div class="yr ${on ? 'on' : ''}" data-a="l${i}">${k === lead(k) ? `<button class="st" data-a="s${i}" aria-label="Style of ${k}">${icon(h.st, color(h.c))}</button>` : '<span class="st"></span>'}<span class="eq ${h.on && F.e ? 'act' : ''} ${on && !this.col ? 'fo' : ''}" data-a="q${i}">${k}<b>=</b></span>${on ? this.line().html(!!this.col) : new Line(F.e).html(false)}</div>`; }).join('')}</div>`; },
  key0() { return fnKeys()[this.i]; }, line() { return this.L || (this.L = new Line(FN(this.key0()).e)); },
  sync() { if (this.L) FN(this.key0()).e = this.L.text; }, leave() { this.sync(); this.L = null; },
  after() { seen(lcdBody.querySelector('.yr.on')); },
  ins(t) { this.col = 1; this.line().ins(t); this.sync(); },
  act(a, ev) { const i = +a.slice(1), K = fnKeys(); if (a[0] === 'p') S.plots[i].on ^= 1; else if (a[0] === 's') return styleMenu(K[i]); else if (a[0] === 'q') FN(lead(K[i])).on ^= 1; else { if (i !== this.i) { this.sync(); this.L = null; this.i = i; } this.col = 1; this.line().tap(ev); } render(); },
  key(a) { const n = fnKeys().length;
    if (a === '@up' || a === '@down') { this.sync(); this.L = null; this.i = Math.max(0, Math.min(n - 1, this.i + (a === '@up' ? -1 : 1))); return true; }
    if (a === '@enter') { if (!this.col) { FN(lead(this.key0())).on ^= 1; return true; } try { if (this.line().text) E.parse(this.line().text); } catch (e) { const l = this.L; this.sync(); oops(e, this, l); this.L = l; return true; } return this.key('@down'); }
    if (a === '@left' && !this.line().c) { if (!this.col) styleMenu(lead(this.key0())); else this.col = 0; return true; } if (a === '@right' && !this.col) { this.col = 1; return true; }
    const r = this.line().key(a); this.sync(); return r || a === '@clear'; },
};
const styleMenu = k => { const F = FN(lead(k)), set = (p, v) => () => { F[p] = v; go(yed); }; const m = new Menu([[k + ' STYLE', STYLES.map((s, i) => [s, set('st', i)])], ['COLOR', CNAMES.map((s, i) => [s, set('c', i)])]], F.st === 0 ? 1 : 0); m.from = yed; go(m); };

/* ---------- graph ---------- */
const keepWin = () => { S.prev = { ...S.win }; };
const win = (a, b, c, d, xs = 1, ys = 1) => { keepWin(); Object.assign(S.win, { Xmin: a, Xmax: b, Ymin: c, Ymax: d, Xscl: xs, Yscl: ys }); graph.trace = null; graph.area = null; go(graph); };
const niceStep = r => { const p = 10 ** Math.floor(Math.log10(r)), m = r / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; };
const rescale = () => { const w = S.win; w.Xscl = niceStep((w.Xmax - w.Xmin) / 12); w.Yscl = niceStep((w.Ymax - w.Ymin) / 10); };
const zoomAt = (k, cx, cy) => { const w = S.win; w.Xmin = cx + (w.Xmin - cx) * k; w.Xmax = cx + (w.Xmax - cx) * k; w.Ymin = cy + (w.Ymin - cy) * k; w.Ymax = cy + (w.Ymax - cy) * k; rescale(); };
const zoom = k => { keepWin(); const w = S.win, t = graph.trace && graph.point(); zoomAt(k, t ? t[0] : (w.Xmin + w.Xmax) / 2, t && isFinite(t[1]) ? t[1] : (w.Ymin + w.Ymax) / 2); go(graph); };
const square = () => { keepWin(); const w = S.win; if (scr !== graph) go(graph); const { W, H } = graph, u = Math.max((w.Xmax - w.Xmin) / W, (w.Ymax - w.Ymin) / H), cx = (w.Xmin + w.Xmax) / 2, cy = (w.Ymin + w.Ymax) / 2; Object.assign(w, { Xmin: cx - u * W / 2, Xmax: cx + u * W / 2, Ymin: cy - u * H / 2, Ymax: cy + u * H / 2 }); rescale(); go(graph); };
const evalAt = (fn, v, x) => { const o = S.vars[v]; S.vars[v] = x; S.depth = 0; try { const y = fn(S); return typeof y === 'number' ? y : NaN; } catch (e) { return NaN; } finally { S.vars[v] = o; } };
const curves = () => {
  const g = S.mode.graph, w = S.win, C = [];
  if (g === 'FUNC') for (const s of E.SUBS) { const k = 'Y' + s, F = S.fns[k]; if (F && F.e && F.on) { const c = compiled(F.e), y = x => evalAt(c, 'X', x); C.push({ k, F, y, at: x => [x, y(x)] }); } }
  else for (const s of [...E.SUBS].slice(0, 6)) {
    if (g === 'POLAR') { const F = S.fns['r' + s]; if (F && F.e && F.on) { const c = compiled(F.e), u = S.mode.ang === 'DEGREE' ? Math.PI / 180 : 1; C.push({ k: 'r' + s, F, at: t => { const r = evalAt(c, 'θ', t); return [r * Math.cos(t * u), r * Math.sin(t * u), r]; }, lo: w['θmin'], hi: w['θmax'], st: w['θstep'], v: 'θ' }); } }
    else { const F = S.fns['X' + s + 'ᴛ'], G = S.fns['Y' + s + 'ᴛ']; if (F && G && F.e && G.e && F.on) { const a = compiled(F.e), b = compiled(G.e); C.push({ k: 'X' + s + 'ᴛ', F, G, at: t => [evalAt(a, 'T', t), evalAt(b, 'T', t)], lo: w.Tmin, hi: w.Tmax, st: w.Tstep, v: 'T' }); } }
  } return C;
};
const zoomFit = () => { const C = curves(), w = S.win; keepWin(); let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity; C.forEach(q => { for (let i = 0; i <= 300; i++) { const [x, y] = q.at(q.v ? q.lo + (q.hi - q.lo) * i / 300 : w.Xmin + (w.Xmax - w.Xmin) * i / 300); if (isFinite(y) && Math.abs(y) < 1e12) { a = Math.min(a, y); b = Math.max(b, y); } if (isFinite(x)) { c = Math.min(c, x); d = Math.max(d, x); } } }); if (b >= a) { const p = (b - a) * .08 || 1; w.Ymin = a - p; w.Ymax = b + p; if (S.mode.graph !== 'FUNC') { const q = (d - c) * .08 || 1; w.Xmin = c - q; w.Xmax = d + q; } rescale(); } go(graph); };
const plotData = p => { try { const x = listv(p.x); if (p.type === 'histogram' || p.type === 'box') return { x }; const y = listv(p.y); return x.length === y.length ? { x, y } : null; } catch (e) { return null; } };
const bins = (x, w) => { const b = {}; x.forEach(v => { const i = Math.floor((v - w.Xmin) / w.Xscl + 1e-9); b[i] = (b[i] || 0) + 1; }); return b; };
const zoomStat = () => { const w = S.win, P = S.plots.filter(p => p.on).map(p => [p, plotData(p)]).filter(q => q[1] && q[1].x.length); if (!P.length) { S.plots.some(p => p.on) ? oops(new E.CalcError('DIM MISMATCH'), from()) : oops(new E.CalcError('STAT'), from()); return; } keepWin();
  const X = P.flatMap(q => q[1].x), Y = P.flatMap(q => q[1].y || []), a = Math.min(...X), b = Math.max(...X), px = (b - a) * .1 || 1; w.Xmin = a - px; w.Xmax = b + px; const H = P.find(q => q[0].type === 'histogram');
  if (H) { const n = Math.max(1, Math.ceil(Math.log2(X.length) + 1)); w.Xscl = niceStep((b - a) / n || 1); w.Xmin = Math.floor(a / w.Xscl) * w.Xscl; w.Xmax = (Math.floor(b / w.Xscl) + 1) * w.Xscl; const m = Math.max(...Object.values(bins(H[1].x, w))); w.Ymin = -m * .15; w.Ymax = m * 1.15; w.Yscl = niceStep(m / 5) || 1; } else if (Y.length) { const c = Math.min(...Y), d = Math.max(...Y), py = (d - c) * .12 || 1; w.Ymin = c - py; w.Ymax = d + py; rescale(); } else rescale(); graph.trace = null; go(graph); };

const graph = {
  id: 'graph', live: true, canBig: true, trace: null, W: 300, H: 200, msg: '', entry: null, area: null, slope: false, poi: [],
  html() { return `<div class="g"><div class="gc"><canvas aria-label="Graph"></canvas><div class="gt"></div><div class="gb"></div></div>${S.mode.split === 'GT' ? '<div class="gs"></div>' : ''}</div>`; },
  after() { const cv = lcdBody.querySelector('canvas'); if (cv !== this.cv) { this.cv = cv; this.bind(cv); this.poi = []; } this.draw(); },
  closed() { return !this.trace; },
  ins(t) { if (!this.entry) this.entry = new Line(); this.entry.ins(t); },
  cur() { const C = curves(); if (!C.length) return null; let i = C.findIndex(c => this.trace && c.k === this.trace.k); if (i < 0) i = 0; return C[i]; },
  point() { const c = this.cur(); return c && this.trace ? c.at(this.trace.t) : null; },
  step() { const w = S.win; return niceStep((w.Xmax - w.Xmin) / 120); },
  start() { this.msg = ''; this.entry = null; this.area = null; const c = this.cur(); if (!c) { this.trace = null; this.msg = 'Enter a function in y= first'; return false; } if (!this.trace || !curves().some(q => q.k === this.trace.k)) { const w = S.win, s = this.step(); this.trace = { k: c.k, t: c.v ? c.lo : Math.round((w.Xmin + w.Xmax) / 2 / s) * s }; } return true; },
  move(d) { const c = this.cur(); if (!c || !this.trace) return; if (c.v) this.trace.t = Math.max(c.lo, Math.min(c.hi, this.trace.t + d * c.st)); else { const s = this.step(), w = S.win; const t = this.trace.t = +((d > 0 ? Math.floor(this.trace.t / s + 1e-6) + d : Math.ceil(this.trace.t / s - 1e-6) + d) * s).toPrecision(12); const sh = t < w.Xmin ? t - w.Xmin - (w.Xmax - w.Xmin) * .1 : t > w.Xmax ? t - w.Xmax + (w.Xmax - w.Xmin) * .1 : 0; w.Xmin += sh; w.Xmax += sh; } },
  calc(k) {
    if (scr !== graph) { go(graph); } if (S.mode.graph !== 'FUNC' && k !== 'value') { this.msg = 'Available in FUNCTION mode'; return render(); }
    const had = this.trace; if (!this.start()) return render(); this.slope = false;
    if (k === 'value') { this.entry = new Line(); this.msg = ''; } else if (k === 'dy/dx') this.slope = true; else if (k === '∫') { this.area = { step: 0 }; this.msg = 'Lower bound? Move, then enter'; }
    else { this.poi = this.findPoi(); const w = S.win, x = had ? this.trace.t : (w.Xmin + w.Xmax) / 2, p = this.poi.filter(q => q.n === k && q.k.includes(this.trace.k)).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]; if (p) { this.trace.t = p.x; this.msg = p.n; S.vars.X = p.x; S.vars.Y = p.y; } else this.msg = `No ${k.toLowerCase()} in this window`; } render();
  },
  key(a) {
    if (this.entry) { if (a === '@enter') { const L = this.entry; try { const x = numv(L.text); this.entry = null; if (this.trace) { const c = this.cur(); this.trace.t = x; this.msg = ''; if (!c.v) { const w = S.win; if (x < w.Xmin || x > w.Xmax) { const h = (w.Xmax - w.Xmin) / 2; w.Xmin = x - h; w.Xmax = x + h; } } this.areaStep(); } } catch (e) { this.entry = null; oops(e, graph); } } else { this.entry.key(a); if (!this.entry.t.length && (a === '@del' || a === '@clear')) this.entry = null; } return true; }
    const w = S.win, dx = (w.Xmax - w.Xmin) / 12, dy = (w.Ymax - w.Ymin) / 10;
    if (this.trace) { if (a === '@left' || a === '@right') { this.move(a === '@left' ? -1 : 1); if (!this.area || this.area.step > 1) { this.msg = ''; this.area = null; } return true; } if (a === '@home' || a === '@end') { this.move(a === '@home' ? -10 : 10); return true; }
      if (a === '@up' || a === '@down') { const C = curves(), i = C.findIndex(c => c.k === this.trace.k); this.trace.k = C[(i + (a === '@up' ? C.length - 1 : 1)) % C.length].k; this.msg = ''; return true; } if (a === '@enter') { this.areaStep(); return true; } if (a === '@clear') { this.trace = null; this.msg = ''; this.area = null; this.slope = false; return true; } }
    if (a === '@left') { w.Xmin -= dx; w.Xmax -= dx; } else if (a === '@right') { w.Xmin += dx; w.Xmax += dx; } else if (a === '@up') { w.Ymin += dy; w.Ymax += dy; } else if (a === '@down') { w.Ymin -= dy; w.Ymax -= dy; } else if (a === '@clear') { this.msg = ''; if (S.draws.length) S.draws = []; else go(home); } else return a[0] === '@'; return true;
  },
  areaStep() { const A = this.area; if (!A) return; if (A.step === 0) { A.a = this.trace.t; A.step = 1; this.msg = 'Upper bound? Move, then enter'; } else if (A.step === 1) { A.b = this.trace.t; A.k = this.trace.k; A.step = 2; const c = this.cur(); try { const v = E.nice(E.integrate(x => { const y = c.y(x); if (y !== y) throw new E.CalcError('DOMAIN'); return y; }, A.a, A.b)); this.msg = '∫f(x)dx=' + fmt(v); S.ans = v; } catch (e) { this.area = null; this.msg = 'Not defined on that interval'; } } },
  findPoi() {
    const C = curves().filter(c => c.y), w = S.win, N = 400, h = (w.Xmax - w.Xmin) / N, out = [], T = C.map(c => [...Array(N + 1)].map((_, i) => c.y(w.Xmin + i * h))), H = w.Ymax - w.Ymin;
    const push = (n, k, x, y) => { x = E.nice(x); if (Math.abs(x) < h * 1e-6) x = 0; if (Math.abs(y) < 1e-11 * Math.max(1, H)) y = 0; if (x < w.Xmin || x > w.Xmax || out.some(p => p.n === n && p.k.join() === k.join() && Math.abs(p.x - x) < h * .5) || out.length > 160) return; out.push({ n, k, x, y: E.nice(y) }); };
    const roots = (g, v, n, k, yy) => { let flat = 0; for (let i = 0; i <= N; i++) if (v[i] === 0) flat++; if (flat > N / 4) return; for (let i = 0; i < N; i++) { const x = w.Xmin + i * h, a = v[i], b = v[i + 1]; if (a === 0) { if (b !== 0 && v[i - 1] !== 0) push(n, k, x, yy(x)); } else if (a * b < 0) { const r = E.bisect(g, x, x + h, a); if (Math.abs(g(r)) <= Math.min(Math.abs(a), Math.abs(b)) + 1e-12) push(n, k, r, yy(r)); } } if (v[N] === 0) push(n, k, w.Xmax, yy(w.Xmax)); };
    C.forEach((c, j) => { const v = T[j]; roots(c.y, v, 'Zero', [c.k], () => 0);
      const d = x => E.deriv(c.y, x, h * .02); for (let i = 1; i < N; i++) { const a = v[i - 1], b = v[i], e = v[i + 1], mx = b > a && b >= e, mn = b < a && b <= e; if (!(mx || mn) || b === e && v[i + 2] === b) continue; const l = w.Xmin + (i - 1) * h, r = l + (b === e ? 3 : 2) * h; let x, p = d(l), q = d(r); if (p * q < 0) { x = E.bisect(d, l, r, p); } else continue; const y = c.y(x), tol = 1e-9 * Math.max(1, Math.abs(y)); if (y !== y || (mx ? y < Math.max(b, e) - tol : y > Math.min(b, e) + tol) || Math.abs(y - b) > 4 * Math.max(Math.abs(b - a), Math.abs(b - e)) + tol) continue; push(mx ? 'Maximum' : 'Minimum', [c.k], x, y); if (Math.abs(y) < 1e-10) push('Zero', [c.k], x, 0); }
      for (let m = j + 1; m < C.length; m++) { const g = x => { const q = c.y(x) - C[m].y(x); return Math.abs(q) < 1e-13 * Math.abs(c.y(x)) ? 0 : q; }; roots(g, v.map((y, i) => g(w.Xmin + i * h)), 'Intersection', [c.k, C[m].k], x => c.y(x)); } });
    return out;
  },
  draw() {
    const cv = this.cv, box = cv.parentNode, dpr = Math.min(3, devicePixelRatio || 1), W = this.W = box.clientWidth, H = this.H = box.clientHeight; if (!W || !H) return; if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const g = cv.getContext('2d'), w = S.win, css = getComputedStyle(document.documentElement), ink = css.getPropertyValue('--ink').trim(), lcd = css.getPropertyValue('--lcd').trim(), line = css.getPropertyValue('--line').trim(), dim = css.getPropertyValue('--dim').trim(); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = lcd; g.fillRect(0, 0, W, H);
    const top = lcdBody.querySelector('.gt'), bot = lcdBody.querySelector('.gb'); if (!(w.Xmax > w.Xmin && w.Ymax > w.Ymin)) { bot.textContent = 'Window range: max must be above min'; top.textContent = ''; return; }
    const X = x => (x - w.Xmin) / (w.Xmax - w.Xmin) * W, Y = y => Math.max(-1e5, Math.min(1e5, H - (y - w.Ymin) / (w.Ymax - w.Ymin) * H)), iX = p => w.Xmin + p / W * (w.Xmax - w.Xmin), iY = p => w.Ymax - p / H * (w.Ymax - w.Ymin); this.iX = iX; this.iY = iY; this.X = X; this.Y = Y;
    const ticks = (a, b, s) => { const r = []; if (!(s > 0) || (b - a) / s > 80) return r; for (let i = Math.ceil(a / s - 1e-9); i * s <= b + 1e-9 * s; i++) r.push(i * s); return r; }, tx = ticks(w.Xmin, w.Xmax, w.Xscl), ty = ticks(w.Ymin, w.Ymax, w.Yscl);
    const seg = (a, b, c, d) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }; g.lineWidth = 1; g.strokeStyle = line; if (S.fmt.grid) { tx.forEach(x => seg(Math.round(X(x)) + .5, 0, Math.round(X(x)) + .5, H)); ty.forEach(y => seg(0, Math.round(Y(y)) + .5, W, Math.round(Y(y)) + .5)); }
    const C = curves(); g.lineJoin = 'round';
    for (const c of C) if (c.y && (c.F.st === 2 || c.F.st === 3)) { g.fillStyle = color(c.F.c); g.globalAlpha = .28; for (let p = 0; p < W; p++) { const y = c.y(iX(p + .5)); if (y === y) { const q = Y(y); if (c.F.st === 2) g.fillRect(p, 0, 1, Math.max(0, q)); else g.fillRect(p, q, 1, Math.max(0, H - q)); } } g.globalAlpha = 1; }
    if (this.area && this.area.step === 2) { const c = C.find(q => q.k === this.area.k), a = Math.min(this.area.a, this.area.b), b = Math.max(this.area.a, this.area.b); if (c) { g.fillStyle = color(c.F.c); g.globalAlpha = .3; const z = Y(0); for (let p = Math.max(0, X(a)); p < Math.min(W, X(b)); p++) { const q = Y(c.y(iX(p))); if (q === q) g.fillRect(p, Math.min(z, q), 1.02, Math.abs(q - z)); } g.globalAlpha = 1; } }
    if (S.fmt.axes) { g.strokeStyle = ink; g.lineWidth = 1.3; const ax = Math.round(X(0)) + .5, ay = Math.round(Y(0)) + .5; if (ax >= 0 && ax <= W) { seg(ax, 0, ax, H); ty.forEach(y => seg(ax - 2.5, Y(y), ax + 2.5, Y(y))); } if (ay >= 0 && ay <= H) { seg(0, ay, W, ay); tx.forEach(x => seg(X(x), ay - 2.5, X(x), ay + 2.5)); }
      if (S.fmt.labels) { g.font = '10px Lcd,monospace'; g.fillStyle = dim; const lab = v => { const p = v / Math.PI * 2; if (S.mode.ang === 'RADIAN' && Math.abs(w.Xscl / Math.PI * 2 - Math.round(w.Xscl / Math.PI * 2)) < 1e-9 && v) { const n = Math.round(p); return n % 2 ? `${n === 1 ? '' : n === -1 ? '⁻' : n < 0 ? '⁻' + -n : n}π/2` : `${n === 2 ? '' : n === -2 ? '⁻' : n < 0 ? '⁻' + -n / 2 : n / 2}π`; } return E.fmt(+v.toPrecision(6)); }; const ly = Math.max(2, Math.min(H - 14, ay + 4)), lx = Math.max(3, Math.min(W - 34, ax + 5)); g.textBaseline = 'top'; g.textAlign = 'center'; const every = (t, s, px, min) => { const k = [1, 2, 5, 10, 20, 50].find(k => k * s * px >= min) || 100; return t.filter(v => { const n = Math.round(v / s); return n && n % k === 0; }); }, ux = W / (w.Xmax - w.Xmin), uy = H / (w.Ymax - w.Ymin); let last = -99; every(tx, w.Xscl, ux, 26).forEach(x => { const t = lab(x), q = X(x), m = g.measureText(t).width; if (q - m / 2 > last + 8 && q + m / 2 < W && q - m / 2 > 0) { g.fillText(t, q, ly); last = q + m / 2; } }); g.textAlign = 'left'; g.textBaseline = 'middle'; last = H + 99; every(ty, w.Yscl, uy, 18).forEach(y => { const q = Y(y); if (Math.abs(y) > 1e-12 && last - q > 17 && q > 8 && q < H - 8) { g.fillText(E.fmt(+y.toPrecision(6)), lx, q); last = q; } }); } }
    for (const c of C) { g.strokeStyle = color(c.F.c); g.lineWidth = c.F.st === 1 ? 4 : 2; g.setLineDash(c.F.st === 4 ? [2, 4] : []); g.beginPath(); c.v ? this.param(g, c, X, Y) : this.func(g, c.y, W, H, iX, Y); g.stroke(); g.setLineDash([]); }
    S.plots.forEach(p => p.on && this.plot(g, p, X, Y, W, H)); S.draws.forEach(d => this.shape(g, d, X, Y, W, H, iX, ink));
    if (S.fmt.poi && !this.drag) for (const p of this.poi) { g.beginPath(); g.arc(X(p.x), Y(p.y), 3.2, 0, 7); g.fillStyle = lcd; g.fill(); g.strokeStyle = dim; g.lineWidth = 1.4; g.stroke(); }
    const c = this.cur(), t = this.trace; let head = '', foot = '';
    if (t && c) { t.k = c.k; const [x, y, r] = c.at(t.t); if (isFinite(y)) { const px = X(x), py = Y(y); if (this.slope) { const m = E.deriv(c.y, x); g.strokeStyle = ink; g.lineWidth = 1.2; g.setLineDash([5, 4]); seg(0, Y(y + m * (w.Xmin - x)), W, Y(y + m * (w.Xmax - x))); g.setLineDash([]); } g.strokeStyle = ink; g.lineWidth = 1.6; seg(px - 9, py, px + 9, py); seg(px, py - 9, px, py + 9); g.beginPath(); g.arc(px, py, 4, 0, 7); g.fillStyle = color(c.F.c); g.fill(); g.strokeStyle = lcd; g.stroke(); }
      head = `<span style="color:${color(c.F.c)}">${esc(c.k)}=${esc(c.F.e)}${c.G ? ', ' + esc('Y' + c.k.slice(1)) + '=' + esc(c.G.e) : ''}</span>`; const dg = W < 260 ? 5 : 8, xy = `X=${short(x, dg)}  Y=${short(y, dg)}`; let sl = ''; if (this.slope && c.y) { const m = E.deriv(c.y, t.t); sl = `dy/dx=${short(Math.abs(m) < 1e-11 ? 0 : m, 8)}  `; }
      foot = (this.msg ? esc(this.msg) + '  ' : '') + (c.v ? `${c.v}=${short(t.t, 6)}  ${c.v === 'θ' ? `R=${short(r, 6)}  ` : ''}` : '') + sl + xy; }
    else foot = esc(this.msg) || (C.length || S.plots.some(p => p.on) || S.draws.length ? '' : 'Nothing to graph yet. Press y= to enter a function.');
    if (this.entry) foot = (c && c.v || 'X') + '=' + this.entry.html(); top.innerHTML = head; bot.innerHTML = foot; if (S.mode.split === 'GT') this.side(c);
    clearTimeout(this.pt); if (S.fmt.poi && S.mode.graph === 'FUNC') { const key = JSON.stringify([w.Xmin, w.Xmax, w.Ymin, w.Ymax, S.mode.ang, C.map(q => q.k + q.F.e), S.vars]); if (key !== this.pk) { this.poi = this.pk && this.drag ? this.poi : []; this.pt = setTimeout(() => { if (scr !== graph || this.drag) return; this.poi = this.findPoi(); this.pk = key; this.draw(); }, 140); } } else this.poi = [];
  },
  side(c) { const el = lcdBody.querySelector('.gs'); if (!el) return; const K = curves().slice(0, 2), on = this.trace && !(c && c.v), d = on ? this.step() : S.win['ΔTbl'], x0 = on ? this.trace.t : S.win.TblStart, n = Math.ceil(el.clientHeight / 17) + 1, v = c && c.v; if (!K.length) { el.innerHTML = ''; return; } const show = K.length > 1 && el.clientWidth < 190 ? [c || K[0]] : K;
    el.innerHTML = `<table><tr><th>${v || 'X'}</th>${show.map(k => `<th>${esc(k.k)}</th>`).join('')}</tr>${[...Array(n)].map((_, i) => { const x = v ? (this.trace ? this.trace.t : c.lo) + i * c.st : +(x0 + i * d).toPrecision(12); return `<tr><td class="${!i && this.trace ? 'on' : ''}">${short(x, 5)}</td>${show.map(k => `<td>${short(k.v ? k.at(x)[1] : k.y(x), 5)}</td>`).join('')}</tr>`; }).join('')}</table>`; },
  func(g, f, W, H, iX, Y) {
    let pen = false, pp = 0, py = NaN; const N = Math.ceil(W * 1.5);
    const edge = (a, b, fa) => { const ok = fa === fa; for (let i = 0; i < 22; i++) { const m = (a + b) / 2, v = f(m); if ((v === v) === ok) a = m; else b = m; } return ok ? a : b; };
    for (let i = 0; i <= N; i++) { const p = i / N * W, x = iX(p), y = f(x), q = iX(pp);
      if (y !== y) { if (pen) { const e = edge(q, x, py), v = f(e); if (v === v) g.lineTo((e - iX(0)) / (iX(W) - iX(0)) * W, Y(v)); } pen = false; }
      else if (!pen) { if (i) { const e = edge(q, x, NaN), v = f(e); if (v === v) { g.moveTo((e - iX(0)) / (iX(W) - iX(0)) * W, Y(v)); g.lineTo(p, Y(y)); } else g.moveTo(p, Y(y)); } else g.moveTo(p, Y(y)); pen = true; }
      else { let brk = false; if (Math.abs(Y(y) - Y(py)) > 6) { let a = q, b = x, fa = py, fb = y; const j0 = Math.abs(y - py); for (let k = 0; k < 24; k++) { const m = (a + b) / 2, v = f(m); if (v !== v) { brk = true; break; } if (Math.abs(v - fa) > Math.abs(fb - v)) { b = m; fb = v; } else { a = m; fa = v; } } if (!brk) brk = Math.abs(fb - fa) > j0 * .4; if (brk && Math.abs(fb) + Math.abs(fa) > 8 * (Math.abs(y) + Math.abs(py))) { g.lineTo(pp + (p - pp) / 2, Y(py) < H / 2 ? -9 : H + 9); if ((y > 0) !== (py > 0)) g.moveTo(pp + (p - pp) / 2, Y(py) < H / 2 ? H + 9 : -9); } } brk && Math.abs(Y(y) - Y(py)) < 2 * H ? g.moveTo(p, Y(y)) : g.lineTo(p, Y(y)); }
      pp = p; py = y; }
  },
  param(g, c, X, Y) { if (!(c.st > 0)) return; const n = Math.min(5000, Math.max(300, Math.ceil((c.hi - c.lo) / c.st))); let pen = false; for (let i = 0; i <= n; i++) { const [x, y] = c.at(c.lo + (c.hi - c.lo) * i / n); if (x === x && y === y && isFinite(x)) { const a = Math.max(-1e5, Math.min(1e5, X(x))), b = Y(y); pen ? g.lineTo(a, b) : g.moveTo(a, b); pen = true; } else pen = false; } },
  plot(g, p, X, Y, W, H) { const d = plotData(p); if (!d) return; const c = color(p.c); g.strokeStyle = g.fillStyle = c; g.lineWidth = 2;
    if (p.type === 'histogram') { const w = S.win, b = bins(d.x, w); for (const i in b) { const l = X(w.Xmin + i * w.Xscl), r = X(w.Xmin + (+i + 1) * w.Xscl); g.globalAlpha = .3; g.fillRect(l, Y(b[i]), r - l, Y(0) - Y(b[i])); g.globalAlpha = 1; g.strokeRect(l, Y(b[i]), r - l, Y(0) - Y(b[i])); } }
    else if (p.type === 'box') { const o = E.oneVar(d.x), k = S.plots.filter(q => q.on && q.type === 'box').indexOf(p), y = H * (.25 + .25 * k), h = Math.min(18, H * .08); const L = (a, b, c, e) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, e); g.stroke(); }; L(X(o.min), y, X(o.q1), y); L(X(o.q3), y, X(o.max), y);[o.min, o.max].forEach(v => L(X(v), y - h / 2, X(v), y + h / 2)); g.globalAlpha = .25; g.fillRect(X(o.q1), y - h, X(o.q3) - X(o.q1), 2 * h); g.globalAlpha = 1; g.strokeRect(X(o.q1), y - h, X(o.q3) - X(o.q1), 2 * h); L(X(o.med), y - h, X(o.med), y + h); }
    else { if (p.type === 'line') { g.beginPath(); d.x.forEach((x, i) => i ? g.lineTo(X(x), Y(d.y[i])) : g.moveTo(X(x), Y(d.y[i]))); g.stroke(); } d.x.forEach((x, i) => { g.beginPath(); g.arc(X(x), Y(d.y[i]), 4, 0, 7); g.fill(); }); } },
  shape(g, d, X, Y, W, H, iX, ink) { g.strokeStyle = g.fillStyle = ink; g.lineWidth = 1.6; const v = d.v || [], L = (a, b, c, e) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, e); g.stroke(); }, w = S.win, F = e => { const c = compiled(e); return x => evalAt(c, 'X', x); };
    if (d.k === 'line') L(X(v[0]), Y(v[1]), X(v[2]), Y(v[3])); else if (d.k === 'h') L(0, Y(v[0]), W, Y(v[0])); else if (d.k === 'v') L(X(v[0]), 0, X(v[0]), H); else if (d.k === 'pt') { g.beginPath(); g.arc(X(v[0]), Y(v[1]), 3.5, 0, 7); g.fill(); }
    else if (d.k === 'circle') { g.beginPath(); g.ellipse(X(v[0]), Y(v[1]), Math.abs(X(v[2]) - X(0)), Math.abs(Y(v[2]) - Y(0)), 0, 0, 7); g.stroke(); } else if (d.k === 'tan') { const f = F(d.e), y = f(v[0]), m = E.deriv(f, v[0]); if (m === m) L(0, Y(y + m * (w.Xmin - v[0])), W, Y(y + m * (w.Xmax - v[0]))); }
    else if (d.k === 'f') { g.beginPath(); this.func(g, F(d.e), W, H, iX, Y); g.stroke(); } else if (d.k === 'inv') { const f = F(d.e); g.beginPath(); let p = false; for (let i = 0; i <= 600; i++) { const t = w.Ymin + (w.Ymax - w.Ymin) * i / 600, x = f(t); if (x === x) { p ? g.lineTo(X(x), Y(t)) : g.moveTo(X(x), Y(t)); p = true; } else p = false; } g.stroke(); }
    else if (d.k === 'shade') { const a = F(d.e), b = F(d.e2), l = v[0] === undefined ? w.Xmin : v[0], r = v[1] === undefined ? w.Xmax : v[1]; g.fillStyle = color(4); g.globalAlpha = .3; for (let p = 0; p < W; p++) { const x = iX(p); if (x < l || x > r) continue; const y1 = a(x), y2 = b(x); if (y2 > y1) g.fillRect(p, Y(y2), 1, Y(y1) - Y(y2)); } g.globalAlpha = 1; } },
  bind(cv) {
    const P = new Map(); let base, moved, start, raf = 0; const paint = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (scr === graph) this.draw(); }); }, loc = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, mark = () => { base = { ...S.win, p: [...P.values()].map(q => [...q]) }; };
    cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); P.set(e.pointerId, loc(e)); if (P.size === 1) { moved = false; start = loc(e); const t = this.trace && this.point(); this.grab = t && Math.hypot(this.X(t[0]) - start[0], this.Y(t[1]) - start[1]) < 30; } else { moved = true; this.grab = false; } mark(); };
    cv.onpointermove = e => { if (!P.has(e.pointerId)) return; const q = loc(e); P.set(e.pointerId, q); if (!moved && Math.hypot(q[0] - start[0], q[1] - start[1]) < 8) return; if (!moved) { moved = true; keepWin(); } const w = S.win, ux = (base.Xmax - base.Xmin) / this.W, uy = (base.Ymax - base.Ymin) / this.H, n = [...P.values()];
      if (this.grab) { const c = this.cur(); if (c && !c.v) { const s = this.step(); this.trace.t = +(Math.round(this.iX(q[0]) / s) * s).toPrecision(12); this.msg = this.area && this.area.step < 2 ? this.msg : ''; if (this.area && this.area.step === 2) this.area = null; const h = this.poi.find(p => p.k.includes(c.k) && Math.abs(this.X(p.x) - q[0]) < 7); if (h) { this.trace.t = h.x; if (!this.area) this.msg = h.n; } } return paint(); }
      this.drag = true; if (n.length === 1) { const dx = (q[0] - base.p[0][0]) * ux, dy = (q[1] - base.p[0][1]) * uy; Object.assign(w, { Xmin: base.Xmin - dx, Xmax: base.Xmax - dx, Ymin: base.Ymin + dy, Ymax: base.Ymax + dy }); }
      else { const [a, b] = base.p, [c, d] = n, k = Math.max(.02, Math.min(50, Math.hypot(a[0] - b[0], a[1] - b[1]) / Math.max(10, Math.hypot(c[0] - d[0], c[1] - d[1])))), mx = base.Xmin + (a[0] + b[0]) / 2 * ux, my = base.Ymax - (a[1] + b[1]) / 2 * uy, nx = (c[0] + d[0]) / 2, ny = (c[1] + d[1]) / 2; if ((base.Xmax - base.Xmin) * k > 1e-9 && (base.Xmax - base.Xmin) * k < 1e12) { w.Xmin = mx - nx * ux * k; w.Xmax = w.Xmin + this.W * ux * k; w.Ymax = my + ny * uy * k; w.Ymin = w.Ymax - this.H * uy * k; rescale(); } } paint(); };
    const up = e => { if (!P.has(e.pointerId)) return; P.delete(e.pointerId); mark(); if (P.size) return; this.drag = false; if (!moved && e.type === 'pointerup') this.tapAt(start); else { this.pk = null; } render(); }; cv.onpointerup = up; cv.onpointercancel = up;
    cv.onwheel = e => { e.preventDefault(); const q = loc(e); zoomAt(Math.exp(Math.sign(e.deltaY) * .12), this.iX(q[0]), this.iY(q[1])); this.pk = null; paint(); save(); };
  },
  tapAt([px, py]) { const C = curves(); if (!C.length) return; this.entry = null; const pend = this.area && this.area.step < 2; if (!pend) this.area = null;
    const near = this.poi.map(p => [p, Math.hypot(this.X(p.x) - px, this.Y(p.y) - py)]).filter(q => q[1] < 24).sort((a, b) => a[1] - b[1])[0]; if (near && !pend) { const p = near[0]; this.trace = { k: p.k[0], t: p.x }; this.msg = p.n; return; }
    let b = null; for (const c of C) { if (c.v) for (let i = 0; i <= 400; i++) { const t = c.lo + (c.hi - c.lo) * i / 400, q = c.at(t), d = Math.hypot(this.X(q[0]) - px, this.Y(q[1]) - py); if (!b || d < b.d) b = { d, k: c.k, t: c.lo + Math.round((t - c.lo) / c.st) * c.st }; } else { const s = this.step(), x = Math.round(this.iX(px) / s) * s, d = Math.abs(this.Y(c.y(x)) - py); if (d === d && (!b || d < b.d)) b = { d, k: c.k, t: +x.toPrecision(12) }; } } if (b) { this.trace = { k: b.k, t: b.t }; if (!pend) this.msg = ''; } },
};

/* ---------- table ---------- */
const table = {
  id: 'table', c: 0, r: 0, L: null, canBig: true,
  n() { return Math.max(3, Math.floor((lcdBody.clientHeight - 28) / 26) - 1); },
  html() {
    const C = curves(), v = C[0] && C[0].v || { PARAM: 'T', POLAR: 'θ' }[S.mode.graph] || 'X', cols = [[v, x => x], ...C.flatMap(c => c.G ? [[c.k, x => c.at(x)[0]], ['Y' + c.k.slice(1), x => c.at(x)[1]]] : [[c.k, x => c.y ? c.y(x) : c.at(x)[2]]])]; this.nc = cols.length; this.c = Math.min(this.c, cols.length - 1);
    const n = this.n(), xs = S.tblAsk ? [...Array(Math.max(n, S.asks.length + 1))].map((_, i) => S.asks[i]) : [...Array(n)].map((_, i) => +(S.win.TblStart + i * S.win['ΔTbl']).toPrecision(13)); this.nr = xs.length; this.r = Math.min(this.r, xs.length - 1); let full = '';
    const cell = (x, r, c) => { if (x === undefined) return ''; const y = cols[c][1](x); if (r === this.r && c === this.c) full = y === y ? fmt(Math.abs(y) < 1e-13 ? 0 : y) : 'ERROR'; return short(y); };
    const body = xs.map((x, r) => `<tr>${cols.map((_, c) => `<td class="${r === this.r && c === this.c ? 'on' : ''}" data-a="${r}.${c}" ${c ? `style="color:${r === this.r && c === this.c ? '#fff' : ''}"` : ''}>${cell(x, r, c) || '&nbsp;'}</td>`).join('')}</tr>`).join('');
    return `<div class="tw ${S.tblAsk ? 'free' : ''}"><table><tr>${cols.map(c => `<th>${esc(c[0])}</th>`).join('')}</tr>${body}</table></div><div class="tf">${cols.length < 2 ? 'Enter a function in y= first' : `<span>${esc(cols[this.c][0])}=</span>${this.L ? this.L.html() : full}`}<button class="ch" data-a="set">Setup</button></div>`;
  },
  after() { const w = lcdBody.querySelector('.tw'), t = w.querySelector('td.on'); if (t) { const a = t.getBoundingClientRect(), b = w.getBoundingClientRect(); if (a.right > b.right) w.scrollLeft += a.right - b.right; if (a.left < b.left) w.scrollLeft -= b.left - a.left; if (a.bottom > b.bottom) w.scrollTop += a.bottom - b.bottom; if (a.top < b.top + 26) w.scrollTop -= b.top + 26 - a.top; }
    if (S.tblAsk) return; w.onpointerdown = e => { this.dy = e.clientY; }; w.onpointermove = e => { if (this.dy === undefined || !(e.buttons || e.pointerType === 'touch')) return; const k = Math.trunc((this.dy - e.clientY) / 26); if (k) { this.dy -= k * 26; S.win.TblStart = +(S.win.TblStart + k * S.win['ΔTbl']).toPrecision(13); this.dragged = true; const top = lcdBody.querySelector('table'); const d = document.createElement('div'); d.innerHTML = this.html(); top.innerHTML = d.querySelector('table').innerHTML; } }; w.onpointerup = w.onpointercancel = () => { this.dy = undefined; }; w.onwheel = e => { e.preventDefault(); S.win.TblStart = +(S.win.TblStart + Math.sign(e.deltaY) * S.win['ΔTbl']).toPrecision(13); render(); }; },
  act(a) { if (this.dragged) { this.dragged = false; return render(); } if (a === 'set') return go(tblForm); this.L = null; [this.r, this.c] = a.split('.').map(Number); render(); },
  closed() { return false; }, ins(t) { if (!this.L) { this.L = new Line(); this.c = 0; } this.L.ins(t); },
  key(a) {
    if (this.L) { if (a === '@enter') { const L = this.L; this.L = null; if (L.text) try { const x = numv(L.text); if (S.tblAsk) { S.asks[Math.min(this.r, S.asks.length)] = x; this.r++; } else { S.win.TblStart = x; this.r = 0; } } catch (e) { oops(e, table); } } else { this.L.key(a); if (!this.L.t.length) this.L = null; } return true; }
    const d = S.win['ΔTbl'], sh = k => { S.win.TblStart = +(S.win.TblStart + k * d).toPrecision(13); };
    if (a === '@left') this.c = Math.max(0, this.c - 1); else if (a === '@right') this.c = Math.min(this.nc - 1, this.c + 1); else if (a === '@down') { if (this.r < this.nr - 1) this.r++; else if (!S.tblAsk) sh(1); } else if (a === '@up') { if (this.r) this.r--; else if (!S.tblAsk) sh(-1); } else if (a === '@pgdn' && !S.tblAsk) sh(this.nr); else if (a === '@pgup' && !S.tblAsk) sh(-this.nr); else if (a === '@del' && S.tblAsk) S.asks.splice(this.r, 1); else if (a === '@clear') { if (S.tblAsk && S.asks.length) S.asks = []; else return false; } else return a === '@enter'; return true;
  },
};

/* ---------- programs ---------- */
const editProg = name => {
  let nm = name; const ed = { id: 'prog', html() { return `<div class="ed"><div><b>${nm ? 'PROGRAM: ' + esc(nm) : 'NEW PROGRAM'}</b><button class="ch" data-a="cmd">Commands</button><button class="go" data-a="run">Run</button></div><textarea spellcheck="false" autocapitalize="characters" autocomplete="off" aria-label="Program text" placeholder="One command per line, for example:&#10;Input X&#10;Disp X²"></textarea></div>`; },
    after() { const t = this.ta = lcdBody.querySelector('textarea'); t.value = this.v !== undefined ? this.v : nm ? S.progs[nm] : ''; t.selectionStart = t.selectionEnd = this.p === undefined ? t.value.length : this.p; t.oninput = () => this.keep(); },
    keep() { const t = this.ta; if (!t) return; this.v = t.value; this.p = t.selectionStart; if (this.v.trim() || nm) { if (!nm) { let i = 1; while (S.progs['PROG' + i] !== undefined) i++; nm = 'PROG' + i; lcdBody.querySelector('.ed b').textContent = 'PROGRAM: ' + nm; } S.progs[nm] = this.v; save(); } }, leave() { if (this.ta && this.ta.isConnected) this.keep(); },
    ins(t) { const a = this.ta, s = a.selectionStart; a.setRangeText(t, s, a.selectionEnd, 'end'); this.keep(); }, act(a) { this.keep(); if (a === 'run' && nm) runProg(nm); if (a === 'cmd') M.progCmds(); },
    key(a) { const t = this.ta, s = t.selectionStart; if (a === '@enter') this.ins('\n'); else if (a === '@del') { const u = E.split(t.value.slice(0, s)).pop() || ''; t.setRangeText('', s - u.length, s, 'end'); this.keep(); } else if (a === '@left') t.selectionStart = t.selectionEnd = Math.max(0, s - 1); else if (a === '@right') t.selectionStart = t.selectionEnd = s + 1; else if (a === '@up' || a === '@down') { const v = t.value, b = v.lastIndexOf('\n', s - 1) + 1, c = s - b; if (a === '@up') { if (b) { const q = v.lastIndexOf('\n', b - 2) + 1; t.selectionStart = t.selectionEnd = Math.min(q + c, b - 1); } } else { const n = v.indexOf('\n', s); if (n >= 0) { const q = v.indexOf('\n', n + 1); t.selectionStart = t.selectionEnd = Math.min(n + 1 + c, q < 0 ? v.length : q); } } } this.p = t.selectionStart; return a[0] === '@'; } }; ed.live = true; go(ed);
};
const runProg = name => {
  const r = { id: 'run', out: [], L: null, done: false, stop: false, html() { return `<div class="pane out">${this.out.map(o => `<div class="${o.r ? 'rt2' : ''}">${o.h}</div>`).join('')}${this.L ? `<div>${esc(this.q)}${this.L.html()}</div>` : ''}${this.wait === 'pause' ? '<div class="tip">Paused. Press enter.</div>' : ''}${this.done ? '<div class="tip">Done. Enter runs it again.</div>' : ''}</div>`; }, after() { const p = lcdBody.querySelector('.pane'); p.scrollTop = p.scrollHeight; },
    ins(t) { if (this.L) this.L.ins(t); }, closed() { return !this.L; }, act() { }, leave() { this.stop = true; if (this.ok) this.ok(''); },
    key(a) { if (a === '@enter') { if (this.done) runProg(name); else if (this.ok) { const f = this.ok, t = this.L ? this.L.text : ''; if (this.L && !t) return true; if (this.L) this.out.push({ h: esc(this.q + t) }); this.L = null; this.wait = this.ok = null; f(t); } return true; } if (this.L && this.L.key(a)) return true; if (a === '@clear') { go(home); return true; } return a[0] === '@'; } };
  const upd = () => { if (scr === r) render(); }, io = { disp: v => { r.out.push({ h: E.valueH(v, S.mode), r: typeof v !== 'string' }); if (r.out.length > 400) r.out.shift(); clearTimeout(r.t); r.t = setTimeout(upd, 16); }, input: q => new Promise(ok => { r.q = q; r.L = new Line(); r.ok = ok; upd(); }), pause: () => new Promise(ok => { r.wait = 'pause'; r.ok = ok; upd(); }), clear: () => { r.out = []; }, stopped: () => r.stop };
  go(r); S.src = ''; runProgram(S.progs[name], S, io).then(() => { r.done = true; upd(); }, e => { if (scr === r) oops(e, home); });
};

/* ---------- keypad ---------- */
const K = [ // id, label, normal, second label, second action, alpha label/token, class
  ['y=', 'y=', '@y=', 'stat plot', '@splot', '', 'f'], ['window', 'window', '@window', 'tblset', '@tblset', '', 'f'], ['zoom', 'zoom', '@zoom', 'format', '@format', '', 'f'], ['trace', 'trace', '@trace', 'calc', '@calc', '', 'f'], ['graph', 'graph', '@graph', 'table', '@table', '', 'f'],
  ['2nd', '2nd', '@2nd', '', '', '', 'two'], ['mode', 'mode', '@mode', 'quit', '@quit', ''], ['del', 'del', '@del', 'ins', '@ins', ''],
  ['alpha', 'alpha', '@alpha', 'A-lock', '@alock', '', 'alf'], ['x', 'X,T,θ', '@x', 'copy', '@copy', ''], ['stat', 'stat', '@stat', 'list', '@list', ''],
  ['math', 'math', '@math', 'test', '@test', 'A'], ['apps', 'apps', '@apps', 'angle', '@angle', 'B'], ['prgm', 'prgm', '@prgm', 'draw', '@draw', 'C'], ['vars', 'vars', '@vars', 'distr', '@distr', ''], ['clear', 'clear', '@clear', '', '', ''],
  ['inv', 'x⁻¹', '⁻¹', 'matrix', '@matrix', 'D'], ['sin', 'sin', 'sin(', 'sin⁻¹', 'sin⁻¹(', 'E'], ['cos', 'cos', 'cos(', 'cos⁻¹', 'cos⁻¹(', 'F'], ['tan', 'tan', 'tan(', 'tan⁻¹', 'tan⁻¹(', 'G'], ['pow', '^', '^', 'π', 'π', 'H'],
  ['sq', 'x²', '²', '√', '√(', 'I'], ['comma', ',', ',', 'EE', 'ᴇ', 'J'], ['(', '(', '(', '{', '{', 'K'], [')', ')', ')', '}', '}', 'L'], ['div', '÷', '÷', 'e', 'e', 'M', 'o'],
  ['log', 'log', 'log(', '10ˣ', '10^(', 'N'], ['7', '7', '7', 'd/dx', 'nDeriv(', 'O', 'n'], ['8', '8', '8', '∫dx', 'fnInt(', 'P', 'n'], ['9', '9', '9', 'Σ', 'Σ(', 'Q', 'n'], ['mul', '×', '×', '[', '[', 'R', 'o'],
  ['ln', 'ln', 'ln(', 'eˣ', 'e^(', 'S'], ['4', '4', '4', 'L₄', 'L₄', 'T', 'n'], ['5', '5', '5', 'L₅', 'L₅', 'U', 'n'], ['6', '6', '6', 'L₆', 'L₆', 'V', 'n'], ['sub', '−', '−', ']', ']', 'W', 'o'],
  ['sto', 'sto→', '→', 'F◂▸D', '@fd', 'X'], ['1', '1', '1', 'L₁', 'L₁', 'Y', 'n'], ['2', '2', '2', 'L₂', 'L₂', 'Z', 'n'], ['3', '3', '3', 'L₃', 'L₃', 'θ', 'n'], ['add', '+', '+', 'mem', '@mem', '"', 'o'],
  ['on', 'on', '@on', 'off', '@off', ''], ['0', '0', '0', 'catalog', '@catalog', 'sp', 'n'], ['.', '.', '.', 'i', 'i', ':', 'n'], ['neg', '(−)', '⁻', 'ans', 'Ans', '=', 'n'], ['enter', 'enter', '@enter', 'entry', '@entry', 'solve', 'f']];
const KB = {}; K.forEach(k => KB[k[0]] = k);
const arrow = { '@up': '@pgup', '@down': '@pgdn', '@left': '@home', '@right': '@end' };
const copyLast = () => { const x = S.hist[S.hist.length - 1]; if (!x) return; const t = E.show(x.v, S.mode).replace(/[⁻−]/g, '-').replace(/ᴇ/g, 'e'); if (native && native.copy) native.copy(t); else if (navigator.clipboard) navigator.clipboard.writeText(t).catch(() => { }); };
const GLOBAL = {
  '@y=': () => go(yed), '@window': () => go(windowForm), '@zoom': M.zoom, '@trace': () => { if (scr !== graph) go(graph); graph.slope = false; graph.start(); render(); }, '@graph': () => { graph.trace = null; graph.msg = ''; graph.entry = null; graph.area = null; go(graph); }, '@splot': M.splot, '@tblset': () => go(tblForm), '@format': () => go(formatForm), '@calc': M.calc, '@table': () => { table.L = null; go(table); },
  '@mode': () => go(modeForm), '@quit': () => go(home), '@on': () => { if (scr.id === 'run') scr.stop = true; go(home); }, '@off': () => { saveNow(); if (native && native.close) native.close(); else go(home); }, '@stat': M.stat, '@list': M.list, '@math': M.math, '@test': M.test, '@angle': M.angle, '@draw': M.draw, '@distr': M.distr, '@apps': M.apps, '@vars': M.vars, '@matrix': M.matrix, '@mem': M.mem, '@catalog': M.catalog,
  '@prgm': () => from().id === 'prog' ? M.progCmds() : M.prgm(), '@copy': copyLast, '@x': () => type(S.mode.graph === 'PARAM' ? 'T' : S.mode.graph === 'POLAR' ? 'θ' : 'X'),
};
const type = t => { if (scr.id === 'menu') { scr.key(t); return; } if (scr.id === 'err') { scr.key(t); return; } if (scr.key && scr.key(t)) return; if (scr.ins && !(scr.closed && scr.closed())) scr.ins(t); else if (scr !== home && !(scr instanceof Form) && scr.id !== 'run') { go(home); home.ins(t); } };
const send = a => {
  if (!a) return render(); if (GLOBAL[a]) { GLOBAL[a](); return render(); } if (a === '@ins') { if (!(scr.key && scr.id === 'lists' && scr.key(a))) over = !over; return render(); }
  if (a[0] === '@') { const h = scr.key && scr.key(a); if (!h && a === '@clear' && scr !== home) go(home); else if (!h && (a === '@entry' || a === '@fd')) { go(home); home.key(a); } } else type(a); render();
};
const press = id => {
  if (id === '2nd') { mod = mod === '2' ? '' : '2'; return render(); } if (id === 'alpha') { mod = mod === '2' ? 'L' : mod ? '' : 'A'; return render(); }
  const m = mod; if (m !== 'L') mod = '';
  if (arrow['@' + id]) return send(m === '2' ? arrow['@' + id] : '@' + id); const k = KB[id]; let a = k[2];
  if (m === '2') { a = k[4]; if (id === 'enter') a = '@entry'; } else if (m && k[5]) a = k[5] === 'solve' ? (m === 'A' ? '@solve' : '@enter') : k[5] === 'sp' ? ' ' : k[5]; if (a === '@solve' && !(scr instanceof Form && scr.solve)) a = '@enter'; if (m === 'L' && a[0] === '@' && !/^@(del|clear|enter)$/.test(a)) mod = ''; send(a);
};
$('#pad').innerHTML = K.map(k => `<button type="button" class="k ${k[6] || ''}" data-k="${k[0]}" aria-label="${esc(k[1])}${k[3] ? ', second ' + esc(k[3]) : ''}"><span><i class="s" style="font-style:normal">${esc(k[3])}</i><i class="a" style="font-style:normal">${esc(k[5])}</i></span><b>${esc(k[1])}</b></button>`).join('') + `<div id="dp"><div>${['up', 'left', 'right', 'down'].map(d => `<button type="button" class="${d}" data-k="${d}" aria-label="${d}"></button>`).join('')}</div></div>`;
{ // place the d-pad beside rows 2 and 3
  const ks = [...document.querySelectorAll('.k')]; ks.forEach((b, i) => { const p = i < 5 ? [1, i + 1] : i < 8 ? [2, i - 4] : i < 11 ? [3, i - 7] : [4 + Math.floor((i - 11) / 5), (i - 11) % 5 + 1]; b.style.gridArea = `${p[0]}/${p[1]}`; });
  let rep, lifted = -1e9; const stop = () => { clearTimeout(rep); clearInterval(rep); }, pad = $('#pad');
  pad.addEventListener('pointerdown', e => { const b = e.target.closest('[data-k]'); if (!b || e.button) return; e.preventDefault(); b.classList.add('dn'); buzz(); const id = b.dataset.k; stop(); press(id); if (['up', 'down', 'left', 'right', 'del'].includes(id)) rep = setTimeout(() => { rep = setInterval(() => press(id), 55); }, 420);
    const off = () => { lifted = performance.now(); b.classList.remove('dn'); stop(); removeEventListener('pointerup', off); removeEventListener('pointercancel', off); }; addEventListener('pointerup', off); addEventListener('pointercancel', off); });
  pad.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b && e.detail === 0 && performance.now() - lifted > 600) press(b.dataset.k); }); // screen readers and keyboards
}
lcdBody.addEventListener('click', e => { const t = e.target.closest('[data-a]'); if (t && scr.act) { if (mod === '2') mod = ''; scr.act(t.dataset.a, e); } });
$('#big').addEventListener('click', () => { document.body.classList.toggle('bigs'); render(); });
addEventListener('keydown', e => {
  if (window.manualOpen && manualOpen()) { if (e.key === 'Escape') closeManual(); return; }
  if (e.target.tagName === 'TEXTAREA' || e.metaKey || e.altKey) return; if (e.ctrlKey) return; const nav = { Enter: '@enter', Backspace: '@del', Delete: '@del', Escape: '@clear', ArrowUp: '@up', ArrowDown: '@down', ArrowLeft: '@left', ArrowRight: '@right', Home: '@home', End: '@end', PageUp: '@pgup', PageDown: '@pgdn', '*': '×', '/': '÷', p: 'π', '<': '<', '>': '>', '=': '=', '-': '−', x: S.mode.graph === 'PARAM' ? 'T' : S.mode.graph === 'POLAR' ? 'θ' : 'X' };
  if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('button')) return; const a = nav[e.key] || (/^[0-9+^(),.!%{}[\]"eiA-Z]$/.test(e.key) ? e.key : null); if (a) { e.preventDefault(); mod = ''; send(a); }
});
/* Android back button: true means handled */
window.onBack = () => { if (manualOpen()) { closeManual(); return true; } if (document.body.classList.contains('bigs')) { document.body.classList.remove('bigs'); render(); return true; } if (scr.id === 'menu') { go(scr.from || home); return true; } if (scr !== home) { go(home); return true; } saveNow(); return false; };
new ResizeObserver(() => { if (scr === graph) graph.draw(); else if (scr === table) render(); }).observe(lcdBody);
looks(); go(home); if (document.fonts) document.fonts.ready.then(() => render());
