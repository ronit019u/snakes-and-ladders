// js/components/board/ladderSvg.js
// Draws one ladder (brown rails + rungs) from `from` up to `to`.
// `from`/`to` are { x, y, w, h } tile positions relative to the board.
import { svgEl } from './svgUtils.js';

const BROWN = '#8B5A2B';

export function drawLadder(svg, from, to) {
  const g = svgEl('g');
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const perpAngle = angle + Math.PI / 2;
  const offset = 6;
  const cosP = Math.cos(perpAngle);
  const sinP = Math.sin(perpAngle);

  // Rails
  const rails = [
    [from.x + offset * cosP, from.y + offset * sinP, to.x + offset * cosP, to.y + offset * sinP],
    [from.x - offset * cosP, from.y - offset * sinP, to.x - offset * cosP, to.y - offset * sinP]
  ];
  for (const [sx, sy, ex, ey] of rails) {
    const line = svgEl('line', {
      x1: sx, y1: sy, x2: ex, y2: ey,
      stroke: BROWN, 'stroke-width': '4', 'stroke-linecap': 'round', 'stroke-dasharray': '8 4'
    });
    line.appendChild(svgEl('animate', {
      attributeName: 'stroke-dashoffset', from: '0', to: '-24', dur: '1s', repeatCount: 'indefinite'
    }));
    g.appendChild(line);
  }

  // Rungs
  const steps = 7;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const mx = from.x + (to.x - from.x) * t;
    const my = from.y + (to.y - from.y) * t;
    g.appendChild(svgEl('line', {
      x1: mx + offset * cosP, y1: my + offset * sinP,
      x2: mx - offset * cosP, y2: my - offset * sinP,
      stroke: BROWN, 'stroke-width': '3', opacity: '0.7'
    }));
  }

  svg.appendChild(g);
}
