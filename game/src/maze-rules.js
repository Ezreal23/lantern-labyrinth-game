// maze-rules.js — the run itself: walking, the lantern's reveal, the
// key and door, gems, the clock and step counter, and click-to-walk
// over ground the lantern has already shown you.
'use strict';

function newRun(seed) {
  const run = {
    seed,
    level: 1,
    totalSteps: 0,
    totalGems: 0,
    startedAt: Date.now(),
    finished: null,
    log: [],
    maze: null,
    player: null,
    seen: null,
    steps: 0,
    gemsGot: 0,
    hasKey: false,
    pathQueue: [],
    levelStartedAt: Date.now(),
    view: null,
  };
  startLevel(run, 1);
  return run;
}

function startLevel(run, level) {
  run.level = level;
  run.maze = buildMaze(run.seed, level);
  run.player = { x: run.maze.start.x, y: run.maze.start.y };
  run.steps = 0;
  run.gemsGot = 0;
  run.hasKey = false;
  run.seen = new Uint8Array(run.maze.W * run.maze.H);
  run.pathQueue = [];
  run.levelStartedAt = Date.now();
  reveal(run);
  log(run, 'Level ' + level + ' of 5: find the brass key, open the door, reach the glowing exit.');
}

function log(run, text) {
  run.log.push(text);
  if (run.log.length > 40) run.log.shift();
}

// The lantern shows a diamond around you; seen cells stay on the map.
function reveal(run) {
  const { W, H } = run.maze;
  const radius = 5;
  for (let y = Math.max(0, run.player.y - radius); y <= Math.min(H - 1, run.player.y + radius); y++) {
    for (let x = Math.max(0, run.player.x - radius); x <= Math.min(W - 1, run.player.x + radius); x++) {
      if (Math.abs(x - run.player.x) + Math.abs(y - run.player.y) <= radius + 1) {
        run.seen[y * W + x] = 1;
      }
    }
  }
}

function elapsedSeconds(run) {
  const end = run.finished ? run.finished.at : Date.now();
  return Math.floor((end - run.startedAt) / 1000);
}

function tryMove(run, dx, dy) {
  if (run.finished) return false;
  const m = run.maze;
  const nx = run.player.x + dx, ny = run.player.y + dy;
  if (nx < 0 || ny < 0 || nx >= m.W || ny >= m.H || m.walls[ny * m.W + nx]) return false;
  if (!m.door.open && nx === m.door.x && ny === m.door.y) {
    if (!run.hasKey) {
      log(run, 'A locked brass door. The key waits in the part of the map you have not filled yet.');
      return false;
    }
    m.door.open = true;
    log(run, 'The brass key turns with a clunk. The way to the exit is open.');
  }
  run.player.x = nx;
  run.player.y = ny;
  run.steps++;
  run.totalSteps++;
  reveal(run);

  const cellKey = nx + ',' + ny;
  if (m.gems.has(cellKey)) {
    m.gems.delete(cellKey);
    run.gemsGot++;
    run.totalGems++;
    log(run, 'Gem ' + run.gemsGot + ' pocketed. Detours pay.');
  }
  if (!m.key.taken && nx === m.key.x && ny === m.key.y) {
    m.key.taken = true;
    run.hasKey = true;
    log(run, 'Brass key found, warm from the lantern light. Now the locked door.');
  }
  if (nx === m.exit.x && ny === m.exit.y) {
    const secs = Math.floor((Date.now() - run.levelStartedAt) / 1000);
    log(run, 'Level ' + run.level + ' cleared in ' + run.steps + ' steps (par ' + m.par + '), '
      + secs + 's, ' + run.gemsGot + ' gems.');
    if (run.level >= 5) {
      run.finished = { at: Date.now() };
      log(run, 'The labyrinth lets you go. Five levels, one lantern.');
    } else {
      startLevel(run, run.level + 1);
    }
  }
  return true;
}

// Queue a walk to a seen, open cell along the shortest known route.
function queuePathTo(run, tx, ty) {
  const m = run.maze;
  if (run.finished) return;
  if (tx < 0 || ty < 0 || tx >= m.W || ty >= m.H) return;
  if (!run.seen[ty * m.W + tx] || m.walls[ty * m.W + tx]) return;
  const blocked = m.door.open ? null : m.door;
  const dist = bfsDistances(m.walls, m.W, m.H, { x: tx, y: ty }, blocked);
  if (dist[run.player.y * m.W + run.player.x] < 0) return;
  const path = [];
  let { x, y } = run.player;
  while (x !== tx || y !== ty) {
    let stepped = false;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= m.W || ny >= m.H) continue;
      if (dist[ny * m.W + nx] === dist[y * m.W + x] - 1) {
        path.push([dx, dy]);
        x = nx; y = ny;
        stepped = true;
        break;
      }
    }
    if (!stepped) return;
  }
  run.pathQueue = path;
}
