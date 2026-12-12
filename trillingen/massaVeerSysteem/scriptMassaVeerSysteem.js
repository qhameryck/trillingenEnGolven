
// getting the elements from HTML and puting them in const variables =====================================================
const cv = document.getElementById('cv'); // the canvas where the mass and spring are drawn
const ctx = cv.getContext('2d'); // the context of the canvas, used to draw on it

const sliderA = document.getElementById('sA'); // the slider to change the amplitude of the mass-spring system
const sliderT = document.getElementById('sT'); // the slider to change the period of the mass-spring system

const playBtn = document.getElementById('play')
const clearBtn = document.getElementById('clear');
const speedSelection = document.getElementById('speed');

const checkboxHelp = document.getElementById('help'); // Checkbox that lets the user decide to show or hide the help lines in the graph
const checkboxV = document.getElementById('showV');    // Checkbox: show the velocity arrow on the mass
const checkboxF = document.getElementById('showF');    // Checkbox: show the force arrow on the mass
const dampBtn = document.getElementById('damp');       // Button: friction on/off
 
let A =+ sliderA.value; // The value of A is chosen by the slider
let T =+ sliderT.value; // The value of T is chosen by the slider
let phase = 0; 
let t = 0; 
let running = true; 
let speed = 1;
let hist = [];            // {t, y}
const WINDOW = 10;        // seconden zichtbaar in de grafiek
const YMAX = 11;          // cm schaal
const DAMPING = 0.3;      // 1/s, how fast the amplitude decreases when friction is on
const V_TIME = 0.5;       // s, velocity arrow = the distance the mass would travel in 0,5 s (so it fits the same cm scale)

let Acur = A;             // the amplitude right now: equal to A, but it decreases when friction is on
let damping = false;      // friction on/off

// drag and drop: the mass hangs still until the student drags and releases it
//   'rest' = hangs in the equilibrium position, 'drag' = follows the pointer, 'free' = vibrates
const DRAGMAX = 10;       // cm, how far the mass can be dragged (same as the maximum of the A slider)
let mode = 'rest';
let dragY = 0;            // cm, position of the mass while dragging
let layout = null;        // position and size of the mass in the last frame, needed to hit it with the pointer

// ============================================================================================================================

// Functions ============================================================================================================================

// function to format numbers with a comma instead of a dot, and with a specified number of decimal places
function fmt(x, d) { 
  const tekst = x.toFixed(d);      // 3.14159 -> "3.14"
  return tekst.replace('.', ',');  // "3.14"  -> "3,14"
}
 
// cm (used inside the simulation) -> metre with a comma, for everything the student reads (SI units)
function fmtM(cm, d) {
  return fmt(cm / 100, d);
}

// updating the shown values on the HTML page
function updateLabels(){
  document.getElementById('oA').textContent = fmtM(A,3) + ' m';
  document.getElementById('oT').textContent = fmt(T,1) + ' s';
  document.getElementById('fA').textContent = fmtM(Acur,3);   // with friction this number decreases
  document.getElementById('fT').textContent = fmt(T,1);
  document.getElementById('fF').textContent = fmt(1/T,2);
}

// ============================================================================================================================================


sliderA.addEventListener('input', e => {
  A =+ e.target.value;
  Acur = A;                // new amplitude: the vibration starts again with the full amplitude
  updateLabels();
  if (!running) draw();
});

sliderT.addEventListener('input', e => {
  T =+ e.target.value;
  updateLabels();
  if (!running) draw();
});

speedSelection.addEventListener('change', e => {
  speed =+ e.target.value;
});

checkboxHelp.addEventListener('change', e => {
  if (!running) draw();
});

checkboxV.addEventListener('change', e => {
  if (!running) draw();
});

checkboxF.addEventListener('change', e => {
  if (!running) draw();
});

// friction on/off: with friction the amplitude decreases every frame (see tick); turning it off keeps the amplitude the mass has right now
dampBtn.addEventListener('click', e => {
  damping = !damping;
  dampBtn.textContent = damping ? 'Wrijving: aan' : 'Wrijving: uit';
  dampBtn.classList.toggle('active', damping);
  updateLabels();
});

playBtn.addEventListener('click', e => {
  running = !running;
  e.target.textContent = running ? 'Pauze' : 'Start';
  if (running) last = performance.now();
});

clearBtn.addEventListener('click', e => {
  mode = 'rest';           // the mass hangs still again: drag it to start a new vibration
  hist = [];
  t = 0;
  phase = 0;
  Acur = A;                // start again with the full amplitude
  updateLabels();
  draw();
});
 
function css(name){ 
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}
 
function resize(){
  const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  draw();
}


window.addEventListener('resize', resize);
 
