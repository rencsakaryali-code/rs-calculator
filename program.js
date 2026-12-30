/* A small BASIC for calculator programs. io: {disp(value), input(prompt)->Promise<string>, pause(), clear(), stopped()} */
const splitArgs = s => { const o = []; let d = 0, q = false, c = ''; for (const ch of s) { if (ch === '"') q = !q; if (!q) { if ('([{'.includes(ch)) d++; if (')]}'.includes(ch)) d--; if (ch === ',' && d <= 0) { o.push(c); c = ''; continue; } } c += ch; } o.push(c); return o.map(x => x.trim()); };
const splitLines = src => { const o = []; src.split('\n').forEach((line, n) => { let q = false, c = ''; for (const ch of line) { if (ch === '"') q = !q; if (ch === ':' && !q) { o.push({ s: c.trim(), n }); c = ''; } else c += ch; } o.push({ s: c.trim(), n }); }); return o; };
async function runProgram(src, env, io, E = Engine, depth = 0) {
  const L = splitLines(E.tidy(src)), fail = t => { throw new E.CalcError(t); };
  if (depth > 20) fail('RECURSION');
  const ev = s => { const v = E.evaluate(s, env).value; return v; }, num = s => { const v = ev(s); return typeof v === 'number' ? v : fail('DATA TYPE'); };
  const opens = s => /^(For\(|While |Repeat |Then$)/.test(s);
  const skip = (i, els) => { let d = 0; for (; i < L.length; i++) { const s = L[i].s; if (opens(s)) d++; else if (s === 'End') { if (!d) return i; d--; } else if (els && s === 'Else' && !d) return i; } return L.length; };
  const store = async (v, prompt) => { for (;;) { const t = await io.input(prompt); if (io.stopped()) return; if (t.trim() === '') continue; const r = E.evaluate(E.tidy(t) + '→' + v, env).value; void r; return; } };
  const stack = []; let i = 0, steps = 0;
  while (i < L.length) {
    if (io.stopped()) fail('BREAK');
    if (++steps % 1500 === 0) await new Promise(r => setTimeout(r));
    const { s, n } = L[i]; let m;
    try {
      if (!s) i++;
      else if ((m = /^Disp(?: (.*))?$/.exec(s))) { if (m[1]) for (const a of splitArgs(m[1])) io.disp(ev(a)); i++; }
      else if ((m = /^Input (.*)$/.exec(s))) { const a = splitArgs(m[1]); await store(a[a.length - 1], a.length > 1 ? ev(a[0]) : '?'); i++; }
      else if ((m = /^Prompt (.*)$/.exec(s))) { for (const a of splitArgs(m[1])) await store(a, a + '=?'); i++; }
      else if (s === 'Pause' || s.startsWith('Pause ')) { if (s.length > 6) io.disp(ev(s.slice(6))); await io.pause(); i++; }
      else if (s === 'ClrHome') { io.clear(); i++; }
      else if (s === 'Stop') { return 'stop'; } else if (s === 'Return') return;
      else if ((m = /^If (.*)$/.exec(s))) {
        const c = num(m[1]); let j = i + 1; while (L[j] && !L[j].s) j++;
        if (L[j] && L[j].s === 'Then') { if (c) { stack.push({ k: 'then' }); i = j + 1; } else { const e = skip(j + 1, true); if (L[e] && L[e].s === 'Else') stack.push({ k: 'then' }); i = e + 1; } }
        else i = c ? i + 1 : j + 1;
      } else if (s === 'Else') i = skip(i + 1), void 0;
      else if ((m = /^For\((.*?)\)?$/.exec(s))) {
        const body = s.slice(4), a = splitArgs(balance(body)); if (a.length < 3) fail('ARGUMENT');
        const f = { k: 'for', i, v: a[0], to: num(a[2]), st: a[3] ? num(a[3]) : 1 }; if (!f.st) fail('DOMAIN'); env.vars[f.v] = num(a[1]);
        if (f.st > 0 ? env.vars[f.v] <= f.to : env.vars[f.v] >= f.to) { stack.push(f); i++; } else i = skip(i + 1) + 1;
      } else if ((m = /^While (.*)$/.exec(s))) { if (num(m[1])) { stack.push({ k: 'while', i, c: m[1] }); i++; } else i = skip(i + 1) + 1; }
      else if ((m = /^Repeat (.*)$/.exec(s))) { stack.push({ k: 'repeat', i, c: m[1] }); i++; }
      else if (s === 'End') {
        const f = stack.pop() || fail('SYNTAX');
        if (f.k === 'for') { const x = env.vars[f.v] = E.add(env.vars[f.v], f.st); if (f.st > 0 ? x <= f.to + 1e-12 : x >= f.to - 1e-12) { stack.push(f); i = f.i + 1; } else i++; }
        else if (f.k === 'while') i = f.i; else if (f.k === 'repeat') { if (num(f.c)) i++; else { stack.push(f); i = f.i + 1; } } else i++;
      } else if (/^Lbl /.test(s)) i++;
      else if ((m = /^Goto (.*)$/.exec(s))) { const j = L.findIndex(l => l.s === 'Lbl ' + m[1]); if (j < 0) fail('LABEL'); i = j + 1; if (stack.length > 200) stack.splice(0, 100); }
      else if ((m = /^prgm([A-Z0-9θ]+)$/.exec(s))) { const p = env.progs[m[1]]; if (p === undefined) fail('UNDEFINED'); if (await runProgram(p, env, io, E, depth + 1) === 'stop') return 'stop'; i++; }
      else { const v = ev(s); if (typeof v !== 'string') env.ans = v; i++; }
    } catch (e) { if (e instanceof E.CalcError && e.line === undefined) e.line = n; throw e; }
  }
}
const balance = s => { let d = 0; for (let j = 0; j < s.length; j++) { if (s[j] === '(') d++; if (s[j] === ')') { if (!d) return s.slice(0, j); d--; } } return s; };
if (typeof module !== 'undefined') module.exports = { runProgram };
