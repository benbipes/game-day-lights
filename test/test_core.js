// test/test_core.js - Automated Verification Suite for Game Day Lights

import assert from 'node:assert';
import { TEAMS, DEFAULT_USER_CONFIG } from '../server/config.js';
import { LightService, rgbToXy, calculateStrobeColors, calculateVisualizerFixtureColors } from '../server/lightService.js';
import { EspnService } from '../server/espnService.js';

console.log('🧪 Starting Game Day Lights Automated Test Suite...\n');

// Test 1: Team Configuration & CIE 1931 XY Color Conversion
console.log('▶ Test 1: Verify Teams and Color Palettes');
assert.ok(TEAMS.canes, 'Carolina Hurricanes team config exists');
assert.ok(TEAMS.wolfpack, 'NC State Wolfpack team config exists');
assert.ok(TEAMS.vikings, 'Minnesota Vikings team config exists');
assert.ok(TEAMS.vols, 'Tennessee Volunteers team config exists');

// Verify RGB to XY conversion
const canesXy = rgbToXy(200, 16, 46);
assert.ok(canesXy[0] > 0.5 && canesXy[1] > 0.2, 'Canes Red converts to valid Hue XY');
const vikingsXy = rgbToXy(79, 38, 131);
assert.ok(vikingsXy[0] > 0.1 && vikingsXy[1] < 0.2, 'Vikings Purple converts to valid Hue XY');
const volsXy = rgbToXy(255, 130, 0);
assert.ok(volsXy[0] > 0.55 && volsXy[1] > 0.35, 'Tennessee Orange converts to valid Hue XY');

// Verify Black / Zero RGB conversion does not produce NaN
const blackXy = rgbToXy(0, 0, 0);
assert.ok(!isNaN(blackXy[0]) && !isNaN(blackXy[1]), 'Black RGB converts to valid numbers without NaN');
assert.strictEqual(blackXy[0], 0.3127, 'Black RGB defaults to D65 white x-coordinate');
assert.strictEqual(blackXy[1], 0.329, 'Black RGB defaults to D65 white y-coordinate');

// Verify Wolfpack canonical celebration colors and audio key
assert.strictEqual(TEAMS.wolfpack.celebration.audioKey, 'wolfpack_touchdown', 'Wolfpack has official fight song celebration audio');
assert.deepStrictEqual(TEAMS.wolfpack.celebration.colors, [
  [204, 0, 0],
  [255, 255, 255],
  [255, 30, 30],
  [255, 255, 255]
], 'Wolfpack celebration colors are Red and White burst without black');
console.log('  ✅ Teams, Black [0,0,0] guard, and Hue XY color conversions validated');

// Test 2: LightService Ambient & Celebration State Management
console.log('▶ Test 2: LightService Ambient & Celebration Orchestration');
const lightService = new LightService(DEFAULT_USER_CONFIG);

// Test Ambient Sync
lightService.setAmbientLighting('canes');
assert.strictEqual(lightService.currentTeamId, 'canes');
assert.strictEqual(lightService.currentMode, 'ambient');
assert.deepStrictEqual(lightService.currentLightColor, [200, 16, 46]);
console.log('  ✅ Canes ambient lighting set to Red [200, 16, 46]');

lightService.setAmbientLighting('vols');
assert.strictEqual(lightService.currentTeamId, 'vols');
assert.deepStrictEqual(lightService.currentLightColor, [255, 130, 0]);
console.log('  ✅ Vols ambient lighting set to Tennessee Orange [255, 130, 0]');

lightService.setAmbientLighting('vikings');
assert.strictEqual(lightService.currentTeamId, 'vikings');
assert.deepStrictEqual(lightService.currentLightColor, [79, 38, 131]);
console.log('  ✅ Vikings ambient lighting set to Purple [79, 38, 131]');

// Test 2b: Multi-Room Target Resolution
console.log('▶ Test 2b: Multi-Room Target ID Resolution');
lightService.updateConfig({ philipsHue: { targetIds: ['1', '81'] } });
assert.deepStrictEqual(lightService.getTargetIds(), ['1', '81'], 'targetIds array resolved');

lightService.updateConfig({ philipsHue: { targetIds: [], targetId: '1, 81, 4' } });
assert.deepStrictEqual(lightService.getTargetIds(), ['1', '81', '4'], 'comma-separated targetId resolved');
console.log('  ✅ Multi-room target IDs resolved correctly for single, array, and comma-separated');