function curY(){
  if (mode === 'rest') return 0;          // hangs still in the equilibrium position
  if (mode === 'drag') return dragY;      // follows the pointer
  return Acur * Math.sin(phase);
}

// velocity of the mass (cm/s): derivative of y = Acur·sin(phase); with friction Acur also decreases, which adds -DAMPING·y
function curV(){
  if (mode !== 'free') return 0;          // hanging still or held by the student: no velocity
  const v = Acur * (2*Math.PI/T) * Math.cos(phase);
  return damping ? v - DAMPING * curY() : v;
}
 
function draw(){
  const W = cv.clientWidth;
  const H = cv.clientHeight;
  const c = { spring:css('--spring'), mass:css('--mass'), trace:css('--trace'), eq:css('--eq'),
              help:css('--help'), grid:css('--grid'), fg:css('--fg'), muted:css('--muted'), line:css('--line'),
              force:css('--force'), vel:css('--vel') };
  ctx.clearRect(0,0,W,H);
 
  const devW = Math.max(110, Math.min(220, W*0.24));
  const top = 30, bottom = H - 34;
  const midY = top + (bottom - top) * 0.58;            // evenwichtslijn
  const scale = (bottom - midY - 22) / YMAX;           // px per cm
  const toPx = y => midY - y * scale;
  const gx0 = devW + 52, gx1 = W - 14;                 // grafiekgebied
 
  // plafond
  const cx = devW * 0.5;
  ctx.fillStyle = c.line; ctx.fillRect(cx-46, top-14, 92, 10);
  ctx.strokeStyle = c.spring; ctx.lineWidth = 2;
  for (let i=-40;i<46;i+=10){ ctx.beginPath(); ctx.moveTo(cx+i, top-14); ctx.lineTo(cx+i-8, top-22); ctx.stroke(); }
 
  const y = curY(), my = toPx(y);
  const mh = 34, mw = 46;
 
  // veer: zigzag van plafond tot bovenkant massa
  const s0 = top - 4, s1 = my - mh/2, coils = 12, amp = 14;
  ctx.beginPath(); ctx.moveTo(cx, s0); ctx.lineTo(cx, s0+8);
  const seg = (s1 - s0 - 16) / (coils*2);
  for (let i=0;i<coils*2;i++){ ctx.lineTo(cx + (i%2?-amp:amp), s0 + 8 + seg*(i+0.5)); }
  ctx.lineTo(cx, s1-8); ctx.lineTo(cx, s1);
  ctx.strokeStyle = c.spring; ctx.lineWidth = 2.2; ctx.lineJoin='round'; ctx.stroke();
 
  // evenwichtslijn over hele breedte
  ctx.setLineDash([6,6]); ctx.strokeStyle = c.eq; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(8, midY); ctx.lineTo(gx1, midY); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = c.muted; ctx.font = '12px ' + css('--body');
  ctx.fillText('evenwichtslijn', 8, midY + 16);   // under the line: the mass and the A arrow are above it
 
  // massa
  ctx.fillStyle = c.mass; roundRect(cx-mw/2, my-mh/2, mw, mh, 6); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '700 14px ' + css('--body'); ctx.textAlign='center';
  ctx.fillText('m', cx, my+5); ctx.textAlign='left';

  layout = { cx, my, mw, mh, midY, scale };   // for the pointer (drag and drop)
  if (mode === 'rest') drawDragHint(c, cx, my, mh);

  // arrows on the mass (velocity right of the block, force from the centre)
  if (checkboxV.checked) drawVelocity(c, cx, mw, my, scale);
  if (checkboxF.checked) drawForce(c, cx, mh, y, my, midY);
 
  // grafiek: rooster en assen
  ctx.strokeStyle = c.grid; ctx.lineWidth = 1;
  const tStart = Math.max(0, t - WINDOW);
  const tx = tt => gx0 + (tt - tStart) / WINDOW * (gx1 - gx0);
  for (let s=Math.ceil(tStart); s<=tStart+WINDOW; s++){ const x=tx(s); ctx.beginPath(); ctx.moveTo(x,top); ctx.lineTo(x,bottom); ctx.stroke(); }
  for (let v=-10; v<=10; v+=5){ if(!v) continue; const yy=toPx(v); ctx.beginPath(); ctx.moveTo(gx0,yy); ctx.lineTo(gx1,yy); ctx.stroke(); }
  ctx.strokeStyle = c.muted; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(gx0, top); ctx.lineTo(gx0, bottom); ctx.stroke();
  ctx.fillStyle = c.muted; ctx.font = '12px ' + css('--mono'); ctx.textAlign='right';
  for (let v=-10; v<=10; v+=5){ ctx.fillText(fmtM(v,2), gx0-6, toPx(v)+4); }   // axis in metre
  ctx.textAlign='center';
  for (let s=Math.ceil(tStart); s<=tStart+WINDOW; s++){ ctx.fillText(String(s), tx(s), bottom+16); }
  ctx.textAlign='left';
  ctx.fillText('y (m)', gx0+6, top-8);
  ctx.textAlign='right'; ctx.fillText('t (s)', gx1, bottom+30); ctx.textAlign='left';
 
  // spoor
  ctx.save(); ctx.beginPath(); ctx.rect(gx0, top-2, gx1-gx0, bottom-top+4); ctx.clip();
  ctx.strokeStyle = c.trace; ctx.lineWidth = 2.6; ctx.beginPath();
  let started=false;
  for (const p of hist){ if (p.t < tStart) continue; const X=tx(p.t), Y=toPx(p.y); if(!started){ctx.moveTo(X,Y);started=true;} else ctx.lineTo(X,Y); }
  ctx.stroke(); ctx.restore();
 
  // verbindingslijn massa -> pen
  const px = tx(t);
  ctx.setLineDash([3,4]); ctx.strokeStyle = c.mass; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(cx+mw/2+4, my); ctx.lineTo(px, my); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = c.mass; ctx.beginPath(); ctx.arc(px, my, 5, 0, Math.PI*2); ctx.fill();
 
  // hulplijnen A en T
  if (checkboxHelp.checked && mode === 'free') drawHelp(c, tx, toPx, gx0, gx1, top, cx, mw, midY);   // A and T only exist once it vibrates
}
 
