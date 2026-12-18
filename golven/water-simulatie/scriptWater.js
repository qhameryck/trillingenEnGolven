// Demo for the teacher (shown on the projector): a mass-spring above a tank.
// Empty tank: the mass only vibrates. With water (a medium): the mass pushes the water up and down and waves run to both sides.
// Two corks show that the water only moves up and down: the vibration travels, the water does not.

// constants =====================================================================================================================
const WAVE_TIME = 3;      // s, time the wave needs to travel from the mass to the wall
const DRAGMAX = 0.13;     // fraction of the canvas height, how far the mass can be dragged
const GAIN = 0.8;         // the water at the mass moves a bit less than the mass itself (it fits better in the tank)
// a perfect wave: the waves do not get smaller further away (in reality they do)
const FILL_TIME = 1.5;    // s, time to fill or empty the tank
const CORKS = [0.3, 0.75];  // position of the corks, as a fraction of half the tank (right of the mass)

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


// Water simulation ===========================================================================================================

const canvas = document.querySelector('canvas.water');
const playBtn = document.querySelector('#play');
const resetBtn = document.querySelector('#reset');
const waterBtn = document.querySelector('#water');
const speedSel = document.querySelector('#speed');

let T = 2;                        // s, period of the mass
let A = 0;                        // amplitude, as a fraction of the canvas height
let phase = 0, t = 0, running = true;
let mode = 'rest';                // 'rest' = hangs still, 'drag' = follows the pointer, 'free' = vibrates
let dragY = 0, layout = null;
let level = 0, waterOn = false;   // level: 0 = empty tank, 1 = full
let emit = 0;                     // 0..1: the waves start (and stop) smoothly, no jump in the water
const STEP = 1 / 200;             // s, time between two stored samples
let buf = [], bufStart = 0;       // what the mass pushed into the water: buf[i] is the value at time bufStart + i*STEP
let colours = null;               // CSS colours, read once (reading them every frame is slow)
let ctx = sharpCanvas(canvas);
canvas.classList.add('draggable');
window.addEventListener('resize', () => { ctx = sharpCanvas(canvas); });

// position of the mass (fraction of H, down = +)
function massY(){
  return mode === 'rest' ? 0 : mode === 'drag' ? dragY : A * Math.sin(phase);
}

// what the mass pushed into the water at an earlier moment
// the samples lie at fixed time steps (STEP), so a moment is found directly by its index: smooth and fast
function sourceAt(time){
  const i = (time - bufStart) / STEP;
  if (i < 0 || buf.length === 0) return 0;
  const i0 = Math.floor(i);
  if (i0 >= buf.length - 1) return buf[buf.length - 1];
  return buf[i0] + (i - i0) * (buf[i0 + 1] - buf[i0]);
}

// height of the water surface at distance d from the mass (fraction of half the tank), down = +
function surfaceAt(d){
  if (d < 0) d = 0;
  return GAIN * sourceAt(t - d * WAVE_TIME);
}