// Test 2c: Exact Light State Restoration (OFF -> OFF; ON -> Prior color/bri)
console.log('▶ Test 2c: Exact State Restoration Engine');
const capturedDispatches = [];
lightService.dispatchSingleHueTarget = async (cleanIp, username, targetType, targetId, payload) => {
  capturedDispatches.push({ targetId, payload });
  return { success: true, targetId };
};

// Target 3 was OFF before celebration; Target 1 was ON at warm white 180 bri; Target 4 was ON with hs colormode
lightService.updateConfig({ philipsHue: { targetIds: ['1', '3', '4'], enabled: true, bridgeIp: '192.168.1.1', username: 'testuser' } });
lightService.previousStates = {
  '3': { targetId: '3', wasOn: false },
  '1': { targetId: '1', wasOn: true, bri: 180, ct: 366, colormode: 'ct' },
  '4': { targetId: '4', wasOn: true, bri: 150, hue: 12000, sat: 200, colormode: 'hs' }
};

await lightService.endCelebration();

const target3Dispatch = capturedDispatches.find(d => d.targetId === '3');
assert.ok(target3Dispatch, 'Target 3 received restore dispatch');
assert.strictEqual(target3Dispatch.payload.on, false, 'Target 3 that was OFF was restored to OFF');

const target1Dispatch = capturedDispatches.find(d => d.targetId === '1');
assert.ok(target1Dispatch, 'Target 1 received restore dispatch');
assert.strictEqual(target1Dispatch.payload.on, true, 'Target 1 that was ON was restored to ON');
assert.strictEqual(target1Dispatch.payload.bri, 180, 'Target 1 restored prior brightness');
assert.strictEqual(target1Dispatch.payload.ct, 366, 'Target 1 restored prior color temperature');

const target4Dispatch = capturedDispatches.find(d => d.targetId === '4');
assert.ok(target4Dispatch, 'Target 4 received restore dispatch');
assert.strictEqual(target4Dispatch.payload.on, true, 'Target 4 that was ON was restored to ON');
assert.strictEqual(target4Dispatch.payload.bri, 150, 'Target 4 restored prior brightness');
assert.strictEqual(target4Dispatch.payload.hue, 12000, 'Target 4 restored prior hue');
assert.strictEqual(target4Dispatch.payload.sat, 200, 'Target 4 restored prior sat');
console.log('  ✅ Exact state restoration validated: OFF room restored to OFF, ON room restored to prior bri, ct, and hs color');

// Test Celebration Trigger & Duration Sync
let stateUpdates = [];
lightService.onStateChange((state) => {
  stateUpdates.push(state);
});

await lightService.triggerCelebration('vikings', { type: 'TOUCHDOWN' });
assert.strictEqual(lightService.currentMode, 'celebration');
assert.strictEqual(lightService.activeCelebrationTimer !== null, true);
assert.strictEqual(lightService.activeHardwareStrobeInterval !== null, true);

const startEvent = stateUpdates.find(s => s.celebrationStarted);
assert.ok(startEvent, 'Celebration started event emitted');
assert.strictEqual(typeof startEvent.durationMs, 'number', 'Emits durationMs in celebrationStarted');
assert.strictEqual(typeof startEvent.durationSeconds, 'number', 'Emits durationSeconds in celebrationStarted');

// End celebration
await lightService.endCelebration();
assert.strictEqual(lightService.currentMode, 'ambient');
assert.strictEqual(lightService.activeHardwareStrobeInterval, null, 'Hardware strobe cleared on celebration end');
assert.deepStrictEqual(lightService.currentLightColor, [79, 38, 131]);
const endEvent = stateUpdates.find(s => s.celebrationEnded);
assert.ok(endEvent, 'Celebration ended event emitted with celebrationEnded flag');
console.log('  ✅ Celebration triggered, duration synchronized, and smoothly restored to prior state');


// Test 3: EspnService Webhook Ingestion & Score Delta Detection
console.log('▶ Test 3: EspnService Live Score & Webhook Ingestion');
const espnService = new EspnService(lightService);

