import assert from 'assert';
import { SceneEngine } from '../server/sceneEngine.js';
import { LightService } from '../server/lightService.js';
import { tuyaService } from '../server/tuyaService.js';

console.log('🧪 Starting Live Bulb Selection & Deselection Restoration Test...');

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

// Spy on dispatchHueBulbs, dispatchSingleHueTarget, restoreTuyaLights
const dispatchedHueBulbIds = [];
const restoredHueBulbIds = [];
const restoredTuyaDeviceIds = [];

lightService.dispatchHueBulbs = async (ip, user, assignments, transition) => {
  dispatchedHueBulbIds.push(Object.keys(assignments));
  return { success: true };
};

lightService.dispatchSingleHueTarget = async (ip, user, type, id, payload) => {
  if (payload.on === false) {
    restoredHueBulbIds.push(id);
  }
  return { success: true };
};

tuyaService.restoreTuyaLights = async (deviceIds) => {
  restoredTuyaDeviceIds.push(...deviceIds);
};

// 1. Dispatch with bulbs 13 and 14
const frame1 = {
  primaryRgb: [255, 100, 0],
  brightness: 254,
  fixtures: { f1: [255, 100, 0], f2: [128, 0, 128] }
};

await sceneEngine.dispatchHardware(frame1);

assert.strictEqual(dispatchedHueBulbIds.length, 1);
assert.deepStrictEqual(dispatchedHueBulbIds[0].sort(), ['13', '14']);
console.log('  ✅ Initial frame correctly dispatched only to selected bulbs 13 and 14');

// 2. Deselect bulb 14 while scene is running (now only 13 is selected)
lightService.config.philipsHue.targetIds = ['13'];

const frame2 = {
  primaryRgb: [128, 0, 128],
  brightness: 254,
  fixtures: { f1: [128, 0, 128] }
};

await sceneEngine.dispatchHardware(frame2);

assert.strictEqual(dispatchedHueBulbIds.length, 2);
assert.deepStrictEqual(dispatchedHueBulbIds[1], ['13']);
assert.ok(restoredHueBulbIds.includes('14'), 'Bulb 14 must be restored when deselected');
console.log('  ✅ Bulb 14 immediately restored and excluded from active dispatch upon deselection');

// 3. Deselect bulb 13 and select Tuya floodlight
lightService.config.philipsHue.targetIds = ['ebe02d4359256699411lit'];

const frame3 = {
  primaryRgb: [0, 255, 0],
  brightness: 254,
  fixtures: { f1: [0, 255, 0] }
};

await sceneEngine.dispatchHardware(frame3);

assert.ok(restoredHueBulbIds.includes('13'), 'Bulb 13 must be restored when deselected');
console.log('  ✅ Bulb 13 immediately restored and excluded when deselected');

// 4. Deselect Tuya floodlight
lightService.config.philipsHue.targetIds = ['17'];

const frame4 = {
  primaryRgb: [255, 0, 0],
  brightness: 254,
  fixtures: { f1: [255, 0, 0] }
};

await sceneEngine.dispatchHardware(frame4);

assert.ok(restoredTuyaDeviceIds.includes('ebe02d4359256699411lit'), 'Tuya floodlight must be restored when deselected');
console.log('  ✅ Tuya floodlight restored when deselected');

console.log('🎉 ALL LIVE SELECTION TESTS PASSED!');
process.exit(0);