function drawHelp(c, tx, toPx, gx0, gx1, top, cx, mw, midY){
  ctx.strokeStyle = c.help; ctx.fillStyle = c.help; ctx.lineWidth = 2; ctx.font = '700 13px ' + css('--body');
  // A bij het toestel: van evenwicht naar hoogste stand
  const ax = cx - mw/2 - 16, yTop = toPx(Acur);   // current amplitude (decreases with friction)

  if (midY - yTop > 8) {                           // amplitude almost 0 (friction): no arrow
    arrow(ax, midY, ax, yTop); ctx.textAlign='right'; ctx.fillText('A', ax-6, (midY+yTop)/2+4); ctx.textAlign='left';
  }
  // T tussen de laatste twee toppen in het spoor
  const peaks = [];
  for (let i=1;i<hist.length-1;i++){ if (hist[i].y>hist[i-1].y && hist[i].y>=hist[i+1].y && hist[i].y>0.5) peaks.push(hist[i]); }
  if (peaks.length >= 2){
    const p2 = peaks[peaks.length-1], p1 = peaks[peaks.length-2];
    const x1 = tx(p1.t), x2 = tx(p2.t);
    if (x1 > gx0 && x2 < gx1){
      const yy = Math.min(toPx(p1.y), toPx(p2.y)) - 14;
      ctx.setLineDash([2,3]); ctx.lineWidth=1;
      ctx.beginPath(); ctx.moveTo(x1,toPx(p1.y)); ctx.lineTo(x1,yy-4); ctx.moveTo(x2,toPx(p2.y)); ctx.lineTo(x2,yy-4); ctx.stroke();
      ctx.setLineDash([]); ctx.lineWidth=2;
      arrow(x1, yy, x2, yy); arrow(x2, yy, x1, yy);
      ctx.textAlign='center'; ctx.fillText('T = ' + fmt(p2.t-p1.t,1) + ' s', (x1+x2)/2, yy-7); ctx.textAlign='left';
    }
  }
}
 
// hint under the mass while it hangs still
function drawDragHint(c, cx, my, mh){
  ctx.fillStyle = c.muted; ctx.font = '700 13px ' + css('--body'); ctx.textAlign = 'center';
  ctx.fillText('↕ Sleep mij en laat los', cx, my + mh/2 + 36);
  ctx.textAlign = 'left';
}

// Arrows on the mass ===============================================================================================================

// velocity: arrow right of the mass, up or down; length = distance the mass would travel in V_TIME seconds
function drawVelocity(c, cx, mw, my, scale){
  const v = curV();
  const length = Math.max(-110, Math.min(110, -v * V_TIME * scale));   // canvas y points down, so minus
  if (Math.abs(length) < 8) return;                                     // (almost) standing still: no arrow
  const x = cx + mw/2 + 14;
  ctx.strokeStyle = c.vel; ctx.fillStyle = c.vel; ctx.lineWidth = 3;
  arrow(x, my, x, my + length, Math.max(7, Math.min(12, Math.abs(length) * 0.5)));
  ctx.font = '700 14px ' + css('--body');
  ctx.fillText('v', x + 7, my + length / 2 + 5);
}