// 3a. Canes Goal Webhook
lightService.setAmbientLighting('canes');
const canesInitialScore = espnService.getMatch('canes').scoreTeam;
const canesWebhookResult = espnService.handleGenericScoreWebhook({
  team: 'canes',
  event: 'GOAL',
  player: 'Sebastian Aho',
  scoreTeam: canesInitialScore + 1,
  scoreOpponent: 2
});

assert.strictEqual(canesWebhookResult.success, true);
assert.strictEqual(canesWebhookResult.scoreIncreased, true);
assert.strictEqual(espnService.getMatch('canes').scoreTeam, canesInitialScore + 1);
assert.strictEqual(lightService.currentMode, 'celebration');
console.log('  ✅ Canes Goal webhook triggered goal celebration!');

lightService.endCelebration();

// 3b. Opponent Score (Should NOT trigger celebration)
const oppInitialScore = espnService.getMatch('canes').scoreOpponent;
espnService.simulateOpponentScore('canes');
assert.strictEqual(espnService.getMatch('canes').scoreOpponent, oppInitialScore + 1);
assert.strictEqual(lightService.currentMode, 'ambient', 'Opponent score did not trigger celebration');
console.log('  ✅ Opponent score recorded without triggering celebration');

// 3c. Minnesota Vikings Touchdown Webhook
const vikingsInitialScore = espnService.getMatch('vikings').scoreTeam;
const vikingsWebhookResult = espnService.handleGenericScoreWebhook({
  team: 'Minnesota Vikings',
  type: 'TOUCHDOWN',
  player: 'Justin Jefferson',
  points: 6
});

assert.strictEqual(vikingsWebhookResult.scoreIncreased, true);
assert.strictEqual(espnService.getMatch('vikings').scoreTeam, vikingsInitialScore + 6);
assert.strictEqual(lightService.currentMode, 'celebration');
assert.strictEqual(lightService.currentTeamId, 'vikings');
console.log('  ✅ Vikings Touchdown triggered Purple & Gold celebration!');

lightService.endCelebration();

// 3d. NC State Wolfpack Touchdown Webhook
const wolfpackInitial = espnService.getMatch('wolfpack').scoreTeam;
const wolfpackResult = espnService.handleGenericScoreWebhook({
  team: 'NC State',
  event: 'TOUCHDOWN',
  player: 'KC Concepcion',
  points: 6
});

assert.strictEqual(wolfpackResult.scoreIncreased, true);
assert.strictEqual(espnService.getMatch('wolfpack').scoreTeam, wolfpackInitial + 6);
assert.strictEqual(lightService.currentMode, 'celebration');
console.log('  ✅ Wolfpack Touchdown triggered Red & White celebration!');

lightService.endCelebration();

// 3e. Tennessee Volunteers Touchdown Webhook
const volsInitial = espnService.getMatch('vols').scoreTeam;
const volsResult = espnService.handleGenericScoreWebhook({
  team: 'Tennessee Vols',
  event: 'TOUCHDOWN',
  player: 'Squirrel White',
  points: 6
});

assert.strictEqual(volsResult.scoreIncreased, true);
assert.strictEqual(espnService.getMatch('vols').scoreTeam, volsInitial + 6);
assert.strictEqual(lightService.currentMode, 'celebration');
assert.strictEqual(lightService.currentTeamId, 'vols');
console.log('  ✅ Tennessee Touchdown triggered Rocky Top celebration!');

lightService.endCelebration();

// Test 4: Verify Telemetry Logs
console.log('▶ Test 4: Telemetry Activity Logs');
assert.ok(lightService.logs.length > 5, 'Activity logs successfully populated');
const latestLog = lightService.logs[0];
assert.ok(latestLog.timestamp && latestLog.source && latestLog.type, 'Log entries have valid telemetry structure');
console.log(`  ✅ Activity logs recorded ${lightService.logs.length} telemetry events`);

// Test 5: Verify Betting Lines & Dynamic Win Probability Engine
console.log('▶ Test 5: Betting Lines & Win Probability Tracker');
const volsMatch = espnService.getMatch('vols');
assert.ok(volsMatch.odds, 'Vols match has odds object');
assert.ok(volsMatch.odds.provider, 'Odds includes provider name (e.g. DraftKings)');
assert.ok(typeof volsMatch.winProbability === 'number', 'Win probability is numeric');
assert.ok(volsMatch.winProbability >= 0 && volsMatch.winProbability <= 100, 'Win probability is bounded [0, 100]');

