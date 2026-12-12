// seeded-rng.js — deterministic randomness for Lantern Labyrinth.
// Every maze is a pure function of (seed, level), so a run can be
// shared as one number and screenshots are reproducible.
'use strict';

function makeRng(seed) {
  let state = (seed >>> 0) || 0x2545f491;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    int(n) { return Math.floor(next() * n); },
    chance(p) { return next() < p; },
    shuffle(list) {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        const tmp = list[i]; list[i] = list[j]; list[j] = tmp;
      }
      return list;
    },
  };
}

function seedFromQuery() {
  const raw = new URLSearchParams(location.search).get('seed');
  const n = raw === null ? NaN : Number(raw);
  return Number.isInteger(n) && n > 0 ? n : 20261213;
}
