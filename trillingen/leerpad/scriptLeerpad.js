 
// Shared script for all steps of the learning path.
// The HTML of each step decides WHAT happens through data-attributes:
//   <canvas class="mini" data-highlight="amplitude">   -> animated mass-spring with one concept highlighted
//   <canvas class="graph" data-a="4" data-t="2">        -> static graph for an exercise
//   <div class="question" data-type="choice|number|click"> -> exercise with direct feedback
 
// constants =====================================================================================================================
const WINDOW = 6;         // seconds visible in a graph
const YMAX = 11;          // cm, scale of a graph
const DAMPING = 0.3;      // 1/s, how fast the amplitude decreases when friction is on (button id="damp")
const DRAGMAX = 7;        // cm, how far a student can drag the mass (data-drag); further squeezes the spring too much
 
// ============================================================================================================================
 
// Helper functions ===============================================================================================================
 
// function to format numbers with a comma instead of a dot, and with a specified number of decimal places
function fmt(x, d) {
  const tekst = x.toFixed(d);      // 3.14159 -> "3.14"
  return tekst.replace('.', ',');  // "3.14"  -> "3,14"
}
 
// positions are calculated in cm, but shown to the students in m: 4.2 cm -> "0,042"
function fmtM(cm, d = 3) {
  return fmt(cm / 100, d);
}
 
// read a CSS variable from :root
function css(name){
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}
 
// all colours used on the canvases
function colours(){
  return { spring:css('--spring'), mass:css('--mass'), trace:css('--trace'), eq:css('--eq'),
           help:css('--help'), grid:css('--grid'), muted:css('--muted'), line:css('--line') };
}
 
// give a canvas a sharp pixel buffer (see resize() in the simulations) and return its context
function setupCanvas(canvas){
  const r = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0);
  return ctx;
}
 
// draws an arrow from (x1,y1) to (x2,y2); h = size of the arrow head in px (default 7)
function arrow(ctx, x1, y1, x2, y2, h = 7){
  const a = Math.atan2(y2-y1, x2-x1);
  // the line stops at the base of the head, so a thick line does not cover the tip
  const xs = x2 - 0.8*h*Math.cos(a), ys = y2 - 0.8*h*Math.sin(a);
  ctx.beginPath();
  ctx.moveTo(x1,y1);
  ctx.lineTo(xs,ys);
  ctx.stroke();
 
  ctx.beginPath(); ctx.moveTo(x2,y2);
  ctx.lineTo(x2 - h*Math.cos(a-0.45), y2 - h*Math.sin(a-0.45));
  ctx.lineTo(x2 - h*Math.cos(a+0.45), y2 - h*Math.sin(a+0.45)); ctx.closePath(); ctx.fill();
}
 
// draws grid, axes and labels of a y(t) graph between x0 and x1, starting at time tStart; returns the conversion functions
function drawAxes(ctx, c, x0, x1, top, bottom, tStart = 0){
  const midY = (top + bottom) / 2;
  const scale = (bottom - midY - 4) / YMAX;            // px per cm
  const toPx = y => midY - y * scale;
  const tx = t => x0 + (t - tStart) / WINDOW * (x1 - x0);
  const firstS = Math.ceil(tStart);
 
  ctx.strokeStyle = c.grid; ctx.lineWidth = 1;
  for (let s=firstS; s<=tStart+WINDOW; s++){ ctx.beginPath(); ctx.moveTo(tx(s),top); ctx.lineTo(tx(s),bottom); ctx.stroke(); }
  for (let v=-10; v<=10; v+=5){ if(!v) continue; ctx.beginPath(); ctx.moveTo(x0,toPx(v)); ctx.lineTo(x1,toPx(v)); ctx.stroke(); }
 
  // equilibrium line
  ctx.setLineDash([6,6]); ctx.strokeStyle = c.eq; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(x0, midY); ctx.lineTo(x1, midY); ctx.stroke(); ctx.setLineDash([]);
 
  // y-axis and labels
  ctx.strokeStyle = c.muted;
  ctx.beginPath(); ctx.moveTo(x0, top); ctx.lineTo(x0, bottom); ctx.stroke();
  ctx.fillStyle = c.muted; ctx.font = '12px ' + css('--mono'); ctx.textAlign = 'right';
  for (let v=-10; v<=10; v+=5){ ctx.fillText(v ? fmtM(v, 2) : '0', x0-6, toPx(v)+4); }   // axis in m: -0,10 ... 0,10
  ctx.textAlign = 'center';
  for (let s=firstS; s<=tStart+WINDOW; s++){ ctx.fillText(String(s), tx(s), bottom+16); }
  ctx.textAlign = 'left'; ctx.fillText('y (m)', x0+6, top-6);
  ctx.textAlign = 'right'; ctx.fillText('t (s)', x1, bottom+30); ctx.textAlign = 'left';
 
  const toCm = px => (midY - px) / scale;              // inverse of toPx: pixel height -> cm
  return { midY, toPx, toCm, tx };
}
 
// ============================================================================================================================================
 
 
// Progress bar =================================================================================================================
 
const step = +document.body.dataset.step;
const steps = +document.body.dataset.steps;
const progressBar = document.querySelector('.progress-bar');
if (progressBar) progressBar.style.width = (step / steps * 100) + '%';
 
// ============================================================================================================================================
 
 
// Mini simulation: mass-spring with one concept highlighted =====================================================================
 
// every mini simulation on the page gets its own animation (e.g. step 3: a normal one and one with friction)
document.querySelectorAll('canvas.mini').forEach(startMini);
 
