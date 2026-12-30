/* RS Calculator math engine: tokenizer, parser, evaluator, statistics, numerics.
   Values: number | Cx (complex) | Array (list) | Mat (matrix) | string */
const Engine = (() => {
'use strict';
class CalcError extends Error { constructor(type, pos) { super(type); this.type = type; this.pos = pos; } }
const err = (t, p) => { throw new CalcError(t, p); };
class Cx { constructor(re, im) { this.re = re; this.im = im; } }
class Mat { constructor(m) { this.m = m; } }
const isN = v => typeof v === 'number', isC = v => v instanceof Cx, isL = Array.isArray, isM = v => v instanceof Mat;
const cx = v => isN(v) ? new Cx(v, 0) : isC(v) ? v : err('DATA TYPE');
const mk = (re, im) => {
  const s = Math.abs(re) + Math.abs(im);
  if (Math.abs(im) < 1e-14 * s) im = 0;
  if (Math.abs(re) < 1e-14 * s) re = 0;
  return im === 0 ? re : new Cx(re, im);
};
const fin = v => { if (v === Infinity || v === -Infinity) err('OVERFLOW'); if (v !== v) err('DOMAIN'); return v; };
const real = v => isN(v) ? v : err('DATA TYPE');
const int = v => { real(v); const r = Math.round(v); return Math.abs(v - r) < 1e-9 ? r : err('DOMAIN'); };
const list = v => isL(v) ? v : err('DATA TYPE');
const floor = x => { const r = Math.round(x); return Math.abs(x - r) < 1e-12 * Math.max(1, Math.abs(x)) ? r : Math.floor(x); };

/* ---------- scalar arithmetic ---------- */
const sAdd = (a, b) => {
  if (isN(a) && isN(b)) { const r = a + b; return Math.abs(r) < 5e-15 * Math.abs(a) ? 0 : fin(r); }
  a = cx(a); b = cx(b); return mk(a.re + b.re, a.im + b.im);
};
const neg = a => isN(a) ? (a === 0 ? 0 : -a) : isC(a) ? new Cx(-a.re, -a.im) : isL(a) ? a.map(neg) : isM(a) ? new Mat(a.m.map(r => r.map(neg))) : err('DATA TYPE');
const sMul = (a, b) => {
  if (isN(a) && isN(b)) return fin(a * b);
  a = cx(a); b = cx(b); return mk(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
};
const sDiv = (a, b) => {
  if (b === 0) err('DIVIDE BY 0');
  if (isN(a) && isN(b)) return fin(a / b);
  a = cx(a); b = cx(b); const d = b.re * b.re + b.im * b.im;
  return mk((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
};
const cAbs = a => isN(a) ? Math.abs(a) : Math.hypot(cx(a).re, a.im);
const cArg = a => isN(a) ? (a < 0 ? Math.PI : 0) : Math.atan2(cx(a).im, a.re);
const cExp = a => isN(a) ? fin(Math.exp(a)) : mk(Math.exp(a.re) * Math.cos(a.im), Math.exp(a.re) * Math.sin(a.im));
const polar = (r, t) => mk(r * Math.cos(t), r * Math.sin(t));
const nonreal = env => { if (env.mode.cplx === 'REAL') err('NONREAL ANS'); };
const cLn = (a, env) => {
  if (a === 0) err('DOMAIN');
  if (isN(a) && a > 0) return Math.log(a);
  if (isN(a)) nonreal(env);
  return mk(Math.log(cAbs(a)), cArg(a));
};
const sPow = (a, b, env) => {
  if (isN(a) && isN(b)) {
    if (a === 0 && b < 0) err('DIVIDE BY 0');
    if (a >= 0 || Number.isInteger(b)) return fin(Math.pow(a, b));
    if (env.mode.cplx === 'REAL') {
      const f = toFrac(b, 99);
      if (f && f[1] % 2) { const r = Math.pow(-a, b); return fin(f[0] % 2 ? -r : r); }
      err('NONREAL ANS');
    }
    return polar(Math.pow(-a, b), Math.PI * b);
  }
  if (a === 0) return 0;
  if (isN(b) && Number.isInteger(b) && Math.abs(b) <= 64) {
    let r = 1, n = Math.abs(b); while (n--) r = sMul(r, a);
    return b < 0 ? sDiv(1, r) : r;
  }
  const c = { mode: { cplx: 'a+bi' } };
  return cExp(sMul(b, cLn(a, c)));
};
const sSqrt = (a, env) => {
  if (isN(a)) { if (a >= 0) return Math.sqrt(a); nonreal(env); return new Cx(0, Math.sqrt(-a)); }
  return polar(Math.sqrt(cAbs(a)), cArg(a) / 2);
};
const sRoot = (n, a, env) => {
  if (n === 0) err('DOMAIN');
  if (n === 2) return sSqrt(a, env);
  if (isN(n) && isN(a)) {
    if (a < 0 && Number.isInteger(n) && n % 2) return -sRoot(n, -a, env);
    if (a >= 0) { const r = Math.pow(a, 1 / n), q = Math.round(r); return Math.abs(r - q) < 1e-9 && Math.pow(q, n) === a ? q : fin(r); }
  }
  return sPow(a, sDiv(1, n), env);
};
const eq = (a, b) => {
  if (isN(a) && isN(b)) return a === b || Math.abs(a - b) <= 1e-13 * Math.max(Math.abs(a), Math.abs(b));
  a = cx(a); b = cx(b); return eq(a.re, b.re) && eq(a.im, b.im);
};

/* ---------- special functions ---------- */
const LG = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
const lgam = x => {
  if (x < .5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgam(1 - x);
  x--; let a = .99999999999980993; const t = x + 7.5;
  LG.forEach((c, i) => a += c / (x + i + 1));
  return .5 * Math.log(2 * Math.PI) + (x + .5) * Math.log(t) - t + Math.log(a);
};
const fact = n => {
  if (Number.isInteger(n)) { if (n < 0) err('DOMAIN'); if (n > 170) err('OVERFLOW'); let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; }
  if (n < 0 && Number.isInteger(n)) err('DOMAIN');
  const g = Math.exp(lgam(n + 1)); return fin(n + 1 < 0 && Math.floor(n + 1) % 2 ? -g : g);
};
const nPr = (n, r) => { n = int(n); r = int(r); if (n < 0 || r < 0) err('DOMAIN'); if (r > n) return 0; let p = 1; for (let i = 0; i < r; i++) p *= n - i; return fin(p); };
const nCr = (n, r) => { n = int(n); r = int(r); if (n < 0 || r < 0) err('DOMAIN'); if (r > n) return 0; r = Math.min(r, n - r); let p = 1; for (let i = 1; i <= r; i++) p = p * (n - r + i) / i; return fin(p < 1e15 ? Math.round(p) : p); };
/* regularized lower incomplete gamma; q=true gives the upper tail */
const gamInc = (a, x, q) => {
  if (x <= 0) return q ? 1 : 0;
  const pre = Math.exp(-x + a * Math.log(x) - lgam(a));
  if (x < a + 1) { let s = 1 / a, t = s; for (let n = 1; n < 2000; n++) { t *= x / (a + n); s += t; if (t < s * 1e-17) break; } return q ? 1 - s * pre : s * pre; }
  let b = x + 1 - a, c = 1e300, d = 1 / b, h = d;
  for (let i = 1; i < 2000; i++) { const an = -i * (i - a); b += 2; d = an * d + b || 1e-300; c = b + an / c || 1e-300; d = 1 / d; const k = d * c; h *= k; if (Math.abs(k - 1) < 1e-16) break; }
  return q ? pre * h : 1 - pre * h;
};
const betInc = (x, a, b) => {
  if (x <= 0) return 0; if (x >= 1) return 1;
  if (x > (a + 1) / (a + b + 2)) return 1 - betInc(1 - x, b, a);
  const pre = Math.exp(lgam(a + b) - lgam(a) - lgam(b) + a * Math.log(x) + b * Math.log(1 - x)) / a;
  let c = 1, d = 1 - (a + b) * x / (a + 1); d = 1 / (d || 1e-300); let h = d;
  for (let m = 1; m < 3000; m++) {
    let n = m * (b - m) * x / ((a + 2 * m - 1) * (a + 2 * m));
    d = 1 / (1 + n * d || 1e-300); c = 1 + n / c || 1e-300; h *= d * c;
    n = -(a + m) * (a + b + m) * x / ((a + 2 * m) * (a + 2 * m + 1));
    d = 1 / (1 + n * d || 1e-300); c = 1 + n / c || 1e-300; const k = d * c; h *= k;
    if (Math.abs(k - 1) < 1e-15) break;
  }
  return pre * h;
};
const D = {
  npdf: (x, m = 0, s = 1) => s > 0 ? Math.exp(-((x - m) ** 2) / (2 * s * s)) / (s * Math.sqrt(2 * Math.PI)) : err('DOMAIN'),
  nup: z => z >= 0 ? .5 * gamInc(.5, z * z / 2, true) : 1 - .5 * gamInc(.5, z * z / 2, true),
  ncdf: (a, b, m = 0, s = 1) => { if (s <= 0) err('DOMAIN'); a = (a - m) / s; b = (b - m) / s; return a > 0 ? D.nup(a) - D.nup(b) : D.nup(-b) - D.nup(-a); },
  tpdf: (x, n) => Math.exp(lgam((n + 1) / 2) - lgam(n / 2)) / Math.sqrt(n * Math.PI) * Math.pow(1 + x * x / n, -(n + 1) / 2),
  tup: (t, n) => { const p = .5 * betInc(n / (n + t * t), n / 2, .5); return t >= 0 ? p : 1 - p; },
  tcdf: (a, b, n) => a > 0 ? D.tup(a, n) - D.tup(b, n) : D.tup(-b, n) - D.tup(-a, n),
  xpdf: (x, n) => x < 0 ? 0 : x === 0 ? (n === 2 ? .5 : 0) : Math.exp((n / 2 - 1) * Math.log(x) - x / 2 - n / 2 * Math.LN2 - lgam(n / 2)),
  xcdf: (a, b, n) => a > n ? gamInc(n / 2, a / 2, true) - gamInc(n / 2, b / 2, true) : gamInc(n / 2, b / 2) - gamInc(n / 2, a / 2),
  fpdf: (x, a, b) => x <= 0 ? 0 : Math.exp(lgam((a + b) / 2) - lgam(a / 2) - lgam(b / 2) + a / 2 * Math.log(a / b) + (a / 2 - 1) * Math.log(x) - (a + b) / 2 * Math.log(1 + a * x / b)),
  fcdf: (l, h, a, b) => { const F = x => x <= 0 ? 0 : betInc(a * x / (a * x + b), a / 2, b / 2); return F(h) - F(l); },
  inv: (p, up) => { // inverse of a symmetric distribution's upper tail
    if (p <= 0 || p >= 1) err('DOMAIN'); if (p === .5) return 0;
    const q = p < .5 ? p : 1 - p; let lo = 0, hi = 1; while (up(hi) > q && hi < 1e12) hi *= 2;
    for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (up(m) > q) lo = m; else hi = m; if (hi - lo < 1e-16 * hi) break; }
    return p < .5 ? -(lo + hi) / 2 : (lo + hi) / 2;
  },
  invN: (p, m = 0, s = 1) => m + s * D.inv(p, D.nup),
  invT: (p, n) => D.inv(p, t => D.tup(t, n)),
  bpdf: (n, p, k) => { if (p < 0 || p > 1) err('DOMAIN'); if (k < 0 || k > n) return 0; if (p === 0) return +(k === 0); if (p === 1) return +(k === n); return n < 500 ? nCr(n, k) * Math.pow(p, k) * Math.pow(1 - p, n - k) : Math.exp(lgam(n + 1) - lgam(k + 1) - lgam(n - k + 1) + k * Math.log(p) + (n - k) * Math.log(1 - p)); },
  ppdf: (m, k) => k < 0 ? 0 : Math.exp(-m + k * Math.log(m) - lgam(k + 1)),
};
const cum = (f, k) => { let s = 0; for (let i = 0; i <= k; i++) s += f(i); return Math.min(s, 1); };

/* ---------- numerics ---------- */
const deriv = (f, x, h = 1e-3 * Math.max(1, Math.abs(x))) => (8 * (f(x + h) - f(x - h)) - (f(x + 2 * h) - f(x - 2 * h))) / (12 * h);
const GK = [[0, .20948214108472782, .4179591836734694], [.20778495500789848, .20443294007529889, 0], [.4058451513773972, .19035057806478542, .3818300505051189], [.5860872354676911, .1690047266392679, 0], [.7415311855993945, .14065325971552592, .27970539148927664], [.8648644233597691, .10479001032225019, 0], [.9491079123427585, .06309209262997856, .1294849661688697], [.9914553711208126, .022935322010529224, 0]];
const integrate = (f, a, b) => {
  if (a === b) return 0; if (a > b) return -integrate(f, b, a);
  if (a <= -1e90 || b >= 1e90) {
    const g = t => { const d = 1 - t * t, y = f(t / d); return y === 0 ? 0 : y * (1 + t * t) / (d * d); };
    const inv = x => x === 0 ? 0 : (Math.sqrt(1 + 4 * x * x) - 1) / (2 * x);
    return adapt(g, a <= -1e90 ? -1 : inv(a), b >= 1e90 ? 1 : inv(b));
  }
  return adapt(f, a, b);
};
const adapt = (f, a, b) => {
  let n = 0;
  const gk = (a, b) => { const c = (a + b) / 2, h = (b - a) / 2; let k = 0, g = 0; for (const [x, wk, wg] of GK) { const s = x ? f(c - h * x) + f(c + h * x) : f(c); k += wk * s; g += wg * s; } return [k * h, Math.abs(k - g) * h]; };
  const go = (a, b, d) => { const [v, e] = gk(a, b); if (e <= 1e-13 * Math.abs(v) + 1e-14 || d > 40 || ++n > 4000) return fin(v); const m = (a + b) / 2; return go(a, m, d + 1) + go(m, b, d + 1); };
  const r = go(a, b, 0); return Math.abs(r) < 1e-14 ? 0 : r;
};
const bisect = (f, a, b, fa = f(a)) => { for (let i = 0; i < 200; i++) { const m = (a + b) / 2; if (m === a || m === b) break; const fm = f(m); if (fm === 0) return m; if ((fm < 0) === (fa < 0)) { a = m; fa = fm; } else b = m; } return (a + b) / 2; };
const nice = x => { const y = +x.toPrecision(9); return Math.abs(x - y) < 2e-10 * Math.max(1, Math.abs(x)) ? (Math.abs(y) < 1e-10 ? 0 : y) : x; };
const solve = (f, x0) => { // root nearest the guess
  const g = x => { try { return f(x); } catch (e) { return NaN; } };
  if (g(x0) === 0) return x0;
  let best = null; const F0 = g(x0);
  for (let s = 1e-3 * Math.max(1, Math.abs(x0)), lp = x0, lv = F0, rp = x0, rv = F0, i = 0; i < 400 && s < 1e60; i++, s *= 1.12) {
    const l = x0 - s, r = x0 + s, a = g(l), b = g(r);
    for (const [p, v, q, w] of [[l, a, lp, lv], [rp, rv, r, b]]) {
      if (v === 0) return p; if (w === 0) return q;
      if (v * w < 0) { const z = bisect(g, p, q, v); if (Math.abs(g(z)) <= Math.min(Math.abs(v), Math.abs(w)) + 1e-9) return nice(z); }
    }
    lp = l; lv = a; rp = r; rv = b;
  }
  let x = x0; // no sign change: Newton handles double roots
  for (let i = 0; i < 200; i++) { const y = g(x); if (Math.abs(y) < 1e-14) { best = x; break; } const d = deriv(g, x, 1e-5 * Math.max(1, Math.abs(x))); if (!d || d !== d) break; const nx = x - y / d; if (Math.abs(nx - x) < 1e-13 * Math.max(1, Math.abs(x))) { best = Math.abs(g(nx)) < 1e-9 ? nx : null; break; } x = nx; }
  return best === null ? err('NO SIGN CHANGE') : nice(+best.toPrecision(7));
};
const minimize = (f, a, b) => {
  const N = 60; let bi = 0, bv = Infinity;
  for (let i = 0; i <= N; i++) { const v = f(a + (b - a) * i / N); if (v < bv) { bv = v; bi = i; } }
  let lo = a + (b - a) * Math.max(0, bi - 1) / N, hi = a + (b - a) * Math.min(N, bi + 1) / N; const g = .3819660112501051;
  let x1 = lo + g * (hi - lo), x2 = hi - g * (hi - lo), f1 = f(x1), f2 = f(x2);
  for (let i = 0; i < 90; i++) if (f1 < f2) { hi = x2; x2 = x1; f2 = f1; x1 = lo + g * (hi - lo); f1 = f(x1); } else { lo = x1; x1 = x2; f1 = f2; x2 = hi - g * (hi - lo); f2 = f(x2); }
  let x = (lo + hi) / 2; const d = t => deriv(f, t, 1e-4 * Math.max(1, Math.abs(t))), w = 1e-5 * Math.max(1, Math.abs(x));
  try { const p = d(x - w), q = d(x + w); if (p * q < 0) x = bisect(d, x - w, x + w, p); } catch (e) { /* keep golden-section value */ }
  return nice(Math.min(b, Math.max(a, x)));
};

/* ---------- matrices ---------- */
const mZip = (a, b, f) => a.m.length === b.m.length && a.m[0].length === b.m[0].length ? new Mat(a.m.map((r, i) => r.map((v, j) => f(v, b.m[i][j])))) : err('DIM MISMATCH');
const mMul = (a, b) => a.m[0].length === b.m.length ? new Mat(a.m.map(r => b.m[0].map((_, j) => r.reduce((s, v, k) => sAdd(s, sMul(v, b.m[k][j])), 0)))) : err('DIM MISMATCH');
const ident = n => new Mat([...Array(n)].map((_, i) => [...Array(n)].map((_, j) => +(i === j))));
const elim = (M, reduced) => {
  const m = M.m.map(r => r.map(real)), R = m.length, C = m[0].length, piv = []; let r = 0, det = 1;
  const eps = 1e-12 * Math.max(...m.flat().map(Math.abs), 1e-300);
  for (let c = 0; c < C && r < R; c++) {
    let p = r; for (let i = r; i < R; i++) if (Math.abs(m[i][c]) > Math.abs(m[p][c])) p = i;
    if (Math.abs(m[p][c]) <= eps) { for (let i = r; i < R; i++) m[i][c] = 0; continue; }
    if (p !== r) { [m[p], m[r]] = [m[r], m[p]]; det = -det; }
    const d = m[r][c]; det *= d; m[r] = m[r].map(v => v / d);
    for (let i = reduced ? 0 : r + 1; i < R; i++) if (i !== r && m[i][c]) { const k = m[i][c]; m[i] = m[i].map((v, j) => { const w = v - k * m[r][j]; return Math.abs(w) < 1e-13 * Math.max(Math.abs(v), eps) ? 0 : w; }); }
    piv.push(c); r++;
  }
  return { m: new Mat(m.map(q => q.map(v => { const z = Math.round(v); return Math.abs(v - z) < 1e-13 ? z || 0 : v; }))), det: r < R ? 0 : det, piv };
};
const sq = M => M.m.length === M.m[0].length ? M.m.length : err('INVALID DIM');
const mDet = M => { sq(M); let d = elim(M).det; if (M.m.flat().every(Number.isInteger) && Math.abs(d) < 1e14) d = Math.round(d); return d; };
const mInv = M => { const n = sq(M), I = ident(n).m, r = elim(new Mat(M.m.map((q, i) => q.concat(I[i]))), true); if (r.piv.length < n || r.piv[n - 1] >= n) err('SINGULAR MATRIX'); return new Mat(r.m.m.map(q => q.slice(n))); };
const mPow = (M, n) => { sq(M); n = int(n); if (n < 0) { M = mInv(M); n = -n; } let r = ident(M.m.length); while (n) { if (n & 1) r = mMul(r, M); M = mMul(M, M); n >>= 1; } return r; };

/* ---------- broadcasting ---------- */
const each = f => (v, env) => isL(v) ? v.map(x => f(x, env)) : isM(v) ? err('DATA TYPE') : f(v, env);
const pair = (f, a, b, env) => {
  if (isL(a) && isL(b)) return a.length === b.length ? a.map((x, i) => f(x, b[i], env)) : err('DIM MISMATCH');
  if (isL(a)) return a.map(x => f(x, b, env)); if (isL(b)) return b.map(x => f(a, x, env));
  if (isM(a) || isM(b) || typeof a === 'string' || typeof b === 'string') err('DATA TYPE');
  return f(a, b, env);
};
const add = (a, b) => isM(a) && isM(b) ? mZip(a, b, sAdd) : typeof a === 'string' && typeof b === 'string' ? a + b : pair(sAdd, a, b);
const sub = (a, b) => isM(a) && isM(b) ? mZip(a, b, (x, y) => sAdd(x, neg(y))) : pair((x, y) => sAdd(x, neg(y)), a, b);
const mul = (a, b) => isM(a) && isM(b) ? mMul(a, b) : isM(a) && !isL(b) ? new Mat(a.m.map(r => r.map(v => sMul(v, b)))) : isM(b) && !isL(a) ? mul(b, a) : pair(sMul, a, b);
const div = (a, b) => isM(a) && !isM(b) && !isL(b) ? new Mat(a.m.map(r => r.map(v => sDiv(v, b)))) : pair(sDiv, a, b);
const pow = (a, b, env) => isM(a) ? mPow(a, b) : pair(sPow, a, b, env);
const rel = {
  '=': (a, b) => +eq(a, b), '≠': (a, b) => +!eq(a, b),
  '<': (a, b) => +(real(a) < real(b) && !eq(a, b)), '>': (a, b) => +(real(a) > real(b) && !eq(a, b)),
  '≤': (a, b) => +(real(a) <= real(b) || eq(a, b)), '≥': (a, b) => +(real(a) >= real(b) || eq(a, b)),
};
const logic = { and: (a, b) => +(!!real(a) && !!real(b)), or: (a, b) => +(!!real(a) || !!real(b)), xor: (a, b) => +(!!real(a) !== !!real(b)) };

/* ---------- trig ---------- */
const DR = Math.PI / 180;
const rad = (x, env) => env.mode.ang === 'DEGREE' ? (x % 360) * DR : x;
const unrad = (x, env) => env.mode.ang === 'DEGREE' ? x / DR : x;
const snap = (r, x) => Math.abs(x) > 1 && Math.abs(r) < 4.5e-16 * Math.abs(x) + 1e-16 ? 0 : r;
const tr = (f) => (x, env) => { x = rad(real(x), env); return snap(f(x), x); };
const sin = tr(Math.sin), cos = tr(Math.cos);
const tan = (x, env) => { const c = cos(x, env); if (c === 0) err('DOMAIN'); return sin(x, env) / c; };
const arc = (f, lim) => (x, env) => { real(x); if (lim && Math.abs(x) > 1) { if (Math.abs(x) < 1 + 1e-13) x = Math.sign(x); else err('DOMAIN'); } return unrad(f(x), env); };

/* ---------- statistics ---------- */
const expand = (x, f) => { if (!f) return x; if (f.length !== x.length) err('DIM MISMATCH'); const r = []; x.forEach((v, i) => { for (let k = 0; k < f[i]; k++) r.push(v); }); return r; };
const sum = a => a.reduce(add, 0);
const mean = a => a.length ? sum(a) / a.length : err('INVALID DIM');
const med = a => { const s = [...a].sort((x, y) => x - y), n = s.length; if (!n) err('INVALID DIM'); return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const ss = a => { const m = mean(a); return a.reduce((s, v) => s + (v - m) ** 2, 0); };
const oneVar = (x) => {
  x = x.map(real); const n = x.length; if (!n) err('INVALID DIM'); const s = [...x].sort((a, b) => a - b), h = n >> 1;
  return { mean: mean(x), sum: sum(x), sum2: x.reduce((a, v) => a + v * v, 0), Sx: n > 1 ? Math.sqrt(ss(x) / (n - 1)) : NaN, sx: Math.sqrt(ss(x) / n), n, min: s[0], q1: n > 1 ? med(s.slice(0, h)) : s[0], med: med(s), q3: n > 1 ? med(s.slice(n - h)) : s[0], max: s[n - 1] };
};
const lsq = (rows, y) => { // least squares through column-scaled Gram-Schmidt
  const p = rows[0].length, n = rows.length; if (n < p) err('STAT');
  const Q = [], R = [...Array(p)].map(() => Array(p).fill(0));
  for (let j = 0; j < p; j++) {
    let v = rows.map(r => r[j]); const o = Math.hypot(...v);
    for (let t = 0; t < 2; t++) for (let k = 0; k < j; k++) { const d = v.reduce((s, a, i) => s + a * Q[k][i], 0); R[k][j] += d; v = v.map((a, i) => a - d * Q[k][i]); }
    const m = Math.hypot(...v); if (m <= 1e-11 * o || m === 0) err('SINGULAR MATRIX'); R[j][j] = m; Q.push(v.map(a => a / m));
  }
  const b = Q.map(q => q.reduce((s, a, i) => s + a * y[i], 0));
  for (let j = p - 1; j >= 0; j--) { for (let k = j + 1; k < p; k++) b[j] -= R[j][k] * b[k]; b[j] /= R[j][j]; }
  return b;
};
const golden = (f, a, b) => { const g = .3819660112501051; let x1 = a + g * (b - a), x2 = b - g * (b - a), f1 = f(x1), f2 = f(x2); for (let i = 0; i < 100; i++) if (f1 < f2) { b = x2; x2 = x1; f2 = f1; x1 = a + g * (b - a); f1 = f(x1); } else { a = x1; x1 = x2; f1 = f2; x2 = b - g * (b - a); f2 = f(x2); } return (a + b) / 2; };
const regress = (kind, x, y) => {
  if (x.length !== y.length) err('DIM MISMATCH'); if (x.length < 2) err('STAT');
  const lg = v => v > 0 ? Math.log(v) : err('DOMAIN'), n9 = v => +v.toPrecision(12);
  const s = v => { v = n9(v); return v < 0 ? '⁻' + num(-v) : num(v); }, num = v => String(v).replace(/e\+?/, 'ᴇ').replace('ᴇ-', 'ᴇ⁻');
  const poly = d => lsq(x.map(v => [...Array(d + 1)].map((_, k) => v ** (d - k))), y);
  const corr = (u, v) => { const mu = mean(u), mv = mean(v); return u.reduce((t, a, i) => t + (a - mu) * (v[i] - mv), 0) / Math.sqrt(ss(u) * ss(v)); };
  const R2 = f => 1 - y.reduce((t, v, i) => t + (v - f(x[i])) ** 2, 0) / ss(y);
  const lin = (u, v) => { const [m, k] = lsq(u.map(a => [a, 1]), v), r = corr(u, v); return { m, k, r }; };
  let c, eqn, form, r, f;
  if (kind === 'lin') { const l = lin(x, y); c = [l.m, l.k]; r = l.r; form = 'y=ax+b'; eqn = `${s(c[0])}X+${s(c[1])}`; f = t => c[0] * t + c[1]; }
  else if (/^p\d$/.test(kind)) { const d = +kind[1]; c = poly(d); form = 'y=' + c.map((_, i) => 'abcde'[i] + (d - i > 1 ? 'x' + '⁰¹²³⁴'[d - i] : d - i ? 'x' : '')).join('+'); eqn = c.map((v, i) => s(v) + (d - i > 1 ? 'X^' + (d - i) : d - i ? 'X' : '')).join('+'); f = t => c.reduce((a, v) => a * t + v, 0); }
  else if (kind === 'exp') { const l = lin(x, y.map(lg)); c = [Math.exp(l.k), Math.exp(l.m)]; r = l.r; form = 'y=a×b^x'; eqn = `${s(c[0])}×${s(c[1])}^X`; f = t => c[0] * c[1] ** t; }
  else if (kind === 'ln') { const l = lin(x.map(lg), y); c = [l.k, l.m]; r = l.r; form = 'y=a+b ln(x)'; eqn = `${s(c[0])}+${s(c[1])}ln(X)`; f = t => c[0] + c[1] * Math.log(t); }
  else if (kind === 'pwr') { const l = lin(x.map(lg), y.map(lg)); c = [Math.exp(l.k), l.m]; r = l.r; form = 'y=a×x^b'; eqn = `${s(c[0])}×X^(${s(c[1])})`; f = t => c[0] * t ** c[1]; }
  else if (kind === 'sin') {
    if (x.length < 4) err('STAT'); const span = Math.max(...x) - Math.min(...x); if (!span) err('STAT');
    const fit = w => { try { return lsq(x.map(v => [Math.sin(w * v), Math.cos(w * v), 1]), y); } catch (e) { return null; } };
    const sse = w => { const b = fit(w); return b ? x.reduce((t, v, i) => t + (y[i] - b[0] * Math.sin(w * v) - b[1] * Math.cos(w * v) - b[2]) ** 2, 0) : Infinity; };
    const top = Math.PI * (x.length - 1) / span * .98, N = 40 * x.length; let bw = 0, bv = Infinity;
    for (let i = 1; i <= N; i++) { const w = top * i / N; if (w * span < 2) continue; const v = sse(w); if (v < bv * .999999) { bv = v; bw = w; } }
    const w = golden(sse, bw - top / N, bw + top / N), b = fit(w) || err('STAT'); c = [Math.hypot(b[0], b[1]), w, Math.atan2(b[1], b[0]), b[2]];
    form = 'y=a sin(bx+c)+d'; eqn = `${s(c[0])}sin(${s(c[1])}X+${s(c[2])})+${s(c[3])}`; f = t => c[0] * Math.sin(c[1] * t + c[2]) + c[3];
  } else if (kind === 'log') {
    const mx = Math.max(...y); if (Math.min(...y) <= 0) err('DOMAIN');
    const fit = L => { const l = lin(x, y.map(v => Math.log(L / v - 1))); return [Math.exp(l.k), -l.m, L]; };
    const sse = q => { const [a, b, L] = fit(mx * (1 + Math.exp(q))); return x.reduce((t, v, i) => t + (y[i] - L / (1 + a * Math.exp(-b * v))) ** 2, 0); };
    let bq = 0, bv = Infinity; for (let q = -12; q < 5; q += .1) { const v = sse(q); if (v < bv) { bv = v; bq = q; } }
    c = fit(mx * (1 + Math.exp(golden(sse, bq - .1, bq + .1)))); form = 'y=c/(1+ae^(⁻bx))';
    eqn = `${s(c[2])}÷(1+${s(c[0])}e^(⁻${s(c[1])}X))`; f = t => c[2] / (1 + c[0] * Math.exp(-c[1] * t));
  }
  if (kind[0] === 'p' && kind !== 'pwr' || kind === 'sin' || kind === 'log') return { c, form, eqn, f, r2: R2(f) };
  return { c, form, eqn, f, r, r2: r * r };
};
const polyRoots = c => { // coefficients, highest degree first
  c = c.slice(); while (c.length && c[0] === 0) c.shift(); const n = c.length - 1; if (n < 1) err('DOMAIN');
  const zeros = []; while (c[c.length - 1] === 0) { c.pop(); zeros.push(0); }
  const d = c.length - 1; if (!d) return zeros; const a = c.map(v => v / c[0]);
  if (d === 1) return [...zeros, nice(-a[1])];
  if (d === 2) { const D = a[1] * a[1] - 4 * a[2]; if (D >= 0) { const q = -.5 * (a[1] + (a[1] < 0 ? -1 : 1) * Math.sqrt(D)); return [...zeros, ...[q, a[2] / q].sort((x, y) => x - y)]; } return [...zeros, new Cx(-a[1] / 2 || 0, Math.sqrt(-D) / 2), new Cx(-a[1] / 2 || 0, -Math.sqrt(-D) / 2)]; }
  const R = 1 + Math.max(...a.slice(1).map(Math.abs)); let z = [...Array(d)].map((_, i) => polar(R * .6, 2 * Math.PI * i / d + .4));
  const ev = x => a.reduce((s, v) => sAdd(sMul(s, x), v), 0);
  for (let it = 0; it < 800; it++) { let m = 0; z = z.map((x, i) => { let q = 1; z.forEach((y, j) => { if (i !== j) q = sMul(q, sAdd(x, neg(y))); }); if (q === 0) q = 1e-20; const s = sDiv(ev(x), q); m = Math.max(m, cAbs(s)); return sAdd(x, neg(s)); }); if (m < 1e-15 * R) break; }
  const cl = v => { const r = +v.toPrecision(7); return Math.abs(v - r) < 1e-5 * Math.max(1, Math.abs(v)) ? r : v; };
  z = z.map(x => { x = cx(x); let re = x.re, im = x.im; const s = 1e-5 * Math.max(1, cAbs(x)); if (Math.abs(im) < s) { im = 0; } if (Math.abs(re) < 1e-9) re = 0; const t = mk(cl(re), im && cl(im)); return cAbs(ev(t)) <= Math.max(cAbs(ev(mk(re, im))), 1e-13 * R) ? t : mk(re, im); });
  // a repeated root shows up as a tight ring of estimates around the true value: use the ring's centre
  const seen = z.map(() => 0); z.forEach((x, i) => { if (seen[i]) return; const g = z.map((_, j) => j).filter(j => !seen[j] && cAbs(sAdd(z[j], neg(x))) < 2e-3 * Math.max(1, cAbs(x))); g.forEach(j => seen[j] = 1); if (g.length < 2) return; const m = sDiv(g.reduce((s, j) => sAdd(s, z[j]), 0), g.length), c = cx(m), t = mk(cl(c.re), Math.abs(c.im) < 1e-4 ? 0 : cl(c.im)); if (cAbs(ev(t)) <= 1e-9 * R) g.forEach(j => z[j] = t); });
  return [...zeros, ...z.sort((x, y) => cx(x).re - cx(y).re || cx(y).im - cx(x).im)];
};
const tvm = (k, v) => { // solve for one of N I PV PMT FV
  const py = v.PY, cy = v.CY, b = v.BEG ? 1 : 0; if (py <= 0 || cy <= 0) err('DOMAIN');
  const rate = I => Math.pow(1 + I / 100 / cy, cy / py) - 1;
  const bal = (i, N) => { if (Math.abs(i) < 1e-13) return v.PV + v.PMT * N + v.FV; const q = Math.pow(1 + i, -N); return v.PV + v.PMT * (1 + i * b) * (1 - q) / i + v.FV * q; };
  const i = rate(v.I), q = Math.pow(1 + i, -v.N), an = i ? (1 + i * b) * (1 - q) / i : v.N;
  if (k === 'PV') return fin(-(v.PMT * an + v.FV * q));
  if (k === 'FV') return fin(-(v.PV + v.PMT * an) / q);
  if (k === 'PMT') return an ? fin(-(v.PV + v.FV * q) / an) : err('DIVIDE BY 0');
  if (k === 'N') { if (!i) return v.PMT ? -(v.PV + v.FV) / v.PMT : err('DOMAIN'); const g = v.PMT * (1 + i * b) / i, a = (g - v.FV) / (v.PV + g); return a > 0 ? fin(Math.log(a) / Math.log(1 + i)) : err('DOMAIN'); }
  let pr = null, pv; for (let I = -99 * Math.min(1, cy); I < 1e4; I = I < 0 ? I + 1 : I * 1.05 + .5) { if (Math.abs(I) < 1e-9) I = 1e-7; const f = bal(rate(I), v.N); if (pr !== null && f * pv < 0) return nice(bisect(x => bal(rate(x), v.N), pr, I, pv)); pr = I; pv = f; }
  err('NO SIGN CHANGE');
};

/* ---------- number formatting ---------- */
const toFrac = (x, max = 9999) => {
  if (!isFinite(x)) return null; const s = Math.sign(x) || 1, a = Math.abs(x); let h0 = 1, k0 = 0, h = Math.floor(a), k = 1, f = a - h;
  for (let i = 0; i < 24; i++) {
    if (Math.abs(a - h / k) <= 1e-13 * Math.max(1, a)) return [s * h, k];
    if (f < 1e-15) return null; const r = 1 / f, n = Math.floor(r); f = r - n; [h0, h] = [h, n * h + h0]; [k0, k] = [k, n * k + k0]; if (k > max) return null;
  }
  return null;
};
const exact = x => { // {n, rad, pi, d}: n·√rad·π / d
  if (!isN(x) || x === 0 || Number.isInteger(x) || Math.abs(x) > 1e6 || Math.abs(x) < 1e-6) return null;
  const f = toFrac(x); if (f) return { n: f[0], d: f[1] };
  const p = toFrac(x / Math.PI, 360); if (p && Math.abs(p[0]) <= 3600) return { n: p[0], d: p[1], pi: 1 };
  const q = toFrac(x * x, 400); if (q && q[0] < 1e5) { // sqrt(a/b) = sqrt(ab)/b
    let r = q[0] * q[1], o = 1, d = q[1]; for (let i = 2; i * i <= r; i++) while (r % (i * i) === 0) { r /= i * i; o *= i; }
    const g = gcd(o, d); return r > 1 ? { n: Math.sign(x) * o / g, d: d / g, rad: r } : null;
  }
  return null;
};
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
const fmt = (x, mode = {}) => {
  const { notation = 'NORMAL', dec = 'FLOAT' } = mode; if (x === 0) x = 0;
  const m = s => s.replace('-', '⁻').replace('-', '⁻'), fx = dec === 'FLOAT' ? null : +dec;
  const trim = s => s.includes('.') ? s.replace(/\.?0+$/, '') : s, a = Math.abs(x);
  const sci = eng => {
    if (a === 0) return fx === null ? '0ᴇ0' : (0).toFixed(fx) + 'ᴇ0';
    let [c, e] = x.toExponential(9).split('e'); e = +e; c = +c;
    if (eng) { const k = ((e % 3) + 3) % 3; c *= 10 ** k; e -= k; }
    return (fx === null ? trim(c.toPrecision(10)) : c.toFixed(fx)) + 'ᴇ' + e;
  };
  if (notation === 'SCI') return m(sci()); if (notation === 'ENG') return m(sci(true));
  if (a !== 0 && (a >= 1e10 || a < 1e-3) && !(fx !== null && a < 1e10)) { const t = +x.toPrecision(10); if (Math.abs(t) >= 1e10 || Math.abs(t) < 1e-3) return m(sci()); }
  return m(fx === null ? trim(x.toPrecision(10).includes('e') ? String(+x.toPrecision(10)) : x.toPrecision(10)) : x.toFixed(fx));
};
const show = (v, mode = {}) => {
  if (isN(v)) return fmt(v, mode); if (typeof v === 'string') return v;
  if (isC(v)) {
    if (mode.cplx === 're^θi') return fmt(cAbs(v), mode) + 'e^(' + fmt(unrad(cArg(v), { mode }), mode) + 'i)';
    const im = Math.abs(v.im), t = im === 1 ? 'i' : fmt(im, mode) + 'i';
    return v.re === 0 ? (v.im < 0 ? '⁻' : '') + t : fmt(v.re, mode) + (v.im < 0 ? '−' : '+') + t;
  }
  if (isL(v)) return '{' + v.map(x => show(x, mode)).join(',') + '}';
  if (isM(v)) return '[' + v.m.map(r => '[' + r.map(x => show(x, mode)).join(',') + ']').join('') + ']';
  return String(v);
};
const dms = x => { const s = x < 0 ? '⁻' : ''; let t = Math.round(Math.abs(x) * 3600e4) / 1e4; const d = Math.floor(t / 3600); t -= d * 3600; const m = Math.floor(t / 60); return `${s}${d}°${m}′${+(t - m * 60).toFixed(4)}″`; };

/* ---------- function table: name -> [min args, max args, fn, syntax, what it does] ---------- */
const r1 = f => each((x, env) => f(real(x), env));
const all = (f) => (...a) => { const env = a.pop(), L = a.find(isL); return L ? L.map((_, i) => f(...a.map(v => isL(v) ? (v.length === L.length ? real(v[i]) : err('DIM MISMATCH')) : real(v)), env)) : f(...a.map(real), env); };
const rng = () => Math.random();
const gauss = () => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
const many = (n, f) => { if (n === undefined) return f(); n = int(n); if (n < 1 || n > 999) err('DOMAIN'); return [...Array(n)].map(f); };
const df = n => n > 0 ? n : err('DOMAIN');
const F = {
  'sin(': [1, 1, each(sin), 'sin(x)', 'Sine'], 'cos(': [1, 1, each(cos), 'cos(x)', 'Cosine'], 'tan(': [1, 1, each(tan), 'tan(x)', 'Tangent'],
  'sin⁻¹(': [1, 1, each(arc(Math.asin, 1)), 'sin⁻¹(x)', 'Inverse sine'], 'cos⁻¹(': [1, 1, each(arc(Math.acos, 1)), 'cos⁻¹(x)', 'Inverse cosine'], 'tan⁻¹(': [1, 1, each(arc(Math.atan)), 'tan⁻¹(x)', 'Inverse tangent'],
  'sec(': [1, 1, each((x, e) => sDiv(1, cos(x, e))), 'sec(x)', 'Secant'], 'csc(': [1, 1, each((x, e) => sDiv(1, sin(x, e))), 'csc(x)', 'Cosecant'], 'cot(': [1, 1, each((x, e) => sDiv(cos(x, e), sin(x, e))), 'cot(x)', 'Cotangent'],
  'sinh(': [1, 1, r1(x => fin(Math.sinh(x))), 'sinh(x)', 'Hyperbolic sine'], 'cosh(': [1, 1, r1(x => fin(Math.cosh(x))), 'cosh(x)', 'Hyperbolic cosine'], 'tanh(': [1, 1, r1(Math.tanh), 'tanh(x)', 'Hyperbolic tangent'],
  'sinh⁻¹(': [1, 1, r1(Math.asinh), 'sinh⁻¹(x)', 'Inverse hyperbolic sine'], 'cosh⁻¹(': [1, 1, r1(x => fin(Math.acosh(x))), 'cosh⁻¹(x)', 'Inverse hyperbolic cosine'], 'tanh⁻¹(': [1, 1, r1(x => fin(Math.atanh(x))), 'tanh⁻¹(x)', 'Inverse hyperbolic tangent'],
  'ln(': [1, 1, each(cLn), 'ln(x)', 'Natural logarithm'], 'log(': [1, 1, each((x, e) => isN(x) && x > 0 ? Math.log10(x) : sDiv(cLn(x, e), Math.LN10)), 'log(x)', 'Base-10 logarithm'],
  'logBASE(': [2, 2, (a, b, e) => pair((x, y) => { const r = sDiv(cLn(x, e), cLn(y, e)); return isN(r) ? nice2(r) : r; }, a, b), 'logBASE(x,base)', 'Logarithm in any base'],
  '√(': [1, 1, each(sSqrt), '√(x)', 'Square root'], '³√(': [1, 1, each((x, e) => sRoot(3, x, e)), '³√(x)', 'Cube root'],
  'abs(': [1, 1, (v) => isM(v) ? new Mat(v.m.map(r => r.map(cAbs))) : each(cAbs)(v), 'abs(x)', 'Absolute value'],
  'round(': [1, 2, (v, d, e) => { if (e === undefined) { d = 9; } else d = int(d); const f = x => isC(x) ? mk(f(x.re), f(x.im)) : Math.sign(x) * +(Math.round(+(Math.abs(x) + 'e' + d)) + 'e-' + d) || +x.toFixed(d) || 0; return isM(v) ? new Mat(v.m.map(r => r.map(f))) : each(f)(v); }, 'round(x,decimals)', 'Round to decimals'],
  'iPart(': [1, 1, r1(x => Math.sign(x) * floor(Math.abs(x)) || 0), 'iPart(x)', 'Integer part'], 'fPart(': [1, 1, r1(x => +(x - Math.sign(x) * floor(Math.abs(x))).toPrecision(14) || 0), 'fPart(x)', 'Fractional part'],
  'int(': [1, 1, r1(floor), 'int(x)', 'Greatest integer ≤ x'],
  'min(': [1, 2, (a, b, e) => e === undefined ? list(a).length ? Math.min(...a.map(real)) : err('INVALID DIM') : pair((x, y) => Math.min(real(x), real(y)), a, b), 'min(a,b) or min(list)', 'Smallest value'],
  'max(': [1, 2, (a, b, e) => e === undefined ? list(a).length ? Math.max(...a.map(real)) : err('INVALID DIM') : pair((x, y) => Math.max(real(x), real(y)), a, b), 'max(a,b) or max(list)', 'Largest value'],
  'lcm(': [2, 2, (a, b) => pair((x, y) => { x = int(x); y = int(y); return x && y ? Math.abs(x * y) / gcd(x, y) : 0; }, a, b), 'lcm(a,b)', 'Least common multiple'],
  'gcd(': [2, 2, (a, b) => pair((x, y) => gcd(int(x), int(y)), a, b), 'gcd(a,b)', 'Greatest common divisor'],
  'remainder(': [2, 2, (a, b) => pair((x, y) => { x = int(x); y = int(y); if (!y) err('DIVIDE BY 0'); return x % y || 0; }, a, b), 'remainder(a,b)', 'Remainder of a÷b'],
  'factor(': [1, 1, x => { let n = int(x); if (n < 2 || n > 9e15) err('DOMAIN'); const r = []; for (let p = 2; p * p <= n && p < 1e8; p += p > 2 ? 2 : 1) { let k = 0; while (n % p === 0) { n /= p; k++; } if (k) r.push(p + (k > 1 ? '^' + k : '')); } if (n > 1) r.push(n); return r.join('×'); }, 'factor(n)', 'Prime factorization'],
  'isPrime(': [1, 1, r1(n => { n = int(n); if (n < 2) return 0; for (let p = 2; p * p <= n; p++) if (n % p === 0) return 0; return 1; }), 'isPrime(n)', '1 if n is prime, else 0'],
  'conj(': [1, 1, each(z => isC(z) ? new Cx(z.re, -z.im) : z), 'conj(z)', 'Complex conjugate'], 'real(': [1, 1, each(z => cx(z).re), 'real(z)', 'Real part'], 'imag(': [1, 1, each(z => cx(z).im), 'imag(z)', 'Imaginary part'], 'angle(': [1, 1, each((z, e) => unrad(cArg(z), e)), 'angle(z)', 'Polar angle of z'],
  'not(': [1, 1, r1(x => +!x), 'not(x)', 'Logical not'],
  'sum(': [1, 3, (l, a, b, e) => { [l, a, b] = rngs(l, a, b, e); return sum(l.slice(a - 1, b)); }, 'sum(list[,start,end])', 'Sum of a list'], 'prod(': [1, 3, (l, a, b, e) => { [l, a, b] = rngs(l, a, b, e); return l.slice(a - 1, b).reduce(sMul, 1); }, 'prod(list[,start,end])', 'Product of a list'],
  'mean(': [1, 2, (l, f, e) => mean(expand(list(l).map(real), e === undefined ? null : list(f))), 'mean(list[,freq])', 'Average'], 'median(': [1, 2, (l, f, e) => med(expand(list(l).map(real), e === undefined ? null : list(f))), 'median(list[,freq])', 'Middle value'],
  'stdDev(': [1, 2, (l, f, e) => { l = expand(list(l).map(real), e === undefined ? null : list(f)); return l.length > 1 ? Math.sqrt(ss(l) / (l.length - 1)) : err('STAT'); }, 'stdDev(list[,freq])', 'Sample standard deviation'], 'variance(': [1, 2, (l, f, e) => { l = expand(list(l).map(real), e === undefined ? null : list(f)); return l.length > 1 ? ss(l) / (l.length - 1) : err('STAT'); }, 'variance(list[,freq])', 'Sample variance'],
  'cumSum(': [1, 1, l => { let s = 0; return list(l).map(v => s = sAdd(s, v)); }, 'cumSum(list)', 'Running totals'], 'ΔList(': [1, 1, l => list(l).slice(1).map((v, i) => sAdd(v, neg(l[i]))), 'ΔList(list)', 'Differences between neighbours'],
  'dim(': [1, 1, v => isM(v) ? [v.m.length, v.m[0].length] : list(v).length, 'dim(list or matrix)', 'Size'],
  'augment(': [2, 2, (a, b) => isM(a) && isM(b) ? (a.m.length === b.m.length ? new Mat(a.m.map((r, i) => r.concat(b.m[i]))) : err('DIM MISMATCH')) : list(a).concat(list(b)), 'augment(a,b)', 'Join two lists or matrices'],
  'randInt(': [2, 3, (a, b, n, e) => { if (e === undefined) n = undefined; a = int(a); b = int(b); if (a > b) [a, b] = [b, a]; return many(n, () => a + Math.floor(rng() * (b - a + 1))); }, 'randInt(low,high[,n])', 'Random whole number'], 'randNorm(': [2, 3, (m, s, n, e) => many(e === undefined ? undefined : n, () => real(m) + real(s) * gauss()), 'randNorm(μ,σ[,n])', 'Random normal value'], 'randBin(': [2, 3, (t, p, n, e) => many(e === undefined ? undefined : n, () => { let k = 0; for (let i = 0; i < int(t); i++) k += rng() < p; return k; }), 'randBin(trials,p[,n])', 'Random binomial value'],
  'det(': [1, 1, m => isM(m) ? mDet(m) : err('DATA TYPE'), 'det(matrix)', 'Determinant'], 'identity(': [1, 1, n => { n = int(n); return n > 0 && n < 51 ? ident(n) : err('INVALID DIM'); }, 'identity(n)', 'Identity matrix'], 'ref(': [1, 1, m => isM(m) ? elim(m).m : err('DATA TYPE'), 'ref(matrix)', 'Row-echelon form'], 'rref(': [1, 1, m => isM(m) ? elim(m, true).m : err('DATA TYPE'), 'rref(matrix)', 'Reduced row-echelon form'],
  'R▸Pr(': [2, 2, all((x, y) => Math.hypot(x, y)), 'R▸Pr(x,y)', 'Polar radius from x, y'], 'R▸Pθ(': [2, 2, all((x, y, e) => unrad(Math.atan2(y, x), e)), 'R▸Pθ(x,y)', 'Polar angle from x, y'], 'P▸Rx(': [2, 2, all((r, t, e) => r * cos(t, e)), 'P▸Rx(r,θ)', 'x from polar'], 'P▸Ry(': [2, 2, all((r, t, e) => r * sin(t, e)), 'P▸Ry(r,θ)', 'y from polar'],
  'normalpdf(': [1, 3, all((...a) => { a.pop(); return D.npdf(...a); }), 'normalpdf(x[,μ,σ])', 'Normal density'], 'normalcdf(': [2, 4, all((...a) => { a.pop(); return D.ncdf(...a); }), 'normalcdf(low,high[,μ,σ])', 'Normal probability between bounds'], 'invNorm(': [1, 3, all((...a) => { a.pop(); return D.invN(...a); }), 'invNorm(area[,μ,σ])', 'Value with this area to its left'],
  'invT(': [2, 2, all((p, n) => D.invT(p, df(n))), 'invT(area,df)', 't with this area to its left'], 'tpdf(': [2, 2, all((x, n) => D.tpdf(x, df(n))), 'tpdf(x,df)', 't density'], 'tcdf(': [3, 3, all((a, b, n) => D.tcdf(a, b, df(n))), 'tcdf(low,high,df)', 't probability'],
  'χ²pdf(': [2, 2, all((x, n) => D.xpdf(x, df(n))), 'χ²pdf(x,df)', 'Chi-square density'], 'χ²cdf(': [3, 3, all((a, b, n) => D.xcdf(a, b, df(n))), 'χ²cdf(low,high,df)', 'Chi-square probability'], 'Fpdf(': [3, 3, all((x, a, b) => D.fpdf(x, df(a), df(b))), 'Fpdf(x,df1,df2)', 'F density'], 'Fcdf(': [4, 4, all((l, h, a, b) => D.fcdf(l, h, df(a), df(b))), 'Fcdf(low,high,df1,df2)', 'F probability'],
  'binompdf(': [2, 3, (n, p, k, e) => { n = int(n); if (e === undefined) return [...Array(n + 1)].map((_, i) => D.bpdf(n, real(p), i)); return each(i => D.bpdf(n, real(p), int(i)))(k); }, 'binompdf(n,p[,x])', 'Probability of exactly x successes'], 'binomcdf(': [2, 3, (n, p, k, e) => { n = int(n); const c = j => cum(i => D.bpdf(n, real(p), i), Math.min(n, int(j))); return e === undefined ? [...Array(n + 1)].map((_, i) => c(i)) : each(c)(k); }, 'binomcdf(n,p[,x])', 'Probability of x or fewer successes'],
  'poissonpdf(': [2, 2, (m, k) => each(i => D.ppdf(df(real(m)), int(i)))(k), 'poissonpdf(μ,x)', 'Poisson probability of x'], 'poissoncdf(': [2, 2, (m, k) => each(i => cum(j => D.ppdf(df(real(m)), j), int(i)))(k), 'poissoncdf(μ,x)', 'Poisson probability of x or fewer'], 'geometpdf(': [2, 2, (p, k) => each(i => int(i) < 1 ? 0 : p * (1 - p) ** (i - 1))(k), 'geometpdf(p,x)', 'First success on trial x'], 'geometcdf(': [2, 2, (p, k) => each(i => int(i) < 1 ? 0 : 1 - (1 - p) ** i)(k), 'geometcdf(p,x)', 'First success by trial x'],
  'npv(': [3, 3, (r, c0, l) => list(l).reduce((s, c, i) => s + c / (1 + r / 100) ** (i + 1), c0), 'npv(rate%,CF0,{CF})', 'Net present value'], 'irr(': [2, 2, (c0, l) => solve(r => list(l).reduce((s, c, i) => s + c / (1 + r / 100) ** (i + 1), c0), 5), 'irr(CF0,{CF})', 'Internal rate of return, %'],
};
const nice2 = r => { const q = Math.round(r); return Math.abs(r - q) < 1e-13 * Math.max(1, Math.abs(r)) ? q : r; };
const rngs = (l, a, b, e) => { list(l); if (a !== undefined && !isN(a)) return [l, 1, l.length]; if (b !== undefined && !isN(b)) b = l.length; return [l, a || 1, b || l.length]; };
/* functions whose first argument is an expression, not a value */
const LAZY = {
  'nDeriv(': [3, 4, 'nDeriv(expression,variable,value)', 'Derivative at a point'], 'fnInt(': [4, 4, 'fnInt(expression,variable,low,high)', 'Definite integral'],
  'Σ(': [4, 4, 'Σ(expression,variable,first,last)', 'Summation'], 'Π(': [4, 4, 'Π(expression,variable,first,last)', 'Product'],
  'seq(': [4, 5, 'seq(expression,variable,first,last[,step])', 'Build a list'], 'solve(': [3, 3, 'solve(expression,variable,guess)', 'Value that makes expression = 0'],
  'fMin(': [4, 4, 'fMin(expression,variable,low,high)', 'x at the minimum'], 'fMax(': [4, 4, 'fMax(expression,variable,low,high)', 'x at the maximum'],
};
const CMD = {
  'SortA(': [1, 1, 'SortA(L₁)', 'Sort a list, smallest first'], 'SortD(': [1, 1, 'SortD(L₁)', 'Sort a list, largest first'],
  'Line(': [4, 4, 'Line(x1,y1,x2,y2)', 'Draw a segment on the graph'], 'Circle(': [3, 3, 'Circle(x,y,radius)', 'Draw a circle'], 'Tangent(': [2, 2, 'Tangent(expression,x)', 'Draw a tangent line'], 'DrawF(': [1, 1, 'DrawF(expression)', 'Draw a function once'], 'DrawInv(': [1, 1, 'DrawInv(expression)', 'Draw the inverse'], 'Shade(': [2, 4, 'Shade(lower,upper[,xleft,xright])', 'Shade between curves'], 'Horizontal(': [1, 1, 'Horizontal(y)', 'Draw a horizontal line'], 'Vertical(': [1, 1, 'Vertical(x)', 'Draw a vertical line'], 'Pt(': [2, 2, 'Pt(x,y)', 'Draw a point'],
};
const WORDS = ['ClrDraw', 'ClrHome', 'Ans', 'rand', 'and', 'or', 'xor', 'nPr', 'nCr', '▸Frac', '▸Dec', '▸Rect', '▸Polar', '▸DMS', '⁻¹', 'ˣ√', 'x̄', 'ȳ', 'Σx²', 'Σx', 'Σy²', 'Σy', 'Σxy', 'Sx', 'Sy', 'σx', 'σy', 'r²', 'RegEQ',
  'Xmin', 'Xmax', 'Xscl', 'Ymin', 'Ymax', 'Yscl', 'Tmin', 'Tmax', 'Tstep', 'θmin', 'θmax', 'θstep', 'TblStart', 'ΔTbl'];
const SUBS = '₁₂₃₄₅₆₇₈';
for (const s of SUBS) WORDS.push('Y' + s); for (const s of SUBS.slice(0, 6)) WORDS.push('L' + s, 'r' + s, 'X' + s + 'ᴛ', 'Y' + s + 'ᴛ');
for (const c of 'ABCDEF') WORDS.push(`[${c}]`);
const NAMES = [...Object.keys(F), ...Object.keys(LAZY), ...Object.keys(CMD), ...WORDS].sort((a, b) => b.length - a.length);
const BY = {}; NAMES.forEach(n => (BY[n[0]] = BY[n[0]] || []).push(n));
const WINV = new Set(['Xmin', 'Xmax', 'Xscl', 'Ymin', 'Ymax', 'Yscl', 'Tmin', 'Tmax', 'Tstep', 'θmin', 'θmax', 'θstep', 'TblStart', 'ΔTbl']);
const STATV = new Set(['x̄', 'ȳ', 'Σx²', 'Σx', 'Σy²', 'Σy', 'Σxy', 'Sx', 'Sy', 'σx', 'σy', 'r²', 'n', 'a', 'b', 'c', 'd', 'r']);
const ALIAS = { '*': '×', '/': '÷', '-': '−' };
const nameAt = (s, i) => (BY[s[i]] || []).find(n => s.startsWith(n, i));
const split = s => { const r = []; for (let i = 0; i < s.length;) { const t = nameAt(s, i) || String.fromCodePoint(s.codePointAt(i)); r.push(t); i += t.length; } return r; };
const tidy = s => s.replace(/<=/g, '≤').replace(/>=/g, '≥').replace(/<>/g, '≠').replace(/->/g, '→').replace(/sqrt\(/g, '√(').replace(/\bpi\b/g, 'π').replace(/theta/g, 'θ');

const lex = s => {
  const o = []; let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === ' ') { i++; continue; }
    if (c === '"') { let j = s.indexOf('"', i + 1); if (j < 0) j = s.length; o.push({ k: 'str', v: s.slice(i + 1, j), p: i }); i = j + 1; continue; }
    const m = /^(\d+\.?\d*|\.\d+)(ᴇ[⁻−-]?\d+)?/.exec(s.slice(i, i + 60)) || /^()(ᴇ[⁻−-]?\d+)/.exec(s.slice(i, i + 8));
    if (m) { if (s[i + m[0].length] === '.') err('SYNTAX', i + m[0].length); o.push({ k: 'num', v: +((m[1] || '1') + (m[2] || '').replace('ᴇ', 'e').replace(/[⁻−]/, '-')), s: m[0], p: i }); i += m[0].length; continue; }
    const n = nameAt(s, i); if (n) { o.push({ k: n.endsWith('(') ? 'fn' : 'w', v: n, p: i }); i += n.length; continue; }
    if (/[A-Zθ]/.test(c)) o.push({ k: 'var', v: c, p: i }); else if (/[abcdnr]/.test(c)) o.push({ k: 'w', v: c, p: i });
    else if ('πei'.includes(c)) o.push({ k: 'const', v: c, p: i }); else if ('+−×÷^()²³!°ʳᵀ%=≠<>≤≥→,{}[]⁻*/-'.includes(c)) o.push({ k: 'op', v: ALIAS[c] || c, p: i });
    else err('SYNTAX', i); i++;
  }
  o.push({ k: 'end', v: 'end', p: s.length }); return o;
};

const parse = s => {
  const T = lex(s); let i = 0; const pk = () => T[i], is = v => T[i].v === v && T[i].k !== 'str' && T[i].k !== 'num', bad = () => err('SYNTAX', pk().p);
  const eat = v => is(v) ? (i++, true) : false; const close = v => { if (!eat(v) && pk().k !== 'end' && !is('→')) bad(); };
  const starts = () => { const t = pk(); return ['num', 'var', 'const', 'fn'].includes(t.k) || (t.k === 'op' && '({['.includes(t.v)) || (t.k === 'w' && !/^(and|or|xor|nPr|nCr|▸.*|⁻¹|ˣ√)$/.test(t.v)); };
  const left = (next, ops, mk) => () => { let a = next(); for (;;) { const t = pk(); if (t.k === 'str' || t.k === 'num' || !ops.includes(t.v)) return a; i++; a = mk(t, a, next()); } };
  const bin = (t, a, b) => ({ t: 'bin', op: t.v === '⁻' ? '−' : t.v, a, b, p: t.p });
  const args = () => { const a = []; if (eat(')')) return a; do a.push(expr()); while (eat(',')); close(')'); return a; };
  const primary = () => {
    const t = pk(); i++;
    if (t.k === 'num') return { t: 'num', v: t.v, s: t.s, p: t.p };
    if (t.k === 'str') return { t: 'str', v: t.v, p: t.p };
    if (t.k === 'const') return { t: 'const', n: t.v, p: t.p };
    if (t.k === 'var') return { t: 'var', n: t.v, p: t.p };
    if (t.k === 'fn') {
      const a = args(), d = F[t.v] || LAZY[t.v] || CMD[t.v]; if (a.length < d[0] || a.length > d[1]) err('ARGUMENT', t.p);
      if (t.v in LAZY && a[1].t !== 'var') err('ARGUMENT', a[1].p);
      return { t: 'call', n: t.v, a, p: t.p };
    }
    if (t.v === '(') { const e = expr(); close(')'); return { t: 'paren', a: e, p: t.p }; }
    if (t.v === '{') { const a = []; do a.push(expr()); while (eat(',')); close('}'); return { t: 'list', a, p: t.p }; }
    if (t.v === '[') { const rows = []; while (eat('[')) { const r = []; do r.push(expr()); while (eat(',')); close(']'); rows.push(r); eat(','); } close(']'); if (!rows.length) err('SYNTAX', t.p); return { t: 'mat', rows, p: t.p }; }
    if (t.k === 'w') {
      if (/^(ClrDraw|ClrHome)$/.test(t.v)) return { t: 'cmd', n: t.v, p: t.p };
      if (WINV.has(t.v) || STATV.has(t.v) || t.v === 'RegEQ') return { t: 'sys', n: t.v, p: t.p };
      if (/^(L.|\[.\]|Y.|r.|[XY].ᴛ|Ans|rand)$/.test(t.v)) { const n = { t: 'ref', n: t.v, p: t.p }; if (is('(')) { i++; n.a = args(); } return n; }
    }
    i--; bad();
  };
  const postfix = () => { let a = primary(); while (pk().k !== 'str' && pk().k !== 'num' && ['²', '³', '⁻¹', '!', '°', 'ʳ', 'ᵀ', '%'].includes(pk().v)) a = { t: 'post', op: T[i++].v, a, p: a.p }; return a; };
  const power = () => { const a = postfix(); if (is('^')) { const t = T[i++]; return { t: 'bin', op: '^', a, b: is('⁻') || is('−') ? unary() : power(), p: t.p }; } if (is('ˣ√')) { const t = T[i++]; return { t: 'bin', op: 'ˣ√', a, b: is('⁻') ? unary() : power(), p: t.p }; } return a; };
  const unary = () => is('⁻') || is('−') ? { t: 'neg', p: T[i++].p, a: unary() } : power();
  const comb = left(unary, ['nPr', 'nCr'], bin);
  const mulx = () => { let a = comb(); for (;;) { const t = pk(); if (t.k === 'op' && (t.v === '×' || t.v === '÷')) { i++; a = bin(t, a, comb()); } else if (starts()) a = { t: 'bin', op: '·', a, b: comb(), p: t.p }; else return a; } };
  const addx = left(mulx, ['+', '−', '⁻'], bin), relx = left(addx, ['=', '≠', '<', '>', '≤', '≥'], bin), andx = left(relx, ['and'], bin), expr = left(andx, ['or', 'xor'], bin);
  let e = expr();
  while (pk().k !== 'end') {
    const t = pk();
    if (is('→')) { i++; const g = pk(); i++; const tg = { t: g.k === 'var' ? 'var' : g.k === 'w' ? 'ref' : bad(), n: g.v, p: g.p }; if (g.k === 'w' && !/^(L.|\[.\]|[Yr].|[XY].ᴛ)$/.test(g.v)) { if (WINV.has(g.v)) tg.t = 'sys'; else err('SYNTAX', g.p); } if (is('(')) { i++; tg.a = args(); } e = { t: 'sto', a: e, to: tg, p: t.p }; }
    else if (/^▸/.test(t.v)) { i++; e = { t: 'conv', op: t.v, a: e, p: t.p }; } else bad();
  }
  return e;
};

/* ---------- compile AST to closures ---------- */
const at = (n, f) => env => { try { return f(env); } catch (e) { if (e instanceof CalcError && e.pos === undefined) e.pos = n.p; throw e; } };
const idx = (v, a) => { const k = a.map(int); if (isM(v)) return k.length === 2 && v.m[k[0] - 1] && v.m[k[0] - 1][k[1] - 1] !== undefined ? v.m[k[0] - 1][k[1] - 1] : err('INVALID DIM'); return k.length === 1 && k[0] >= 1 && k[0] <= v.length ? v[k[0] - 1] : err('INVALID DIM'); };
const withVar = (env, v, f) => { const o = env.vars[v]; try { return f(x => { env.vars[v] = x; }); } finally { env.vars[v] = o; } };
const comp = n => {
  switch (n.t) {
    case 'num': case 'str': { const v = n.v; return () => v; }
    case 'const': { if (n.n === 'i') { const I = new Cx(0, 1); return () => I; } const v = n.n === 'π' ? Math.PI : Math.E; return () => v; }
    case 'var': { const k = n.n; return env => env.vars[k] || 0; }
    case 'paren': return comp(n.a);
    case 'neg': { const a = comp(n.a); return at(n, env => neg(a(env))); }
    case 'list': { const a = n.a.map(comp); return env => a.map(f => { const v = f(env); return isN(v) || isC(v) ? v : err('DATA TYPE', n.p); }); }
    case 'mat': { const r = n.rows.map(q => q.map(comp)); if (r.some(q => q.length !== r[0].length)) err('INVALID DIM', n.p); return env => new Mat(r.map(q => q.map(f => { const v = f(env); return isN(v) || isC(v) ? v : err('DATA TYPE', n.p); }))); }
    case 'post': {
      const a = comp(n.a), op = n.op;
      return at(n, env => { const v = a(env); switch (op) {
        case '²': return isM(v) ? mMul(v, v) : pair(sMul, v, v); case '³': return isM(v) ? mPow(v, 3) : pair(sMul, pair(sMul, v, v), v);
        case '⁻¹': return isM(v) ? mInv(v) : each(x => sDiv(1, x))(v); case '!': return each(x => fact(real(x)))(v); case '%': return each(x => sDiv(x, 100))(v);
        case '°': return each(x => env.mode.ang === 'DEGREE' ? x : real(x) * DR)(v); case 'ʳ': return each(x => env.mode.ang === 'DEGREE' ? real(x) / DR : x)(v);
        case 'ᵀ': return isM(v) ? new Mat(v.m[0].map((_, j) => v.m.map(r => r[j]))) : err('DATA TYPE'); } });
    }
    case 'bin': {
      const a = comp(n.a), b = comp(n.b), op = n.op;
      if (rel[op]) return at(n, env => pair(rel[op], a(env), b(env))); if (logic[op]) return at(n, env => pair(logic[op], a(env), b(env)));
      const f = { '+': add, '−': sub, '×': mul, '·': mul, '÷': div, '^': pow, 'ˣ√': (x, y, e) => pair(sRoot, x, y, e), nPr: (x, y) => pair(nPr, x, y), nCr: (x, y) => pair(nCr, x, y) }[op];
      return at(n, env => f(a(env), b(env), env));
    }
    case 'sys': return at(n, env => { if (n.n === 'RegEQ') return comp(parse(env.regeq || err('UNDEFINED')))(env); const v = WINV.has(n.n) ? env.win[n.n] : (env.stat || {})[n.n]; return v === undefined ? err('UNDEFINED') : v; });
    case 'ref': {
      const a = n.a && n.a.map(comp), k = n.n;
      if (k === 'rand') return env => a ? many(a[0] && a[0](env), rng) : rng();
      if (k === 'Ans') return at(n, env => { const v = env.ans === undefined ? 0 : env.ans; if (!a) return v; const q = a.map(f => f(env)); return isL(v) || isM(v) ? idx(v, q) : mul(v, q[0]); });
      if (k[0] === 'L') return at(n, env => { const v = env.lists[k] || []; if (a) return idx(v, a.map(f => f(env))); return v.length ? v : err('UNDEFINED'); });
      if (k[0] === '[') return at(n, env => { const v = env.mats[k]; if (!v) err('UNDEFINED'); return a ? idx(new Mat(v), a.map(f => f(env))) : new Mat(v); });
      const vn = k[0] === 'r' ? 'θ' : k.endsWith('ᴛ') ? 'T' : 'X';
      return at(n, env => { const f = env.fn(k); if (!f) err('UNDEFINED'); if ((env.depth = (env.depth || 0) + 1) > 40) { env.depth = 0; err('RECURSION'); } try { if (!a) return f(env); const q = a[0](env); return withVar(env, vn, set => each(x => { set(x); return f(env); })(q)); } finally { env.depth--; } });
    }
    case 'call': {
      const a = n.a.map(comp), k = n.n;
      if (k in LAZY) {
        const v = n.a[1].n, f = a[0];
        return at(n, env => withVar(env, v, set => {
          const g = x => { set(x); return real(f(env)); }, p = a.slice(2).map(q => q(env));
          if (k === 'nDeriv(') return each(x => { const r = deriv(g, real(x), p[1]); return Math.abs(r) < 1e-12 ? 0 : +r.toPrecision(12); })(p[0]);
          if (k === 'fnInt(') return +integrate(g, real(p[0]), real(p[1])).toPrecision(14);
          if (k === 'solve(') return solve(g, real(p[0])); if (k === 'fMin(') return minimize(g, real(p[0]), real(p[1])); if (k === 'fMax(') return minimize(x => -g(x), real(p[0]), real(p[1]));
          const st = p[2] === undefined ? 1 : real(p[2]); if (!st) err('DOMAIN'); const cnt = Math.floor((real(p[1]) - real(p[0])) / st + 1e-10) + 1; if (cnt > 1e6 || (k === 'seq(' && cnt > 999)) err('OVERFLOW');
          const vals = []; let acc = k === 'Π(' ? 1 : 0;
          for (let j = 0; j < cnt; j++) { set(p[0] + j * st); const y = f(env); if (k === 'seq(') vals.push(y); else acc = k === 'Σ(' ? add(acc, y) : mul(acc, y); }
          return k === 'seq(' ? vals : acc;
        }));
      }
      if (k in CMD) return at(n, env => {
        if (k.startsWith('Sort')) { const l = n.a[0]; if (l.t !== 'ref' || l.n[0] !== 'L') err('DATA TYPE'); const v = [...a[0](env)].map(real).sort((x, y) => x - y); env.lists[l.n] = k === 'SortA(' ? v : v.reverse(); return 'Done'; }
        const src = i => env.src.slice(n.a[i].p, (n.a[i + 1] ? env.src.lastIndexOf(',', n.a[i + 1].p) : env.src.length));
        const ex = i => { let e = src(i); if (!n.a[i + 1]) { e = split(e); let d = 0, o = ''; for (const t of e) { if (t.endsWith('(')) d++; if (t === ')') { if (!d) break; d--; } o += t; } e = o; } return e; };
        const num = i => real(a[i](env));
        const d = { 'Line(': () => ({ k: 'line', v: [0, 1, 2, 3].map(num) }), 'Circle(': () => ({ k: 'circle', v: [0, 1, 2].map(num) }), 'Tangent(': () => ({ k: 'tan', e: ex(0), v: [num(1)] }), 'DrawF(': () => ({ k: 'f', e: ex(0) }), 'DrawInv(': () => ({ k: 'inv', e: ex(0) }), 'Shade(': () => ({ k: 'shade', e: ex(0), e2: ex(1), v: a.slice(2).map((_, i) => num(i + 2)) }), 'Horizontal(': () => ({ k: 'h', v: [num(0)] }), 'Vertical(': () => ({ k: 'v', v: [num(0)] }), 'Pt(': () => ({ k: 'pt', v: [num(0), num(1)] }) }[k]();
        env.draw(d); return 'Done';
      });
      const f = F[k][2]; return at(n, env => f(...a.map(q => q(env)), env));
    }
    case 'cmd': return env => { env.cmd(n.n); return 'Done'; };
    case 'conv': { const a = comp(n.a), op = n.op; return at(n, env => { const v = a(env); if (op === '▸DMS') return dms(real(v)); return v; }); }
    case 'sto': {
      const a = comp(n.a), to = n.to, ix = to.a && to.a.map(comp);
      return at(n, env => {
        const v = a(env), k = to.n;
        if (to.t === 'var') { if (!isN(v) && !isC(v)) err('DATA TYPE'); env.vars[k] = v; }
        else if (to.t === 'sys') env.win[k] = real(v);
        else if (k[0] === 'L') { const l = env.lists[k] = [...env.lists[k] || []]; if (ix) { const j = int(ix[0](env)); if (j < 1 || j > l.length + 1) err('INVALID DIM'); l[j - 1] = v; } else env.lists[k] = [...list(v)]; }
        else if (k[0] === '[') { if (ix) { idx(new Mat(env.mats[k] || err('UNDEFINED')), ix.map(f => f(env))); env.mats[k][int(ix[0](env)) - 1][int(ix[1](env)) - 1] = v; } else env.mats[k] = isM(v) ? v.m.map(r => [...r]) : err('DATA TYPE'); }
        else { if (typeof v !== 'string') err('DATA TYPE'); env.setFn(k, v); }
        return v;
      });
    }
  }
  err('SYNTAX', n.p);
};
const compile = s => comp(parse(s));
const evaluate = (s, env) => { const n = parse(s); env.src = s; env.depth = 0; return { node: n, value: comp(n)(env) }; };

/* ---------- pretty printer ---------- */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const frac = (a, b) => `<span class="fr"><span>${a}</span><span>${b}</span></span>`;
const rootH = (a, k = '') => `<span class="rt">${k && `<sup>${k}</sup>`}<b>√</b><span>${a}</span></span>`;
const bare = n => n.t === 'paren' ? bare(n.a) : n;
const matH = (rows) => `<span class="mx"><span style="grid-template-columns:repeat(${rows[0].length},auto)">${rows.flat().map(c => `<i>${c}</i>`).join('')}</span></span>`;
const html = n => {
  switch (n.t) {
    case 'num': return esc(n.s); case 'str': return '"' + esc(n.v) + '"'; case 'const': case 'var': case 'sys': case 'cmd': return esc(n.n);
    case 'paren': return `(${html(n.a)})`; case 'neg': return '⁻' + html(n.a);
    case 'list': return '{' + n.a.map(html).join(',') + '}'; case 'mat': return matH(n.rows.map(r => r.map(html)));
    case 'post': return html(n.a) + ({ '⁻¹': '<sup>⁻1</sup>', '²': '<sup>2</sup>', '³': '<sup>3</sup>', 'ᵀ': '<sup>T</sup>' }[n.op] || n.op);
    case 'bin': if (n.op === '÷') return frac(html(bare(n.a)), html(bare(n.b))); if (n.op === '^') return `${html(n.a)}<sup>${html(bare(n.b))}</sup>`; if (n.op === 'ˣ√') return rootH(html(bare(n.b)), html(bare(n.a)));
      return html(n.a) + (n.op === '·' ? (n.b.t === 'num' ? '·' : '') : /^[a-zA-Z]/.test(n.op) ? ` ${n.op} ` : esc(n.op)) + html(n.b);
    case 'ref': return esc(n.n) + (n.a ? `(${n.a.map(html).join(',')})` : '');
    case 'call': { const a = n.a.map(html), k = n.n;
      if (k === '√(') return rootH(a[0]); if (k === '³√(') return rootH(a[0], '3'); if (k === 'abs(') return `|${a[0]}|`; if (k === 'logBASE(') return `log<sub>${a[1]}</sub>(${a[0]})`;
      if (k === 'nDeriv(') return `${frac('d', 'd' + a[1])}(${a[0]})<sub>|${a[1]}=${a[2]}</sub>`; if (k === 'fnInt(') return `<span class="big"><span>${a[3]}</span><b>∫</b><span>${a[2]}</span></span>(${a[0]})d${a[1]}`;
      if (k === 'Σ(' || k === 'Π(') return `<span class="big"><span>${a[3]}</span><b>${k[0]}</b><span>${a[1]}=${a[2]}</span></span>(${a[0]})`;
      return `${esc(k)}${a.join(',')})`; }
    case 'conv': return html(n.a) + n.op; case 'sto': return `${html(n.a)}→${esc(n.to.n)}${n.to.a ? `(${n.to.a.map(html).join(',')})` : ''}`;
  } return '';
};
const exactH = x => { const e = exact(x); if (!e) return null; const a = Math.abs(e.n), body = (a === 1 && (e.pi || e.rad) ? '' : a) + (e.rad ? rootH(e.rad) : '') + (e.pi ? 'π' : ''); return (e.n < 0 ? '⁻' : '') + (e.d > 1 ? frac(body, e.d) : body); };
const exactS = x => { const e = exact(x); if (!e) return null; const a = Math.abs(e.n), body = (a === 1 && (e.pi || e.rad) ? '' : a) + (e.rad ? `√(${e.rad})` : '') + (e.pi ? 'π' : ''); return (e.n < 0 ? '⁻' : '') + body + (e.d > 1 ? '÷' + e.d : ''); };
const valueH = (v, mode, ex) => {
  const one = x => (ex && isN(x) && exactH(x)) || (ex && isC(x) && (exactH(x.re) || exactH(x.im)) && mode.cplx !== 're^θi' ? `${x.re ? exactH(x.re) || fmt(x.re, mode) : ''}${x.im < 0 ? '−' : x.re ? '+' : ''}${exactH(Math.abs(x.im)) || (Math.abs(x.im) === 1 ? '' : fmt(Math.abs(x.im), mode))}i` : esc(show(x, mode)));
  return isM(v) ? matH(v.m.map(r => r.map(one))) : isL(v) ? '{' + v.map(one).join(' ') + '}' : one(v);
};
return { CalcError, Cx, Mat, F, LAZY, CMD, SUBS, parse, compile, evaluate, split, tidy, html, valueH, exactS, exact, toFrac, fmt, show, esc, deriv, integrate, bisect, solve, minimize, nice, oneVar, regress, polyRoots, tvm, elim, D, lgam, add, isC, mean, ss };
})();
if (typeof module !== 'undefined') module.exports = Engine;
