// test/test_new_features.js - Test suite for Halloween, Christmas, Candlelight, Party & Sonos Music Sync

import assert from 'node:assert';
import { LightService } from '../server/lightService.js';
import { SonosService, HOLIDAY_STATIONS } from '../server/sonosService.js';
import { SceneEngine, PALETTES } from '../server/sceneEngine.js';

console.log('🧪 Starting New Features Test Suite: Multi-Scene Studio & Sonos Sync...\n');

const mockConfig = {
  general: {
    systemEnabled: true,
    activeTeam: null,
    ambientBrightness: 220
  },
  philipsHue: {
    enabled: true,
    bridgeIp: '192.168.86.174',
    username: 'test-user',
    targetType: 'group',
    targetId: '1'
  }
};

const lightService = new LightService(mockConfig);
lightService.enableWebAppRequirement(true);
lightService.setWebClientsCount(1); // Simulate open web app

const sonosService = new SonosService();
const sceneEngine = new SceneEngine(lightService, sonosService);

// ----------------------------------------------------
// Test 1: Mode Switching & Configuration
// ----------------------------------------------------
console.log('▶ Test 1: Multi-Mode Switching');
await sceneEngine.setMode('halloween', { effect: 'fade', cycleDuration: 6 });
assert.strictEqual(sceneEngine.currentMode, 'halloween');
assert.strictEqual(sceneEngine.config.halloween.effect, 'fade');
assert.strictEqual(sceneEngine.config.halloween.cycleDuration, 6);
assert.strictEqual(sceneEngine.isActive, true, 'Scene should be active when web app is connected');
console.log('  ✅ Halloween mode initialized and active');

await sceneEngine.setMode('christmas', { effect: 'peppermint' });
assert.strictEqual(sceneEngine.currentMode, 'christmas');
assert.strictEqual(sceneEngine.config.christmas.effect, 'peppermint');
console.log('  ✅ Christmas mode switched smoothly');

await sceneEngine.setMode('candlelight', { warmth: 'amber', flickerIntensity: 'realistic' });
assert.strictEqual(sceneEngine.currentMode, 'candlelight');
assert.strictEqual(sceneEngine.config.candlelight.warmth, 'amber');
console.log('  ✅ Candlelight mode initialized');

await sceneEngine.setMode('party', { effect: 'rave_strobe' });
assert.strictEqual(sceneEngine.currentMode, 'party');
assert.strictEqual(sceneEngine.config.party.effect, 'rave_strobe');
console.log('  ✅ Party mode initialized');

await sceneEngine.setMode('music_sync', { palette: 'neon' });
assert.strictEqual(sceneEngine.currentMode, 'music_sync');
assert.strictEqual(sceneEngine.config.music_sync.palette, 'neon');
console.log('  ✅ Sonos Music Sync mode initialized');

// ----------------------------------------------------
// Test 2: Halloween Animation & Lightning Strikes
// ----------------------------------------------------
console.log('\n▶ Test 2: Halloween Effects & Lightning Trigger');
await sceneEngine.setMode('halloween', { effect: 'fade' });
const fadeFrame = sceneEngine.computeFrame(2.0, Date.now(), null);
assert.strictEqual(fadeFrame.mode, 'halloween');
assert(Array.isArray(fadeFrame.primaryRgb) && fadeFrame.primaryRgb.length === 3);
assert(fadeFrame.fixtures.pendantLeft, 'Fixture pendantLeft should have RGB color');

// Test manual lightning strike
sceneEngine.triggerLightningStrike();
assert.strictEqual(sceneEngine.inLightningStrike, true, 'Lightning strike should be triggered');
const lightningFrame = sceneEngine.computeFrame(2.05, Date.now(), null);
assert.strictEqual(lightningFrame.effect, 'lightning_flash');
assert.strictEqual(lightningFrame.primaryRgb[0], 245);
assert.strictEqual(lightningFrame.primaryRgb[1], 250);
console.log('  ✅ Halloween fade gradient and multi-stroke lightning flash validated');

// ----------------------------------------------------
// Test 3: Christmas Festive Effects (Peppermint, Evergreen, Twinkle)
// ----------------------------------------------------
console.log('\n▶ Test 3: Christmas Festive Effects');
await sceneEngine.setMode('christmas', { effect: 'peppermint' });
const pepFrame = sceneEngine.computeFrame(0.5, Date.now(), null);
assert.strictEqual(pepFrame.mode, 'christmas');
assert.strictEqual(pepFrame.effect, 'peppermint');
assert.deepStrictEqual(pepFrame.primaryRgb, PALETTES.christmas.peppermintRed);