function startMini(canvas){
  // which concepts light up: kracht, uitwijking, evenwicht, amplitude, periode, frequentie, cirkel
  // several at once are possible, separated by a space: data-highlight="uitwijking kracht"
  const highlights = (canvas.dataset.highlight || '').split(/\s+/);
  const has = name => highlights.includes(name);
  // buttons, sliders and readouts are searched in the same section as the canvas, so two simulations do not mix
  const scope = canvas.closest('section') || document;
  const byId = id => scope.querySelector('#' + id);
  const sliderA = byId('sA');                           // optional sliders: only present on some steps
  const sliderT = byId('sT');
  const playBtn = byId('play');
  const dampBtn = byId('damp');                         // optional: friction on/off (only on some steps)
 
  let A = sliderA ? +sliderA.value : +(canvas.dataset.a || 5);
  let T = sliderT ? +sliderT.value : +(canvas.dataset.t || 2);
  let phase = 0, t = 0, running = true, hist = [];
  let ctx = setupCanvas(canvas);
 
  // drag mode (data-drag on the canvas): the mass hangs still until the student drags and releases it
  //   'rest' = hangs in the equilibrium position, 'drag' = follows the pointer, 'free' = vibrates
  const draggable = 'drag' in canvas.dataset;
  let mode = draggable ? 'rest' : 'free';
  let dragY = 0;                                         // cm, position while dragging
  let layout = null;                                     // geometry of the last frame, needed to hit the mass with the pointer
 
  // friction (damping): the amplitude decreases a little every frame until the mass hangs still in the equilibrium position
  let damping = false;
  let Astart = A;                                        // amplitude to go back to when friction is switched off again
  if (dampBtn) dampBtn.addEventListener('click', () => {
    damping = !damping;
    dampBtn.textContent = damping ? 'Wrijving: aan' : 'Wrijving: uit';
    dampBtn.classList.toggle('active', damping);
    if (!damping && !draggable) { A = Astart; phase = 0; t = 0; hist = []; }   // without friction: start again with the original amplitude (with data-drag the student just drags again)
  });
 
  function updateLabels(){
    const oA = byId('oA'), oT = byId('oT');
    if (oA) oA.textContent = fmtM(A) + ' m';
    if (oT) oT.textContent = fmt(T,1) + ' s';
  }
 
  if (sliderA) sliderA.addEventListener('input', e => { A = +e.target.value; updateLabels(); if (!running) draw(); });
  if (sliderT) sliderT.addEventListener('input', e => { T = +e.target.value; updateLabels(); if (!running) draw(); });
  if (playBtn) playBtn.addEventListener('click', e => {
    running = !running;
    e.target.textContent = running ? 'Pauze' : 'Start';
    if (running) last = performance.now();
  });
  window.addEventListener('resize', () => { ctx = setupCanvas(canvas); draw(); });
 
  function draw(){
    const W = canvas.clientWidth, H = canvas.clientHeight, c = colours();
    if (W === 0 || H === 0) return;                      // canvas hidden (e.g. behind the prediction): nothing to draw yet
    ctx.clearRect(0,0,W,H);
 
    const devW = Math.max(100, Math.min(180, W*0.24));
    const top = 26, bottom = H - 34;
    const gx0 = devW + 40, gx1 = W - 14;
    const tStart = Math.max(0, t - WINDOW);
 
    // graph (the time window shifts along when t passes WINDOW)
    const g = drawAxes(ctx, c, gx0, gx1, top, bottom, tStart);
    const tx = g.tx;
 
    const y = mode === 'rest' ? 0 : mode === 'drag' ? dragY : A * Math.sin(phase);
    const cx = devW * 0.5, my = g.toPx(y), mh = 30, mw = 42;
    layout = { g, cx, my, mw, mh };
    const radius = g.midY - g.toPx(A);                   // px, only used for the rotating point
 
    if (has('cirkel')) {
      // rotating point on a circle instead of the mass-spring
      ctx.setLineDash([6,6]); ctx.strokeStyle = c.eq; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(8, g.midY); ctx.lineTo(gx0, g.midY); ctx.stroke(); ctx.setLineDash([]);
      drawCircle(c, g, cx, radius);
    } else {
    // spring and mass on the left
    ctx.fillStyle = c.line; ctx.fillRect(cx-40, top-16, 80, 8);
    const s0 = top - 8, s1 = my - mh/2, coils = 10, amp = 12;
    const seg = (s1 - s0 - 16) / (coils*2);
    ctx.beginPath(); ctx.moveTo(cx, s0); ctx.lineTo(cx, s0+8);
    for (let i=0;i<coils*2;i++){ ctx.lineTo(cx + (i%2?-amp:amp), s0 + 8 + seg*(i+0.5)); }
    ctx.lineTo(cx, s1);
    ctx.strokeStyle = c.spring; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.setLineDash([6,6]); ctx.strokeStyle = c.eq; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(8, g.midY); ctx.lineTo(gx0, g.midY); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = c.mass; ctx.fillRect(cx-mw/2, my-mh/2, mw, mh);
    }
 
    // optional: dotted vertical lines at the tops (drawn before the trace, so the trace stays on top)
    if (has('toppen') && mode === 'free') highlightToppen(c, g, gx0, gx1, top, bottom, tStart);
 
    // trace
    ctx.save(); ctx.beginPath(); ctx.rect(gx0, top-2, gx1-gx0, bottom-top+4); ctx.clip();
    ctx.strokeStyle = c.trace; ctx.lineWidth = 2.6; ctx.beginPath();
    let started = false;
    for (const p of hist){ if (p.t < tStart) continue; const X=tx(p.t), Y=g.toPx(p.y); if(!started){ctx.moveTo(X,Y);started=true;} else ctx.lineTo(X,Y); }
    ctx.stroke(); ctx.restore();
 
    // connection line mass -> pen
    const px = tx(t);
    ctx.setLineDash([3,4]); ctx.strokeStyle = c.mass; ctx.lineWidth = 1.2;
    const startX = has('cirkel') ? cx + radius * Math.cos(phase) + 8 : cx + mw/2 + 4;
    ctx.beginPath(); ctx.moveTo(startX, my); ctx.lineTo(px, my); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = c.mass; ctx.beginPath(); ctx.arc(px, my, 5, 0, Math.PI*2); ctx.fill();
 
    // the concept of this step
    ctx.strokeStyle = c.help; ctx.fillStyle = c.help; ctx.lineWidth = 2; ctx.font = '700 13px ' + css('--body');
    if (draggable && mode !== 'free') drawDragHint(cx, my, mh);
        if (has('kracht') && mode === 'free') highlightKracht(g, cx, mw, mh, y, my, has('uitwijking') || has('evenwicht'));   // short label when other drawings are close to the mass
    if (has('uitwijking')) highlightUitwijking(g, cx, mw, px, y, my);   // after the force: the purple y arrow stays on top
    ctx.strokeStyle = c.help; ctx.fillStyle = c.help; ctx.lineWidth = 2; ctx.font = '700 13px ' + css('--body');
    if (has('evenwicht')) highlightEvenwicht(g, cx, mw, mh, gx0, gx1);
    if (has('amplitude')) highlightAmplitude(c, g, cx, mw, gx0, gx1);
    if (has('periode')) highlightPeriode(g, gx0, gx1);
    if (has('frequentie')) highlightFrequentie(g, gx0, top, bottom);
 
    // optional readout of the current displacement (also while dragging)
    const ry = byId('ry');
    if (ry) ry.textContent = fmtM(y);
  }
 
  // hint under the mass while it is not vibrating yet
  function drawDragHint(cx, my, mh){
    if (mode === 'drag') return;
    ctx.fillStyle = css('--muted'); ctx.font = '700 13px ' + css('--body'); ctx.textAlign = 'center';
    ctx.fillText('↕ Sleep mij en laat los', cx, my + mh/2 + 18);
    ctx.textAlign = 'left';
  }
 
  // cirkel: a point turning around a circle; its height is the displacement y, its angle is 360° · t / T
  function drawCircle(c, g, cx, radius){
    const angle = phase % (2*Math.PI);                   // rad, between 0 and 2π
    const degrees = Math.round(angle * 180 / Math.PI);
    const px = cx + radius * Math.cos(angle), py = g.midY - radius * Math.sin(angle);
 
    // circle
    ctx.strokeStyle = c.line; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, g.midY, radius, 0, Math.PI*2); ctx.stroke();
 
    // angle: arc from the start position (right) to the radius, counterclockwise
    ctx.strokeStyle = c.help; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, g.midY, 16, 0, -angle, true); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, g.midY); ctx.lineTo(cx + radius, g.midY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, g.midY); ctx.lineTo(px, py); ctx.stroke();
 
    // the point itself
    ctx.fillStyle = c.mass; ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI*2); ctx.fill();
 
    // labels: angle and part of the vibration
    ctx.fillStyle = c.help; ctx.font = '700 13px ' + css('--body'); ctx.textAlign = 'center';
    ctx.fillText('ω·t = ' + fmt(angle, 2) + ' rad (' + degrees + '°)', cx, g.midY - radius - 10);
    ctx.fillText(Math.round(angle / (2*Math.PI) * 100) + ' % van een volledige cirkel', cx, g.midY + radius + 22);
    ctx.textAlign = 'left';
  }
 
  // kracht: the restoring force on the mass, always pointing to the equilibrium position (F = -k·y)
    // shortLabel = true when the y arrow is drawn too: then the label is just "F", so it does not cover the y arrow
  function highlightKracht(g, cx, mw, mh, y, my, shortLabel = false){
 
    if (Math.abs(y) < 0.3) return;                     // in the equilibrium position the force is 0
    // px, proportional to y: the arrow points to the equilibrium position and stops 5 px before it, so it never crosses the line
    const length = (g.midY - my) - Math.sign(g.midY - my) * 5;
    // the force acts on the mass: the arrow starts in the centre of the block
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, my, 3.5, 0, Math.PI*2); ctx.fill();   // centre of the mass
    ctx.fillStyle = css('--help'); ctx.lineWidth = 4;
    const head = Math.max(8, Math.min(16, Math.abs(length) * 0.5));   // large head, but never longer than the arrow itself
    arrow(ctx, cx, my, cx, my + length, head);
    ctx.lineWidth = 2;
    // label right of the arrow, just outside the mass: F plus the direction, so students notice that it keeps switching
    const label = shortLabel ? 'F' : y > 0 ? 'F ↓ omlaag' : 'F ↑ omhoog';
    ctx.font = '700 14px ' + css('--body');
    const dir = Math.sign(length);
    const ly = my + dir * Math.max(mh/2 + 12, Math.abs(length) * 0.7);   // never on top of the mass
    const lx = shortLabel ? cx + 7 : cx + 10, lw = ctx.measureText(label).width;
    ctx.fillStyle = css('--panel'); ctx.fillRect(lx - 3, ly - 12, lw + 6, 18);   // white background: stays readable on the dotted line
    ctx.fillStyle = css('--help'); ctx.fillText(label, lx, ly + 2);
    ctx.textAlign = 'left';
  }
 
  // uitwijking: arrow from the equilibrium line to the mass (left) and to the pen (graph), with the value
  // own colour (--disp), so it is never confused with the green force arrow
  function highlightUitwijking(g, cx, mw, px, y, my){
    if (Math.abs(y) < 0.3) return;                     // too small to draw an arrow
    const disp = css('--disp');
    ctx.strokeStyle = disp; ctx.fillStyle = disp; ctx.lineWidth = 3;
    ctx.font = '700 13px ' + css('--body');
 
    // arrow right of the mass: from the equilibrium line to the height of the mass
    const ax = cx + mw/2 + 16;
    arrow(ctx, ax, g.midY, ax, my, 10);
    ctx.textAlign = 'left'; ctx.fillText('y', ax + 6, (g.midY + my)/2 + 4);
    ctx.textAlign = 'right';
    // same arrow at the pen in the graph, with the value on a white background
    arrow(ctx, px, g.midY, px, my, 10);
    const label = 'y = ' + fmtM(y) + ' m', lw = ctx.measureText(label).width;
    const ly = y > 0 ? my - 10 : my + 20;
    ctx.fillStyle = css('--panel'); ctx.fillRect(px - 10 - lw - 3, ly - 12, lw + 6, 17);
    ctx.fillStyle = disp; ctx.fillText(label, px - 10, ly);
    ctx.textAlign = 'left'; ctx.lineWidth = 2;
  }
 
  // evenwicht: thick equilibrium line and a ghost of the mass at rest
  function highlightEvenwicht(g, cx, mw, mh, gx0, gx1){
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(8, g.midY); ctx.lineTo(gx1, g.midY); ctx.stroke();
    ctx.setLineDash([4,3]); ctx.lineWidth = 1.5;
    ctx.strokeRect(cx - mw/2, g.midY - mh/2, mw, mh); ctx.setLineDash([]);
    ctx.fillText('evenwichtsstand (y = 0)', gx0 + 8, g.midY - 8);
  }
 
  // amplitude: dashed lines at +A and -A in the graph, arrow from equilibrium to +A at the mass
  function highlightAmplitude(c, g, cx, mw, gx0, gx1){
    const yTop = g.toPx(A), yBottom = g.toPx(-A);
    ctx.setLineDash([4,4]); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(gx0, yTop); ctx.lineTo(gx1, yTop); ctx.moveTo(gx0, yBottom); ctx.lineTo(gx1, yBottom); ctx.stroke();
    ctx.setLineDash([]); ctx.lineWidth = 2;
    ctx.textAlign = 'right'; ctx.fillText('+A = ' + fmtM(A) + ' m', gx1 - 4, yTop - 6); ctx.textAlign = 'left';
    ctx.textAlign = 'right'; ctx.fillText('−A', gx1 - 4, yBottom + 16); ctx.textAlign = 'left';
    const ax = cx - mw/2 - 14;
    arrow(ctx, ax, g.midY, ax, yTop);
    ctx.textAlign = 'right'; ctx.fillText('A', ax - 5, (g.midY + yTop)/2 + 4); ctx.textAlign = 'left';
  }
 
  // toppen: thin dotted vertical line at every top, so students see where the tops fall in time
  // past tops come from the trace itself (correct even after T changed), future tops are predicted with the current T
  function highlightToppen(c, g, gx0, gx1, top, bottom, tStart){
    const back = ((phase - Math.PI/2) % (2*Math.PI) + 2*Math.PI) % (2*Math.PI);   // rad since the last top
    const tLast = t - back * T / (2*Math.PI);                                       // s, time of the last top
    const times = findPeaks().map(p => p.t);
    for (let tp = tLast + T; tp <= tStart + WINDOW; tp += T) times.push(tp);
    ctx.save(); ctx.setLineDash([2,4]); ctx.strokeStyle = c.eq; ctx.lineWidth = 1;
    ctx.beginPath();
    for (const tp of times){
      const X = g.tx(tp);
      if (X < gx0 || X > gx1) continue;
      ctx.moveTo(X, top); ctx.lineTo(X, bottom);
    }
    ctx.stroke(); ctx.restore();
  }
 
  // periode: double arrow between the last two peaks of the trace
  function highlightPeriode(g, gx0, gx1){
    const peaks = findPeaks();
    if (peaks.length < 2) return;
    const p2 = peaks[peaks.length-1], p1 = peaks[peaks.length-2];
    const x1 = g.tx(p1.t), x2 = g.tx(p2.t);
    if (x1 < gx0 || x2 > gx1) return;
    const yy = g.toPx(p1.y) - 14;
    ctx.setLineDash([2,3]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x1, g.toPx(p1.y)); ctx.lineTo(x1, yy-4); ctx.moveTo(x2, g.toPx(p2.y)); ctx.lineTo(x2, yy-4); ctx.stroke();
    ctx.setLineDash([]); ctx.lineWidth = 2;
    arrow(ctx, x1, yy, x2, yy); arrow(ctx, x2, yy, x1, yy);
    ctx.textAlign = 'center'; ctx.fillText('T = ' + fmt(p2.t - p1.t, 1) + ' s', (x1+x2)/2, yy - 7); ctx.textAlign = 'left';
  }
 
  // frequentie: shaded band of the last second, with the number of vibrations per second
  function highlightFrequentie(g, gx0, top, bottom){
    if (t < 1) return;
    const x1 = Math.max(gx0, g.tx(t - 1)), x2 = g.tx(t);
    ctx.globalAlpha = 0.12; ctx.fillRect(x1, top, x2 - x1, bottom - top); ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillText('1 s', (x1+x2)/2, bottom - 8);
    ctx.fillText('f = 1/T = ' + fmt(1/T, 2) + ' Hz', (x1+x2)/2, top + 14);
    ctx.textAlign = 'left';
  }
 
  // tops in the trace: higher than both neighbours
  function findPeaks(){
    const peaks = [];
    for (let i=1; i<hist.length-1; i++){ if (hist[i].y > hist[i-1].y && hist[i].y >= hist[i+1].y && hist[i].y > 0.5) peaks.push(hist[i]); }
    return peaks;
  }
 
  let last = performance.now();
  function tick(now){
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (running && mode === 'free'){
      t += dt; phase += 2*Math.PI*dt/T;
      if (damping) A *= Math.exp(-DAMPING * dt);         // friction takes away a bit of the amplitude
      hist.push({t, y: A * Math.sin(phase)});
      while (hist.length && hist[0].t < t - WINDOW - 1) hist.shift();
    }
    draw();
    requestAnimationFrame(tick);
  }
 
  // dragging the mass with mouse or finger (only with data-drag)
  if (draggable) {
    canvas.classList.add('draggable');
 
    // vertical pointer position -> displacement in cm, limited to -DRAGMAX ... +DRAGMAX
    function pointerToCm(e){
      const r = canvas.getBoundingClientRect();
      return Math.max(-DRAGMAX, Math.min(DRAGMAX, layout.g.toCm(e.clientY - r.top)));
    }
    // true when the pointer is on (or close to) the mass
    function onMass(e){
      if (!layout) return false;
      const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, yy = e.clientY - r.top;
      return Math.abs(x - layout.cx) < layout.mw/2 + 12 && Math.abs(yy - layout.my) < layout.mh/2 + 12;
    }
 
    canvas.addEventListener('pointerdown', e => {
      if (!onMass(e)) return;
      mode = 'drag';
      dragY = pointerToCm(e);
      t = 0; phase = 0; hist = [];                       // new release = new graph
      canvas.setPointerCapture(e.pointerId);             // keep receiving moves, also outside the canvas
    });
    canvas.addEventListener('pointermove', e => {
      if (mode === 'drag') { dragY = pointerToCm(e); return; }
      canvas.style.cursor = onMass(e) ? 'grab' : '';
    });
    function release(){
      if (mode !== 'drag') return;
      if (Math.abs(dragY) < 0.5) { mode = 'rest'; return; }   // hardly moved: just hang still again
      A = dragY; Astart = A; phase = Math.PI / 2;                    // A·sin(π/2) = A: the vibration starts where it was released
      hist = [{ t: 0, y: A }];
      mode = 'free'; running = true; last = performance.now();
      if (playBtn) playBtn.textContent = 'Pauze';
    }
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
  }
 
  updateLabels();
  requestAnimationFrame(tick);
}
 
