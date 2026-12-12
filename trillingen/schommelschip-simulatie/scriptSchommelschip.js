
// constants =====================================================================================================================
const WINDOW = 20;        // seconds visible in the graph
const YMAX = 25;          // degrees, scale of the graph
const L = 10;             // m, length of the arm (fixed)
const PASSENGERS = 12;    // number of passengers (fixed)
const DAMPING = 0.08;     // 1/s, how fast the amplitude decreases when friction is on (slower than the spring: a big ship)
const DEG = Math.PI / 180; // degrees -> radians
const V_TIME = 0.9;       // s, velocity arrow = the distance the ship would travel in 0,9 s (same m scale as the drawing)

// getting the elements from HTML and puting them in const variables =====================================================
const cv = document.getElementById('cv'); // the canvas where the ship and the graph are drawn
const ctx = cv.getContext('2d'); // the context of the canvas, used to draw on it

const sliderTheta = document.getElementById('sTheta'); // the slider to change the maximum angle (amplitude)
const sliderT = document.getElementById('sT'); // the slider to change the period

const playBtn = document.getElementById('play');
const clearBtn = document.getElementById('clear');
const speedSelection = document.getElementById('speed');

const checkboxTheta = document.getElementById('showTheta'); // Checkbox: show θmax (extreme positions + angle) at the ship
const checkboxT = document.getElementById('showT');         // Checkbox: show the period T in the graph
const checkboxV = document.getElementById('showV');         // Checkbox: show the velocity arrow, tangent to the circular path
const dampBtn = document.getElementById('damp');       // Button: friction on/off

let thetaMax = +sliderTheta.value; // maximum angle in degrees, chosen by the slider
let T = +sliderT.value; // period in s, chosen by the slider
let phase = 0;
let t = 0;
let running = true;
let speed = 1;
let hist = [];            // {t, y} with y = angle in degrees
let thetaCur = thetaMax;  // the amplitude right now (degrees): equal to θmax, but it decreases when friction is on
let damping = false;      // friction on/off

// drag and drop: the ship hangs still until the student pulls it aside and releases it
//   'rest' = hangs in the equilibrium position, 'drag' = follows the pointer, 'free' = swings
const DRAGMAX = 20;       // degrees, how far the ship can be pulled (same as the maximum of the θmax slider)
let mode = 'rest';
let dragTheta = 0;        // degrees, angle of the arm while dragging
let layout = null;        // pivot, arm length and position of the ship in the last frame, needed to hit it with the pointer

// ============================================================================================================================

// Functions ============================================================================================================================

// function to format numbers with a comma instead of a dot, and with a specified number of decimal places
function fmt(x, d) {
  const tekst = x.toFixed(d);      // 3.14159 -> "3.14"
  return tekst.replace('.', ',');  // "3.14"  -> "3,14"
}

// updating the shown values on the HTML page
function updateLabels(){
  document.getElementById('oTheta').textContent = fmt(thetaMax*DEG,2) + ' rad (' + thetaMax + '°)';
  document.getElementById('oT').textContent = fmt(T,1) + ' s';
  document.getElementById('fTheta').textContent = fmt(thetaCur*DEG,2);   // SI: radians; decreases with friction
  document.getElementById('fT').textContent = fmt(T,1);
  document.getElementById('fF').textContent = fmt(1/T,2);
}

// ============================================================================================================================================


sliderTheta.addEventListener('input', e => {
  thetaMax = +e.target.value;
  thetaCur = thetaMax;     // new amplitude: the ship swings again with the full angle
  updateLabels();
  if (!running) draw();
});

sliderT.addEventListener('input', e => {
  T = +e.target.value;
  updateLabels();
  if (!running) draw();
});

speedSelection.addEventListener('change', e => {
  speed = +e.target.value;
});

checkboxTheta.addEventListener('change', e => {
  if (!running) draw();
});

checkboxT.addEventListener('change', e => {
  if (!running) draw();
});

checkboxV.addEventListener('change', e => {
  if (!running) draw();
});

// friction on/off: with friction the amplitude decreases every frame (see tick)
dampBtn.addEventListener('click', e => {
  damping = !damping;
  dampBtn.textContent = damping ? 'Wrijving: aan' : 'Wrijving: uit';
  dampBtn.classList.toggle('active', damping);
});

playBtn.addEventListener('click', e => {
  running = !running;
  e.target.textContent = running ? 'Pauze' : 'Start';
  if (running) last = performance.now();
});