// Test dynamic calculation on score swing
const baseProb = volsMatch.winProbability;
espnService.simulateScore('vols', { points: 6, event: 'TOUCHDOWN' });
const probAfterTD = espnService.getMatch('vols').winProbability;
assert.ok(probAfterTD >= baseProb, 'Touchdown increases or maintains high win probability');

espnService.simulateOpponentScore('vols');
const probAfterOpp = espnService.getMatch('vols').winProbability;
assert.ok(probAfterOpp <= probAfterTD, 'Opponent score decreases win probability');

// Test Final Game Probability logic
const finalMatchWin = espnService.calculateLiveWinProbability({
  gameState: 'post',
  scoreTeam: 35,
  scoreOpponent: 28,
  sport: 'football'
});
assert.strictEqual(finalMatchWin, 100.0, 'Final winning score gives 100% win probability');

const finalMatchLoss = espnService.calculateLiveWinProbability({
  gameState: 'post',
  scoreTeam: 21,
  scoreOpponent: 28,
  sport: 'football'
});
assert.strictEqual(finalMatchLoss, 0.0, 'Final losing score gives 0% win probability');

console.log('  ✅ Betting lines and dynamic win probability calculations verified!');

// Test 6: Multi-Bulb Color Distribution, Strobe Effects & Individual Bulb Restoration
console.log('▶ Test 6: Multi-Bulb Strobe Effects & Individual Bulb State Restoration');

// 6a: Strobe Color Calculations across modes
const palette = [[200, 16, 46], [255, 255, 255], [0, 0, 0]];
const testBulbIds = ['1', '2', '3', '4'];

// Alternating Mode
const altStep0 = calculateStrobeColors({ effect: 'alternating', bulbIds: testBulbIds, palette, step: 0 });
assert.deepStrictEqual(altStep0['1'], palette[0], 'Alternating step 0 bulb 1 is colorA');
assert.deepStrictEqual(altStep0['2'], palette[1], 'Alternating step 0 bulb 2 is colorB');
assert.deepStrictEqual(altStep0['3'], palette[0], 'Alternating step 0 bulb 3 is colorA');

const altStep1 = calculateStrobeColors({ effect: 'alternating', bulbIds: testBulbIds, palette, step: 1 });
assert.deepStrictEqual(altStep1['1'], palette[1], 'Alternating step 1 bulb 1 swaps to colorB');
assert.deepStrictEqual(altStep1['2'], palette[0], 'Alternating step 1 bulb 2 swaps to colorA');

const altStep2 = calculateStrobeColors({ effect: 'alternating', bulbIds: testBulbIds, palette, step: 2 });
assert.deepStrictEqual(altStep2['1'], palette[1], 'Alternating step 2 rotates forward to palette[1]');
assert.deepStrictEqual(altStep2['2'], palette[2], 'Alternating step 2 rotates forward to palette[2]');

// Wave Mode
const waveStep0 = calculateStrobeColors({ effect: 'wave', bulbIds: testBulbIds, palette, step: 0 });
const waveStep1 = calculateStrobeColors({ effect: 'wave', bulbIds: testBulbIds, palette, step: 1 });
assert.deepStrictEqual(waveStep0['1'], palette[0], 'Wave step 0 bulb 1 is palette[0]');
assert.deepStrictEqual(waveStep1['1'], palette[1], 'Wave step 1 bulb 1 shifts to palette[1]');

// Pulse Mode (Emergency Pulse Strobe with color rotation & blinding white flash)
const pulseBurst = calculateStrobeColors({ effect: 'pulse', bulbIds: testBulbIds, palette, step: 0 });
const pulseAlt = calculateStrobeColors({ effect: 'pulse', bulbIds: testBulbIds, palette, step: 1 });
assert.ok(pulseBurst['1'] && pulseAlt['1'], 'Pulse generates assignments for both burst and alternate phases');
const pulseStep4 = calculateStrobeColors({ effect: 'pulse', bulbIds: testBulbIds, palette, step: 4 });
assert.deepStrictEqual(pulseStep4['1'], palette[2], 'Pulse step 4 rotates forward to palette[2]');
assert.deepStrictEqual(pulseStep4['2'], palette[0], 'Pulse step 4 rotates forward to palette[0]');