// ============================================================================================================================================
 
 
// Static graphs for the exercises ================================================================================================
 
// draws y = A·sin(2πt/T) from 0 to WINDOW s, with an optional marker (clicked point); returns the layout
function drawGraph(canvas, marker){
  const ctx = setupCanvas(canvas);
  const W = canvas.clientWidth, H = canvas.clientHeight, c = colours();
  const A = +canvas.dataset.a, T = +canvas.dataset.t;
  ctx.clearRect(0,0,W,H);
 
  const x0 = 44, x1 = W - 14, top = 22, bottom = H - 34;
  const g = drawAxes(ctx, c, x0, x1, top, bottom);
 
  ctx.strokeStyle = c.trace; ctx.lineWidth = 2.6; ctx.beginPath();
  for (let i=0; i<=400; i++){
    const tt = i / 400 * WINDOW, X = g.tx(tt), Y = g.toPx(A * Math.sin(2*Math.PI*tt/T));
    if (i === 0) ctx.moveTo(X,Y); else ctx.lineTo(X,Y);
  }
  ctx.stroke();
 
  if (marker){
    // measuring point: dotted lines to both axes, so the student sees which t and y belong to it
    if (marker.measure){
      ctx.setLineDash([3,4]); ctx.strokeStyle = c.mass; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(g.tx(marker.t), bottom); ctx.lineTo(g.tx(marker.t), g.toPx(marker.y)); ctx.lineTo(x0, g.toPx(marker.y)); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = marker.measure ? c.mass : marker.ok ? css('--ok') : css('--bad');
    ctx.beginPath(); ctx.arc(g.tx(marker.t), g.toPx(marker.y), 6, 0, Math.PI*2); ctx.fill();
  }
  return { x0, x1, A, T };
}
 
const graphs = document.querySelectorAll('canvas.graph');
graphs.forEach(canvas => drawGraph(canvas));
window.addEventListener('resize', () => graphs.forEach(canvas => drawGraph(canvas, canvas.marker)));
 
// ============================================================================================================================================
 
 
// Exercises with direct feedback ===============================================================================================
 
// click targets: which moments count as a correct click, and the feedback for right and wrong
const clickTargets = {
  extreme: {
    test: (y, A) => Math.abs(y) >= 0.9 * A,
    right: y => 'Juist! Hier is de uitwijking ' + fmtM(y) + ' m: dat is een top (+A) of een dal (−A). In beide gevallen is het voorwerp zo ver mogelijk van de evenwichtsstand.',
    wrong: y => 'Hier is de uitwijking maar ' + fmtM(y) + ' m. Zoek een moment waarop het voorwerp zo ver mogelijk van de evenwichtslijn is.'
  },
  zero: {
    test: (y, A) => Math.abs(y) <= 0.1 * A,
    right: y => 'Juist! Hier snijdt de grafiek de evenwichtslijn: het voorwerp gaat door de evenwichtsstand.',
    wrong: y => 'Hier is y = ' + fmtM(y) + ' m. Zoek een punt waar de grafiek de evenwichtslijn (y = 0) snijdt.'
  },
  negative: {
    test: (y, A) => y < -0.1 * A,
    right: y => 'Juist! Hier is de uitwijking ' + fmtM(y) + ' m: het voorwerp zit onder de evenwichtsstand.',
    wrong: y => 'Hier is de uitwijking ' + fmtM(y) + ' m. Zoek een moment waarop de grafiek onder de evenwichtslijn ligt.'
  },
  forceMax: {
    test: (y, A) => Math.abs(y) >= 0.9 * A,
    right: y => 'Juist! Hier is het voorwerp het verst van de evenwichtsstand (y = ' + fmtM(y) + ' m). Daar is de terugroepende kracht het grootst.',
    wrong: y => 'Hier is y = ' + fmtM(y) + ' m. De kracht is het grootst waar het voorwerp het verst van de evenwichtsstand is.'
  },
  min: {
    test: (y, A) => y <= -0.9 * A,
    right: y => 'Juist! Hier is de uitwijking ' + fmtM(y) + ' m, dus −A: zo ver mogelijk onder de evenwichtsstand.',
    wrong: y => 'Hier is de uitwijking ' + fmtM(y) + ' m. Zoek het laagste punt van de grafiek (een dal).'
  }
};
 
const questions = document.querySelectorAll('.question');
questions.forEach(q => {
  if (q.dataset.type === 'choice') setupChoice(q);
  if (q.dataset.type === 'number') setupNumber(q);
  if (q.dataset.type === 'click') setupClick(q);
  if (q.dataset.type === 'text') setupText(q);
});
 
// show feedback under a question and remember whether it was answered correctly
function giveFeedback(q, ok, text){
  const fb = q.querySelector('.feedback');
  fb.textContent = text;
  fb.className = 'feedback ' + (ok ? 'ok' : 'bad');
  if (ok) q.dataset.solved = 'true';
  if (ok) saveAnswer(q, text);                            // remember the correct answer in this browser
  if (ok && q.hasAttribute('data-gate')) openGate();     // gate question answered correctly: show the rest of the step
  if (ok && q.dataset.fills) showMeasurement();           // A or T found: fill it in in the formula under the measuring graph
  checkAllSolved();
}
 
// multiple choice: every button has its own feedback in data-feedback
function setupChoice(q){
  q.querySelectorAll('.options button').forEach(btn => {
    btn.addEventListener('click', e => {
      const ok = e.currentTarget.dataset.value === q.dataset.correct;
      q.querySelectorAll('.options button').forEach(b => b.classList.remove('right', 'wrong'));
      e.currentTarget.classList.add(ok ? 'right' : 'wrong');
      giveFeedback(q, ok, e.currentTarget.dataset.feedback);
    });
  });
}
 
// number: answer within a tolerance, with extra feedback for a known mistake
function setupNumber(q){
  const input = q.querySelector('input');
  const answer = +q.dataset.answer, tol = +q.dataset.tolerance;
 
  function check(){
    const value = parseFloat(input.value.trim().replace('−', '-').replace(',', '.'));
    if (isNaN(value)) { giveFeedback(q, false, 'Vul een getal in.'); return; }
    if (Math.abs(value - answer) <= tol) { giveFeedback(q, true, q.dataset.rightFeedback || 'Juist!'); return; }
    if (value < 0 && q.dataset.negativeFeedback) { giveFeedback(q, false, q.dataset.negativeFeedback); return; }   // e.g. an amplitude is never negative
    if (q.dataset.mistake && Math.abs(value - +q.dataset.mistake) <= tol) { giveFeedback(q, false, q.dataset.mistakeFeedback); return; }
    giveFeedback(q, false, q.dataset.wrongFeedback || 'Niet juist. Kijk nog eens goed naar de grafiek en probeer opnieuw.');
  }
 
  q.querySelector('.check').addEventListener('click', check);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') check(); });
}
 
// text: an open fill-in question; the answer is right when it contains one of the words in data-answers (separated by |)
//   data-mistakes (optional): words of a known wrong answer, with data-mistake-feedback as extra help
function setupText(q){
  const input = q.querySelector('input');
  // lower case, no accents, no punctuation, single spaces: "Naar de Evenwichtsstand!" -> "naar de evenwichtsstand"
  const clean = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const answers = q.dataset.answers.split('|').map(clean);
  const mistakes = (q.dataset.mistakes || '').split('|').map(clean).filter(Boolean);
 
  function check(){
    const value = clean(input.value);
    if (!value) { giveFeedback(q, false, 'Vul eerst een antwoord in.'); return; }
    if (answers.some(a => value.includes(a))) { giveFeedback(q, true, q.dataset.rightFeedback || 'Juist!'); return; }
    if (mistakes.some(m => value.includes(m))) { giveFeedback(q, false, q.dataset.mistakeFeedback); return; }
    giveFeedback(q, false, q.dataset.wrongFeedback || 'Niet juist. Lees de uitleg nog eens en probeer opnieuw.');
  }
 
  q.querySelector('.check').addEventListener('click', check);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') check(); });
}
 
// click: the student clicks a moment on the graph; data-target says which moments are correct
function setupClick(q){
  const target = clickTargets[q.dataset.target];
  const canvas = q.querySelector('canvas.graph');
  const measuring = 'measure' in canvas.dataset;
  if (measuring) setupMeasure(canvas);

  canvas.addEventListener('click', e => {
    if (measuring && q.dataset.solved === 'true') return;  // already solved: the graph is only used to measure
    const layout = drawGraph(canvas);
    const r = canvas.getBoundingClientRect();
    const tClick = measuring ? canvas.marker?.t : (e.clientX - r.left - layout.x0) / (layout.x1 - layout.x0) * WINDOW;
    if (!(tClick >= 0 && tClick <= WINDOW)) return;
    const y = layout.A * Math.sin(2*Math.PI*tClick/layout.T);
    const ok = target.test(y, layout.A);
 
    canvas.marker = { t: tClick, y, ok, measure: measuring };
    drawGraph(canvas, canvas.marker);
    giveFeedback(q, ok, ok ? target.right(y) : target.wrong(y));
  });
}
 
// measuring graph (data-measure on the canvas): click or drag to read y at a moment t, shown in the formula under the graph
const SNAP = 7;                                          // px, close to a top, a dal or the equilibrium line: jump exactly to it

function setupMeasure(canvas){
  let dragging = false;

  function measure(e){
    const layout = drawGraph(canvas);
    const r = canvas.getBoundingClientRect(), pxPerS = (layout.x1 - layout.x0) / WINDOW;
    let t = Math.max(0, Math.min(WINDOW, (e.clientX - r.left - layout.x0) / pxPerS));
    const quarter = layout.T / 4, special = Math.round(t / quarter) * quarter;
    if (special <= WINDOW && Math.abs(special - t) * pxPerS <= SNAP) t = special;
    t = Math.round(t * 100) / 100;                       // y is calculated with the rounded t, so the formula on the page is exact
    canvas.marker = { t, y: layout.A * Math.sin(2*Math.PI*t/layout.T), measure: true };
    drawGraph(canvas, canvas.marker);
    showMeasurement();
  }

  canvas.addEventListener('pointerdown', e => { dragging = true; canvas.setPointerCapture(e.pointerId); measure(e); });
  canvas.addEventListener('pointermove', e => { if (dragging) measure(e); });
  canvas.addEventListener('pointerup', () => { dragging = false; });
  canvas.addEventListener('pointercancel', () => { dragging = false; });
  showMeasurement();
}

// writes the formula under the measuring graph; A and T stay letters until the student has found them (questions with data-fills)
function showMeasurement(){
  const canvas = document.querySelector('canvas[data-measure]');
  if (!canvas) return;
  const found = name => document.querySelector('.question[data-fills="' + name + '"]')?.dataset.solved === 'true';
  const A = found('A') ? fmtM(+canvas.dataset.a) + ' m' : 'A';
  const T = found('T') ? fmt(+canvas.dataset.t, 2) + ' s' : 'T';
  const formula = t => A + ' · sin(2π · ' + t + ' / ' + T + ')';

  const m = canvas.marker;
  let html = '<p>y(t) = ' + formula('t') + '</p>';
  if (m) {
    const t = fmt(m.t, 2) + ' s', y = fmtM(Math.abs(m.y) < 0.05 ? 0 : m.y).replace('-', '−') + ' m';
    html += '<p>y(<b>' + t + '</b>) = ' + formula('<b>' + t + '</b>') + ' = <b>' + y + '</b></p>';
  }
  canvas.parentElement.querySelector('.measure-readout').innerHTML = html;
}

// when every question is solved: show "Stap voltooid" and remember it in this browser
//   questions with data-extra are optional: they do not block the "Volgende" button
function checkAllSolved(){
  const allSolved = [...questions].every(q => q.dataset.solved === 'true' || 'extra' in q.dataset);
  if (!allSolved) return;
  document.querySelector('.done').hidden = false;
  unlockNext();                                           // all exercises solved: the "Volgende" button may be used
  try { localStorage.setItem('leerpad-stap-' + step, 'done'); } catch (e) { /* storage not available: no problem */ }
 
  // last step (eindcheck) solved: unlock the simulations (same key as in ../scriptUnlock.js)
  if (step === steps) {
    try { localStorage.setItem('leerpad-voltooid', 'ja'); } catch (e) { /* storage not available: no problem */ }
  }
}
 
// ============================================================================================================================================
 
 
// Overview of the finished steps (only on the last step) =========================================================================
 
const overview = document.querySelector('.overview');
if (overview) {
  overview.querySelectorAll('li').forEach(li => {
    let done = false;
    try { done = localStorage.getItem('leerpad-stap-' + li.dataset.step) === 'done'; } catch (e) { /* storage not available */ }
    li.classList.add(done ? 'is-done' : 'not-done');
  });
}
 
 
// ============================================================================================================================================
 
 
// Prediction first: the rest of the step stays hidden until the student has made a prediction ===========================================
//   two forms: write a sentence (textarea + button) or click one of the options (.options buttons, every choice is accepted)
 
const predictBox = document.querySelector('.predict-answer');
if (predictBox) {
  const field = predictBox.querySelector('textarea');
  const saveBtn = predictBox.querySelector('button.primary');
  const options = predictBox.querySelectorAll('.options button');
  const msg = predictBox.querySelector('.feedback');
  const key = 'leerpad-voorspelling-' + step;
  // everything after the section with the prediction (simulation, theory, exercises, navigation)
  const rest = [];
  let el = predictBox.closest('section').nextElementSibling;
  while (el) { rest.push(el); el = el.nextElementSibling; }
 
  // lock the prediction and show the rest of the step
  function unlock(){
    if (field) { field.readOnly = true; saveBtn.hidden = true; }
    options.forEach(b => b.disabled = true);
    msg.textContent = 'Voorspelling vastgelegd. Bekijk nu de simulatie en de uitleg: klopte je voorspelling?';
    msg.className = 'feedback ok';
    rest.forEach(r => r.hidden = false);
    window.dispatchEvent(new Event('resize'));          // canvases were hidden (size 0): let them redraw at their real size
  }
 
  // a prediction counts when it looks like a real sentence:
  //   at least 4 different words of 2+ letters, 20+ characters, no letter 4 times in a row ("sssss"),
  //   and almost every word contains a vowel (so no "sdfg qwrt ...")
  function looksLikeSentence(text){
    const words = (text.toLowerCase().match(/[a-zà-ÿ]{2,}/g) || []);
    const different = new Set(words).size;
    const withVowel = words.filter(w => /[aeiouyàâäéèêëïîôöüû]/.test(w)).length;
    return text.length >= 20
        && different >= 4
        && !/(.)\1{3,}/i.test(text)
        && withVowel >= 0.8 * words.length;
  }
 
  // click form: mark the chosen option and remember it
  options.forEach(btn => btn.addEventListener('click', () => {
    btn.classList.add('picked');
    try { localStorage.setItem(key, btn.dataset.value); } catch (e) { /* storage not available: no problem */ }
    unlock();
  }));
 
  // write form: only a real sentence is accepted
  if (saveBtn) saveBtn.addEventListener('click', () => {
    const text = field.value.trim();
    if (!looksLikeSentence(text)) {
      msg.textContent = 'Schrijf een echte, volledige zin: wat denk jij dat er gebeurt, en waarom?';
      msg.className = 'feedback bad';
      return;
    }
    try { localStorage.setItem(key, text); } catch (e) { /* storage not available: no problem */ }
    unlock();
  });
 
  // already predicted before in this browser: show the old prediction and the rest of the step
  let saved = null;
  try { saved = localStorage.getItem(key); } catch (e) { /* storage not available */ }
  if (saved) {
    if (field) field.value = saved;
    options.forEach(b => b.classList.toggle('picked', b.dataset.value === saved));
    unlock();
  }
  else rest.forEach(r => r.hidden = true);
}
 
 
 
 
// Question first: a question with data-gate must be answered correctly before the rest of the step appears ===========================
 
const gateQuestion = document.querySelector('.question[data-gate]');
const gateRest = [];                                      // everything after the section with the gate question
if (gateQuestion) {
  let el = gateQuestion.closest('section').nextElementSibling;
  while (el) { gateRest.push(el); el = el.nextElementSibling; }
  // already answered correctly before in this browser: show everything immediately
  let passed = null;
  try { passed = localStorage.getItem('leerpad-poort-' + step); } catch (e) { /* storage not available */ }
  if (!passed) gateRest.forEach(r => r.hidden = true);
}
 
function openGate(){
  try { localStorage.setItem('leerpad-poort-' + step, 'true'); } catch (e) { /* storage not available: no problem */ }
  gateRest.forEach(r => r.hidden = false);
  window.dispatchEvent(new Event('resize'));              // canvases were hidden (size 0): let them redraw at their real size
}
 


// Remember correct answers: when the student comes back, the solved exercises are filled in again ===================================

const answersKey = 'leerpad-antwoorden-' + step;

// read all saved answers of this step: { "0": { value: ..., text: ... }, "2": {...} } (key = number of the question on the page)
function loadAnswers(){
  try { return JSON.parse(localStorage.getItem(answersKey)) || {}; } catch (e) { return {}; }
}

// save one correct answer: what the student chose or typed, and the feedback text
function saveAnswer(q, text){
  const index = [...questions].indexOf(q);
  let value = null;
  if (q.dataset.type === 'choice') value = q.querySelector('.options button.right')?.dataset.value;
  if (q.dataset.type === 'number' || q.dataset.type === 'text') value = q.querySelector('input').value;
  if (q.dataset.type === 'click') value = q.querySelector('canvas.graph').marker?.t;
  const saved = loadAnswers();
  saved[index] = { value, text };
  try { localStorage.setItem(answersKey, JSON.stringify(saved)); } catch (e) { /* storage not available: no problem */ }
}

// put a saved answer back on the page, exactly as if the student just answered it
function restoreAnswer(q, answer){
  if (q.dataset.type === 'choice') {
    q.querySelector('.options button[data-value="' + answer.value + '"]')?.classList.add('right');
  }
  if (q.dataset.type === 'number' || q.dataset.type === 'text') {
    q.querySelector('input').value = answer.value;
  }
  if (q.dataset.type === 'click' && answer.value != null) {
    const canvas = q.querySelector('canvas.graph');
    const layout = drawGraph(canvas);
    const y = layout.A * Math.sin(2*Math.PI*answer.value/layout.T);
    canvas.marker = { t: answer.value, y, ok: true, measure: 'measure' in canvas.dataset };
    drawGraph(canvas, canvas.marker);
    showMeasurement();
  }
  giveFeedback(q, true, answer.text);
}


// Exercises first: the "Volgende" button stays locked until every exercise of this step is solved ===================================

const nextLink = document.querySelector('.nav .btn.primary');
const nextHint = document.createElement('p');            // short message, only shown when the student clicks the locked button
nextHint.className = 'nav-hint';
nextHint.hidden = true;
nextHint.textContent = 'Los eerst alle oefeningen juist op om naar de volgende stap te gaan. Een extra oefening mag je overslaan.';

if (nextLink && questions.length) {
  document.querySelector('.nav').after(nextHint);
  nextLink.classList.add('locked');
  nextLink.setAttribute('aria-disabled', 'true');
  nextLink.addEventListener('click', e => {
    if (!nextLink.classList.contains('locked')) return;
    e.preventDefault();
    nextHint.hidden = false;
    // bring the student to the first exercise that is not solved yet
    const open = [...questions].find(q => q.dataset.solved !== 'true');
    if (open) open.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
}

function unlockNext(){
  if (!nextLink) return;
  nextLink.classList.remove('locked');
  nextLink.setAttribute('aria-disabled', 'false');
  nextHint.hidden = true;
}

// fill in the answers that were already correct (this also unlocks "Volgende" when everything was solved)
const savedAnswers = loadAnswers();
questions.forEach((q, i) => { if (savedAnswers[i]) restoreAnswer(q, savedAnswers[i]); });
