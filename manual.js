'use strict';
/* The user manual. In text, {id} draws a key and {2nd id} a key with its blue function.
   Blocks: a string is a paragraph; {ex, k, a, tip} is a worked example (k = keys, a = expected screen result);
   try:0 marks examples that would change the person's own data, so they get no "Try it" button; {open} opens a screen. */
const MANUAL = [
  ['Getting started', [
    'Type a calculation the way you would write it, then press {enter}. The answer appears on the right, and a preview shows under the line while you type.',
    { ex: 'A first calculation', k: '1 2 add 5 mul 3 enter', a: '27' },
    '**Blue labels** are second functions. Press {2nd}, then the key below the label. **Green labels** are letters. Press {alpha}, then the key. For several letters in a row, press {2nd alpha} to lock letters on.',
    '{del} erases one item to the left. {clear} empties the line, and pressing it on an empty line clears the history. {on} always returns to the home screen, and so does the back button on Android phones.',
    'Hold an arrow key or {del} to repeat it. Tap anywhere in a line to move the cursor there. {2nd left} and {2nd right} jump to the start and end.',
    'On graphs and tables, the arrows icon in the top corner of the screen hides the keypad for a bigger view. Turning the phone sideways puts the keypad beside the screen.',
  ]],
  ['Everyday math', [
    { ex: 'Fractions', k: '3 div 8 add 1 div 4 enter', a: '0.625', tip: 'An answer with a dotted underline has an exact form. Tap it to see 5/8, and tap again for the decimal. {2nd sto} does the same for the last answer.' },
    { ex: 'Powers', k: '2 pow 1 0 enter', a: '1024' },
    { ex: 'Square roots', k: '2nd sq 5 0 ) enter', a: '7.071067812', tip: 'Tap the answer to see 5√2.' },
    { ex: 'Negative numbers', k: '( neg 5 ) sq enter', a: '25', tip: 'Use {neg} for a negative number and {sub} to subtract. Without the brackets, ⁻5² means ⁻(5²), which is ⁻25.' },
    { ex: 'Scientific notation', k: '6 . 0 2 2nd comma 2 3 enter', a: '6.02ᴇ23', tip: 'ᴇ means “times ten to the power of”.' },
    { ex: 'Sine of 30 degrees', k: 'sin 3 0 2nd apps 1 ) enter', a: '0.5', tip: 'The calculator starts in radians. Add ° as shown here, or switch to DEGREE in {mode} to stop needing it.' },
    { ex: 'Factorial', k: '5 math left left 4 enter', a: '120' },
    { ex: 'Combinations', k: '1 0 math left left 3 3 enter', a: '120', tip: 'Ways to choose 3 from 10. For permutations pick nPr, item 2.' },
    { ex: 'Greatest common divisor', k: 'math right 9 4 8 comma 3 6 ) enter', a: '12' },
    'Percent, rounding, absolute value, prime factors and more are in {math}, under NUM.',
  ]],
  ['Reusing answers', [
    { ex: 'Carry on from the last answer', k: '1 5 mul 4 enter div 3 enter', a: '20', tip: 'Starting a line with + − × ÷ or a power uses the last answer, shown as Ans. {2nd neg} types Ans anywhere.' },
    { ex: 'Save a number under a letter', k: '7 sto alpha math enter 3 alpha math add 1 enter', a: '22', try: 0, tip: 'This saves 7 as A, then works out 3A+1. Letters keep their value until you change them.' },
    'Tap an earlier calculation to put it back on the line so you can change it. {2nd enter} brings back the last one, and pressing it again goes further back. You can also move through the history with {up} and press {enter} to reuse a line.',
    '{2nd x} copies the last answer so you can paste it into another app.',
  ]],
  ['Settings', [
    'Press {mode} to choose number format, decimal places, radians or degrees, graph type, complex numbers and how answers are shown. Tap a choice, or use the arrows.',
    { open: '@mode', l: 'Open settings' },
    'REAL gives an error for the square root of a negative number. Choose a+bi to get complex answers instead.',
  ]],
  ['Graphing', [
    { ex: 'Draw a graph', k: 'y= clear x sq sub 4 graph', a: 'graph', try: 0, tip: 'Type each function on its own line in {y=}. {x} types the X.' },
    '**With your finger:** drag to move, pinch to zoom, and tap a curve to read a point. The small circles mark zeros, high and low points and intersections. Tap one to see its exact position.',
    '**With the keys:** press {trace}, then {left} and {right} to walk along the curve and {up} or {down} to change curve. While tracing, type a number and press {enter} to jump to that X.',
    '{zoom} has ready-made views. Standard shows ⁻10 to 10, Fit adjusts the height to your curves, and Previous undoes the last change. {window} sets the edges by hand.',
    '{2nd trace} finds a value, zero, minimum, maximum, intersection, slope or area. Each search picks the point nearest the cursor. For the area, move to the left edge and press {enter}, then to the right edge and press {enter}.',
    'In {y=}, tap the colored line beside a function to change its color, make it thick or dotted, or shade above or below it. Tap the = sign to hide a function without deleting it.',
    'To see the graph and its table side by side, set Screen to GRAPH-TABLE in {mode}. {2nd zoom} turns the grid, axes and marked points on or off. {2nd prgm} draws lines, circles, tangents and shading.',
  ]],
  ['Tables', [
    '{2nd graph} shows the values of your functions. Scroll with your finger or with {up} and {down}. Type a number and press {enter} to start the table there.',
    '{2nd window} sets the first X and the step. Choose Ask there if you want to type each X yourself.',
    { open: '@table', l: 'Open the table' },
  ]],
  ['Solving equations', [
    'Press {apps} and choose what you need. Type values, move down with {enter}, and press the blue button.',
    '**Equation solver** takes a left and a right side and finds the solution nearest your guess. Change the guess to find others. If there are several letters, pick the one to solve for.',
    '**Polynomial roots** finds every root up to degree 6, including complex ones.',
    '**Systems of equations** solves 2 to 4 linear equations typed as you would write them, such as 2X+3Y=12. The = sign is {alpha neg}.',
    { open: '@apps', l: 'Open apps' },
  ]],
  ['Calculus', [
    { ex: 'Derivative at a point', k: '2nd 7 x sq comma x comma 3 ) enter', a: '6', tip: 'The slope of X² at X=3. The order is expression, variable, value.' },
    { ex: 'Definite integral', k: '2nd 8 x sq comma x comma 0 comma 3 ) enter', a: '9', tip: 'The area under X² from 0 to 3. The order is expression, variable, low, high.' },
    { ex: 'Summation', k: '2nd 9 x sq comma x comma 1 comma 5 ) enter', a: '55', tip: 'Adds X² for X from 1 to 5.' },
  ]],
  ['Lists and statistics', [
    { ex: 'Average of some numbers', k: '2nd stat right right 3 2nd ( 4 comma 8 comma 6 2nd ) ) enter', a: '6' },
    'To keep data, press {stat} and pick Edit lists. Type a value and press {enter} to move down. Use the arrows to change list. Tap a list name and press {clear} to empty it.',
    'Press {stat}, then {right} for CALC. 1-Var Stats gives the mean, deviation and quartiles. The Reg items fit a line or curve to L₁ and L₂. “Graph with data” draws the points and the fitted curve together.',
    'TESTS, the next tab, has z and t tests, confidence intervals and chi-square tests.',
    '{2nd y=} sets up scatter plots, line plots, histograms and box plots. Choose Graph it to fit the view to your data.',
    { ex: 'Normal probability', k: '2nd vars 2 neg 1 comma 1 ) enter', a: '0.6826894921', tip: 'The chance of being within one standard deviation. Other distributions are in the same menu.' },
  ]],
  ['Matrices', [
    { ex: 'Determinant', k: '2nd inv right 1 2nd mul 2nd mul 1 comma 2 2nd sub 2nd mul 3 comma 4 2nd sub 2nd sub ) enter', a: '⁻2', tip: 'Each row goes in its own square brackets.' },
    'To save a matrix, press {2nd inv}, go to EDIT and pick a letter. Use the +row and +col buttons to change its size. To use it, press {2nd inv} and pick it under NAMES.',
    '{inv} after a matrix gives its inverse. The MATH tab has transpose, rref and more.',
  ]],
  ['Complex numbers', [
    { ex: 'Multiply two complex numbers', k: '( 2 add 3 2nd . ) ( 1 sub 2nd . ) enter', a: '5+i', tip: '{2nd .} types i.' },
    'The CMPLX tab in {math} has the angle, conjugate and polar form.',
  ]],
  ['Parametric and polar graphs', [
    'In {mode}, set Graph to PARAMETRIC or POLAR. {y=} then shows X and Y pairs, or r. The {x} key types T or θ to match, and {window} gains the T or θ range.',
  ]],
  ['Finance', [
    'For loans, savings and interest, press {apps}, then Finance. Fill in what you know, then tap what to solve for. Money you receive is positive and money you pay is negative.',
    'For a loan of 200,000 at 6% over 30 years, enter N=360, I%=6, PV=200000, FV=0 and P/Y=12, then solve for PMT. The answer is ⁻1199.10 a month.',
  ]],
  ['Units, elements and constants', [
    'All three are in {apps}. In the unit converter, pick a kind of unit, type a value and tap the units. In the periodic table, tap an element to see its details and press {enter} to use its mass. Picking a constant types its value.',
  ]],
  ['Programs', [
    'Press {prgm} to run, edit or create a program. Three samples are included. In the editor, tap the text to use your phone’s keyboard, or tap Commands to pick from a list.',
    'Commands: Disp, Input, Prompt, If, Then, Else, End, For(, While, Repeat, Pause, Lbl, Goto, Stop, Return, ClrHome. Write one per line, or put a colon between them. Press {on} to stop a program.',
    'You can type -> for →, * for ×, / for ÷, and sqrt( for √(.',
  ]],
  ['Colors, vibration and reset', [
    'Press {apps}, then Appearance, to change the case color, use a dark screen and, on phones that support it, turn off key vibration.',
    '{2nd add} clears history, lists or matrices, or resets everything. Your work is saved on this device automatically. Deleting the app deletes it.',
  ]],
];
{
  const keycap = s => { const [a, b] = s.split(' '), id = b || a, k = KB[id], ar = { up: '▲', down: '▼', left: '◀', right: '▶' }[id], cap = i => `<kbd class="${KB[i] ? KB[i][6] || '' : 'f'}">${esc({ up: '▲', down: '▼', left: '◀', right: '▶' }[i] || (KB[i] || [, i])[1])}</kbd>`;
    if (!b) return cap(a); const l = ar ? '' : a === '2nd' ? k[3] : k[5]; return `<span class="kk">${cap(a)}${cap(id)}${l ? `<i class="${a === '2nd' ? 's' : 'a'}">${esc(l)}</i>` : ''}</span>`; };
  const text = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\{(.+?)\}/g, (_, s) => keycap(s));
  const keys = k => { const o = [], a = k.split(' '); for (let i = 0; i < a.length; i++) if (a[i] === '2nd' || a[i] === 'alpha') { o.push(keycap(a[i] + ' ' + a[i + 1])); i++; } else o.push(keycap(a[i])); return o.join(''); };
  const block = b => typeof b === 'string' ? `<p>${text(b)}</p>` : b.open ? `<p><button class="act" type="button" data-open="${b.open}">${b.l}</button></p>`
    : `<div class="ex"><h3>${b.ex}</h3><div class="ks">${keys(b.k)}</div>${b.a === 'graph' ? '' : `<p class="an">Answer: <b>${b.a}</b></p>`}${b.tip ? `<p>${text(b.tip)}</p>` : ''}${b.try === 0 ? '' : `<button class="act" type="button" data-try="${b.k}">Try it</button>`}</div>`;
  const row = (a, b) => `<div class="df"><b>${a}</b><span>${b}</span></div>`;
  const sections = [...MANUAL.map(([t, b]) => [t, b.map(block)]),
    ['Error messages', ['<p>Choose “Go to the error” to put the cursor on the spot that caused it.</p>', ...Object.entries(WHY).map(([k, v]) => row(esc(k), esc(v)))]],
    ['All functions', [`<p>${text('Every function is also in {2nd 0}. Parts in square brackets are optional.')}</p>`, ...[...Object.values(E.F).map(d => [d[3], d[4]]), ...Object.values(E.LAZY).map(d => [d[2], d[3]]), ...Object.values(E.CMD).map(d => [d[2], d[3]])].map(([a, b]) => row(esc(a), esc(b)))]]];
  const el = document.createElement('div'); el.id = 'manual'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'mt');
  el.innerHTML = `<div class="mh"><h1 id="mt">User manual</h1><button type="button" id="mclose">Close</button></div><div class="mb"><input id="msearch" type="search" placeholder="Search the manual" aria-label="Search the manual" autocomplete="off"><div id="mlist">${sections.map(([t, b], i) => `<details ${i ? '' : 'open'}><summary>${t}</summary><div>${b.map(x => `<section>${x}</section>`).join('')}</div></details>`).join('')}</div><p id="mnone" hidden>Nothing found. Try a shorter word.</p></div>`;
  document.body.append(el);
  const calc = $('#calc'), q = $('#msearch'), all = [...el.querySelectorAll('details')]; let demo = 0;
  window.manualOpen = () => !el.hidden;
  window.openManual = () => { demo++; el.hidden = false; calc.inert = true; $('#mclose').focus({ preventScroll: true }); };
  window.closeManual = () => { el.hidden = true; calc.inert = false; q.blur(); };
  /* presses the keys one by one so the person can see where each one is */
  window.playKeys = async (k, wait = 330) => {
    const me = ++demo; mod = ''; go(home); home.sel = -1; home.L.set(''); render();
    for (const id of k.split(' ')) { await new Promise(r => setTimeout(r, wait)); if (me !== demo) return; const b = document.querySelector(`[data-k="${id}"]`); b.classList.add('dn'); setTimeout(() => b.classList.remove('dn'), wait * .6); press(id); }
  };
  $('#pad').addEventListener('pointerdown', () => { demo++; }, true);
  q.addEventListener('input', () => {
    const s = q.value.trim().toLowerCase(); let n = 0;
    all.forEach((d, i) => { const head = d.querySelector('summary').textContent.toLowerCase().includes(s); let hit = 0; d.querySelectorAll('section').forEach(x => { const y = !s || head || x.textContent.toLowerCase().includes(s); x.hidden = !y; if (y) hit++; }); d.hidden = !hit; d.open = s ? !!hit : !i; n += hit; });
    $('#mnone').hidden = n > 0;
  });
  el.addEventListener('click', e => { const t = e.target.closest('button'); if (!t) return; if (t.id === 'mclose') closeManual(); else if (t.dataset.try) { closeManual(); playKeys(t.dataset.try); } else if (t.dataset.open) { closeManual(); send(t.dataset.open); } });
  $('#help').addEventListener('click', openManual);
}