const pulseWhiteFlash = calculateStrobeColors({ effect: 'pulse', bulbIds: testBulbIds, palette, step: 6 });
assert.deepStrictEqual(pulseWhiteFlash['1'], [255, 255, 255], 'Pulse step 6 delivers blinding all-white explosion');

// Crazy / Strobe Mode
const strobeStep0 = calculateStrobeColors({ effect: 'strobe', bulbIds: testBulbIds, palette, step: 0 });
assert.deepStrictEqual(strobeStep0['1'], [255, 255, 255], 'Strobe phase 0 delivers blinding white flash');

// Scatter Mode
const scatterAssignments = calculateStrobeColors({ effect: 'scatter', bulbIds: testBulbIds, palette, step: 0 });
testBulbIds.forEach(id => {
  assert.ok(palette.some(c => c[0] === scatterAssignments[id][0] && c[1] === scatterAssignments[id][1] && c[2] === scatterAssignments[id][2]),
    `Bulb ${id} assigned valid color from palette in scatter mode`);
});

// Visualizer Fixture Colors
const visualizerFixtures = calculateVisualizerFixtureColors({ effect: 'alternating', palette, step: 0 });
['pendantLeft', 'pendantRight', 'tvBacklight', 'floorLeft', 'floorRight'].forEach(fid => {
  assert.ok(visualizerFixtures[fid], `Visualizer fixture ${fid} received assigned color`);
});
console.log('  ✅ Strobe effect algorithms validated: Alternating, Wave, Pulse, Scatter & Virtual Fixtures');

// 6b: Individual Bulb State Restoration
const individualDispatches = [];
const multiBulbLightService = new LightService(DEFAULT_USER_CONFIG);
multiBulbLightService.updateConfig({
  philipsHue: {
    enabled: true,
    bridgeIp: '192.168.86.174',
    username: 'test-user-token',
    targetIds: ['1'],
    perBulbMultiColor: true,
    strobeEffect: 'alternating'
  }
});

multiBulbLightService.dispatchSingleHueTarget = async (cleanIp, username, targetType, targetId, payload) => {
  individualDispatches.push({ targetType, targetId, payload });
  return { success: true, targetId };
};

// Group 1 contains bulbs '10', '11', '12' with individual prior states
multiBulbLightService.previousStates = {
  '1': {
    targetId: '1',
    isGroup: true,
    individualBulbs: {
      '10': { wasOn: false },
      '11': { wasOn: true, bri: 210, ct: 350, colormode: 'ct' },
      '12': { wasOn: true, bri: 180, hue: 45000, sat: 200, colormode: 'hs' }
    }
  }
};

await multiBulbLightService.endCelebration();

const bulb10 = individualDispatches.find(d => d.targetId === '10');
assert.ok(bulb10, 'Bulb 10 received individual restore dispatch');
assert.strictEqual(bulb10.payload.on, false, 'Bulb 10 that was OFF restored to OFF');

const bulb11 = individualDispatches.find(d => d.targetId === '11');
assert.ok(bulb11, 'Bulb 11 received individual restore dispatch');
assert.strictEqual(bulb11.payload.on, true, 'Bulb 11 restored to ON');
assert.strictEqual(bulb11.payload.bri, 210, 'Bulb 11 restored prior brightness (210)');
assert.strictEqual(bulb11.payload.ct, 350, 'Bulb 11 restored prior color temperature (350)');

const bulb12 = individualDispatches.find(d => d.targetId === '12');
assert.ok(bulb12, 'Bulb 12 received individual restore dispatch');
assert.strictEqual(bulb12.payload.on, true, 'Bulb 12 restored to ON');
assert.strictEqual(bulb12.payload.bri, 180, 'Bulb 12 restored prior brightness (180)');
assert.strictEqual(bulb12.payload.hue, 45000, 'Bulb 12 restored prior hue (45000)');
assert.strictEqual(bulb12.payload.sat, 200, 'Bulb 12 restored prior saturation (200)');

console.log('  ✅ Individual bulb restoration validated: exact power, brightness, ct, and hue/sat restored per fixture!');

// Test 7: Team Selection Hardware Isolation & Master System Toggle (Active vs Standby)
console.log('▶ Test 7: Team Selection Hardware Isolation & Master System Toggle');