clearBtn.addEventListener('click', e => {
  mode = 'rest';           // the ship hangs still again: drag it to start a new swing
  hist = [];
  t = 0;
  phase = 0;
  thetaCur = thetaMax;     // start again with the full amplitude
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

// speed of the ship along its circular path (m/s): v = L · dθ/dt; with friction the amplitude also decreases (-DAMPING·θ)
function curV(){
  if (mode !== 'free') return 0;          // hanging still or held by the student: no velocity
  let omega = thetaCur * DEG * (2*Math.PI/T) * Math.cos(phase);   // dθ/dt in rad/s
  if (damping) omega -= DAMPING * curTheta() * DEG;
  return L * omega;
}

// current angle in degrees: θ = θmax·sin(phase) (inside the simulation we keep degrees, everything the student reads is in rad)
function curTheta(){
  if (mode === 'rest') return 0;          // hangs still in the equilibrium position
  if (mode === 'drag') return dragTheta;  // follows the pointer
  return thetaCur * Math.sin(phase);
}

function draw(){
  const W = cv.clientWidth;
  const H = cv.clientHeight;
  const c = { vel:css('--vel'), frame:css('--frame'), ship:css('--ship'), person:css('--person'), trace:css('--trace'), eq:css('--eq'),
              help:css('--help'), grid:css('--grid'), muted:css('--muted'), line:css('--line') };
  ctx.clearRect(0,0,W,H);

  const devW = Math.max(170, Math.min(320, W*0.34)); // width of the ship area on the left
  const top = 30, bottom = H - 34;
  const midY = (top + bottom) / 2;                     // θ = 0 in the graph
  const scale = (bottom - midY - 10) / YMAX;           // px per degree
  const toPx = y => midY - y * scale;
  const gx0 = devW + 48, gx1 = W - 14;                 // graph area

  // ship area: pivot, ground and arm length in px
  const cx = devW * 0.5;
  const pivotY = top - 6;
  const groundY = H - 16;
  const pxPerM = (groundY - pivotY - 46) / L;
  const armPx = L * pxPerM;

  // ground
  ctx.fillStyle = c.line; ctx.fillRect(8, groundY, devW - 16, 4);

  // frame: two legs from the pivot to the ground
  const spread = Math.min(devW * 0.42, (groundY - pivotY) * 0.45);
  ctx.strokeStyle = c.frame; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - spread, groundY); ctx.lineTo(cx, pivotY); ctx.lineTo(cx + spread, groundY); ctx.stroke();

  // equilibrium position: vertical dashed line under the pivot
  ctx.setLineDash([6,6]); ctx.strokeStyle = c.eq; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(cx, pivotY); ctx.lineTo(cx, groundY); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = c.muted; ctx.font = '12px ' + css('--body'); ctx.textAlign = 'center';
  ctx.fillText('evenwichtsstand', cx, groundY - 6); ctx.textAlign = 'left';

  // help lines at the ship: the two extreme positions and the angle θmax
  if (checkboxTheta.checked && mode === 'free') drawHelpShip(c, cx, pivotY, armPx);   // θmax only exists once it swings

  // arm and ship, rotated over the current angle
  const th = curTheta() * Math.PI / 180;
  const ex = cx + armPx * Math.sin(th), ey = pivotY + armPx * Math.cos(th);
  ctx.strokeStyle = c.frame; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(cx, pivotY); ctx.lineTo(ex, ey); ctx.stroke();
  drawShip(c, ex, ey, th);
  layout = { cx, pivotY, armPx, ex, ey };     // for the pointer (drag and drop)
  if (checkboxV.checked) drawVelocity(c, cx, pivotY, armPx, ex, ey, th);
  if (mode === 'rest') drawDragHint(c, ex, ey);

  // pivot
  ctx.fillStyle = c.frame; ctx.beginPath(); ctx.arc(cx, pivotY, 6, 0, Math.PI*2); ctx.fill();

  // graph: grid and axes
  ctx.strokeStyle = c.grid; ctx.lineWidth = 1;
  const tStart = Math.max(0, t - WINDOW);
  const tx = tt => gx0 + (tt - tStart) / WINDOW * (gx1 - gx0);
  const firstS = Math.ceil(tStart / 2) * 2;            // vertical grid line every 2 s
  for (let s=firstS; s<=tStart+WINDOW; s+=2){ const x=tx(s); ctx.beginPath(); ctx.moveTo(x,top); ctx.lineTo(x,bottom); ctx.stroke(); }
  for (let v=-0.4; v<=0.41; v+=0.1){ if(Math.abs(v)<0.01) continue; const yy=toPx(v/DEG); ctx.beginPath(); ctx.moveTo(gx0,yy); ctx.lineTo(gx1,yy); ctx.stroke(); }   // every 0,1 rad
  ctx.setLineDash([6,6]); ctx.strokeStyle = c.eq; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(gx0, midY); ctx.lineTo(gx1, midY); ctx.stroke(); ctx.setLineDash([]);
  ctx.strokeStyle = c.muted; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(gx0, top); ctx.lineTo(gx0, bottom); ctx.stroke();
  ctx.fillStyle = c.muted; ctx.font = '12px ' + css('--mono'); ctx.textAlign='right';
  for (let v=-0.4; v<=0.41; v+=0.2){ ctx.fillText(fmt(v,1), gx0-6, toPx(v/DEG)+4); }   // axis in rad
  ctx.textAlign='center';
  for (let s=firstS; s<=tStart+WINDOW; s+=2){ ctx.fillText(String(s), tx(s), bottom+16); }
  ctx.textAlign='left';
  ctx.fillText('θ (rad)', gx0+6, top-8);
  ctx.textAlign='right'; ctx.fillText('t (s)', gx1, bottom+30); ctx.textAlign='left';

  // trace
  ctx.save(); ctx.beginPath(); ctx.rect(gx0, top-2, gx1-gx0, bottom-top+4); ctx.clip();
  ctx.strokeStyle = c.trace; ctx.lineWidth = 2.6; ctx.beginPath();
  let started=false;
  for (const p of hist){ if (p.t < tStart) continue; const X=tx(p.t), Y=toPx(p.y); if(!started){ctx.moveTo(X,Y);started=true;} else ctx.lineTo(X,Y); }
  ctx.stroke(); ctx.restore();

  // pen: current point of the graph
  ctx.fillStyle = c.ship; ctx.beginPath(); ctx.arc(tx(t), toPx(curTheta()), 5, 0, Math.PI*2); ctx.fill();

  // help line T in the graph
  if (checkboxT.checked && mode === 'free') drawHelpGraph(c, tx, toPx, gx0, gx1);
}

// draws the ship at the end of the arm (x, y), turned over the angle th (rad)
function drawShip(c, x, y, th){
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-th);                                     // the ship stays perpendicular to the arm

  // passengers: heads in rows of 10 above the deck
  ctx.fillStyle = c.person;
  for (let i=0; i<PASSENGERS; i++){
    const row = Math.floor(i / 10), col = i % 10;
    ctx.beginPath(); ctx.arc(-40 + col * 9 + (row % 2) * 4, -10 - row * 7, 3.2, 0, Math.PI*2); ctx.fill();
  }

  // hull
  ctx.fillStyle = c.ship;
  ctx.beginPath();
  ctx.moveTo(-54,-12); ctx.lineTo(-44,-4); ctx.lineTo(44,-4); ctx.lineTo(54,-12);
  ctx.lineTo(38,22); ctx.lineTo(-38,22); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// velocity: the circular path of the end of the arm (dotted) and an arrow tangent to it (perpendicular to the arm)
function drawVelocity(c, cx, pivotY, armPx, ex, ey, th){
  ctx.strokeStyle = c.vel; ctx.fillStyle = c.vel;
  ctx.globalAlpha = 0.35; ctx.lineWidth = 1.2; ctx.setLineDash([3,4]);
  const r = armPx + 34;                          // just under the hull, so the passengers do not cover the arrow
  ctx.beginPath(); ctx.arc(cx, pivotY, r, Math.PI/2 - 25*DEG, Math.PI/2 + 25*DEG); ctx.stroke();
  ctx.setLineDash([]); ctx.globalAlpha = 1;
  const v = curV();
  const length = Math.max(-120, Math.min(120, v * V_TIME * armPx / L));   // px; sign = direction (positive = θ increases)
  if (Math.abs(length) < 8) return;                                        // (almost) standing still in a turning point: no arrow
  // tangent for increasing θ: (cos θ, -sin θ) on the canvas
  const x1 = cx + r * Math.sin(th), y1 = pivotY + r * Math.cos(th);   // point on the path, under the ship
  const x2 = x1 + length * Math.cos(th), y2 = y1 - length * Math.sin(th);
  ctx.lineWidth = 3;
  arrow(x1, y1, x2, y2, Math.max(7, Math.min(12, Math.abs(length) * 0.5)));
  ctx.font = '700 14px ' + css('--body'); ctx.textAlign = 'center';
  ctx.fillText('v', x2 + Math.sign(length) * 10, y2 + 5); ctx.textAlign = 'left';
}

// hint under the ship while it hangs still
function drawDragHint(c, ex, ey){
  ctx.fillStyle = c.muted; ctx.font = '700 13px ' + css('--body'); ctx.textAlign = 'center';
  ctx.fillText('↔ Sleep mij en laat los', ex, ey - 30);
  ctx.textAlign = 'left';
}

// help lines at the ship: extreme positions and the angle θmax
function drawHelpShip(c, cx, pivotY, armPx){
  const thm = thetaCur * DEG;   // current amplitude (decreases with friction)
  if (thetaCur < 1) return;    // amplitude almost 0: no help lines
  ctx.strokeStyle = c.help; ctx.fillStyle = c.help; ctx.lineWidth = 1.2; ctx.setLineDash([3,4]);
  ctx.beginPath();
  ctx.moveTo(cx, pivotY); ctx.lineTo(cx + armPx*Math.sin(thm), pivotY + armPx*Math.cos(thm));
  ctx.moveTo(cx, pivotY); ctx.lineTo(cx - armPx*Math.sin(thm), pivotY + armPx*Math.cos(thm));
  ctx.stroke(); ctx.setLineDash([]);
  // arc between the equilibrium position and the extreme position on the right
  const r = Math.min(70, armPx * 0.5);
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, pivotY, r, Math.PI/2 - thm, Math.PI/2); ctx.stroke();
  ctx.font = '700 13px ' + css('--body');
  ctx.fillText('θmax', cx + r*Math.sin(thm) + 10, pivotY + r*Math.cos(thm) + 4);
}

