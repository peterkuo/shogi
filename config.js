'use strict';

// Per-app identity and configuration so app.js can be shared cleanly with shogi-master.
const ShogiConfig = {
  id: 'shogi',
  publicUrl: 'https://peterkuo.github.io/shogi/',
  shortUrlLabel: 'peterkuo.github.io/shogi',
  downloadPrefix: 'shogi',
  levels: [1, 2, 3, 4, 5, 6],
  defaultLevel: 2
};