const test7Service = new LightService(DEFAULT_USER_CONFIG);
let test7Dispatches = [];
test7Service.dispatchSingleHueTarget = async (cleanIp, username, targetType, targetId, payload) => {
  test7Dispatches.push({ targetType, targetId, payload });
  return { success: true };
};
test7Service.updateConfig({
  philipsHue: { enabled: true, bridgeIp: '192.168.1.1', username: 'testuser', targetIds: ['1'] }
});

// 7a: Team Selection with dispatchToHardware = false leaves lights untouched
test7Dispatches = [];
await test7Service.setAmbientLighting('vikings', false);
assert.strictEqual(test7Service.currentTeamId, 'vikings');
assert.strictEqual(test7Dispatches.length, 0, 'No hardware light commands sent when selecting a team');
console.log('  ✅ Team selection hardware isolation verified: lights stay in current state');

// 7b: Default system status is active
assert.strictEqual(test7Service.isSystemActive(), true, 'Default system status is active');

// 7c: Standby Mode suppresses celebrations & hardware flashing
test7Service.updateConfig({ general: { systemEnabled: false } });
assert.strictEqual(test7Service.isSystemActive(), false, 'System successfully set to Standby');

const bypassedResult = await test7Service.triggerCelebration('vols', { type: 'TOUCHDOWN' });
assert.strictEqual(bypassedResult?.bypassed, true, 'Celebration bypassed in Standby mode');
assert.strictEqual(bypassedResult?.reason, 'system_disabled');
assert.strictEqual(test7Service.currentMode, 'ambient', 'Mode remained ambient, did not celebrate');
assert.strictEqual(test7Dispatches.length, 0, 'Zero light commands sent during standby celebration event');

const bypassedLog = test7Service.logs.find(l => l.type === 'CELEBRATION_BYPASSED');
assert.ok(bypassedLog, 'Logged CELEBRATION_BYPASSED event in activity log');
console.log('  ✅ Standby mode verified: score celebration safely bypassed, zero light commands');

// 7d: Switching to Standby mid-celebration immediately halts strobe and restores lights
test7Service.updateConfig({ general: { systemEnabled: true } });
await test7Service.triggerCelebration('canes', { type: 'GOAL' });
assert.strictEqual(test7Service.currentMode, 'celebration', 'Celebration active');
assert.ok(test7Service.activeHardwareStrobeInterval !== null, 'Strobe loop running');

test7Service.updateConfig({ general: { systemEnabled: false } });
assert.strictEqual(test7Service.currentMode, 'ambient', 'Celebration immediately aborted on Standby switch');
assert.strictEqual(test7Service.activeHardwareStrobeInterval, null, 'Hardware strobe loop immediately terminated');
console.log('  ✅ Mid-celebration Standby abort verified: strobe halted and bulbs restored');

// 7e: Re-enabling system restores full celebration capability
test7Service.updateConfig({ general: { systemEnabled: true } });
assert.strictEqual(test7Service.isSystemActive(), true, 'System re-armed to Active');
console.log('  ✅ Master system toggle cycle verified: Active ➔ Standby ➔ Active');

// 7f: Inbound score webhook during Standby mode updates stats silently with zero light flashing
test7Service.updateConfig({ general: { systemEnabled: false } });
const standbyEspnService = new EspnService(test7Service);
const prevCanesScore = standbyEspnService.getMatch('canes').scoreTeam;
const standbyWebhookRes = standbyEspnService.handleGenericScoreWebhook({
  team: 'canes',
  event: 'GOAL',
  player: 'Martin Necas',
  scoreTeam: prevCanesScore + 1,
  scoreOpponent: 1
});
assert.strictEqual(standbyWebhookRes.success, true);
assert.strictEqual(standbyEspnService.getMatch('canes').scoreTeam, prevCanesScore + 1, 'Score updated in background');
assert.strictEqual(test7Service.currentMode, 'ambient', 'Lights remained in ambient mode without celebration strobe');
console.log('  ✅ Standby webhook safety verified: scores update silently with zero light flashing');

