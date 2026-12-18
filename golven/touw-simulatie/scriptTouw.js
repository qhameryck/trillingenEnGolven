// Demo for the teacher (shown on the projector): a rope attached to a mass-spring.
// Every point of the rope copies the movement of the mass, a bit later: the vibration travels, the rope does not.

// constants =====================================================================================================================
const ROPE_TIME = 4;      // s, time the wave needs to travel the full length of the rope
const ROPE_DRAGMAX = 0.22; // fraction of the canvas height, how far the mass can be dragged
const ROPE_DOTS = 34;     // number of dots on the rope
const RED_DOT = 0.55;     // position of the red dot, as a fraction of the rope length

// ============================================================================================================================


// Helper functions ===============================================================================================================

// read a CSS variable from :root
function cssVar(name){
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

// give a canvas a sharp pixel buffer and return its context
function sharpCanvas(canvas){
  const r = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0);
  return ctx;
}

// ============================================================================================================================


// Rope simulation: the vibration of the mass travels through the rope =======================================================

document.querySelectorAll('canvas.rope').forEach(startRope);

function startRope(canvas){
  // buttons are searched in the same section as the canvas
  const scope = canvas.closest('section') || document;
  const playBtn = scope.querySelector('#ropePlay');
  const resetBtn = scope.querySelector('#ropeReset');
  const fastBtn = scope.querySelector('#ropeFast');
  const followBtn = scope.querySelector('#ropeFollow');
  const speedSel = scope.querySelector('#ropeSpeed');      // playback speed: 1, 0.5 or 0.25 (slow motion)

  let T = 2;                      // s, period of the mass
  let A = 0;                      // px, amplitude (set by where the student releases the mass)
  let phase = 0, t = 0, running = true;
  let follow = true;              // show the red dot and its track
  let hist = [{ t: 0, y: 0 }];    // movement of the mass: every point of the rope copies this, delayed
  let mode = 'rest';              // 'rest' = hangs still, 'drag' = follows the pointer, 'free' = vibrates
  let dragY = 0, layout = null;
  let ctx = sharpCanvas(canvas);
  canvas.classList.add('draggable');
  window.addEventListener('resize', () => { ctx = sharpCanvas(canvas); draw(); });

  // position of the mass at an earlier moment (linear interpolation in the history)
  function sourceAt(time){
    if (time <= hist[0].t) return hist[0].y;
    for (let i = hist.length - 1; i > 0; i--){
      if (hist[i-1].t <= time){
        const a = hist[i-1], b = hist[i], f = (time - a.t) / ((b.t - a.t) || 1);
        return a.y + f * (b.y - a.y);
      }
    }
    return 0;
  }

  function massY(){
    return mode === 'rest' ? 0 : mode === 'drag' ? dragY : A * Math.sin(phase);
  }

  function draw(){
    const W = canvas.clientWidth, H = canvas.clientHeight;
    if (W === 0 || H === 0) return;                      // canvas hidden (behind the prediction): nothing to draw yet
    ctx.clearRect(0,0,W,H);
    const spring = cssVar('--spring'), mass = cssVar('--mass'), eq = cssVar('--eq'), line = cssVar('--line');
    const trace = cssVar('--trace'), muted = cssVar('--muted'), body = cssVar('--body');

    const k = H / 320;                                  // scale factor: everything grows with the canvas (projector)
    const cx = 70*k, midY = H * 0.55, mw = 46*k, mh = 34*k, top = 18*k;
    const dragMax = ROPE_DRAGMAX * H;
    const y = massY(), my = midY + y;
    const x0 = cx + mw/2, x1 = W - 10, len = x1 - x0;
    layout = { cx, my, mw, mh, midY, dragMax };

    // equilibrium line
    ctx.setLineDash([6,6]); ctx.strokeStyle = eq; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(8, midY); ctx.lineTo(W - 8, midY); ctx.stroke(); ctx.setLineDash([]);

    // spring
    ctx.fillStyle = line; ctx.fillRect(cx-40*k, top-8*k, 80*k, 8*k);
    const s0 = top, s1 = my - mh/2, coils = 9, amp = 11*k;
    const seg = (s1 - s0 - 16*k) / (coils*2);
    ctx.beginPath(); ctx.moveTo(cx, s0); ctx.lineTo(cx, s0+8*k);
    for (let i=0;i<coils*2;i++){ ctx.lineTo(cx + (i%2?-amp:amp), s0 + 8*k + seg*(i+0.5)); }
    ctx.lineTo(cx, s1);
    ctx.strokeStyle = spring; ctx.lineWidth = 2*k; ctx.lineJoin = 'round'; ctx.stroke();

    // rope: a point at distance d copies the mass with a delay d / v
    const v = len / ROPE_TIME;                           // px/s
    const ropeY = d => midY + sourceAt(t - d / v);
    ctx.strokeStyle = trace; ctx.lineWidth = 2.4*k; ctx.beginPath();
    for (let d = 0; d <= len; d += 3){ const Y = d === 0 ? my : ropeY(d); d === 0 ? ctx.moveTo(x0, Y) : ctx.lineTo(x0 + d, Y); }
    ctx.stroke();
    ctx.fillStyle = trace;
    for (let i = 1; i <= ROPE_DOTS; i++){
      const d = i / ROPE_DOTS * len;
      ctx.beginPath(); ctx.arc(x0 + d, ropeY(d), 3.5*k, 0, Math.PI*2); ctx.fill();
    }

    // red dot: only moves up and down, never to the right
    if (follow){
      const d = RED_DOT * len, X = x0 + d, Y = ropeY(d);
      ctx.setLineDash([3,4]); ctx.strokeStyle = cssVar('--bad'); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(X, midY - dragMax - 14*k); ctx.lineTo(X, midY + dragMax + 14*k); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = cssVar('--bad'); ctx.beginPath(); ctx.arc(X, Y, 8*k, 0, Math.PI*2); ctx.fill();
      ctx.font = '700 ' + Math.round(15*k) + 'px ' + body; ctx.textAlign = 'center';
      ctx.textAlign = 'left';
    }

    // mass on top of the rope
    ctx.fillStyle = mass; ctx.fillRect(cx-mw/2, my-mh/2, mw, mh);

    // labels
    ctx.fillStyle = muted; ctx.font = '700 ' + Math.round(15*k) + 'px ' + body;
    ctx.textAlign = 'center'; ctx.fillText('bron', cx, H - 12*k);
    if (mode !== 'free'){
      ctx.textAlign = 'center';
      if (mode === 'rest') ctx.fillText('↕ Sleep mij en laat los', cx + 40*k, my + mh/2 + 22*k);
      ctx.textAlign = 'left';
    }
  }

  // animation: the mass vibrates, its movement is stored so the rope can copy it later
  let last = performance.now();
  function frame(now){
    const speed = speedSel ? +speedSel.value : 1;
    const dt = Math.min(0.05, (now - last) / 1000) * speed; last = now;
    if (running && mode !== 'rest'){
      t += dt;
      if (mode === 'free') phase += 2 * Math.PI * dt / T;
      hist.push({ t, y: massY() });
      while (hist.length > 2 && hist[1].t < t - ROPE_TIME - 1) hist.shift();   // older than the whole rope: not needed anymore
    }
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // drag & drop: grab the mass, pull it up or down and release it
  function pointerY(e){ return e.clientY - canvas.getBoundingClientRect().top; }
  canvas.addEventListener('pointerdown', e => {
    if (!layout || mode === 'free') return;
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, yy = pointerY(e);
    if (Math.abs(x - layout.cx) > layout.mw && Math.abs(yy - layout.my) > layout.mh) return;
    mode = 'drag'; canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (mode !== 'drag') return;
    dragY = Math.max(-layout.dragMax, Math.min(layout.dragMax, pointerY(e) - layout.midY));
  });
  canvas.addEventListener('pointerup', () => {
    if (mode !== 'drag') return;
    if (Math.abs(dragY) < 0.03 * canvas.clientHeight){ mode = 'rest'; dragY = 0; return; }   // hardly moved: nothing happens
    A = Math.abs(dragY);
    phase = Math.asin(dragY / A);                        // start from the point where the mass was released (+π/2 or −π/2)
    mode = 'free';
  });

  // buttons
  if (playBtn) playBtn.addEventListener('click', () => { running = !running; playBtn.textContent = running ? 'Pauze' : 'Verder'; });
  if (resetBtn) resetBtn.addEventListener('click', () => {
    mode = 'rest'; A = 0; phase = 0; t = 0; dragY = 0; hist = [{ t: 0, y: 0 }];
    running = true; if (playBtn) playBtn.textContent = 'Pauze';
  });
  if (fastBtn) fastBtn.addEventListener('click', () => {
    T = T === 2 ? 1 : 2;                                  // phase keeps running: the mass does not jump
    fastBtn.textContent = T === 2 ? 'Sneller trillen' : 'Trager trillen';
  });
  if (followBtn) followBtn.addEventListener('click', () => {
    follow = !follow;
    followBtn.textContent = follow ? 'Verberg het rode puntje' : 'Volg één puntje';
  });
}