// help line in the graph: T between the last two peaks of the trace
function drawHelpGraph(c, tx, toPx, gx0, gx1){
  ctx.strokeStyle = c.help; ctx.fillStyle = c.help; ctx.lineWidth = 2; ctx.font = '700 13px ' + css('--body');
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

let last = performance.now();
function tick(now){
  const dt = Math.min(0.05, (now - last) / 1000) * speed;
  last = now;

  if (running && mode === 'free'){
    t += dt; phase += 2*Math.PI*dt/T;
    if (damping) {
      thetaCur *= Math.exp(-DAMPING * dt);   // friction takes away a bit of the amplitude
      document.getElementById('fTheta').textContent = fmt(thetaCur*DEG,2);
    }
    hist.push({t, y: curTheta()});
    while (hist.length && hist[0].t < t - WINDOW - 1) hist.shift();
  }
  document.getElementById('rt').textContent = fmt(t,2);
  document.getElementById('rTheta').textContent = fmt(curTheta()*DEG,2);   // also while dragging
  document.getElementById('rv').textContent = fmt(curV(),1);
  draw();
  requestAnimationFrame(tick);
}


// Drag and drop: pull the ship out of the equilibrium position and release it ======================================================

// pointer position -> angle of the arm in degrees, limited to -DRAGMAX ... +DRAGMAX
function pointerToTheta(e){
  const r = cv.getBoundingClientRect();
  const x = e.clientX - r.left - layout.cx, y = e.clientY - r.top - layout.pivotY;
  const theta = Math.atan2(x, y) / DEG;                    // 0 = straight down, positive = to the right
  return Math.max(-DRAGMAX, Math.min(DRAGMAX, theta));
}

// true when the pointer is on (or close to) the ship
function onShip(e){
  if (!layout) return false;
  const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  return Math.abs(x - layout.ex) < 62 && Math.abs(y - layout.ey) < 36;
}

cv.addEventListener('pointerdown', e => {
  if (!onShip(e)) return;
  mode = 'drag';
  dragTheta = pointerToTheta(e);
  t = 0; phase = 0; hist = [];                  // new release = new graph
  cv.setPointerCapture(e.pointerId);            // keep receiving moves, also outside the canvas
  cv.style.cursor = 'grabbing';
});

cv.addEventListener('pointermove', e => {
  if (mode === 'drag') { dragTheta = pointerToTheta(e); return; }
  cv.style.cursor = onShip(e) ? 'grab' : '';
});

// release: the swing starts where the ship was let go, with θmax = how far it was pulled
function release(){
  if (mode !== 'drag') return;
  cv.style.cursor = '';
  if (Math.abs(dragTheta) < 1) { mode = 'rest'; return; }   // hardly moved: just hang still again
  thetaMax = Math.round(Math.abs(dragTheta)); thetaCur = thetaMax;
  sliderTheta.value = thetaMax;                              // the θmax slider follows what the student did
  phase = dragTheta > 0 ? Math.PI/2 : 3*Math.PI/2;           // θmax·sin(phase) = +θmax or -θmax: starts at the release point
  hist = [{ t: 0, y: curTheta() }];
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
