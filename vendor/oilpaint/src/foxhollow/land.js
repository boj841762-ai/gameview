// Foxhollow shares Aurora's surveyed snow-ridge land module.
// The build-time night-scene patch imports `./land.js`; this local re-export keeps
// that import valid for the Foxhollow entry without duplicating terrain logic.
export * from '../night/land.js';
