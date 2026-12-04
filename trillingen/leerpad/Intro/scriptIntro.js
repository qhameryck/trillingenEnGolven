// Start of the learning path: the mass-spring system WITHOUT sliders, formula or help lines.
// Students watch how the moving mass draws the graph and write down what they notice.
// Only after they have written something, the button to step 1 is unlocked.
// The drawing code is an own, stripped-down copy of scriptMassaVeerSysteem.js,
// so changes to the full simulation do not affect this page.
 
// constants =====================================================================================================================
const A = 5;              // cm, fixed amplitude (no slider on this page)
const T = 2;              // s, fixed period (no slider on this page)
const WINDOW = 10;        // seconds visible in the graph
const YMAX = 11;          // cm, scale of the graph
const MIN_CHARS = 15;     // minimum length of the answer before the student may continue
 
// ============================================================================================================================
 
// getting the elements from HTML and putting them in const variables =====================================================
const cv = document.getElementById('cv');  // the canvas where the mass, the spring and the graph are drawn
const ctx = cv.getContext('2d');
 
const answerBox = document.getElementById('answer');  // textbox where the student writes the answer
const nextBtn = document.getElementById('next');      // link to step 1, locked until the textbox is filled in
const hint = document.getElementById('hint');         // short message under the textbox
 
let t = 0;
let hist = [];            // {t, y}: the points of the graph
 
// ============================================================================================================================
 
// Helper functions ===============================================================================================================
 
// read a CSS variable from :root
function css(name){
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}
 
// give the canvas a sharp pixel buffer and redraw
function resize(){
  const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  draw();
}
 
function roundRect(x,y,w,h,r){ ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); }
 
// position of the mass at time t
function curY(){
  return A * Math.sin(2*Math.PI*t/T);
}
 
// ============================================================================================================================================
 
 
// Drawing ======================================================================================================================
 
