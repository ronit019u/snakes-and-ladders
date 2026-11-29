// js/components/board/connections.js
// Overlays an SVG with every snake and ladder on top of the tile grid.
import { LADDERS, SNAKES } from './boardLayout.js';
import { svgEl } from './svgUtils.js';
import { drawLadder } from './ladderSvg.js';
import { drawSnake } from './snakeSvg.js';

// Up to this tile width the lines keep their original pixel sizes (small
// screens look as before). Bigger tiles scale the artwork up with them.
const BASE_TILE_PX = 60;

// Boards that already have a resize watcher, and boards awaiting a redraw.
const watched = new WeakSet();
const pending = new WeakSet();

// Centre + size of every tile, relative to the board's padding box (where an
// absolutely positioned overlay starts), divided by the drawing scale.
function measureTiles(containerEl, scale) {
  const boardRect = containerEl.getBoundingClientRect();
  const originX = boardRect.left + containerEl.clientLeft;
  const originY = boardRect.top + containerEl.clientTop;
  const positions = {};
  containerEl.querySelectorAll('.tile').forEach((el) => {
    const num = parseInt(el.dataset.tile, 10);
    const r = el.getBoundingClientRect();
    positions[num] = {
      x: (r.left - originX + r.width / 2) / scale,
      y: (r.top - originY + r.height / 2) / scale,
      w: r.width / scale,
      h: r.height / scale
    };
  });
  return positions;
}

// Yellow → green gradient used by the snake bodies.
function buildGradientDefs() {
  const defs = svgEl('defs');
  const gradient = svgEl('linearGradient', { id: 'snakeGradient', x1: '0%', y1: '0%', x2: '100%', y2: '100%' });
  gradient.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#eab308' }));
  gradient.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#22c55e' }));
  defs.appendChild(gradient);
  return defs;
}

function renderOverlay(containerEl) {
  containerEl.querySelector('.board-svg-overlay')?.remove();

  const width = containerEl.clientWidth;
  const height = containerEl.clientHeight;
  const tile = containerEl.querySelector('.tile');
  if (!width || !height || !tile) return;   // hidden: the watcher redraws later

  const scale = Math.max(1, tile.offsetWidth / BASE_TILE_PX);
  const positions = measureTiles(containerEl, scale);

  // The viewBox stretches with the board and scales the line widths.
  const svg = svgEl('svg', {
    class: 'board-svg-overlay',
    viewBox: `0 0 ${width / scale} ${height / scale}`,
    preserveAspectRatio: 'none'
  });
  Object.assign(svg.style, {
    position: 'absolute', top: '0', left: '0', width: `${width}px`, height: `${height}px`,
    pointerEvents: 'none', zIndex: '5'
  });
  svg.appendChild(buildGradientDefs());

  LADDERS.forEach(([bottom, top]) => {
    const from = positions[bottom];
    const to = positions[top];
    if (from && to) drawLadder(svg, from, to);
  });
  SNAKES.forEach(([head, tail]) => {
    const from = positions[head];
    const to = positions[tail];
    if (from && to) drawSnake(svg, from, to);
  });

  containerEl.appendChild(svg);
}

// Wait two frames so the tile grid has been laid out before measuring.
function scheduleOverlay(containerEl) {
  if (pending.has(containerEl)) return;
  pending.add(containerEl);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      pending.delete(containerEl);
      renderOverlay(containerEl);
    });
  });
}

export function drawConnections(containerEl) {
  containerEl.querySelector('.board-svg-overlay')?.remove();
  containerEl.style.position = 'relative';

  // Redraw on window resize, tablet rotation, or the board becoming visible.
  if (window.ResizeObserver && !watched.has(containerEl)) {
    watched.add(containerEl);
    new ResizeObserver(() => scheduleOverlay(containerEl)).observe(containerEl);
  }
  scheduleOverlay(containerEl);
}