// 7g: Config deep merge preserves existing general options when toggling systemEnabled
test7Service.updateConfig({ general: { celebrationDurationSeconds: 25, activeTeam: 'canes' } });
test7Service.updateConfig({ general: { systemEnabled: true } });
assert.strictEqual(test7Service.config.general.celebrationDurationSeconds, 25, 'celebrationDurationSeconds preserved');
assert.strictEqual(test7Service.config.general.activeTeam, 'canes', 'activeTeam preserved');
assert.strictEqual(test7Service.isSystemActive(), true, 'systemEnabled set to true');
console.log('  ✅ Config deep merge verified: other general settings preserved when toggling');

// Test 8: Live Stream Sync Engine (TV Clock Sync & Delayed Celebrations)
console.log('▶ Test 8: Live Stream Sync Engine (TV Clock 4:31 vs ESPN 3:35)');
const syncLightService = new LightService(DEFAULT_USER_CONFIG);
const syncEspnService = new EspnService(syncLightService);
syncEspnService.stopPolling();

// Set live ESPN state for Hurricanes at 3:35 remaining in 3rd Period
const liveCanesMatch = {
  ...syncEspnService.getMatch('canes'),
  hasFetchedRealData: true,
  isLive: true,
  status: 'LIVE',
  gameState: 'in',
  period: 'Period 3',
  clock: '3:35',
  statusDetail: '3:35 - 3rd Period',
  scoreTeam: 3,
  scoreOpponent: 2
};
syncEspnService.processLiveMatchUpdate('canes', liveCanesMatch, 'Test ESPN');

// Sync to user's live stream at 4:31 remaining
const syncRes = syncEspnService.syncByTvClock('canes', '4:31');
assert.strictEqual(syncRes.success, true, 'syncByTvClock succeeded');
assert.strictEqual(syncRes.streamDelaySeconds, 56, '4:31 (271s) vs 3:35 (215s) calculates exact 56s stream delay');
assert.strictEqual(syncRes.match.clock, '4:31', 'Scoreboard clock immediately synced to 4:31');
assert.strictEqual(syncRes.match.liveClock, '3:35', 'Tracks underlying ESPN liveClock at 3:35');

// Now simulate a live ESPN goal arriving while 56s stream delay is active
const liveGoalMatch = {
  ...liveCanesMatch,
  clock: '3:20',
  statusDetail: '3:20 - 3rd Period',
  scoreTeam: 4,
  lastEvent: 'GOAL: Sebastian Aho Wrist Shot'
};
const delayedView = syncEspnService.processLiveMatchUpdate('canes', liveGoalMatch, 'Test ESPN');
assert.strictEqual(delayedView.scoreTeam, 3, 'Delayed scoreboard hides new goal until stream catches up (no spoilers)');
assert.strictEqual(syncLightService.currentMode, 'ambient', 'Hue celebration held in queue while stream is 56s behind');
assert.strictEqual(syncEspnService.pendingCelebrations.length, 1, 'Goal celebration queued in pendingCelebrations');

// Fast-forward / reset delay to 0s -> queued celebration fires immediately and score updates to 4
syncEspnService.setStreamDelaySeconds(0);
assert.strictEqual(syncEspnService.pendingCelebrations.length, 0, 'Queued celebration flushed when stream catches up');
assert.strictEqual(syncLightService.currentMode, 'celebration', 'Hue celebration triggered once stream delay elapsed');
assert.strictEqual(syncEspnService.getMatch('canes').scoreTeam, 4, 'Scoreboard now displays new goal score 4');
await syncLightService.endCelebration();
console.log('  ✅ Stream Sync verified: 4:31 vs 3:35 -> 56s delay, spoiler-free scoreboard buffer & synced Hue celebration!');

// Test 9: Web App Connection & Chosen Team Lifecycle Guard
console.log('▶ Test 9: Web App Connection & Chosen Team Lifecycle Guard');
const lifecycleLightService = new LightService({
  ...DEFAULT_USER_CONFIG,
  general: { ...DEFAULT_USER_CONFIG.general, activeTeam: null }
});
const lifecycleEspnService = new EspnService(lifecycleLightService);
lifecycleEspnService.stopPolling();

// Enable web app requirement as done in server.js
lifecycleLightService.enableWebAppRequirement(true);

// 9a: Fresh server start with 0 clients and no team chosen -> app is NOT running
assert.strictEqual(lifecycleLightService.hasOpenWebApp(), false, '0 clients means web app is not open');
assert.strictEqual(lifecycleLightService.isAppRunning(), false, 'App is NOT running when web app is closed');
assert.strictEqual(lifecycleLightService.currentMode, 'standby', 'Mode is standby');

