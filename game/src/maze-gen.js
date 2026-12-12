// maze-gen.js — builds one level: a recursive-backtracker maze with
// braided loops (so a wrong turn costs time, not the run), an exit at
// the farthest cell by true path distance, a brass key that must be
// found before the locked door near the exit, and gems off the path.
'use strict';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function buildMaze(seed, level) {
  const rng = makeRng(seed * 7919 + level * 104729);
  const cols = Math.min(13 + level * 4, 37);
  const rows = Math.min(9 + level * 3, 25);
  const W = cols * 2 + 1, H = rows * 2 + 1;
  const walls = new Uint8Array(W * H).fill(1);
  const at = (x, y) => y * W + x;

  // Carve passages between cells with an explicit stack.
  const visited = new Uint8Array(cols * rows);
  const stack = [[0, 0]];
  visited[0] = 1;
  walls[at(1, 1)] = 0;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = [];
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx, ny = cy + dy;
      if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && !visited[ny * cols + nx]) {
        options.push([nx, ny, dx, dy]);
      }
    }
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = options[rng.int(options.length)];
    walls[at(cx * 2 + 1 + dx, cy * 2 + 1 + dy)] = 0;
    walls[at(nx * 2 + 1, ny * 2 + 1)] = 0;
    visited[ny * cols + nx] = 1;
    stack.push([nx, ny]);
  }

  // Braid: open a few walls between two open cells to create loops.
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      if (!walls[at(x, y)] || !rng.chance(0.07)) continue;
      const horiz = !walls[at(x - 1, y)] && !walls[at(x + 1, y)];
      const vert = !walls[at(x, y - 1)] && !walls[at(x, y + 1)];
      if (horiz !== vert) walls[at(x, y)] = 0;
    }
  }

  const start = { x: 1, y: 1 };
  const dist = bfsDistances(walls, W, H, start, null);
  let exit = start, par = -1;
  for (let y = 1; y < H; y += 2) {
    for (let x = 1; x < W; x += 2) {
      if (dist[at(x, y)] > par) { par = dist[at(x, y)]; exit = { x, y }; }
    }
  }

  // Door on the solution path's last third; key in the first half, so
  // the maze makes you explore before it lets you finish.
  const path = solutionPath(walls, W, H, start, exit);
  const doorCell = path[Math.floor(path.length * 0.74)];
  const openCells = [];
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      if (!walls[at(x, y)] && dist[at(x, y)] > 6) openCells.push({ x, y, d: dist[at(x, y)] });
    }
  }
  rng.shuffle(openCells);
  const keyCell = openCells.find(
    (c) => c.d > 8 && c.d < par * 0.5 && !(c.x === doorCell.x && c.y === doorCell.y),
  ) || openCells[0];
  const gems = new Set();
  for (const c of openCells) {
    if (gems.size >= 6 + level * 2) break;
    if (c.x === keyCell.x && c.y === keyCell.y) continue;
    gems.add(c.x + ',' + c.y);
  }

  return {
    seed, level, W, H, walls, start, exit, par, gems,
    door: { x: doorCell.x, y: doorCell.y, open: false },
    key: { x: keyCell.x, y: keyCell.y, taken: false },
  };
}

// Breadth-first distances over open cells; `blocked` is one extra
// impassable cell (the locked door) or null.
function bfsDistances(walls, W, H, from, blocked) {
  const dist = new Int32Array(W * H).fill(-1);
  const queue = [from.y * W + from.x];
  dist[queue[0]] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const x = cur % W, y = Math.floor(cur / W);
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const ni = ny * W + nx;
      if (dist[ni] !== -1 || walls[ni]) continue;
      if (blocked && blocked.x === nx && blocked.y === ny) continue;
      dist[ni] = dist[cur] + 1;
      queue.push(ni);
    }
  }
  return dist;
}

// Shortest path from `from` to `to` by descending the distance field
// rooted at `to`. Returns cells including both ends.
function solutionPath(walls, W, H, from, to) {
  const dist = bfsDistances(walls, W, H, to, null);
  const path = [{ x: from.x, y: from.y }];
  let { x, y } = from;
  while (x !== to.x || y !== to.y) {
    let stepped = false;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      if (dist[ny * W + nx] === dist[y * W + x] - 1) {
        x = nx; y = ny;
        path.push({ x, y });
        stepped = true;
        break;
      }
    }
    if (!stepped) break;
  }
  return path;
}