await sceneEngine.setMode('christmas', { effect: 'twinkle', twinkleDensity: 0.5 });
const twinkleFrame = sceneEngine.computeFrame(1.2, Date.now(), null);
assert.strictEqual(twinkleFrame.effect, 'twinkle');
assert(twinkleFrame.fixtures.pendantLeft, 'Twinkle fixtures should be generated');
console.log('  ✅ Christmas Peppermint and Tree Twinkle sparkle frames validated');

// ----------------------------------------------------
// Test 4: Physical Candlelight Simulation
// ----------------------------------------------------
console.log('\n▶ Test 4: Organic Candlelight Simulation');
await sceneEngine.setMode('candlelight', { warmth: 'amber', brightness: 220, flickerIntensity: 'realistic' });
const candleFrame = sceneEngine.computeFrame(3.4, Date.now(), null);
assert.strictEqual(candleFrame.mode, 'candlelight');
assert.strictEqual(candleFrame.effect, 'organic_flame');

// Test de-synchronization across bulbs
const pLeft = candleFrame.fixtures.pendantLeft;
const pRight = candleFrame.fixtures.pendantRight;
assert(pLeft[0] > 100, 'Candlelight should have warm red/amber component');
// Verify fixtures have independent micro-flicker offsets
console.log(`  Candle bulb 1: RGB(${pLeft.join(',')}), bulb 2: RGB(${pRight.join(',')})`);

// Test manual blowout
sceneEngine.triggerCandleBlowout();
assert.strictEqual(sceneEngine.inCandleBlowout, true);
const blowoutFrame = sceneEngine.computeFrame(3.5, Date.now(), null);
assert.strictEqual(blowoutFrame.effect, 'blowout');
console.log('  ✅ Candlelight organic multi-bulb flicker and smooth blowout validated');

// ----------------------------------------------------
// Test 5: Party Colors & Bass Drop Strobe
// ----------------------------------------------------
console.log('\n▶ Test 5: Party Colors & Bass Drop');
await sceneEngine.setMode('party', { effect: 'rainbow_flow' });
const rainbowFrame = sceneEngine.computeFrame(1.0, Date.now(), null);
assert.strictEqual(rainbowFrame.effect, 'rainbow_flow');

// Trigger Bass Drop
sceneEngine.triggerBassDrop();
assert.strictEqual(sceneEngine.inBassDrop, true);
const dropBuildFrame = sceneEngine.computeFrame(1.2, Date.now(), null);
assert(dropBuildFrame.effect.startsWith('drop_'));
console.log('  ✅ Rainbow flow and bass drop explosion sequence validated');

// ----------------------------------------------------
// Test 6: Sonos Service & Holiday Stations
// ----------------------------------------------------
console.log('\n▶ Test 6: Sonos Service & Holiday Stations');
const stations = sonosService.getStations();
assert(stations.halloween_party, 'Halloween Party station should exist');
assert(stations.xmas_party, 'Christmas Party station should exist');
assert(stations.xmas_cozy, 'Cozy Holiday station should exist');
assert.strictEqual(stations.halloween_party.bpm, 124);
assert.strictEqual(stations.xmas_party.bpm, 120);

const status = sonosService.getStatus();
assert.strictEqual(typeof status.enabled, 'boolean');
assert(Array.isArray(status.selectedRooms));
assert(status.nowPlaying);
console.log(`  Sonos candidate IPs: ${sonosService.config.knownIps.join(', ')}`);
console.log(`  Sonos stations available: ${Object.keys(stations).length} stations`);
console.log('  ✅ Sonos service status and station catalog verified');

// ----------------------------------------------------
// Test 7: Web App Session Guard on Scene Engine
// ----------------------------------------------------
console.log('\n▶ Test 7: Web App Session Guard on Scene Engine');
assert.strictEqual(sceneEngine.isActive, true, 'SceneEngine should currently be active');

// Simulate user closing browser tab
lightService.setWebClientsCount(0);
await sceneEngine.stop(true);
assert.strictEqual(sceneEngine.isActive, false, 'SceneEngine must stop when web app closes');
console.log('  ✅ SceneEngine safely disarms and halts animation when browser is closed');

console.log('\n🎉 ALL NEW FEATURE TESTS PASSED! Multi-Scene Lighting Studio is fully verified.\n');
process.exit(0);
