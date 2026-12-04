// Unlock of the simulations: they only become available after the learning path is finished.
// The status is remembered in this browser with localStorage (the teacher does not see it).
//   trillingen.html          -> cards with data-locked get a lock until the learning path is done
//   simulation pages         -> <script src="../scriptUnlock.js" data-guard="../trillingen.html"> sends students back
//   trillingen.html?leraar   -> teacher override: unlocks everything in this browser

// constants =====================================================================================================================
const UNLOCK_KEY = 'leerpad-voltooid';   // same key as in leerpad/scriptLeerpad.js

// ============================================================================================================================

// Helper functions ===============================================================================================================

// true when the learning path has been finished in this browser
function isUnlocked(){
  try { return localStorage.getItem(UNLOCK_KEY) === 'ja'; } catch (e) { return false; }
}

function unlock(){
  try { localStorage.setItem(UNLOCK_KEY, 'ja'); } catch (e) { /* storage not available: no problem */ }
}

// ============================================================================================================================================


// Teacher override ==============================================================================================================

if (new URLSearchParams(location.search).has('leraar')) unlock();

// ============================================================================================================================================


// Guard on a simulation page ==================================================================================================
// This script is loaded WITHOUT defer on the simulation pages, so the redirect happens before the page is drawn.

const guardTarget = document.currentScript ? document.currentScript.dataset.guard : undefined;
if (guardTarget && !isUnlocked()) location.replace(guardTarget);

// ============================================================================================================================================


// Locked cards on the overview page ===========================================================================================

document.addEventListener('DOMContentLoaded', () => {
  if (isUnlocked()) return;
  document.querySelectorAll('.card[data-locked]').forEach(card => {
    card.classList.add('locked');
    card.setAttribute('aria-disabled', 'true');
    card.setAttribute('tabindex', '-1');      // not reachable with Tab
  });
});