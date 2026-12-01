// js/components/player/gameOver.js
// game_over fires when the required number of players have finished; show a podium.
import { $ } from '../../utils/dom.js';
import { openRankings } from '../shared/rankingsModal.js';
import { playSfx } from '../../services/audio/index.js';
import { playerState } from '../../state/playerState.js';
import { cancelPrerollQuiz } from './prerollQuiz.js';
import { renderGame } from './gameScreen.js';

let handledSessionId = null;

export function handleGameOver(data) {
  // The socket event and the 2s poll can both report Completed.
  // Render only once per session, otherwise the podium/sound repeat.
  if (handledSessionId === playerState.sessionId) return;
  handledSessionId = playerState.sessionId;

  clearInterval(playerState.pollTimer);
  cancelPrerollQuiz();
  playSfx('win');

  const players = data.activePlayers || [];

  // The final move is currentTile=100. Render it before showing the panel,
  // otherwise the token stays on the last polled tile (usually 99).
  if (players.length) {
    renderGame(players, playerState.prevPlayers);
    playerState.prevPlayers = players.map(p => ({ ...p }));
  }

  // Rankings pop-up (with confetti). The Rankings button reopens it later.
  const startedAt = data.startedAt || playerState.sessionStartedAt;
  playerState.lastRankings = { players, startedAt };
  openRankings(players, startedAt);
  $('rankings-btn').classList.remove('hidden');
  $('game-status-label').innerText = 'Completed';
}