function draw(){
  const W = cv.clientWidth;
  const H = cv.clientHeight;
  const c = { spring:css('--spring'), mass:css('--mass'), trace:css('--trace'), eq:css('--eq'),
              grid:css('--grid'), muted:css('--muted'), line:css('--line') };
  ctx.clearRect(0,0,W,H);
 
  const devW = Math.max(110, Math.min(220, W*0.24));
  const top = 30, bottom = H - 34;
  const midY = top + (bottom - top) * 0.58;            // equilibrium line
  const scale = (bottom - midY - 22) / YMAX;           // px per cm
  const toPx = y => midY - y * scale;
  const gx0 = devW + 44, gx1 = W - 14;                 // graph area
 
  // ceiling
  const cx = devW * 0.5;
  ctx.fillStyle = c.line; ctx.fillRect(cx-46, top-14, 92, 10);
  ctx.strokeStyle = c.spring; ctx.lineWidth = 2;
  for (let i=-40;i<46;i+=10){ ctx.beginPath(); ctx.moveTo(cx+i, top-14); ctx.lineTo(cx+i-8, top-22); ctx.stroke(); }
 
  const y = curY(), my = toPx(y);
  const mh = 34, mw = 46;
 
  // spring: zigzag from the ceiling to the top of the mass
  const s0 = top - 4, s1 = my - mh/2, coils = 12, amp = 14;
  ctx.beginPath(); ctx.moveTo(cx, s0); ctx.lineTo(cx, s0+8);
  const seg = (s1 - s0 - 16) / (coils*2);
  for (let i=0;i<coils*2;i++){ ctx.lineTo(cx + (i%2?-amp:amp), s0 + 8 + seg*(i+0.5)); }
  ctx.lineTo(cx, s1-8); ctx.lineTo(cx, s1);
  ctx.strokeStyle = c.spring; ctx.lineWidth = 2.2; ctx.lineJoin='round'; ctx.stroke();
 
  // equilibrium line over the full width
  ctx.setLineDash([6,6]); ctx.strokeStyle = c.eq; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(8, midY); ctx.lineTo(gx1, midY); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = c.muted; ctx.font = '12px ' + css('--body');
  ctx.fillText('evenwichtslijn', 8, midY - 6);
 
  // mass
  ctx.fillStyle = c.mass; roundRect(cx-mw/2, my-mh/2, mw, mh, 6); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '700 14px ' + css('--body'); ctx.textAlign='center';
  ctx.fillText('m', cx, my+5); ctx.textAlign='left';
 
  // graph: grid and axes
  ctx.strokeStyle = c.grid; ctx.lineWidth = 1;
  const tStart = Math.max(0, t - WINDOW);
  const tx = tt => gx0 + (tt - tStart) / WINDOW * (gx1 - gx0);
  for (let s=Math.ceil(tStart); s<=tStart+WINDOW; s++){ const x=tx(s); ctx.beginPath(); ctx.moveTo(x,top); ctx.lineTo(x,bottom); ctx.stroke(); }
  for (let v=-10; v<=10; v+=5){ if(!v) continue; const yy=toPx(v); ctx.beginPath(); ctx.moveTo(gx0,yy); ctx.lineTo(gx1,yy); ctx.stroke(); }
  ctx.strokeStyle = c.muted; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(gx0, top); ctx.lineTo(gx0, bottom); ctx.stroke();
  ctx.fillStyle = c.muted; ctx.font = '12px ' + css('--mono'); ctx.textAlign='right';
  for (let v=-10; v<=10; v+=5){ ctx.fillText(String(v), gx0-6, toPx(v)+4); }
  ctx.textAlign='center';
  for (let s=Math.ceil(tStart); s<=tStart+WINDOW; s++){ ctx.fillText(String(s), tx(s), bottom+16); }
  ctx.textAlign='left';
  ctx.fillText('y (cm)', gx0+6, top-8);
  ctx.textAlign='right'; ctx.fillText('t (s)', gx1, bottom+30); ctx.textAlign='left';
 
  // trace
  ctx.save(); ctx.beginPath(); ctx.rect(gx0, top-2, gx1-gx0, bottom-top+4); ctx.clip();
  ctx.strokeStyle = c.trace; ctx.lineWidth = 2.6; ctx.beginPath();
  let started=false;
  for (const p of hist){ if (p.t < tStart) continue; const X=tx(p.t), Y=toPx(p.y); if(!started){ctx.moveTo(X,Y);started=true;} else ctx.lineTo(X,Y); }
  ctx.stroke(); ctx.restore();
 
  // dashed line from the mass to the pen
  const px = tx(t);
  ctx.setLineDash([3,4]); ctx.strokeStyle = c.mass; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(cx+mw/2+4, my); ctx.lineTo(px, my); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = c.mass; ctx.beginPath(); ctx.arc(px, my, 5, 0, Math.PI*2); ctx.fill();
}
 
// ============================================================================================================================================
 
 
// Animation loop ===============================================================================================================
 
let last = performance.now();
function tick(now){
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
 
  t += dt;
  hist.push({t, y: curY()});
  while (hist.length && hist[0].t < t - WINDOW - 1) hist.shift();
 
  draw();
  requestAnimationFrame(tick);
}
 
// ============================================================================================================================================
 
 
// Textbox: unlock the next step once the student has written enough =========================================================
 
function checkAnswer(){
  const ok = answerBox.value.trim().length >= MIN_CHARS;
  nextBtn.classList.toggle('locked', !ok);
  nextBtn.setAttribute('aria-disabled', ok ? 'false' : 'true');
  hint.textContent = ok ? 'Top! Je mag verder naar stap 1.' : 'Schrijf minstens één zin om verder te gaan.';
  hint.classList.toggle('ok', ok);
  try { localStorage.setItem('leerpad-start-antwoord', answerBox.value); } catch (e) { /* storage not available: no problem */ }
}
 
answerBox.addEventListener('input', checkAnswer);
 
// show the earlier answer again when the student comes back to this page
try { answerBox.value = localStorage.getItem('leerpad-start-antwoord') || ''; } catch (e) { /* storage not available */ }
checkAnswer();
 
// ============================================================================================================================================
 
 
// Functions that are called when the page is loaded ===========================================================================
window.addEventListener('resize', resize);
resize();
requestAnimationFrame(tick);
 