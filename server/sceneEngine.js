// server/sceneEngine.js - Multi-Scene Lighting Engine
// Drives Halloween, Christmas, Candlelight, Party & Strobes, and Sonos Music Sync
// Provides high-rate UI visualizer ticks (80ms) and rate-governed Hue Bridge / HA hardware dispatches.

import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import dgram from 'node:dgram';
import { fileURLToPath } from 'node:url';
import { rgbToXy, hexToRgb, isGroupTarget } from './lightService.js';
import { tuyaService } from './tuyaService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const SCENE_CONFIG_FILE = path.join(DATA_DIR, 'scene_config.json');

// Color Utilities
export function hsvToRgb(h, s, v) {
  // h: 0-360, s: 0-1, v: 0-1
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0, g = 0, b = 0;
  if (h >= 0 && h < 60) { r = c; g = x; b = 0; }
  else if (h >= 60 && h < 120) { r = x; g = c; b = 0; }
  else if (h >= 120 && h < 180) { r = 0; g = c; b = x; }
  else if (h >= 180 && h < 240) { r = 0; g = x; b = c; }
  else if (h >= 240 && h < 300) { r = x; g = 0; b = c; }
  else { r = c; g = 0; b = x; }
  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255)
  ];
}

export function lerpRgb(colorA, colorB, t) {
  const clampT = Math.max(0, Math.min(1, t));
  return [
    Math.round(colorA[0] + (colorB[0] - colorA[0]) * clampT),
    Math.round(colorA[1] + (colorB[1] - colorA[1]) * clampT),
    Math.round(colorA[2] + (colorB[2] - colorA[2]) * clampT)
  ];
}

// Preset Palettes
export const PALETTES = {
  halloween: {
    orange: [255, 85, 0],       // Spooky Orange (#FF5500)
    purple: [138, 0, 255],      // Mystic Purple (#8A00FF)
    bloodRed: [200, 0, 16],     // Blood Red (#C80010)
    slimeGreen: [57, 255, 20],  // Slime Green (#39FF14)
    ghostWhite: [230, 240, 255] // Cool Ghost White
  },
  christmas: {
    peppermintRed: [211, 16, 39], // Candy Cane Crimson (#D31027)
    snowWhite: [255, 255, 255],   // Pure Snow White (#FFFFFF)
    emeraldGreen: [0, 135, 62],   // Rich Evergreen (#00873E)
    pineGreen: [10, 92, 40],      // Deep Pine (#0A5C28)
    warmGold: [212, 175, 55],     // Warm Gold (#D4AF37)
    iceBlue: [0, 168, 232],       // Ice Blue (#00A8E8)
    frostCyan: [112, 214, 255]    // Frost Cyan (#70D6FF)
  },
  candlelight: {
    amberWarm: [255, 138, 28],    // 2000K Candlelight Amber
    hearthFire: [255, 110, 14],   // 1800K Deep Hearth Fire
    goldenGlow: [255, 165, 48],   // 2400K Soft Golden Flame
    softWhite: [255, 190, 90]     // 2700K Warm White
  },
  party: {
    neonPink: [255, 0, 127],
    electricCyan: [0, 240, 255],
    electricLime: [57, 255, 20],
    laserPurple: [157, 0, 255],
    solarYellow: [255, 234, 0],
    strobeWhite: [255, 255, 255]
  }
};

export class SceneEngine extends EventEmitter {
  constructor(lightService, sonosService = null) {
    super();
    this.lightService = lightService;
    this.sonosService = sonosService;

    // Active operational mode:
    // 'gameday' | 'halloween' | 'christmas' | 'candlelight' | 'party' | 'music_sync'
    this.currentMode = 'gameday';
    this.isActive = false;
    this.startTime = null;
    this.timer = null;
    this.lastHardwareUpdate = 0;
    this.hardwareIntervalMs = 1200;
    this.uiIntervalMs = 80; // ~12 fps SSE tick for UI visualizer
    this.lastHalfBeatIndex = -1;
    this.lastActiveBulbIds = new Set();
    this.lastActiveWizIps = new Set();
    this.bulbArmedAt = new Map();
    this.lastExternalCheckTime = 0;
    this.externalCheckIntervalMs = 1200;
    this.isCheckingExternalStates = false;
    this.lastHbCheckTime = 0;
    this.lastTuyaCheckTime = 0;
    this.confirmedOnBulbs = new Set();

    // Transient event states
    this.inLightningStrike = false;
    this.lightningStartTime = 0;
    this.nextLightningTime = 0;
    this.wasLightning = false;

    this.inBassDrop = false;
    this.bassDropStartTime = 0;
    this.bassDropPhase = null; // 'build' | 'blackout' | 'drop'

    this.inCandleBlowout = false;
    this.blowoutStartTime = 0;

    // Default configuration for each mode
    this.config = {
      halloween: {
        effect: 'fade', // 'fade' | 'lightning' | 'alternate' | 'flicker' | 'pulse' | 'music_sync'
        cycleDuration: 8,
        musicSync: false,
        musicIntensity: 1.0,
        lightningFrequency: 8, // seconds between strikes
        station: 'halloween_party'
      },
      christmas: {
        effect: 'peppermint', // 'peppermint' | 'evergreen' | 'wonderland' | 'twinkle' | 'santa_pulse' | 'music_sync'
        cycleDuration: 8,
        musicSync: false,
        musicIntensity: 1.0,
        twinkleDensity: 0.35,
        station: 'xmas_party'
      },
      candlelight: {
        warmth: 'amber', // 'amber' (2000K) | 'hearth' (1800K) | 'golden' (2400K)
        brightness: 200,
        flickerIntensity: 'realistic', // 'subtle' | 'realistic' | 'wild'
        draftFrequency: 'gentle', // 'off' | 'gentle' | 'breezy'
        candleCount: 5
      },
      party: {
        effect: 'rainbow_flow', // 'rainbow_flow' | 'neon_club' | 'rave_strobe' | 'blackout_drop' | 'police_siren'
        speed: 1.0,
        strobeRate: 180, // ms
        brightness: 254
      },
      music_sync: {
        palette: 'auto', // 'auto' | 'neon' | 'rainbow' | 'sunset' | 'rave' | 'xmas' | 'halloween'
        intensity: 1.0,
        dropStrobes: true,
        tempoMultiplier: 1.0
      }
    };

    // Fixture identifiers used in 3D visualizer
    this.fixtureIds = ['pendantLeft', 'pendantRight', 'tvBacklight', 'floorLeft', 'floorRight'];

    // Per-bulb candle noise offsets
    this.candleOffsets = [0.12, 0.47, 0.83, 0.29, 0.64];

    this.loadConfig();

    // Listen to sonos config / playback events
    if (this.sonosService) {
      this.sonosService.on('playback_change', (nowPlaying) => {
        if (this.currentMode === 'music_sync' || (this.isActive && this.isCurrentEffectMusicSync())) {
          this.emit('sonos_playback', nowPlaying);
        }
      });
    }
  }

  loadConfig() {
    try {
      if (fs.existsSync(SCENE_CONFIG_FILE)) {
        const saved = JSON.parse(fs.readFileSync(SCENE_CONFIG_FILE, 'utf8'));
        if (saved && typeof saved === 'object') {
          for (const [k, v] of Object.entries(saved)) {
            if (this.config[k]) {
              this.config[k] = { ...this.config[k], ...v };
            }
          }
        }
      }
    } catch (e) {
      console.warn('[SceneEngine] Could not load scene_config.json:', e.message);
    }
  }

