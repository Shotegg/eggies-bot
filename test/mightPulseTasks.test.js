const test = require('node:test');
const assert = require('node:assert/strict');
const storagePath = require.resolve('../storage');
require.cache[storagePath] = { id: storagePath, filename: storagePath, loaded: true, exports: {} };
const { createMightPulseTasks } = require('../mightPulseTasks');

test('power formatting remains available to Discord interactions', () => {
  const { formatPower } = createMightPulseTasks({});
  assert.equal(formatPower(1250000), '1.25M');
  assert.equal(formatPower(-1200), '1.2K');
});

test('weekly reports exclude members who are R1 in the current snapshot', () => {
  const { buildWeeklyPowerReport, buildPushWeekLossReport } = createMightPulseTasks({});
  const previous = [
    { player_id: '1', nickname: 'Excluded', power: 1000, alliance_rank: 3 },
    { player_id: '2', nickname: 'Included', power: 1000, alliance_rank: 1 }
  ];
  const current = [
    { player_id: '1', nickname: 'Excluded', power: 100, alliance_rank: 1 },
    { player_id: '2', nickname: 'Included', power: 900, alliance_rank: 3 }
  ];
  for (const report of [buildWeeklyPowerReport(current, previous, '2026-11-28', 'normal'), buildPushWeekLossReport(current, previous, '2026-11-28')]) {
    assert.doesNotMatch(report, /Excluded/);
    assert.match(report, /Included/);
  }
});