function draw(){
  const W = canvas.clientWidth, H = canvas.clientHeight;
  if (W === 0 || H === 0) return;
  ctx.clearRect(0,0,W,H);
  const k = Math.max(0.9, H / 400);                     // scale factor: everything grows with the canvas (projector)
  if (!colours) colours = { spring: cssVar('--spring'), mass: cssVar('--mass'), eq: cssVar('--eq'), line: cssVar('--line'),
                            trace: cssVar('--trace'), muted: cssVar('--muted'), body: cssVar('--body'), red: cssVar('--bad'), display: cssVar('--display') };
  const { spring, mass, eq, line, trace, muted, body, red } = colours;

  // tank and mass geometry
  const left = 30*k, right = W - 30*k, bottom = H - 24*k, surf0 = H * 0.5;
  const cx = W / 2, mw = 56*k, mh = 44*k, top = 14*k, half = (right - left) / 2 - mw/2;
  const my = surf0 + massY() * H;
  const waterTop = bottom - level * (bottom - surf0);   // rises while filling
  layout = { cx, my, mw, mh, surf0, H };

  // equilibrium line
  ctx.setLineDash([6,6]); ctx.strokeStyle = eq; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(left, surf0); ctx.lineTo(right, surf0); ctx.stroke(); ctx.setLineDash([]);

  // spring
  ctx.fillStyle = line; ctx.fillRect(cx-46*k, top-8*k, 92*k, 8*k);
  const s0 = top, s1 = my - mh/2, coils = 9, amp = 12*k;
  const seg = (s1 - s0 - 16*k) / (coils*2);
  ctx.beginPath(); ctx.moveTo(cx, s0); ctx.lineTo(cx, s0+8*k);
  for (let i=0;i<coils*2;i++){ ctx.lineTo(cx + (i%2?-amp:amp), s0 + 8*k + seg*(i+0.5)); }
  ctx.lineTo(cx, s1);
  ctx.strokeStyle = spring; ctx.lineWidth = 2*k; ctx.lineJoin = 'round'; ctx.stroke();

  // mass (drawn before the water, so the part under water looks submerged)
  ctx.fillStyle = mass; ctx.fillRect(cx-mw/2, my-mh/2, mw, mh);

  // water: surface at distance d from the mass copies the mass, later and smaller
  const surfY = x => {
    const d = (Math.abs(x - cx) - mw/2) / half;
    return waterTop + level * surfaceAt(d) * H;
  };
  if (level > 0.01){
    ctx.beginPath(); ctx.moveTo(left, bottom);
    for (let x = left; x <= right; x += 3) ctx.lineTo(x, surfY(x));
    ctx.lineTo(right, bottom); ctx.closePath();
    ctx.fillStyle = 'rgba(31, 111, 209, 0.28)'; ctx.fill();
    // surface line on both sides of the mass (not over the mass itself)
    ctx.beginPath();
    for (let x = left; x <= cx - mw/2; x += 3){ x === left ? ctx.moveTo(x, surfY(x)) : ctx.lineTo(x, surfY(x)); }
    ctx.lineTo(cx - mw/2, surfY(cx - mw/2));
    ctx.moveTo(cx + mw/2, surfY(cx + mw/2));
    for (let x = cx + mw/2; x <= right; x += 3) ctx.lineTo(x, surfY(x));
    ctx.strokeStyle = trace; ctx.lineWidth = 2.4*k; ctx.stroke();
  }

  // corks: they only go up and down, they do not drift along with the wave
  if (level > 0.5){
    CORKS.forEach((f, i) => {
      const X = cx + mw/2 + f * half, Y = surfY(X);
      ctx.setLineDash([3,4]); ctx.strokeStyle = red; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(X, surf0 - DRAGMAX*H - 10*k); ctx.lineTo(X, surf0 + DRAGMAX*H + 10*k); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#a86b32'; ctx.strokeStyle = '#6e4420'; ctx.lineWidth = 1.5*k;
      ctx.beginPath(); ctx.ellipse(X, Y - 4*k, 14*k, 8*k, 0, 0, Math.PI*2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = red; ctx.font = '700 ' + Math.round(15*k) + 'px ' + body; ctx.textAlign = 'center';
      ctx.fillText('kurk ' + (i+1), X, surf0 - DRAGMAX*H - 18*k);
    });
  }

  // tank walls
  ctx.strokeStyle = spring; ctx.lineWidth = 4*k; ctx.lineJoin = 'miter';
  ctx.beginPath(); ctx.moveTo(left, surf0 - 40*k); ctx.lineTo(left, bottom); ctx.lineTo(right, bottom); ctx.lineTo(right, surf0 - 40*k); ctx.stroke();

  // what the class sees: only a vibration, or a wave
  ctx.font = '700 ' + Math.round(20*k) + 'px ' + colours.display; ctx.textAlign = 'left';
  if (mode === 'free'){
    const wave = level > 0.99;
    ctx.fillStyle = wave ? trace : muted;
    ctx.fillText(wave ? 'Trilling + medium = golf' : (level < 0.01 ? 'Alleen een trilling' : ''), left + 10*k, top + 22*k);
  }
  ctx.fillStyle = muted; ctx.font = '700 ' + Math.round(15*k) + 'px ' + body; ctx.textAlign = 'center';
  if (mode === 'rest') ctx.fillText('↕ Sleep mij en laat los', cx, my + mh/2 + 24*k);
  if (level < 0.01) ctx.fillText('lege bak', (left + cx) / 2, bottom - 14*k);
  ctx.textAlign = 'left';

}

// animation
let last = performance.now();
function frame(now){
  const speed = speedSel ? +speedSel.value : 1;
  const dt = Math.min(0.05, (now - last) / 1000) * speed; last = now;
  if (running){
    // fill or empty the tank
    if (waterOn && level < 1) level = Math.min(1, level + dt / FILL_TIME);
    if (!waterOn && level > 0) level = Math.max(0, level - dt / FILL_TIME);
    if (mode !== 'rest'){
      t += dt;
      if (mode === 'free') phase += 2 * Math.PI * dt / T;
      // the mass only pushes waves into the water when the tank is full (smooth start and stop in 1 s)
      const target = waterOn && level > 0.99 ? 1 : 0;
      emit = target === 1 ? Math.min(1, emit + dt) : Math.max(0, emit - 4*dt);
      // store samples at fixed steps up to now; in free mode the exact position at each sample moment is known
      while (bufStart + buf.length * STEP <= t){
        const ts = bufStart + buf.length * STEP;
        const y = mode === 'free' ? A * Math.sin(phase - 2 * Math.PI * (t - ts) / T) : dragY;
        buf.push(emit * y);
      }
      // forget what is older than the time the wave needs to reach the wall
      const keep = Math.ceil((WAVE_TIME * 1.2 + 1) / STEP);
      if (buf.length > keep + 400){ const drop = buf.length - keep; buf.splice(0, drop); bufStart += drop * STEP; }
    }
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
  if (Math.abs(x - layout.cx) > layout.mw || Math.abs(yy - layout.my) > layout.mh) return;
  mode = 'drag'; canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', e => {
  if (mode !== 'drag') return;
  dragY = Math.max(-DRAGMAX, Math.min(DRAGMAX, (pointerY(e) - layout.surf0) / layout.H));
});
canvas.addEventListener('pointerup', () => {
  if (mode !== 'drag') return;
  if (Math.abs(dragY) < 0.02){ mode = 'rest'; dragY = 0; return; }   // hardly moved: nothing happens
  A = Math.abs(dragY);
  phase = Math.asin(dragY / A);                        // start from the point where the mass was released (+π/2 or −π/2)
  mode = 'free';
});

// buttons
playBtn.addEventListener('click', () => { running = !running; playBtn.textContent = running ? 'Pauze' : 'Verder'; });
resetBtn.addEventListener('click', () => {
  mode = 'rest'; A = 0; phase = 0; t = 0; dragY = 0; emit = 0; buf = []; bufStart = 0;
  waterOn = false; level = 0; waterBtn.textContent = 'Water erin';
  running = true; playBtn.textContent = 'Pauze';
});
waterBtn.addEventListener('click', () => {
  waterOn = !waterOn;
  waterBtn.textContent = waterOn ? 'Water eruit' : 'Water erin';
});