// force of the spring: always towards the equilibrium position and proportional to y (F = -k·y), like in the leerpad
function drawForce(c, cx, mh, y, my, midY){
  const length = midY - my;                                             // from the centre of the mass to the equilibrium line: proportional to y
  if (Math.abs(length) < 3) return;                                     // in the equilibrium position the force is 0
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, my, 3.5, 0, Math.PI*2); ctx.fill();   // centre of the mass
  ctx.strokeStyle = c.force; ctx.fillStyle = c.force; ctx.lineWidth = 4;
  arrow(cx, my, cx, my + length, Math.max(8, Math.min(16, Math.abs(length) * 0.5)));
  // label left of the arrow, just outside the mass, with a white background so it stays readable on the dashed line
  const dir = Math.sign(length);
  const ly = my + dir * Math.max(mh/2 + 12, Math.abs(length) * 0.7);
  ctx.font = '700 14px ' + css('--body');
  const lw = ctx.measureText('F').width;
  ctx.fillStyle = css('--panel'); ctx.fillRect(cx + 7 - 3, ly - 12, lw + 6, 18);
  ctx.fillStyle = c.force; ctx.fillText('F', cx + 7, ly + 2);
}

// ============================================================================================================================================


function arrow(x1,y1,x2,y2,h = 7){
  ctx.beginPath(); 
  ctx.moveTo(x1,y1); 
  ctx.lineTo(x2,y2); 
  ctx.stroke();

  const a = Math.atan2(y2-y1, x2-x1);
  ctx.beginPath(); ctx.moveTo(x2,y2);
  ctx.lineTo(x2 - h*Math.cos(a-0.45), y2 - h*Math.sin(a-0.45));
  ctx.lineTo(x2 - h*Math.cos(a+0.45), y2 - h*Math.sin(a+0.45)); ctx.closePath(); ctx.fill();
}
function roundRect(x,y,w,h,r){ ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); }
 
let last = performance.now();
function tick(now){
  const dt = Math.min(0.05, (now - last) / 1000) * speed; 
  last = now;

  if (running && mode === 'free'){
    t += dt; phase += 2*Math.PI*dt/T;
    if (damping) {
      Acur *= Math.exp(-DAMPING * dt);   // friction takes away a bit of the amplitude
      document.getElementById('fA').textContent = fmtM(Acur,3);
    }
    hist.push({t, y: curY()});
    while (hist.length && hist[0].t < t - WINDOW - 1) hist.shift();
  }
  document.getElementById('rt').textContent = fmt(t,2);
  document.getElementById('ry').textContent = fmtM(curY(),3);
  document.getElementById('rv').textContent = fmtM(curV(),2);
  draw();
  requestAnimationFrame(tick);
}


// Drag and drop: pull the mass out of the equilibrium position and release it ======================================================

// vertical pointer position -> displacement in cm, limited to -DRAGMAX ... +DRAGMAX
function pointerToCm(e){
  const r = cv.getBoundingClientRect();
  const y = (layout.midY - (e.clientY - r.top)) / layout.scale;
  return Math.max(-DRAGMAX, Math.min(DRAGMAX, y));
}

// true when the pointer is on (or close to) the mass
function onMass(e){
  if (!layout) return false;
  const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  return Math.abs(x - layout.cx) < layout.mw/2 + 12 && Math.abs(y - layout.my) < layout.mh/2 + 12;
}

cv.addEventListener('pointerdown', e => {
  if (!onMass(e)) return;
  mode = 'drag';
  dragY = pointerToCm(e);
  t = 0; phase = 0; hist = [];                  // new release = new graph
  cv.setPointerCapture(e.pointerId);            // keep receiving moves, also outside the canvas
  cv.style.cursor = 'grabbing';
});

cv.addEventListener('pointermove', e => {
  if (mode === 'drag') { dragY = pointerToCm(e); return; }
  cv.style.cursor = onMass(e) ? 'grab' : '';
});

// release: the vibration starts where the mass was let go, with A = how far it was pulled
function release(){
  if (mode !== 'drag') return;
  cv.style.cursor = '';
  if (Math.abs(dragY) < 0.5) { mode = 'rest'; return; }   // hardly moved: just hang still again
  A = Math.abs(dragY); Acur = A;
  sliderA.value = A;                                       // the A slider follows what the student did
  phase = dragY > 0 ? Math.PI/2 : 3*Math.PI/2;             // A·sin(phase) = +A or -A: starts exactly at the release point
  hist = [{ t: 0, y: curY() }];
  mode = 'free'; running = true; last = performance.now();
  playBtn.textContent = 'Pauze';
  updateLabels();
}
cv.addEventListener('pointerup', release);
cv.addEventListener('pointercancel', release);

// ============================================================================================================================================


// Functions that are called when the page is loaded 
updateLabels(); 
resize(); 
requestAnimationFrame(tick);
 