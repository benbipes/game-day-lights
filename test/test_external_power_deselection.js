import assert from 'assert';
import { SceneEngine } from '../server/sceneEngine.js';
import { LightService } from '../server/lightService.js';

console.log('🧪 Starting External Turn-Off Auto-Deselection Test...');

const mockConfig = {
  philipsHue: {
    enabled: true,
    bridgeIp: '192.168.86.174',
    username: 'test-user',
    targetType: 'bulb',
    targetIds: ['13', '14']
  },
  general: {
    systemEnabled: true
  }
};

const lightService = new LightService(mockConfig);
const sceneEngine = new SceneEngine(lightService);

// Spy on dispatchHueBulbs
const dispatchedHueBulbIds = [];
lightService.dispatchHueBulbs = async (ip, user, assignments, transition) => {
  dispatchedHueBulbIds.push(Object.keys(assignments));
  return { success: true };
};

// Mock Hue bridge lights state
let mockHueLightsState = {
  '13': { name: 'Pool Flower Bed 1', state: { on: true, reachable: true } },
  '14': { name: 'Pool Flower Bed 2', state: { on: true, reachable: true } }
};

lightService.fetchHue = async (ip, path, opts) => {
  if (path.includes('/lights')) {
    return {
      ok: true,
      json: async () => mockHueLightsState
    };
  }
  return { ok: true, json: async () => ({}) };
};

// Listen for bulb_externally_deselected event
const deselectedEvents = [];
sceneEngine.on('bulb_externally_deselected', (evt) => {
  deselectedEvents.push(evt);
});

// 1. Initial Frame: Both 13 and 14 are armed and dispatched
const frame1 = {
  primaryRgb: [255, 100, 0],
  brightness: 254,
  fixtures: { f1: [255, 100, 0], f2: [128, 0, 128] }
};

await sceneEngine.dispatchHardware(frame1);

assert.strictEqual(dispatchedHueBulbIds.length, 1);
assert.deepStrictEqual(dispatchedHueBulbIds[0].sort(), ['13', '14']);
assert.ok(sceneEngine.bulbArmedAt.has('13'), 'Bulb 13 must be armed');
assert.ok(sceneEngine.bulbArmedAt.has('14'), 'Bulb 14 must be armed');
console.log('  ✅ Frame 1: Bulbs 13 and 14 armed and dispatched');

// 2. Simulate user turning off Bulb 14 in Apple Home app!
mockHueLightsState['14'].state.on = false;

// Fast forward armed timestamp so the grace period (5s) passes
const pastTime = Date.now() - 6000;
sceneEngine.bulbArmedAt.set('13', pastTime);
sceneEngine.bulbArmedAt.set('14', pastTime);
sceneEngine.lastExternalCheckTime = 0; // Force immediate check

// 3. Dispatch Frame 2
const frame2 = {
  primaryRgb: [128, 0, 128],
  brightness: 254,
  fixtures: { f1: [128, 0, 128] }
};

await sceneEngine.dispatchHardware(frame2);

// Check that Bulb 14 was detected as turned off externally and deselected
assert.strictEqual(deselectedEvents.length, 1, 'Must emit bulb_externally_deselected event');
assert.strictEqual(deselectedEvents[0].rawId, '14');
assert.strictEqual(deselectedEvents[0].name, 'Pool Flower Bed 2');
console.log('  ✅ External turn-off detected: Bulb 14 auto-deselected and event emitted');

// Verify that Frame 2 ONLY dispatched to Bulb 13, and NOT Bulb 14!
assert.strictEqual(dispatchedHueBulbIds.length, 2);
assert.deepStrictEqual(dispatchedHueBulbIds[1], ['13']);
console.log('  ✅ Frame 2: Bulb 14 was excluded; only Bulb 13 dispatched');

// Verify that targetIds in lightService no longer has 14
assert.deepStrictEqual(lightService.config.philipsHue.targetIds, ['13']);
console.log('  ✅ Bulb 14 removed from persistent targetIds: ' + JSON.stringify(lightService.config.philipsHue.targetIds));

// 4. Dispatch Frame 3: Verify Bulb 14 continues to stay OFF and is never sent commands
const frame3 = {
  primaryRgb: [255, 50, 0],
  brightness: 254,
  fixtures: { f1: [255, 50, 0] }
};

await sceneEngine.dispatchHardware(frame3);

assert.strictEqual(dispatchedHueBulbIds.length, 3);
assert.deepStrictEqual(dispatchedHueBulbIds[2], ['13']);
console.log('  ✅ Frame 3: Bulb 14 remains excluded and stays OFF');

// 5. User manually re-selects Bulb 14 in the web app
lightService.config.philipsHue.targetIds = ['13', '14'];
mockHueLightsState['14'].state.on = true; // Bulb turns back on

const frame4 = {
  primaryRgb: [0, 255, 100],
  brightness: 254,
  fixtures: { f1: [0, 255, 100], f2: [0, 100, 255] }
};

await sceneEngine.dispatchHardware(frame4);

assert.strictEqual(dispatchedHueBulbIds.length, 4);
assert.deepStrictEqual(dispatchedHueBulbIds[3].sort(), ['13', '14']);
console.log('  ✅ Frame 4: Bulb 14 re-joins the scene only after explicit re-selection');

console.log('🎉 ALL EXTERNAL POWER AUTO-DESELECTION TESTS PASSED!');
process.exit(0);