// Celebration attempt when web app is closed must be bypassed
const closedBypass = await lifecycleLightService.triggerCelebration('canes', { type: 'GOAL' });
assert.strictEqual(closedBypass.bypassed, true, 'Celebration bypassed when web app is closed');
assert.strictEqual(closedBypass.reason, 'app_not_running');
console.log('  ✅ Celebrations safely blocked when web app is closed');

// 9b: Web app opens (1 client connects), but user has NOT chosen a team yet
lifecycleLightService.setWebClientsCount(1);
assert.strictEqual(lifecycleLightService.hasOpenWebApp(), true, 'Web app detected as open');
assert.strictEqual(lifecycleLightService.currentTeamId, null, 'No team chosen yet');
assert.strictEqual(lifecycleLightService.isAppRunning(), false, 'App is NOT running until a team is chosen');

const noTeamBypass = await lifecycleLightService.triggerCelebration('canes', { type: 'GOAL' });
assert.strictEqual(noTeamBypass.bypassed, true, 'Celebration bypassed when no team is chosen');
console.log('  ✅ Celebrations safely blocked when web app is open but no team is chosen');

// 9c: User chooses a team in the web app -> NOW the app runs!
await lifecycleLightService.selectTeam('canes', false);
assert.strictEqual(lifecycleLightService.currentTeamId, 'canes', 'Canes selected as active team');
assert.strictEqual(lifecycleLightService.isAppRunning(), true, 'App is NOW RUNNING (web app open + team chosen)');
assert.strictEqual(lifecycleLightService.currentMode, 'ambient', 'Ambient mode active for Canes');

// 9d: Background ESPN live update for an unselected team (e.g. Wolfpack) must NOT celebrate
const lifecycleWolfpackMatch = {
  ...lifecycleEspnService.getMatch('wolfpack'),
  hasFetchedRealData: true,
  isLive: true,
  scoreTeam: 14,
  scoreOpponent: 7,
  lastEvent: 'TOUCHDOWN: KC Concepcion 45 yd pass'
};
lifecycleEspnService.rawMatches.wolfpack = { ...lifecycleWolfpackMatch, scoreTeam: 7 };
lifecycleEspnService.processLiveMatchUpdate('wolfpack', lifecycleWolfpackMatch, 'Test Live ESPN');
assert.strictEqual(lifecycleLightService.currentMode, 'ambient', 'Wolfpack score did NOT trigger celebration because user chose Canes');
console.log('  ✅ Non-chosen team scores update scoreboard quietly without flashing lights');

// 9e: Live score for the CHOSEN team triggers celebration!
const lifecycleCanesMatch = {
  ...lifecycleEspnService.getMatch('canes'),
  hasFetchedRealData: true,
  isLive: true,
  scoreTeam: 3,
  scoreOpponent: 1,
  lastEvent: 'GOAL: Sebastian Aho Wrist Shot'
};
lifecycleEspnService.rawMatches.canes = { ...lifecycleCanesMatch, scoreTeam: 2 };
lifecycleEspnService.processLiveMatchUpdate('canes', lifecycleCanesMatch, 'Test Live ESPN');
assert.strictEqual(lifecycleLightService.currentMode, 'celebration', 'Canes goal triggered celebration for chosen team!');
console.log('  ✅ Chosen team goal triggers celebration as expected');

// 9f: User closes the web app (0 clients) -> celebrations halt immediately and app disarms
await lifecycleLightService.handleWebAppClosed();
assert.strictEqual(lifecycleLightService.currentMode, 'standby', 'App returned to standby upon web app close');
assert.strictEqual(lifecycleLightService.currentTeamId, null, 'Active team disarmed upon web app close');
assert.strictEqual(lifecycleLightService.isAppRunning(), false, 'App is no longer running');
console.log('  ✅ Web app close immediately halts celebrations, restores lights, and disarms app');

lifecycleLightService.enableWebAppRequirement(false);
lifecycleEspnService.stopPolling();

standbyEspnService.stopPolling();
espnService.stopPolling();
syncEspnService.stopPolling();

console.log('\n🎉 ALL TESTS PASSED! Game Day Lights core engine is verified and ready.\n');
process.exit(0);


