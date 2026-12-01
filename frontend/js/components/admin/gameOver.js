// js/components/admin/gameOver.js
// game_over fires once 3 players have finished (not just 1), so show a
// small podium rather than a single winner line.
import { showMsg } from '../../utils/dom.js';
import { openRankings } from '../shared/rankingsModal.js';
import { adminState } from '../../state/adminState.js';
import { stopBots } from '../../services/botManager.js';

export function handleGameOver(data) {
  clearInterval(adminState.pollTimer);
  stopBots();
  showMsg('setup-msg', '🏆 Game complete. See the final rankings.', true);
  openRankings(data.activePlayers, adminState.sessionStartedAt);
}