  saveConfig() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(SCENE_CONFIG_FILE, JSON.stringify(this.config, null, 2), 'utf8');
      this.emit('config_updated', this.config);
    } catch (e) {
      console.warn('[SceneEngine] Could not save scene_config.json:', e.message);
    }
  }

  isCurrentEffectMusicSync() {
    if (this.currentMode === 'music_sync') return true;
    if (this.currentMode === 'halloween' && (this.config.halloween.musicSync || this.config.halloween.effect === 'music_sync')) return true;
    if (this.currentMode === 'christmas' && (this.config.christmas.musicSync || this.config.christmas.effect === 'music_sync')) return true;
    return false;
  }

  // --- Start / Stop / Select Mode ---

  async setMode(mode, options = {}) {
    const validModes = ['gameday', 'halloween', 'christmas', 'candlelight', 'party', 'music_sync'];
    if (!validModes.includes(mode)) {
      throw new Error(`Invalid mode "${mode}". Valid options: ${validModes.join(', ')}`);
    }

    const prevMode = this.currentMode;
    const wasRunning = this.isActive;

    // If changing mode, stop previous scene loop
    if (wasRunning && prevMode !== mode) {
      this.stop(false);
    }

    this.currentMode = mode;

    if (options && Object.keys(options).length > 0) {
      this.updateModeConfig(mode, options);
    }

    // If mode is gameday, yield control back to lightService's ambient / celebration
    if (mode === 'gameday') {
      this.stop(false);
      if (this.lightService.currentTeamId && this.lightService.hasOpenWebApp()) {
        await this.lightService.setAmbientLighting(this.lightService.currentTeamId, true).catch(() => {});
      }
      this.emit('mode_change', { mode: 'gameday', active: false });
      return this.getState();
    }

    // Auto-start scene if web app is open or explicitly forced
    if (options.forceStart || this.lightService.hasOpenWebApp()) {
      await this.start(options.forceStart);
    }

    this.emit('mode_change', { mode: this.currentMode, active: this.isActive, state: this.getState() });
    return this.getState();
  }

  updateModeConfig(mode, newConfig) {
    if (this.config[mode]) {
      this.config[mode] = { ...this.config[mode], ...newConfig };
      this.saveConfig();
      this.emit('config_updated', { mode, config: this.config[mode] });
    }
  }

  async start(force = false) {
    if (this.isActive) return;
    if (!force && !this.lightService.hasOpenWebApp()) {
      console.log('[SceneEngine] Not starting: Web app is not currently open');
      return;
    }

    // Snapshot current physical light states before scene takeover so we can restore later
    if (Object.keys(this.lightService.preGameStates).length === 0 && this.lightService.config.philipsHue?.enabled) {
      const targets = this.lightService.getTargetIds();
      await Promise.allSettled(
        targets.map(async (id) => {
          const st = await this.lightService.captureTargetState(id);
          if (st) {
            this.lightService.preGameStates[id] = st;
            if (!this.lightService.previousStates[id]) {
              this.lightService.previousStates[id] = st;
            }
          }
        })
      );
    }

    this.isActive = true;
    this.isForced = Boolean(force);
    this.startTime = Date.now();
    this.lastHardwareUpdate = 0;
    this.lastHalfBeatIndex = -1;
    this.confirmedOnBulbs = new Set();
    this.lastExternalCheckTime = Date.now() + 5000;
    this.scheduleNextLightning();

    this.emit('started', { mode: this.currentMode });
    this.runLoop();
  }

  async stop(restoreLights = true) {
    this.isActive = false;
    this.isForced = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    if (restoreLights) {
      this.lightService.restoreLightsToPreGame().catch(() => {});
      tuyaService.restoreTuyaLights(this.lightService.getTargetIds()).catch(() => {});
      if (this.wizSocket) {
        const offPayload = Buffer.from(JSON.stringify({ method: 'setPilot', params: { state: false } }));
        for (const ip of ['192.168.86.73', '192.168.86.42', '192.168.86.77']) {
          this.wizSocket.send(offPayload, 0, offPayload.length, 38899, ip, () => {});
        }
      }
      if (this.lastActiveBulbIds) this.lastActiveBulbIds.clear();
      if (this.lastActiveWizIps) this.lastActiveWizIps.clear();
      if (this.bulbArmedAt) this.bulbArmedAt.clear();
    }

    this.emit('stopped', { mode: this.currentMode });
  }

  scheduleNextLightning() {
    const minSec = 4;
    const maxSec = Math.max(minSec + 2, (this.config.halloween.lightningFrequency || 8) * 1.5);
    const delayMs = (minSec + Math.random() * (maxSec - minSec)) * 1000;
    this.nextLightningTime = Date.now() + delayMs;
  }

  // --- Manual Interactive Triggers ---

  triggerLightningStrike() {
    this.inLightningStrike = true;
    this.lightningStartTime = Date.now();
    this.emit('manual_trigger', { type: 'lightning' });
  }

  triggerBassDrop() {
    this.inBassDrop = true;
    this.bassDropStartTime = Date.now();
    this.emit('manual_trigger', { type: 'bass_drop' });
  }

  triggerCandleBlowout() {
    this.inCandleBlowout = true;
    this.blowoutStartTime = Date.now();
    this.emit('manual_trigger', { type: 'blowout' });
  }

  // --- Animation Loop ---

  runLoop() {
    if (!this.isActive) return;

    // Session guard: if web app closed, immediately stop and restore (unless explicitly forced by Homebridge/external start)
    if (!this.isForced && !this.lightService.hasOpenWebApp()) {
      this.stop(true);
      return;
    }

    const now = Date.now();
    const elapsedSeconds = (now - this.startTime) / 1000;

    // Check if music sync is active
    const isMusicActive = this.isCurrentEffectMusicSync();
    let musicCtx = null;

    if (isMusicActive && this.sonosService) {
      musicCtx = this.computeMusicContext(elapsedSeconds, now);
    }

    // Compute light states for all fixtures
    const frame = this.computeFrame(elapsedSeconds, now, musicCtx);

    // Send SSE tick to frontend visualizer
    this.emit('tick', {
      timestamp: now,
      elapsed: elapsedSeconds,
      mode: this.currentMode,
      active: this.isActive,
      frame,
      musicData: isMusicActive && musicCtx ? {
        active: true,
        bpm: musicCtx.bpm,
        currentBeat: musicCtx.currentBeat,
        isOnBeat: musicCtx.isOnBeat,
        energy: musicCtx.energy,
        track: musicCtx.currentTrack,
        stationName: musicCtx.stationName
      } : { active: false }
    });

    // Hardware Dispatch Decision
    let shouldDispatchHardware = false;
    let customTransition = null;

    if (frame.isInstantHardwareEvent) {
      shouldDispatchHardware = true;
      customTransition = 0; // immediate
    } else if (isMusicActive && musicCtx) {
      const minMusicGap = 220; // safe cap for Zigbee network (~4.5 commands/sec)
      if (musicCtx.halfBeatIndex !== this.lastHalfBeatIndex && (now - this.lastHardwareUpdate >= minMusicGap)) {
        shouldDispatchHardware = true;
        this.lastHalfBeatIndex = musicCtx.halfBeatIndex;
        customTransition = musicCtx.isOnBeat ? 1 : 2; // 100ms punch, 200ms offbeat dip
      }
    } else if (now - this.lastHardwareUpdate >= this.hardwareIntervalMs) {
      shouldDispatchHardware = true;
      customTransition = 10; // 1 second smooth blend
    }

    if (shouldDispatchHardware) {
      this.lastHardwareUpdate = now;
      this.dispatchHardware(frame, customTransition).catch(err => {
        console.warn('[SceneEngine] Hardware dispatch error:', err.message);
      });
    }

    if (this.isActive) {
      this.timer = setTimeout(() => this.runLoop(), this.uiIntervalMs);
    }
  }

  // --- Frame Computation Dispatcher ---

  computeFrame(elapsed, now, musicCtx) {
    switch (this.currentMode) {
      case 'halloween':
        return this.computeHalloweenFrame(elapsed, now, musicCtx);
      case 'christmas':
        return this.computeChristmasFrame(elapsed, now, musicCtx);
      case 'candlelight':
        return this.computeCandlelightFrame(elapsed, now);
      case 'party':
        return this.computePartyFrame(elapsed, now);
      case 'music_sync':
        return this.computeMusicSyncFrame(elapsed, now, musicCtx);
      default:
        return this.computeGamedayFrame(elapsed);
    }
  }

  // --- Halloween Lighting Logic ---

  computeHalloweenFrame(elapsed, now, musicCtx) {
    const cfg = this.config.halloween;
    const cycleDuration = Math.max(1, Number(cfg.cycleDuration) || 8);
    const progress = (elapsed % cycleDuration) / cycleDuration;

    // Check lightning strike
    let isLightning = false;
    let lightningFlash = false;
    if (cfg.effect === 'lightning' || this.inLightningStrike) {
      if (now >= this.nextLightningTime && !this.inLightningStrike) {
        this.inLightningStrike = true;
        this.lightningStartTime = now;
      }
      if (this.inLightningStrike) {
        const strikeElapsed = now - this.lightningStartTime;
        if (strikeElapsed < 650) {
          isLightning = true;
          // Multi-stroke strobe: 3 rapid lightning arcs
          lightningFlash = (strikeElapsed < 90) || (strikeElapsed > 180 && strikeElapsed < 270) || (strikeElapsed > 370 && strikeElapsed < 440);
        } else {
          this.inLightningStrike = false;
          this.scheduleNextLightning();
        }
      }
    }

    const isInstantEvent = isLightning !== this.wasLightning;
    this.wasLightning = isLightning;

    if (isLightning && lightningFlash) {
      const white = [245, 250, 255];
      return {
        mode: 'halloween',
        effect: 'lightning_flash',
        brightness: 254,
        primaryRgb: white,
        secondaryRgb: white,
        fixtures: {
          pendantLeft: white,
          pendantRight: white,
          tvBacklight: white,
          floorLeft: white,
          floorRight: white
        },
        isInstantHardwareEvent: isInstantEvent
      };
    }

    if (cfg.effect === 'music_sync' && musicCtx) {
      return this.computeBeatHalloween(elapsed, musicCtx);
    }

    if (cfg.effect === 'flicker') {
      // Jack-o'-lantern candlelight flutter
      const fixtures = {};
      const orange = PALETTES.halloween.orange;
      this.fixtureIds.forEach((id, idx) => {
        const offset = this.candleOffsets[idx];
        const noise = Math.sin((elapsed * 9) + offset * 12) * 0.25 + Math.sin((elapsed * 17) + offset * 5) * 0.15;
        const briScale = Math.max(0.3, Math.min(1.0, 0.75 + noise));
        fixtures[id] = [
          Math.round(orange[0] * briScale),
          Math.round(orange[1] * briScale * 0.9),
          0
        ];
      });
      return {
        mode: 'halloween',
        effect: 'flicker',
        brightness: 210,
        primaryRgb: PALETTES.halloween.orange,
        secondaryRgb: [180, 50, 0],
        fixtures,
        isInstantHardwareEvent: isInstantEvent
      };
    }

    if (cfg.effect === 'alternate') {
      // Odd vs Even fixtures alternate between Spooky Orange and Mystic Purple
      const phase = Math.floor(elapsed / (cycleDuration / 2)) % 2;
      const cA = phase === 0 ? PALETTES.halloween.orange : PALETTES.halloween.purple;
      const cB = phase === 0 ? PALETTES.halloween.purple : PALETTES.halloween.orange;
      return {
        mode: 'halloween',
        effect: 'alternate',
        brightness: 240,
        primaryRgb: cA,
        secondaryRgb: cB,
        fixtures: {
          pendantLeft: cA,
          pendantRight: cB,
          tvBacklight: cA,
          floorLeft: cB,
          floorRight: cA
        },
        isInstantHardwareEvent: isInstantEvent
      };
    }

    if (cfg.effect === 'pulse') {
      // Slow breathing haunted pulse
      const breathe = (Math.sin(elapsed * (Math.PI * 2 / cycleDuration)) + 1) / 2; // 0 to 1
      const c = lerpRgb(PALETTES.halloween.orange, PALETTES.halloween.bloodRed, breathe);
      const bri = Math.round(100 + breathe * 154);
      return {
        mode: 'halloween',
        effect: 'pulse',
        brightness: bri,
        primaryRgb: c,
        secondaryRgb: PALETTES.halloween.purple,
        fixtures: {
          pendantLeft: c,
          pendantRight: c,
          tvBacklight: PALETTES.halloween.purple,
          floorLeft: c,
          floorRight: c
        },
        isInstantHardwareEvent: isInstantEvent
      };
    }

    // Default: 'fade' - Smooth gradient sweep between Spooky Orange and Mystic Purple
    // Traverses Orange -> Blood Red -> Magenta -> Mystic Purple -> Blood Red -> Orange
    const t = Math.sin(progress * Math.PI * 2) * 0.5 + 0.5; // 0 to 1
    const color = lerpRgb(PALETTES.halloween.orange, PALETTES.halloween.purple, t);
    const altColor = lerpRgb(PALETTES.halloween.purple, PALETTES.halloween.orange, t);

    return {
      mode: 'halloween',
      effect: 'fade',
      brightness: 240,
      primaryRgb: color,
      secondaryRgb: altColor,
      fixtures: {
        pendantLeft: color,
        pendantRight: altColor,
        tvBacklight: color,
        floorLeft: altColor,
        floorRight: color
      },
      isInstantHardwareEvent: isInstantEvent
    };
  }

  computeBeatHalloween(elapsed, musicCtx) {
    const isPunch = musicCtx.isOnBeat;
    const cA = isPunch ? PALETTES.halloween.orange : [100, 30, 0];
    const cB = isPunch ? PALETTES.halloween.purple : [60, 0, 110];
    const bri = isPunch ? 254 : Math.round(120 + 80 * musicCtx.energy);
    return {
      mode: 'halloween',
      effect: 'music_sync',
      brightness: bri,
      primaryRgb: cA,
      secondaryRgb: cB,
      fixtures: {
        pendantLeft: cA,
        pendantRight: cB,
        tvBacklight: cA,
        floorLeft: cB,
        floorRight: cA
      },
      isInstantHardwareEvent: false
    };
  }

  // --- Christmas Lighting Logic ---

  computeChristmasFrame(elapsed, now, musicCtx) {
    const cfg = this.config.christmas;
    const cycleDuration = Math.max(1, Number(cfg.cycleDuration) || 8);
    const progress = (elapsed % cycleDuration) / cycleDuration;
    const P = PALETTES.christmas;

    if (cfg.effect === 'peppermint') {
      // Peppermint Twist: ribbons of candy cane crimson red and pure snow white revolving
      const step = Math.floor(elapsed * 2) % 4;
      const c1 = P.peppermintRed;
      const c2 = P.snowWhite;
      const f1 = (step % 2 === 0) ? c1 : c2;
      const f2 = (step % 2 === 0) ? c2 : c1;
      return {
        mode: 'christmas',
        effect: 'peppermint',
        brightness: 254,
        primaryRgb: c1,
        secondaryRgb: c2,
        fixtures: {
          pendantLeft: f1,
          pendantRight: f2,
          tvBacklight: c1,
          floorLeft: f2,
          floorRight: f1
        },
        isInstantHardwareEvent: false
      };
    }

    if (cfg.effect === 'evergreen') {
      // Evergreen Glow: rich pine green, emerald, and warm gold ambient wave
      const t = Math.sin(progress * Math.PI * 2) * 0.5 + 0.5;
      const color = lerpRgb(P.emeraldGreen, P.warmGold, t);
      const altColor = lerpRgb(P.pineGreen, P.warmGold, 1 - t);
      return {
        mode: 'christmas',
        effect: 'evergreen',
        brightness: 230,
        primaryRgb: color,
        secondaryRgb: altColor,
        fixtures: {
          pendantLeft: color,
          pendantRight: altColor,
          tvBacklight: P.warmGold,
          floorLeft: color,
          floorRight: altColor
        },
        isInstantHardwareEvent: false
      };
    }

    if (cfg.effect === 'wonderland') {
      // Winter Wonderland: icy blue, frost cyan, and pure snow white
      const t = Math.sin(progress * Math.PI * 2) * 0.5 + 0.5;
      const c = lerpRgb(P.iceBlue, P.snowWhite, t);
      const cAlt = lerpRgb(P.frostCyan, P.snowWhite, 1 - t);
      return {
        mode: 'christmas',
        effect: 'wonderland',
        brightness: 240,
        primaryRgb: c,
        secondaryRgb: cAlt,
        fixtures: {
          pendantLeft: c,
          pendantRight: cAlt,
          tvBacklight: P.snowWhite,
          floorLeft: cAlt,
          floorRight: c
        },
        isInstantHardwareEvent: false
      };
    }

    if (cfg.effect === 'twinkle') {
      // Christmas Tree Twinkle: base of rich emerald green and warm gold with random fixtures sparkling white
      const fixtures = {};
      const baseA = P.emeraldGreen;
      const baseB = P.warmGold;
      const white = P.snowWhite;

      this.fixtureIds.forEach((id, idx) => {
        // Pseudo-random twinkle sparkling based on high-frequency sin
        const sparkleVal = Math.sin((elapsed * 7) + idx * 2.3);
        const isSparkling = sparkleVal > (1.0 - (cfg.twinkleDensity || 0.35));
        if (isSparkling) {
          fixtures[id] = white;
        } else {
          fixtures[id] = (idx % 2 === 0) ? baseA : baseB;
        }
      });

      return {
        mode: 'christmas',
        effect: 'twinkle',
        brightness: 254,
        primaryRgb: baseA,
        secondaryRgb: baseB,
        fixtures,
        isInstantHardwareEvent: false
      };
    }

    if (cfg.effect === 'santa_pulse') {
      // Santa Sleigh Pulse: deep crimson red with warm golden heartbeat pulse
      const pulse = Math.pow((Math.sin(elapsed * Math.PI * 1.5) + 1) / 2, 2);
      const c = lerpRgb(P.peppermintRed, P.warmGold, pulse * 0.4);
      const bri = Math.round(140 + pulse * 114);
      return {
        mode: 'christmas',
        effect: 'santa_pulse',
        brightness: bri,
        primaryRgb: c,
        secondaryRgb: P.warmGold,
        fixtures: {
          pendantLeft: c,
          pendantRight: P.warmGold,
          tvBacklight: c,
          floorLeft: P.warmGold,
          floorRight: c
        },
        isInstantHardwareEvent: false
      };
    }

    if (cfg.effect === 'music_sync' && musicCtx) {
      const isPunch = musicCtx.isOnBeat;
      const c1 = isPunch ? P.peppermintRed : P.emeraldGreen;
      const c2 = isPunch ? P.snowWhite : P.warmGold;
      return {
        mode: 'christmas',
        effect: 'music_sync',
        brightness: isPunch ? 254 : 160,
        primaryRgb: c1,
        secondaryRgb: c2,
        fixtures: {
          pendantLeft: c1,
          pendantRight: c2,
          tvBacklight: c1,
          floorLeft: c2,
          floorRight: c1
        },
        isInstantHardwareEvent: false
      };
    }

    // Default: Holiday Alternating Dual-Tone
    return {
      mode: 'christmas',
      effect: 'peppermint',
      brightness: 254,
      primaryRgb: P.peppermintRed,
      secondaryRgb: P.emeraldGreen,
      fixtures: {
        pendantLeft: P.peppermintRed,
        pendantRight: P.emeraldGreen,
        tvBacklight: P.warmGold,
        floorLeft: P.emeraldGreen,
        floorRight: P.peppermintRed
      },
      isInstantHardwareEvent: false
    };
  }

  // --- Candlelight Simulation ---

  computeCandlelightFrame(elapsed, now) {
    const cfg = this.config.candlelight;
    const baseColor = PALETTES.candlelight[cfg.warmth === 'hearth' ? 'hearthFire' : (cfg.warmth === 'golden' ? 'goldenGlow' : 'amberWarm')];
    const userBri = Math.max(20, Math.min(254, Number(cfg.brightness) || 200));

    // Handle manual blowout
    if (this.inCandleBlowout) {
      const blowoutElapsed = now - this.blowoutStartTime;
      if (blowoutElapsed < 1200) {
        const decay = Math.max(0, 1 - (blowoutElapsed / 1200));
        const fixtures = {};
        this.fixtureIds.forEach(id => {
          fixtures[id] = [
            Math.round(baseColor[0] * decay),
            Math.round(baseColor[1] * decay),
            Math.round(baseColor[2] * decay)
          ];
        });
        return {
          mode: 'candlelight',
          effect: 'blowout',
          brightness: Math.round(userBri * decay),
          primaryRgb: fixtures.pendantLeft,
          secondaryRgb: fixtures.pendantRight,
          fixtures,
          isInstantHardwareEvent: true
        };
      } else {
        this.inCandleBlowout = false; // relight smoothly
      }
    }

    // Intensity scaling
    const intensityMap = { subtle: 0.08, realistic: 0.18, wild: 0.35 };
    const flickerAmp = intensityMap[cfg.flickerIntensity] || 0.18;

    // Simulated wind draft breeze
    let draftDip = 1.0;
    if (cfg.draftFrequency !== 'off') {
      const draftInterval = cfg.draftFrequency === 'breezy' ? 6 : 14;
      const draftCycle = (elapsed % draftInterval) / draftInterval;
      if (draftCycle < 0.12) {
        // Gentle draft dip to 50% brightness followed by recovery flare
        const draftPhase = draftCycle / 0.12;
        draftDip = 1.0 - Math.sin(draftPhase * Math.PI) * 0.45;
      }
    }

    const fixtures = {};
    this.fixtureIds.forEach((id, idx) => {
      const offset = this.candleOffsets[idx];
      // Organic Perlin-like composite micro-flickering
      const micro1 = Math.sin((elapsed * 8.4) + offset * 14.2) * 0.5;
      const micro2 = Math.sin((elapsed * 19.1) + offset * 7.8) * 0.3;
      const micro3 = Math.sin((elapsed * 37.3) + offset * 3.1) * 0.2;
      const combinedNoise = (micro1 + micro2 + micro3) * flickerAmp;

      const bulbScale = Math.max(0.15, Math.min(1.0, (1.0 + combinedNoise) * draftDip));
      const bri = Math.round(userBri * bulbScale);

      fixtures[id] = [
        Math.round(baseColor[0] * (bri / 254)),
        Math.round(baseColor[1] * (bri / 254)),
        Math.round(baseColor[2] * (bri / 254))
      ];
    });

    return {
      mode: 'candlelight',
      effect: 'organic_flame',
      brightness: userBri,
      primaryRgb: fixtures.pendantLeft,
      secondaryRgb: fixtures.pendantRight,
      fixtures,
      isInstantHardwareEvent: false
    };
  }

  // --- Party Colors & Strobes ---

  computePartyFrame(elapsed, now) {
    const cfg = this.config.party;
    const speed = Math.max(0.2, Math.min(3.0, Number(cfg.speed) || 1.0));
    const P = PALETTES.party;

    // Manual Bass Drop Event
    if (this.inBassDrop) {
      const dropElapsed = now - this.bassDropStartTime;
      if (dropElapsed < 1200) {
        // Phase 1: High speed tension build-up (rainbow accelerate)
        const hue = (elapsed * 360 * 3) % 360;
        const color = hsvToRgb(hue, 1, 1);
        return {
          mode: 'party',
          effect: 'drop_build',
          brightness: 254,
          primaryRgb: color,
          secondaryRgb: color,
          fixtures: { pendantLeft: color, pendantRight: color, tvBacklight: color, floorLeft: color, floorRight: color },
          isInstantHardwareEvent: true
        };
      } else if (dropElapsed < 1700) {
        // Phase 2: Tension Blackout! (Lights completely dark for 500ms)
        const black = [0, 0, 0];
        return {
          mode: 'party',
          effect: 'drop_blackout',
          brightness: 1,
          primaryRgb: black,
          secondaryRgb: black,
          fixtures: { pendantLeft: black, pendantRight: black, tvBacklight: black, floorLeft: black, floorRight: black },
          isInstantHardwareEvent: true
        };
      } else if (dropElapsed < 4500) {
        // Phase 3: Explosive full-room strobe explosion!
        const isStrobeWhite = Math.floor((now - this.bassDropStartTime) / 90) % 2 === 0;
        const flashColor = isStrobeWhite ? P.strobeWhite : P.neonPink;
        const altColor = isStrobeWhite ? P.strobeWhite : P.electricCyan;
        return {
          mode: 'party',
          effect: 'drop_explosion',
          brightness: 254,
          primaryRgb: flashColor,
          secondaryRgb: altColor,
          fixtures: {
            pendantLeft: flashColor,
            pendantRight: altColor,
            tvBacklight: flashColor,
            floorLeft: altColor,
            floorRight: flashColor
          },
          isInstantHardwareEvent: true
        };
      } else {
        this.inBassDrop = false;
      }
    }

    if (cfg.effect === 'rainbow_flow') {
      // Continuous 360-degree rainbow spectrum wheel rotation across bulbs
      const baseHue = (elapsed * 45 * speed) % 360;
      const fixtures = {};
      this.fixtureIds.forEach((id, idx) => {
        const fixtureHue = (baseHue + (idx * 50)) % 360;
        fixtures[id] = hsvToRgb(fixtureHue, 1, 1);
      });
      return {
        mode: 'party',
        effect: 'rainbow_flow',
        brightness: cfg.brightness || 254,
        primaryRgb: fixtures.pendantLeft,
        secondaryRgb: fixtures.tvBacklight,
        fixtures,
        isInstantHardwareEvent: false
      };
    }

    if (cfg.effect === 'neon_club') {
      // Vibrant cyber neon pop swap
      const colors = [P.neonPink, P.electricCyan, P.electricLime, P.laserPurple, P.solarYellow];
      const step = Math.floor(elapsed * 2.5 * speed);
      const fixtures = {};
      this.fixtureIds.forEach((id, idx) => {
        fixtures[id] = colors[(step + idx) % colors.length];
      });
      return {
        mode: 'party',
        effect: 'neon_club',
        brightness: 254,
        primaryRgb: fixtures.pendantLeft,
        secondaryRgb: fixtures.pendantRight,
        fixtures,
        isInstantHardwareEvent: false
      };
    }

    if (cfg.effect === 'rave_strobe') {
      // Multi-tone rave strobe with blinding white bursts
      const step = Math.floor(now / (cfg.strobeRate || 180));
      const isBurst = (step % 5 === 0);
      const colorA = isBurst ? P.strobeWhite : P.laserPurple;
      const colorB = isBurst ? P.strobeWhite : P.electricCyan;
      return {
        mode: 'party',
        effect: 'rave_strobe',
        brightness: 254,
        primaryRgb: colorA,
        secondaryRgb: colorB,
        fixtures: {
          pendantLeft: (step % 2 === 0) ? colorA : colorB,
          pendantRight: (step % 2 === 0) ? colorB : colorA,
          tvBacklight: colorA,
          floorLeft: (step % 2 === 0) ? colorB : colorA,
          floorRight: (step % 2 === 0) ? colorA : colorB
        },
        isInstantHardwareEvent: false
      };
    }

    if (cfg.effect === 'police_siren') {
      // High-speed alternating red and blue emergency police sweep
      const step = Math.floor(elapsed * 6 * speed) % 2;
      const red = [255, 0, 0];
      const blue = [0, 50, 255];
      const c1 = step === 0 ? red : blue;
      const c2 = step === 0 ? blue : red;
      return {
        mode: 'party',
        effect: 'police_siren',
        brightness: 254,
        primaryRgb: c1,
        secondaryRgb: c2,
        fixtures: {
          pendantLeft: c1,
          pendantRight: c2,
          tvBacklight: c1,
          floorLeft: c1,
          floorRight: c2
        },
        isInstantHardwareEvent: false
      };
    }

    if (cfg.effect === 'blackout_drop') {
      // Periodic automatic blackout build and drop
      const cycle = elapsed % 12;
      if (cycle < 8) {
        // Fast neon build
        const t = cycle / 8;
        const color = hsvToRgb((elapsed * 120) % 360, 1, 1);
        return {
          mode: 'party',
          effect: 'blackout_drop_build',
          brightness: Math.round(100 + t * 154),
          primaryRgb: color,
          secondaryRgb: color,
          fixtures: { pendantLeft: color, pendantRight: color, tvBacklight: color, floorLeft: color, floorRight: color },
          isInstantHardwareEvent: false
        };
      } else if (cycle < 9) {
        // Blackout
        const black = [0, 0, 0];
        return {
          mode: 'party',
          effect: 'blackout_drop_blackout',
          brightness: 1,
          primaryRgb: black,
          secondaryRgb: black,
          fixtures: { pendantLeft: black, pendantRight: black, tvBacklight: black, floorLeft: black, floorRight: black },
          isInstantHardwareEvent: true
        };
      } else {
        // Explosive rave drop!
        const step = Math.floor(now / 100);
        const c = (step % 2 === 0) ? P.strobeWhite : P.neonPink;
        const c2 = (step % 2 === 0) ? P.electricCyan : P.solarYellow;
        return {
          mode: 'party',
          effect: 'blackout_drop_strobe',
          brightness: 254,
          primaryRgb: c,
          secondaryRgb: c2,
          fixtures: { pendantLeft: c, pendantRight: c2, tvBacklight: c, floorLeft: c2, floorRight: c },
          isInstantHardwareEvent: true
        };
      }
    }

    return {
      mode: 'party',
      effect: 'rainbow_flow',
      brightness: 254,
      primaryRgb: P.electricCyan,
      secondaryRgb: P.neonPink,
      fixtures: {
        pendantLeft: P.electricCyan,
        pendantRight: P.neonPink,
        tvBacklight: P.laserPurple,
        floorLeft: P.electricLime,
        floorRight: P.solarYellow
      },
      isInstantHardwareEvent: false
    };
  }

  // --- Sonos Music Sync Lighting Logic ---

  computeMusicSyncFrame(elapsed, now, musicCtx) {
    if (!musicCtx) {
      // Sonos idle fallback: gentle ambient pulse
      const pulse = Math.sin(elapsed * 2) * 0.5 + 0.5;
      const purple = [140, 20, 255];
      const cyan = [0, 200, 255];
      const c = lerpRgb(purple, cyan, pulse);
      return {
        mode: 'music_sync',
        effect: 'idle_pulse',
        brightness: 180,
        primaryRgb: c,
        secondaryRgb: purple,
        fixtures: { pendantLeft: c, pendantRight: purple, tvBacklight: c, floorLeft: purple, floorRight: c },
        isInstantHardwareEvent: false
      };
    }

    const cfg = this.config.music_sync;
    const isPunch = musicCtx.isOnBeat;
    const energy = musicCtx.energy;

    let palettePairs;
    switch (cfg.palette) {
      case 'neon':
        palettePairs = [PALETTES.party.electricCyan, PALETTES.party.neonPink];
        break;
      case 'rainbow': {
        const hue = (musicCtx.currentBeat * 60) % 360;
        palettePairs = [hsvToRgb(hue, 1, 1), hsvToRgb((hue + 120) % 360, 1, 1)];
        break;
      }
      case 'sunset':
        palettePairs = [[255, 60, 0], [180, 0, 220]];
        break;
      case 'rave':
        palettePairs = isPunch ? [PALETTES.party.strobeWhite, PALETTES.party.laserPurple] : [PALETTES.party.laserPurple, PALETTES.party.electricCyan];
        break;
      case 'xmas':
        palettePairs = [PALETTES.christmas.peppermintRed, PALETTES.christmas.emeraldGreen];
        break;
      case 'halloween':
        palettePairs = [PALETTES.halloween.orange, PALETTES.halloween.purple];
        break;
      case 'auto':
      default: {
        // Auto / Genre Detection from live track
        const trackTitle = (musicCtx.currentTrack?.title || '').toLowerCase();
        if (trackTitle.includes('holiday') || trackTitle.includes('christmas') || trackTitle.includes('xmas')) {
          palettePairs = [PALETTES.christmas.peppermintRed, PALETTES.christmas.emeraldGreen];
        } else if (trackTitle.includes('halloween') || trackTitle.includes('spooky') || trackTitle.includes('thriller')) {
          palettePairs = [PALETTES.halloween.orange, PALETTES.halloween.purple];
        } else if (musicCtx.bpm > 125) {
          palettePairs = [PALETTES.party.electricCyan, PALETTES.party.neonPink];
        } else {
          palettePairs = [[140, 40, 255], [0, 210, 255]];
        }
        break;
      }
    }

    const [c1, c2] = palettePairs;
    const bri = isPunch ? 254 : Math.round(90 + energy * 90);

    return {
      mode: 'music_sync',
      effect: 'beat_pump',
      brightness: bri,
      primaryRgb: isPunch ? c1 : c2,
      secondaryRgb: isPunch ? c2 : c1,
      fixtures: {
        pendantLeft: isPunch ? c1 : c2,
        pendantRight: isPunch ? c2 : c1,
        tvBacklight: isPunch ? c1 : c2,
        floorLeft: isPunch ? c2 : c1,
        floorRight: isPunch ? c1 : c2
      },
      isInstantHardwareEvent: false
    };
  }

  computeMusicContext(elapsed, now) {
    const station = this.sonosService.getStation();
    const nowPlaying = this.sonosService.getNowPlaying();
    const liveMetrics = this.sonosService.getLiveAudioMetrics();

    // Determine effective BPM: from station if streaming, or detected/default BPM
    const bpm = (station && this.sonosService.isPlaying) ? (station.bpm || 120) : (liveMetrics.bpm || 116);
    const effectiveBpm = Math.max(40, Math.min(220, Math.round(bpm * (this.config.music_sync.tempoMultiplier || 1.0))));
    const beatDuration = 60 / effectiveBpm;
    const totalBeats = elapsed / beatDuration;
    const currentBeat = Math.floor(totalBeats) % 4;
    const subBeatProgress = totalBeats % 1.0;
    const isOnBeat = subBeatProgress < 0.42;
    const halfBeatIndex = Math.floor(totalBeats * 2);

    return {
      bpm: effectiveBpm,
      beatDuration,
      totalBeats,
      currentBeat,
      subBeatProgress,
      isOnBeat,
      halfBeatIndex,
      energy: liveMetrics.energy || 0.7,
      isPeak: liveMetrics.isPeak || false,
      currentTrack: nowPlaying,
      stationName: station?.name || 'Sonos Audio Stream'
    };
  }

  computeGamedayFrame(elapsed) {
    const team = this.lightService.currentTeamId ? this.lightService.getTeam(this.lightService.currentTeamId) : null;
    const color = team ? team.ambientRgb : [200, 16, 46];
    return {
      mode: 'gameday',
      effect: 'ambient',
      brightness: 220,
      primaryRgb: color,
      secondaryRgb: color,
      fixtures: {
        pendantLeft: color,
        pendantRight: color,
        tvBacklight: color,
        floorLeft: color,
        floorRight: color
      },
      isInstantHardwareEvent: false
    };
  }

  // --- Hardware Dispatcher ---

  async dispatchHardware(frame, transitiontime = 10) {
    const targetIds = this.lightService.getTargetIds();
    if (targetIds.length === 0) return;

    const bri = Math.max(1, Math.min(254, frame.brightness || 254));

    // 1. Dispatch color sync to Tuya / Smart Life fixtures (Floodlights 1-4, Wall Light, Pump Light, Basement Lamp)
    tuyaService.dispatchTuyaFixtures(targetIds, frame, Boolean(frame.isInstantHardwareEvent)).catch(err => {
      console.warn('[SceneEngine] Tuya dispatch error:', err.message);
    });

    // 2. Dispatch color sync to local WiZ smart lights via UDP (filtered to active targets)
    this.dispatchWizBulbs(frame, bri, targetIds);

    // 3. Dispatch to Philips Hue Bridge (filter out Tuya, WiZ, and SmartThings IDs)
    const hue = this.lightService.config.philipsHue;
    if (!hue || !hue.enabled) return;

    const cleanIp = (hue.bridgeIp || '').replace(/^https?:\/\//, '').replace(/\/+$/, '');
    if (!cleanIp || !hue.username) return;

    const targetType = (hue.targetType || 'group').toLowerCase();
    const isExplicitBulbMode = targetType === 'bulb' || targetType === 'light';
    const [priX, priY] = rgbToXy(frame.primaryRgb[0], frame.primaryRgb[1], frame.primaryRgb[2]);

    const KNOWN_HUE_BULBS = new Set(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19']);
    const allBulbIds = new Set();
    const groupsWithoutBulbs = [];

    for (const rawTid of targetIds) {
      const tidStr = String(rawTid).trim();
      if (!tidStr) continue;
      if (tuyaService.isTuyaDevice(tidStr)) continue;
      if (tidStr.startsWith('wiz-') || ['cc40854204ec', 'cc408552c6ea', 'cc40854251a2'].includes(tidStr)) continue;
      if (tidStr.startsWith('st-') || tidStr.startsWith('hb-')) continue;

      let tid = tidStr;
      let isHuePrefixed = false;
      if (tid.startsWith('hue-')) {
        tid = tid.replace(/^hue-/, '');
        isHuePrefixed = true;
      }

      if (isExplicitBulbMode || isHuePrefixed) {
        // Bulb mode: numeric IDs are Hue BULBS, not groups
        if (KNOWN_HUE_BULBS.has(tid)) {
          allBulbIds.add(tid);
        } else if (['81', '200'].includes(tid)) {
          // Explicit group only
          const bulbs = this.lightService.knownRoomBulbs[tid];
          if (Array.isArray(bulbs)) bulbs.forEach(b => allBulbIds.add(String(b)));
        }
      } else {
        // Group mode
        const bulbs = this.lightService.knownRoomBulbs[tid];
        if (Array.isArray(bulbs) && bulbs.length > 0) {
          bulbs.forEach(b => allBulbIds.add(String(b)));
        } else if (KNOWN_HUE_BULBS.has(tid)) {
          allBulbIds.add(tid);
        } else {
          groupsWithoutBulbs.push(tid);
        }
      }
    }

    // Check for external power-offs (e.g. in Apple Home app or physical switch)
    const now = Date.now();
    if (now - this.lastExternalCheckTime >= this.externalCheckIntervalMs) {
      this.lastExternalCheckTime = now;
      await this.checkExternalPowerStates(cleanIp, hue.username, allBulbIds);
    }

    // Filter out any bulbs that were just externally turned off
    for (const bId of Array.from(allBulbIds)) {
      const activeList = this.lightService.config.philipsHue.targetIds || [];
      if (!activeList.includes(bId) && !activeList.includes(`hue-${bId}`)) {
        allBulbIds.delete(bId);
      }
    }

    // Restore any Hue bulbs that were deselected while the scene is actively running
    if (this.lastActiveBulbIds && this.lastActiveBulbIds.size > 0) {
      for (const oldBulbId of this.lastActiveBulbIds) {
        if (!allBulbIds.has(oldBulbId)) {
          this.restoreSingleHueBulb(cleanIp, hue.username, oldBulbId).catch(() => {});
        }
      }
    }
    this.lastActiveBulbIds = new Set(allBulbIds);

    // Track when bulbs were commanded on so we can detect future external turn-offs
    for (const bulbId of allBulbIds) {
      if (!this.bulbArmedAt.has(bulbId)) {
        this.bulbArmedAt.set(bulbId, now);
      }
    }
    for (const rawTid of targetIds) {
      if (!this.bulbArmedAt.has(String(rawTid))) {
        this.bulbArmedAt.set(String(rawTid), now);
      }
    }

    // Snapshot any newly selected bulbs so they can be restored later
    for (const bId of allBulbIds) {
      if (!this.lightService.preGameStates[bId] && !this.lightService.previousStates[bId]) {
        this.lightService.captureTargetState(bId).then(st => {
          if (st) this.lightService.preGameStates[bId] = st;
        }).catch(() => {});
      }
    }

    if (allBulbIds.size > 0 && frame.fixtures) {
      const fixtureKeys = Object.keys(frame.fixtures);
      const assignments = {};
      let idx = 0;
      for (const bulbId of allBulbIds) {
        const key = fixtureKeys[idx % fixtureKeys.length];
        assignments[bulbId] = frame.fixtures[key] || frame.primaryRgb;
        idx++;
      }
      await this.lightService.dispatchHueBulbs(cleanIp, hue.username, assignments, transitiontime);
    } else if (allBulbIds.size > 0) {
      const assignments = {};
      for (const bulbId of allBulbIds) {
        assignments[bulbId] = frame.primaryRgb;
      }
      await this.lightService.dispatchHueBulbs(cleanIp, hue.username, assignments, transitiontime);
    } else if (groupsWithoutBulbs.length > 0) {
      for (const tid of groupsWithoutBulbs) {
        await this.lightService.dispatchSingleHueTarget(cleanIp, hue.username, 'group', tid, {
          on: true,
          xy: [priX, priY],
          bri,
          transitiontime: transitiontime !== null ? transitiontime : 10
        });
      }
    }
  }

  async restoreSingleHueBulb(cleanIp, username, bulbId) {
    try {
      const bid = String(bulbId);
      let snapshot = this.lightService.preGameStates[bid] || this.lightService.previousStates[bid];
      if (!snapshot) {
        for (const st of Object.values(this.lightService.preGameStates || {})) {
          if (st && st.individualBulbs && st.individualBulbs[bid]) {
            snapshot = st.individualBulbs[bid];
            break;
          }
        }
      }

      if (snapshot) {
        if (!snapshot.wasOn) {
          await this.lightService.dispatchSingleHueTarget(cleanIp, username, 'light', bid, { on: false });
        } else {
          const payload = {
            on: true,
            bri: typeof snapshot.bri === 'number' ? snapshot.bri : 254,
            alert: 'none',
            transitiontime: 8
          };
          if (snapshot.colormode === 'ct' && snapshot.ct) {
            payload.ct = snapshot.ct;
          } else if (snapshot.colormode === 'hs' && typeof snapshot.hue === 'number') {
            payload.hue = snapshot.hue;
            if (typeof snapshot.sat === 'number') payload.sat = snapshot.sat;
          } else if (snapshot.xy && Array.isArray(snapshot.xy)) {
            payload.xy = snapshot.xy;
          }
          await this.lightService.dispatchSingleHueTarget(cleanIp, username, 'light', bid, payload);
        }
      } else {
        await this.lightService.dispatchSingleHueTarget(cleanIp, username, 'light', bid, { on: false });
      }
    } catch (e) {
      console.warn(`[SceneEngine] Failed to restore single bulb ${bulbId}:`, e.message);
    }
  }

  dispatchWizBulbs(frame, bri, targetIds = []) {
    try {
      if (!this.wizSocket) {
        this.wizSocket = dgram.createSocket({ type: 'udp4' });
      }
      const WIZ_MAP = {
        'cc40854204ec': '192.168.86.73',
        'cc408552c6ea': '192.168.86.42',
        'cc40854251a2': '192.168.86.77'
      };

      const hasAll = targetIds.some(t => {
        const s = String(t).toLowerCase();
        return s === 'all' || s === 'sync_all' || s === 'inside';
      });

      const activeIps = new Set();
      for (const [rawId, ip] of Object.entries(WIZ_MAP)) {
        if (hasAll || targetIds.includes(rawId) || targetIds.includes(`wiz-${rawId}`)) {
          activeIps.add(ip);
        }
      }

      // Restore deselected WiZ bulbs immediately by turning them off
      if (this.lastActiveWizIps) {
        const offPayload = Buffer.from(JSON.stringify({ method: 'setPilot', params: { state: false } }));
        for (const oldIp of this.lastActiveWizIps) {
          if (!activeIps.has(oldIp)) {
            this.wizSocket.send(offPayload, 0, offPayload.length, 38899, oldIp, () => {});
          }
        }
      }
      this.lastActiveWizIps = new Set(activeIps);

      if (activeIps.size === 0) return;

      const r = frame.primaryRgb[0];
      const g = frame.primaryRgb[1];
      const b = frame.primaryRgb[2];
      const dimming = Math.max(10, Math.min(100, Math.round((bri / 254) * 100)));
      const payload = Buffer.from(JSON.stringify({
        method: 'setPilot',
        params: { state: true, r, g, b, dimming }
      }));
      for (const ip of activeIps) {
        this.wizSocket.send(payload, 0, payload.length, 38899, ip, () => {});
      }
    } catch (_) {}
  }

  handleExternalTurnOff(rawId, name = '', source = 'hue') {
    const rawStr = String(rawId).trim();
    console.log(`[SceneEngine] External turn-off detected: "${name || rawStr}" (${rawStr}, source: ${source}). Deselecting from active scene.`);

    this.bulbArmedAt.delete(rawStr);
    this.bulbArmedAt.delete(`hue-${rawStr}`);
    this.lastActiveBulbIds.delete(rawStr);

    const currentTargets = this.lightService.getTargetIds();
    const newTargets = currentTargets.filter(t => {
      const s = String(t).trim();
      return s !== rawStr && s !== `hue-${rawStr}` && s !== `st-${rawStr}` && s !== `hb-${rawStr}`;
    });

    this.lightService.config.philipsHue.targetIds = newTargets;
    this.lightService.config.philipsHue.targetId = newTargets.join(', ');

    this.emit('bulb_externally_deselected', {
      rawId: rawStr,
      name: name || `Light ${rawStr}`,
      source,
      remainingTargetIds: newTargets
    });
  }

  async checkExternalPowerStates(cleanIp, username, allBulbIds) {
    if (this.isCheckingExternalStates) return;
    this.isCheckingExternalStates = true;

    try {
      const now = Date.now();
      const MIN_ARMED_TIME = 5000; // Must have been commanded on at least 5s ago
      if (!this.confirmedOnBulbs) {
        this.confirmedOnBulbs = new Set();
      }

      // 1. Check Philips Hue lights
      if (cleanIp && username && allBulbIds.size > 0) {
        const res = await this.lightService.fetchHue(cleanIp, `/api/${username}/lights`, { timeout: 2500 }).catch(() => null);
        if (res && res.ok) {
          const lightsData = await res.json().catch(() => null);
          if (lightsData && typeof lightsData === 'object' && !Array.isArray(lightsData)) {
            for (const bulbId of allBulbIds) {
              const armedTime = this.bulbArmedAt.get(bulbId) || this.bulbArmedAt.get(`hue-${bulbId}`);
              const bulbData = lightsData[bulbId];
              if (bulbData && bulbData.state) {
                // If light is reported ON, record as confirmed ON during this scene run
                if (bulbData.state.on === true) {
                  this.confirmedOnBulbs.add(bulbId);
                  this.confirmedOnBulbs.add(`hue-${bulbId}`);
                } else if (this.confirmedOnBulbs.has(bulbId) || this.confirmedOnBulbs.has(`hue-${bulbId}`)) {
                  // Only flag as externally turned off if it was CONFIRMED ON earlier in this scene run
                  if (armedTime && (now - armedTime > MIN_ARMED_TIME)) {
                    this.handleExternalTurnOff(bulbId, bulbData.name || `Light ${bulbId}`, 'hue');
                    this.confirmedOnBulbs.delete(bulbId);
                    this.confirmedOnBulbs.delete(`hue-${bulbId}`);
                  }
                }
              }
            }
          }
        }
      }

      // 2. Check Homebridge accessories (st-* / hb-*) if any are currently active
      const activeTargets = this.lightService.getTargetIds();
      const activeStIds = activeTargets.filter(t => String(t).startsWith('st-'));
      if (activeStIds.length > 0 && (now - (this.lastHbCheckTime || 0) > 4000)) {
        this.lastHbCheckTime = now;
        try {
          const hbController = new AbortController();
          const hbTimeout = setTimeout(() => hbController.abort(), 2000);
          const hbRes = await fetch('http://192.168.86.81:51383/accessories', { signal: hbController.signal }).catch(() => null);
          clearTimeout(hbTimeout);
          if (hbRes && hbRes.ok) {
            const hbData = await hbRes.json().catch(() => null);
            if (hbData && Array.isArray(hbData.accessories)) {
              for (const stId of activeStIds) {
                const aidNum = parseInt(stId.replace(/^st-/, ''), 10);
                const acc = hbData.accessories.find(a => a.aid === aidNum);
                if (acc && Array.isArray(acc.services)) {
                  let isOn = false;
                  let accName = stId;
                  for (const s of acc.services) {
                    for (const c of (s.characteristics || [])) {
                      if (c.type === '23' && c.value) accName = c.value;
                      if (c.type === '25') {
                        isOn = Boolean(c.value);
                      }
                    }
                  }
                  if (isOn) {
                    this.confirmedOnBulbs.add(stId);
                  } else if (this.confirmedOnBulbs.has(stId)) {
                    const armedTime = this.bulbArmedAt.get(stId);
                    if (armedTime && (now - armedTime > MIN_ARMED_TIME)) {
                      this.handleExternalTurnOff(stId, accName, 'homebridge');
                      this.confirmedOnBulbs.delete(stId);
                    }
                  }
                }
              }
            }
          }
        } catch (_) {}
      }

      // 3. Check Tuya devices if any are active and Tuya is available
      if (tuyaService && tuyaService.isAvailable() && (now - (this.lastTuyaCheckTime || 0) > 6000)) {
        this.lastTuyaCheckTime = now;
        const activeTuya = activeTargets.filter(t => tuyaService.isTuyaDevice(t));
        for (const tid of activeTuya) {
          const devId = tuyaService.getDeviceId(tid);
          const armedTime = this.bulbArmedAt.get(devId) || this.bulbArmedAt.get(tid);
          if (devId && armedTime && (now - armedTime > MIN_ARMED_TIME)) {
            tuyaService.sendRequest('GET', `/v1.0/devices/${devId}/status`).then(res => {
              if (res && res.success && Array.isArray(res.result)) {
                const switchLed = res.result.find(item => item.code === 'switch_led');
                if (switchLed) {
                  if (switchLed.value === true) {
                    this.confirmedOnBulbs.add(devId);
                    this.confirmedOnBulbs.add(tid);
                  } else if (switchLed.value === false && (this.confirmedOnBulbs.has(devId) || this.confirmedOnBulbs.has(tid))) {
                    const dev = tuyaService.devices.get(devId);
                    this.handleExternalTurnOff(devId, dev ? dev.name : tid, 'tuya');
                    this.confirmedOnBulbs.delete(devId);
                    this.confirmedOnBulbs.delete(tid);
                  }
                }
              }
            }).catch(() => {});
          }
        }
      }
    } catch (err) {
      console.warn('[SceneEngine] Error during external power state check:', err.message);
    } finally {
      this.isCheckingExternalStates = false;
    }
  }

  getState() {
    return {
      currentMode: this.currentMode,
      isActive: this.isActive,
      elapsed: this.startTime ? ((Date.now() - this.startTime) / 1000) : 0,
      config: this.config,
      nowPlaying: this.sonosService ? this.sonosService.getNowPlaying() : null,
      station: this.sonosService ? this.sonosService.getStation() : null
    };
  }
}
