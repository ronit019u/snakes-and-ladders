// js/components/shared/rankingsModal.js
// Final rankings pop-up shown when the game ends (player and admin pages).
// Uses the same .overlay / .modal / .info-modal style as the rules pop-up.
import { $ } from '../../utils/dom.js';
import { formatDuration } from '../../utils/time.js';
import { launchConfetti } from './confetti.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Everyone, best first: finishers by finishing time, then the rest by how
// far they got (tile reached). The top 3 are shown larger.
export function buildRankings(players, startedAt) {
  const all = players || [];
  const finished = all
    .filter(p => p.completedAt)
    .sort((a, b) => new Date(a.completedAt) - new Date(b.completedAt));
  const others = all
    .filter(p => !p.completedAt)
    .sort((a, b) => (b.currentTile || 0) - (a.currentTile || 0));
  return [...finished, ...others].map((p, i) => ({
    rank: i + 1,
    emoji: p.characterEmoji || '',
    character: p.characterName || '',
    name: p.username,
    finished: !!p.completedAt,
    time: p.completedAt ? (formatDuration(startedAt, p.completedAt) || '-') : `Tile ${p.currentTile ?? '-'}`
  }));
}

export function openRankings(players, startedAt, { confetti = true } = {}) {
  const rows = buildRankings(players, startedAt);
  const medals = ['🥇', '🥈', '🥉'];

  // Podium: 2nd, 1st, 3rd, left to right.
  const pod = (r) => !r ? '' : `
    <div class="pod pod-${r.rank}">
      <span class="pod-char" title="${esc(r.character)}">${r.emoji}</span>
      <span class="pod-name">${esc(r.name)}</span>
      <span class="pod-time">${esc(r.time)}</span>
      <div class="pod-block"><span>${medals[r.rank - 1]}</span></div>
    </div>`;
  const podium = rows.length
    ? `<div class="podium">${pod(rows[1])}${pod(rows[0])}${pod(rows[2])}</div>`
    : '<div class="rank-empty">No players to rank.</div>';

  // Everyone else, 4th place onwards.
  const rest = rows.slice(3);
  const list = rest.length ? `
    <div class="rank-head"><span>Rank</span><span>Character</span><span>Name</span><span>Time</span></div>
    <div class="rank-list">${rest.map(r => `
      <div class="rank-row ${r.finished ? '' : 'unfinished'}">
        <span class="rank-pos">${r.rank}</span>
        <span class="rank-char" title="${esc(r.character)}">${r.emoji}</span>
        <span class="rank-name">${esc(r.name)}</span>
        <span class="rank-time">${esc(r.time)}</span>
      </div>`).join('')}
    </div>` : '';

  $('rankings-body').innerHTML = podium + list;
  $('rankings-overlay').classList.add('active');
  if (confetti && rows.some(r => r.finished)) launchConfetti();
}

export function closeRankings() {
  $('rankings-overlay').classList.remove('active');
}

export function initRankings() {
  const close = $('rankings-close-btn');
  if (close) close.onclick = closeRankings;
}
