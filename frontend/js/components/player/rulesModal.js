// js/components/player/rulesModal.js
// "How to play" pop-up. Opens when the game starts, and the Rules button in
// the game header reopens it. Every number comes from the game's live preset
// (falling back to the server defaults), so it always matches the real rules.
import { $ } from '../../utils/dom.js';
import { playerState } from '../../state/playerState.js';

// Same values as DEFAULT_PRESET and the tile lists in backend/services/gameLogic.js
const DEFAULTS = {
  earthquake: { interval: 60, magnitude: 3 },
  bonus: { interval: 180, penaltySteps: 2 },
  items: { rocket: { steps: 5 }, bomb: { steps: 5 }, arrow: { steps: 3 } }
};
const MAX_ITEMS = 3;

function rulesHtml() {
  const p = playerState.presets || {};
  const eq = { ...DEFAULTS.earthquake, ...(p.earthquake || {}) };
  const bonus = { ...DEFAULTS.bonus, ...(p.bonus || {}) };
  const it = p.items || {};
  const steps = (k) => it[k]?.steps ?? DEFAULTS.items[k].steps;

  return `
    <h2>✨ Special features</h2>
    <ul class="rules-list">
      <li>💥 <b>Flashing tiles</b> give an item (max ${MAX_ITEMS}).</li>
      <li>🚀 <b>Rocket</b> +${steps('rocket')} tiles for you.</li>
      <li>💣 <b>Bomb</b> sends another player back ${steps('bomb')}.</li>
      <li>🏹 <b>Arrow</b> sends another player back ${steps('arrow')}.</li>
      <li>🌋 <b>Earthquakes</b> send everyone back ${eq.magnitude} tiles.</li>
      <li>⚡ <b>Bonus round:</b> first right answer wins a reward. A wrong answer costs ${bonus.penaltySteps} tiles.</li>
    </ul>`;
}

function show(firstTime) {
  $('rules-body').innerHTML = rulesHtml();
  $('rules-start-btn').innerText = firstTime ? 'Start playing' : 'Close';
  $('rules-overlay').classList.add('active');
}

function hide() {
  $('rules-overlay').classList.remove('active');
}

// Called once when the game screen first appears.
export function showRulesOnStart() {
  if (playerState.rulesShown) return;
  playerState.rulesShown = true;
  show(true);
}

export function initRules() {
  $('rules-start-btn').onclick = hide;
  $('rules-btn').onclick = () => show(false);
}
