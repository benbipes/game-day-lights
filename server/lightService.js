import http from 'node:http';
import https from 'node:https';
import { TEAMS } from './config.js';
import { tuyaService } from './tuyaService.js';

// Philips Hue Bridge uses internal self-signed TLS certificates on local private LAN (RFC 1918)
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

// RGB to Hue CIE 1931 XY converter
export function rgbToXy(red, green, blue) {
  let r = Math.max(0, Math.min(255, red || 0)) / 255;
  let g = Math.max(0, Math.min(255, green || 0)) / 255;
  let b = Math.max(0, Math.min(255, blue || 0)) / 255;

  r = r > 0.04045 ? Math.pow((r + 0.055) / (1.0 + 0.055), 2.4) : r / 12.92;
  g = g > 0.04045 ? Math.pow((g + 0.055) / (1.0 + 0.055), 2.4) : g / 12.92;
  b = b > 0.04045 ? Math.pow((b + 0.055) / (1.0 + 0.055), 2.4) : b / 12.92;

  const X = r * 0.664511 + g * 0.154324 + b * 0.162028;
  const Y = r * 0.283881 + g * 0.668433 + b * 0.047685;
  const Z = r * 0.000088 + g * 0.072310 + b * 0.986039;

  const sum = X + Y + Z;
  if (!sum || isNaN(sum) || sum === 0) {
    return [0.3127, 0.3290]; // Standard CIE 1931 D65 white fallback
  }
  const x = parseFloat((X / sum).toFixed(4));
  const y = parseFloat((Y / sum).toFixed(4));
  if (isNaN(x) || isNaN(y)) {
    return [0.3127, 0.3290];
  }
  return [x, y];
}

// Hex to [R, G, B] converter
export function hexToRgb(hex) {
  if (!hex) return [255, 255, 255];
  let clean = String(hex).replace(/^#/, '').trim();
  if (clean.length === 3) {
    clean = clean.split('').map(c => c + c).join('');
  }
  const num = parseInt(clean, 16);
  if (isNaN(num) || clean.length !== 6) return [255, 255, 255];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

// Helper to determine if target type represents a Hue room/group
export function isGroupTarget(targetType) {
  if (!targetType) return true;
  const t = String(targetType).toLowerCase().trim();
  return t === 'group' || t === 'groups' || t === 'room' || t === 'rooms' || t === 'zone' || t === 'zones';
}

// Strobe Effect Generators for Multi-Bulb Lighting
export function calculateStrobeColors({
  effect = 'alternating',
  bulbIds = [],
  palette = [],
  step = 0,
  lastAssignments = {}
}) {
  if (!palette || palette.length === 0) palette = [[255, 255, 255]];
  if (!bulbIds || bulbIds.length === 0) return {};

  const assignments = {};
  const paletteLen = palette.length;

  switch (effect) {
    case 'scatter': {
      // Dynamic random palette scatter with continuous color circulation
      bulbIds.forEach((id, idx) => {
        let colorIdx;
        const lastColor = lastAssignments[id];
        let attempts = 0;
        do {
          colorIdx = (idx + step + Math.floor(Math.random() * paletteLen)) % paletteLen;
          attempts++;
        } while (attempts < 5 && paletteLen > 1 && lastColor &&
                 palette[colorIdx][0] === lastColor[0] &&
                 palette[colorIdx][1] === lastColor[1] &&
                 palette[colorIdx][2] === lastColor[2]);
        assignments[id] = palette[colorIdx];
      });
      break;
    }
    case 'wave': {
      // Chasing wave / stadium marquee: colors shift across the bulbs sequentially
      bulbIds.forEach((id, idx) => {
        const colorIdx = (idx + step) % paletteLen;
        assignments[id] = palette[colorIdx];
      });
      break;
    }
    case 'pulse': {
      // High-intensity stadium emergency pulse & strobe:
      // Alternates rotating opposite team colors between odd and even bulbs every step,
      // punctuated by full-room team color explosions and blinding white flashes!
      const isBurst = step % 4 === 2;
      const isAllWhiteBurst = step % 8 === 6;

      const cycle = Math.floor(step / 2);
      const color1 = palette[cycle % paletteLen];
      const color2 = palette[(cycle + 1) % paletteLen] || [255, 255, 255];
      const burstColor = palette[Math.floor(step / 4) % paletteLen] || palette[0];

      bulbIds.forEach((id, idx) => {
        if (isAllWhiteBurst) {
          assignments[id] = [255, 255, 255]; // Blinding all-white touchdown explosion!
        } else if (isBurst) {
          assignments[id] = burstColor; // Rotating full-room team color blast!
        } else {
          // Rapid-fire alternating color swap rotating through the team palette
          const isEvenBulb = idx % 2 === 0;
          const isEvenStep = step % 2 === 0;
          assignments[id] = (isEvenBulb === isEvenStep) ? color1 : color2;
        }
      });
      break;
    }
    case 'crazy':
    case 'strobe': {
      // Maximum energy touchdown strobe:
      // Rapid color rotation, blinding all-white flashes, and dynamic bursts
      const phase = step % 6;
      const rotColor = palette[Math.floor(step / 2) % paletteLen];
      if (phase === 0) {
        // Full room blinding white flash
        bulbIds.forEach(id => { assignments[id] = [255, 255, 255]; });
      } else if (phase === 3) {
        // Full room team color blast (rotates through palette)
        bulbIds.forEach(id => { assignments[id] = rotColor; });
      } else {
        // Rapid alternating color swap rotating through palette
        const isOddPhase = phase % 2 === 1;
        const colorA = palette[step % paletteLen];
        const colorB = palette[(step + 1) % paletteLen] || [255, 255, 255];
        bulbIds.forEach((id, idx) => {
          const isEvenBulb = idx % 2 === 0;
          assignments[id] = (isEvenBulb === isOddPhase) ? colorA : colorB;
        });
      }
      break;
    }
    case 'alternating':
    default: {
      // Alternating dual-tone: Odd and even bulbs alternate team colors and rotate through palette
      const shift = Math.floor(step / 2) % paletteLen;
      const colorA = palette[shift];
      const colorB = palette[(shift + 1) % paletteLen] || [255, 255, 255];
      const isEvenStep = step % 2 === 0;
      bulbIds.forEach((id, idx) => {
        const isEvenBulb = idx % 2 === 0;
        assignments[id] = (isEvenBulb === isEvenStep) ? colorA : colorB;
      });
      break;
    }
  }

  return assignments;
}

export function calculateVisualizerFixtureColors({
  effect = 'alternating',
  palette = [],
  step = 0
}) {
  const fixtureIds = ['pendantLeft', 'pendantRight', 'tvBacklight', 'floorLeft', 'floorRight'];
  return calculateStrobeColors({
    effect,
    bulbIds: fixtureIds,
    palette,
    step
  });
}

export class LightService {
  constructor(config) {
    this.config = config;
    this.currentTeamId = config.general?.activeTeam || null;
    this.currentMode = this.currentTeamId ? 'ambient' : 'standby'; // 'standby' | 'ambient' | 'celebration' | 'off'
    this.currentLightColor = (this.currentTeamId && TEAMS[this.currentTeamId]?.ambientRgb) || [200, 16, 46];
    this.activeCelebrationTimer = null;
    this.activeFlashInterval = null;
    this.activeHardwareStrobeInterval = null;
    this.lastStrobeColorIdx = -1;
    this.previousStates = {};
    this.preGameStates = {};
    this.hasActiveAmbient = false;
    this.knownRoomBulbs = {
      '1': ['1', '2', '3', '4', '6', '7', '8'],
      '2': ['1', '2', '3', '4', '6', '7', '8', '13', '14', '15', '16', '17', '18', '19'],
      '3': ['12'],
      '4': ['5'],
      '6': ['1', '2', '3', '4'],
      '7': ['1', '2', '3', '4', '5', '6', '7', '8'],
      '10': ['10', '11'],
      '12': ['9'],
      '13': ['17', '18', '19'], // Front Porch: Lily Spotlights on front of house
      '17': ['1', '2', '3', '4', '5', '6', '7', '8', '13', '14', '15', '16', '17', '18', '19'], // Halloween Sync All
      '18': ['1', '3', '5', '7', '13', '15', '17', '19'],
      '19': ['2', '4', '6', '8', '14', '16', '18'],
      '81': ['13', '14', '15', '16'], // Pool Patio: Flowerbeds 1-4
      '200': ['13', '14', '15', '16']
    };
    this.flashStep = 0;
    this.logs = [];
    this.stateListeners = [];
    this.httpAgent = new http.Agent({ keepAlive: true, maxSockets: 8 });

    // Web app lifecycle tracking:
    // When enabled, the app only runs if at least one browser client is connected and a team is chosen
    this.requireActiveWebApp = false;
    this.activeWebClientsCount = 0;
  }

  enableWebAppRequirement(enabled = true) {
    this.requireActiveWebApp = Boolean(enabled);
  }

  hasOpenWebApp() {
    if (!this.requireActiveWebApp) return true;
    return this.activeWebClientsCount > 0;
  }

  isAppRunning() {
    return this.isSystemActive() && this.hasOpenWebApp() && Boolean(this.currentTeamId);
  }

  setWebClientsCount(count) {
    const prevRunning = this.isAppRunning();
    this.activeWebClientsCount = Math.max(0, count || 0);
    const nowRunning = this.isAppRunning();

    if (this.requireActiveWebApp && this.activeWebClientsCount === 0) {
      this.handleWebAppClosed().catch(err => console.error('Error handling web app close:', err));
    } else if (prevRunning !== nowRunning) {
      this.notifyStateChange();
    }
  }

  async handleWebAppClosed() {
    if (this.currentMode === 'celebration') {
      await this.endCelebration().catch(() => {});
    } else if (this.hasActiveAmbient) {
      await this.restoreLightsToPreGame().catch(() => {});
    }
    this.currentTeamId = null;
    this.currentMode = 'standby';
    this.hasActiveAmbient = false;
    this.addLog('System', 'WEB_APP_CLOSED', 'Web app closed: Game Day Lights disarmed and lights restored.');
    this.notifyStateChange({ appRunning: false, activeTeam: null });
  }

  async disarm() {
    if (this.currentMode === 'celebration') {
      await this.endCelebration().catch(() => {});
    } else if (this.hasActiveAmbient) {
      await this.restoreLightsToPreGame().catch(() => {});
    }
    this.currentTeamId = null;
    this.currentMode = 'standby';
    this.hasActiveAmbient = false;
    this.addLog('System', 'DISARMED', 'Game Day Lights disarmed: Chosen team cleared, lights restored.');
    this.notifyStateChange({ appRunning: false, activeTeam: null });
  }

  async selectTeam(teamId, dispatchToHardware = true) {
    if (!TEAMS[teamId]) return false;
    this.currentTeamId = teamId;
    const team = TEAMS[teamId];
    this.currentLightColor = team.ambientRgb;

    if (this.isAppRunning()) {
      this.currentMode = 'ambient';
      if (dispatchToHardware) {
        await this.setAmbientLighting(teamId, true);
      }
    } else {
      this.currentMode = 'standby';
    }

    this.notifyStateChange({ activeTeam: teamId, appRunning: this.isAppRunning() });
    return true;
  }

  getTeam(id) {
    return (id && TEAMS[id]) ? TEAMS[id] : null;
  }

  onStateChange(fn) {
    this.stateListeners.push(fn);
  }

  isSystemActive() {
    return this.config?.general?.systemEnabled !== false;
  }

  notifyStateChange(extraData = {}) {
    const isRunning = this.isAppRunning();
    const state = {
      mode: this.currentMode,
      activeTeam: this.currentTeamId,
      currentColor: this.currentLightColor,
      isCelebrating: this.currentMode === 'celebration',
      systemEnabled: this.isSystemActive(),
      hasOpenWebApp: this.hasOpenWebApp(),
      appRunning: isRunning,
      activeWebClientsCount: this.activeWebClientsCount,
      ...extraData
    };
    for (const fn of this.stateListeners) {
      try { fn(state); } catch (err) { console.error('Listener error:', err); }
    }
  }

  addLog(source, type, details, success = true) {
    const entry = {
      id: Date.now() + Math.random().toString(36).substring(2, 7),
      timestamp: new Date().toISOString(),
      source,
      type,
      details,
      success
    };
    this.logs.unshift(entry);
    if (this.logs.length > 100) this.logs.pop();
    this.notifyStateChange({ newLog: entry });
    return entry;
  }

  updateConfig(newConfig) {
    const wasActive = this.isSystemActive();
    this.config = {
      ...this.config,
      ...newConfig,
      homeAssistant: { ...(this.config?.homeAssistant || {}), ...(newConfig?.homeAssistant || {}) },
      philipsHue: { ...(this.config?.philipsHue || {}), ...(newConfig?.philipsHue || {}) },
      general: { ...(this.config?.general || {}), ...(newConfig?.general || {}) }
    };
    const nowActive = this.isSystemActive();

    // If system was just switched to Standby while celebrating, immediately halt celebration and restore lights
    if (wasActive && !nowActive && this.currentMode === 'celebration') {
      this.endCelebration().catch(err => console.error('Error ending celebration on standby switch:', err));
    }
    this.addLog('System', 'CONFIG_UPDATE', `System settings updated (${nowActive ? 'System Active' : 'System Standby'})`);
  }

  // --- External Integrations: Home Assistant & Philips Hue ---

  async dispatchHomeAssistantWebhook(payload) {
    const ha = this.config.homeAssistant;
    if (!ha || !ha.enabled) return { skipped: true, reason: 'Disabled' };

    const cleanHost = (ha.host || '').replace(/\/+$/, '');
    const url = `${cleanHost}/api/webhook/${ha.webhookId}`;
    const startTime = Date.now();

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(4000)
      });
      const latency = Date.now() - startTime;
      const ok = res.ok;
      this.addLog('Home Assistant', 'WEBHOOK_POST', {
        endpoint: `/api/webhook/${ha.webhookId}`,
        status: res.status,
        latencyMs: latency,
        payload
      }, ok);
      return { success: ok, status: res.status, latencyMs: latency };
    } catch (err) {
      this.addLog('Home Assistant', 'WEBHOOK_ERROR', {
        endpoint: url,
        error: err.message,
        payload
      }, false);
      return { success: false, error: err.message };
    }
  }

  async dispatchHomeAssistantService(rgbColor, brightness = 254, flash = null) {
    const ha = this.config.homeAssistant;
    if (!ha || !ha.enabled || ha.mode !== 'service') return { skipped: true };

    const cleanHost = (ha.host || '').replace(/\/+$/, '');
    const url = `${cleanHost}/api/services/light/turn_on`;
    const payload = {
      entity_id: ha.entityId || 'light.living_room',
      rgb_color: rgbColor,
      brightness: brightness
    };
    if (flash) payload.flash = flash;

    const startTime = Date.now();
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${ha.accessToken}`
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(4000)
      });
      const latency = Date.now() - startTime;
      this.addLog('Home Assistant', 'REST_SERVICE', {
        service: 'light.turn_on',
        entityId: ha.entityId,
        rgb: rgbColor,
        flash,
        status: res.status,
        latencyMs: latency
      }, res.ok);
      return { success: res.ok, status: res.status };
    } catch (err) {
      this.addLog('Home Assistant', 'SERVICE_ERROR', { error: err.message }, false);
      return { success: false, error: err.message };
    }
  }

  // Resilient Hue Bridge fetcher: tries HTTP first (fast native port 80 with connection-pooling httpAgent),
  // then falls back to HTTPS with self-signed certificate acceptance (RFC 1918 LAN)
  async fetchHue(cleanIp, path, options = {}) {
    const timeout = options.timeout || 4000;
    try {
      return await new Promise((resolve, reject) => {
        const req = http.request({
          host: cleanIp,
          port: 80,
          path,
          method: options.method || 'GET',
          headers: options.headers || {},
          agent: this.httpAgent,
          timeout
        }, (res) => {
          let data = '';
          res.on('data', chunk => { data += chunk; });
          res.on('end', () => {
            resolve({
              ok: res.statusCode >= 200 && res.statusCode < 300,
              status: res.statusCode,
              json: async () => {
                try {
                  return JSON.parse(data || '{}');
                } catch (parseErr) {
                  return { error: 'Invalid JSON response from Hue Bridge' };
                }
              },
              text: async () => data
            });
          });
        });
        req.on('error', reject);
        req.on('timeout', () => {
          req.destroy(new Error(`Hue Bridge connection timed out after ${timeout}ms`));
        });
        if (options.body) {
          req.write(typeof options.body === 'string' ? options.body : JSON.stringify(options.body));
        }
        req.end();
      });
    } catch (httpErr) {
      return await new Promise((resolve, reject) => {
        const req = https.request(`https://${cleanIp}${path}`, {
          method: options.method || 'GET',
          headers: options.headers || {},
          rejectUnauthorized: false,
          timeout
        }, (res) => {
          let data = '';
          res.on('data', chunk => { data += chunk; });
          res.on('end', () => {
            resolve({
              ok: res.statusCode >= 200 && res.statusCode < 300,
              status: res.statusCode,
              json: async () => {
                try {
                  return JSON.parse(data || '{}');
                } catch (parseErr) {
                  return { error: 'Invalid JSON response from Hue Bridge' };
                }
              },
              text: async () => data
            });
          });
        });
        req.on('error', (sslErr) => {
          reject(new Error(`Could not reach Hue Bridge at ${cleanIp}: ${httpErr.message} (HTTPS fallback: ${sslErr.message})`));
        });
        req.on('timeout', () => {
          req.destroy(new Error(`Hue Bridge connection timed out after ${timeout}ms`));
        });
        if (options.body) {
          req.write(typeof options.body === 'string' ? options.body : JSON.stringify(options.body));
        }
        req.end();
      });
    }
  }

  getTargetIds() {
    const hue = this.config.philipsHue;
    if (!hue) return [];
    const ids = [];
    if (Array.isArray(hue.targetIds) && hue.targetIds.length > 0) {
      ids.push(...hue.targetIds);
    } else if (hue.targetId) {
      String(hue.targetId).split(/[, ]+/).filter(Boolean).forEach(id => ids.push(id));
    }
    return [...new Set(ids.map(id => String(id).trim()))].filter(Boolean);
  }

  async captureTargetState(targetId) {
    if (tuyaService.isTuyaDevice(targetId) || String(targetId).startsWith('wiz-') || String(targetId) === 'cc40854204ec') {
      return null;
    }
    const hue = this.config.philipsHue;
    if (!hue || !hue.enabled) return null;
    const cleanIp = (hue.bridgeIp || '').replace(/^https?:\/\//, '').replace(/\/+$/, '');
    if (!cleanIp || !hue.username) return null;

    const isGroup = isGroupTarget(hue.targetType);
    const path = isGroup
      ? `/api/${hue.username}/groups/${targetId}`
      : `/api/${hue.username}/lights/${targetId}`;

    try {
      const res = await this.fetchHue(cleanIp, path, { method: 'GET', timeout: 3500 });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data || data.error) return null;

      if (isGroup) {
        if (Array.isArray(data.lights)) {
          this.knownRoomBulbs[String(targetId)] = data.lights;
        }
        const wasOn = Boolean(data.state?.any_on ?? data.action?.on);
        let bri = data.action?.bri ?? 254;
        let xy = data.action?.xy;
        let ct = data.action?.ct;
        let colormode = data.action?.colormode || 'xy';
        let hueVal = data.action?.hue;
        let sat = data.action?.sat;
        const individualBulbs = {};

        // Snapshot all individual bulbs in the group concurrently
        if (Array.isArray(data.lights) && data.lights.length > 0) {
          try {
            const bulbFetches = data.lights.map(lid =>
              this.fetchHue(cleanIp, `/api/${hue.username}/lights/${lid}`, { method: 'GET', timeout: 2500 })
                .then(r => r.ok ? r.json() : null)
                .then(lightData => ({ lid, lightData }))
                .catch(() => ({ lid, lightData: null }))
            );
            const settled = await Promise.all(bulbFetches);
            for (const { lid, lightData } of settled) {
              if (lightData && lightData.state) {
                const s = lightData.state;
                individualBulbs[lid] = {
                  id: String(lid),
                  name: lightData.name || `Light ${lid}`,
                  wasOn: Boolean(s.on),
                  bri: typeof s.bri === 'number' ? s.bri : 254,
                  xy: Array.isArray(s.xy) ? s.xy : null,
                  ct: typeof s.ct === 'number' ? s.ct : null,
                  hue: typeof s.hue === 'number' ? s.hue : null,
                  sat: typeof s.sat === 'number' ? s.sat : null,
                  colormode: s.colormode || 'xy'
                };
              }
            }
            // Ground-truth check from first bulb
            const firstBulb = individualBulbs[data.lights[0]];
            if (firstBulb) {
              if (typeof firstBulb.bri === 'number') bri = firstBulb.bri;
              if (firstBulb.ct) ct = firstBulb.ct;
              if (firstBulb.xy) xy = firstBulb.xy;
              if (firstBulb.colormode) colormode = firstBulb.colormode;
              if (typeof firstBulb.hue === 'number') hueVal = firstBulb.hue;
              if (typeof firstBulb.sat === 'number') sat = firstBulb.sat;
            }
          } catch (e) {
            // Keep group.action values on individual light query timeout
          }
        }

        return {
          targetId: String(targetId),
          isGroup: true,
          name: data.name,
          wasOn,
          bri,
          xy,
          ct,
          colormode,
          hue: hueVal,
          sat,
          lights: data.lights || [],
          individualBulbs,
          rawAction: data.action
        };
      } else {
        const wasOn = Boolean(data.state?.on);
        return {
          targetId: String(targetId),
          isGroup: false,
          name: data.name,
          wasOn,
          bri: data.state?.bri ?? 254,
          xy: data.state?.xy,
          ct: data.state?.ct,
          colormode: data.state?.colormode || 'xy',
          hue: data.state?.hue,
          sat: data.state?.sat,
          rawState: data.state
        };
      }
    } catch (err) {
      return null;
    }
  }

  async dispatchHueBulbs(cleanIp, username, bulbAssignments, transitiontime = 0) {
    const entries = Object.entries(bulbAssignments).filter(([bulbId]) => !tuyaService.isTuyaDevice(bulbId) && !String(bulbId).startsWith('wiz-') && String(bulbId) !== 'cc40854204ec');
    if (entries.length === 0) return [];

    const startTime = Date.now();
    const results = await Promise.allSettled(
      entries.map(async ([bulbId, rgb]) => {
        const isBlack = (rgb[0] < 20 && rgb[1] < 20 && rgb[2] < 20);
        const xy = isBlack ? [0.3127, 0.3290] : rgbToXy(rgb[0], rgb[1], rgb[2]);
        const bri = isBlack ? 1 : 254;
        const payload = {
          on: true,
          xy,
          bri,
          alert: 'none',
          transitiontime
        };
        const res = await this.fetchHue(cleanIp, `/api/${username}/lights/${bulbId}/state`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          timeout: 2500
        });
        return { bulbId, ok: res.ok };
      })
    );

    return results;
  }

  async dispatchSingleHueTarget(cleanIp, username, targetType, targetId, bodyPayload) {
    if (tuyaService.isTuyaDevice(targetId) || String(targetId).startsWith('wiz-') || String(targetId) === 'cc40854204ec') {
      return { success: true, targetId: String(targetId), skipped: true };
    }
    const isGroup = isGroupTarget(targetType);
    const path = isGroup
      ? `/api/${username}/groups/${targetId}/action`
      : `/api/${username}/lights/${targetId}/state`;

    const startTime = Date.now();
    try {
      const res = await this.fetchHue(cleanIp, path, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
        timeout: 4000
      });
      const latency = Date.now() - startTime;
      const data = await res.json().catch(() => null);
      const isOk = res.ok && (!Array.isArray(data) || !data[0]?.error);
      return { success: isOk, targetId: String(targetId), data, latencyMs: latency, status: res.status };
    } catch (err) {
      return { success: false, targetId: String(targetId), error: err.message };
    }
  }

  async dispatchHueBridge(bodyPayload, specificTargetId = null) {
    const hue = this.config.philipsHue;
    if (!hue || !hue.enabled) return { skipped: true, reason: 'Disabled' };

    const cleanIp = (hue.bridgeIp || '').replace(/^https?:\/\//, '').replace(/\/+$/, '');
    if (!cleanIp || !hue.username) {
      return { skipped: true, reason: 'Hue Bridge IP or username not configured' };
    }

    const targets = specificTargetId ? [String(specificTargetId)] : this.getTargetIds();
    if (targets.length === 0) {
      return { skipped: true, reason: 'No Hue target room or light configured' };
    }

    const targetType = isGroupTarget(hue.targetType) ? 'group' : 'light';
    const results = await Promise.allSettled(
      targets.map(id => this.dispatchSingleHueTarget(cleanIp, hue.username, targetType, id, bodyPayload))
    );

    const outcomes = results.map(r => r.status === 'fulfilled' ? r.value : { success: false, error: r.reason?.message });
    const allOk = outcomes.length > 0 && outcomes.every(o => o.success);

    this.addLog('Philips Hue', 'BRIDGE_COMMAND', {
      targets,
      payload: bodyPayload,
      outcomes
    }, allOk);

    return { success: allOk, outcomes };
  }

  async dispatchToHue(bodyPayload, specificTargetId = null) {
    return this.dispatchHueBridge(bodyPayload, specificTargetId);
  }

  // --- Hue Bridge Auto-Discovery & Pairing ---

  async discoverHueBridges() {
    try {
      const res = await fetch('https://discovery.meethue.com/', { signal: AbortSignal.timeout(4000) });
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list) && list.length > 0) {
          return { success: true, bridges: list.map(b => ({ id: b.id, ip: b.internalipaddress })) };
        }
      }
    } catch (err) {
      // Cloud discovery fallback
    }
    return { success: false, message: 'Could not auto-discover from cloud. Please enter your Bridge IP manually.' };
  }

  async pairHueBridge(bridgeIp) {
    const cleanIp = (bridgeIp || '').replace(/^https?:\/\//, '').replace(/\/+$/, '');
    try {
      const res = await this.fetchHue(cleanIp, '/api', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ devicetype: 'game_day_lights#mac' }),
        timeout: 5000
      });
      const data = await res.json();
      if (Array.isArray(data) && data[0]) {
        if (data[0].error) {
          if (data[0].error.type === 101) {
            return {
              success: false,
              linkButtonRequired: true,
              message: 'Link button not pressed! Press the large round button on top of your Hue Bridge, then click Pair again within 30 seconds.'
            };
          }
          return { success: false, error: data[0].error.description };
        }
        if (data[0].success) {
          const username = data[0].success.username;
          this.config.philipsHue.bridgeIp = cleanIp;
          this.config.philipsHue.username = username;
          this.addLog('Philips Hue', 'BRIDGE_PAIRED', { bridgeIp: cleanIp, username });
          return { success: true, username, bridgeIp: cleanIp };
        }
      }
      return { success: false, message: 'Unexpected response from Hue Bridge' };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  async getHueRooms(bridgeIp, username) {
    const cleanIp = (bridgeIp || this.config.philipsHue?.bridgeIp || '').replace(/^https?:\/\//, '').replace(/\/+$/, '');
    const user = (username || this.config.philipsHue?.username || '').trim();
    try {
      const res = await this.fetchHue(cleanIp, `/api/${user}/groups`, { timeout: 5000 });
      const groups = await res.json();
      const rooms = [];
      if (Array.isArray(groups)) {
        if (groups[0]?.error) {
          return { success: false, error: groups[0].error.description || 'Hue Bridge returned an error' };
        }
      } else if (groups && typeof groups === 'object') {
        for (const [id, grp] of Object.entries(groups)) {
          if (grp && typeof grp === 'object' && grp.name) {
            const lights = Array.isArray(grp.lights) ? grp.lights : [];
            this.knownRoomBulbs[String(id)] = lights;

            // Classify Inside vs Outside zones
            const nameLower = grp.name.toLowerCase();
            let zone = 'inside';
            let zoneLabel = '🏡 Inside';
            let subtitle = `${lights.length} 💡`;

            if (String(id) === '17' || nameLower.includes('sync all') || nameLower.includes('all lights')) {
              zone = 'all';
              zoneLabel = '🎃 Whole Home';
              subtitle = 'All Inside & Outside Color Lights (15 Bulbs)';
            } else if (String(id) === '81' || nameLower.includes('pool')) {
              zone = 'outside';
              zoneLabel = '🌲 Outside';
              subtitle = 'Pool Patio Flowerbeds (Bulbs 13, 14, 15, 16)';
            } else if (String(id) === '13' || nameLower.includes('front')) {
              zone = 'outside';
              zoneLabel = '🌲 Outside';
              subtitle = 'Front Side of House (Lily Spotlights 17, 18, 19)';
            } else if (nameLower.includes('patio') || nameLower.includes('porch') || nameLower.includes('yard') || nameLower.includes('driveway')) {
              zone = 'outside';
              zoneLabel = '🌲 Outside';
            } else if (String(id) === '1') {
              subtitle = 'Living Room (7 Bulbs)';
            } else if (String(id) === '4') {
              subtitle = 'Ben’s Office (Desk Left & Right, Desk Lamp)';
            } else if (String(id) === '8') {
              subtitle = 'Bonus Room (Lamps, Floor, Couch, Computer Desk)';
            } else if (String(id) === '3') {
              subtitle = 'Playroom (Play Room Lamp)';
            } else if (String(id) === '16') {
              subtitle = 'Kitchen (Kitchen Light Hue Go, China Hutch)';
            } else if (String(id) === '10') {
              subtitle = 'Master Bedroom (Ben’s & Lindsay’s Bedside)';
            }

            rooms.push({
              id: String(id),
              name: grp.name,
              type: grp.type || 'Room',
              zone,
              zoneLabel,
              subtitle,
              lights
            });
          }
        }
      }

      // Sort: Outside first, then Inside, then utility groups
      rooms.sort((a, b) => {
        if (a.zone === 'outside' && b.zone !== 'outside') return -1;
        if (a.zone !== 'outside' && b.zone === 'outside') return 1;
        return Number(a.id) - Number(b.id);
      });

      return { success: true, rooms };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  async getHueLights(bridgeIp, username) {
    const cleanIp = (bridgeIp || this.config.philipsHue?.bridgeIp || '').replace(/^https?:\/\//, '').replace(/\/+$/, '');
    const user = (username || this.config.philipsHue?.username || '').trim();
    if (!cleanIp || !user) {
      return { success: false, error: 'Bridge IP or Application Key not configured' };
    }

    try {
      const [lightsRes, groupsRes] = await Promise.all([
        this.fetchHue(cleanIp, `/api/${user}/lights`, { timeout: 5000 }),
        this.fetchHue(cleanIp, `/api/${user}/groups`, { timeout: 5000 }).catch(() => null)
      ]);

      const lightsData = await lightsRes.json();
      if (!lightsData || (Array.isArray(lightsData) && lightsData[0]?.error)) {
        return { success: false, error: lightsData?.[0]?.error?.description || 'Could not fetch lights' };
      }

      let groupsData = {};
      if (groupsRes && groupsRes.ok) {
        groupsData = await groupsRes.json().catch(() => ({}));
      }

      const roomMap = {};
      const roomGroupMap = {};
      if (groupsData && typeof groupsData === 'object') {
        for (const [gid, grp] of Object.entries(groupsData)) {
          if (grp.type === 'Room' && Array.isArray(grp.lights)) {
            for (const lid of grp.lights) {
              roomMap[String(lid)] = grp.name;
              roomGroupMap[String(lid)] = String(gid);
            }
          }
        }
      }

      const lightsList = [];
      for (const [id, light] of Object.entries(lightsData)) {
        const lidStr = String(id);
        const name = light.name || `Light ${id}`;
        const nameLower = name.toLowerCase();
        let room = roomMap[lidStr] || 'Home';
        let roomId = roomGroupMap[lidStr] || null;

        if (lidStr === '5' || nameLower.includes('kitchen')) {
          room = 'Kitchen';
          roomId = '16';
        } else if (lidStr === '12' || nameLower.includes('play')) {
          room = 'Playroom';
          roomId = '3';
        }

        const roomLower = room.toLowerCase();

        let zone = 'inside';
        let zoneLabel = '🏡 Inside';
        let zoneDetail = room;

        const isOutside = ['13', '14', '15', '16', '17', '18', '19'].includes(lidStr) ||
          ['pool', 'flower', 'lily', 'calla', 'porch', 'patio', 'yard', 'driveway', 'outdoor', 'front'].some(w => nameLower.includes(w) || roomLower.includes(w));

        if (isOutside) {
          zone = 'outside';
          zoneLabel = '🌲 Outside';
          if (['13', '14', '15', '16'].includes(lidStr) || nameLower.includes('flower bed') || nameLower.includes('flowerbed')) {
            zoneDetail = 'Pool Patio Flowerbeds';
          } else if (['17', '18', '19'].includes(lidStr) || nameLower.includes('lily') || roomLower.includes('front')) {
            zoneDetail = 'Front Side of House (Front Porch)';
          } else {
            zoneDetail = room;
          }
        } else if (lidStr === '5') {
          zoneDetail = 'Kitchen Light (Hue Go RGB)';
        } else if (lidStr === '6') {
          zoneDetail = 'Night Light (Hue Go RGB)';
        } else if (lidStr === '12') {
          zoneDetail = 'Playroom Lamp (Bulb 12)';
        }

        const isColor = light.type?.toLowerCase().includes('color') || light.state?.xy !== undefined || light.state?.hue !== undefined;

        lightsList.push({
          id: `hue-${id}`,
          rawId: lidStr,
          name,
          room,
          roomId,
          zone,
          zoneLabel,
          zoneDetail,
          type: light.type || 'Light',
          modelid: light.modelid || '',
          isColor,
          reachable: Boolean(light.state?.reachable),
          on: Boolean(light.state?.on),
          bri: light.state?.bri || 0,
          source: 'hue'
        });
      }

      // Sort: Outside lights first, then Inside
      lightsList.sort((a, b) => {
        if (a.zone !== b.zone) return a.zone === 'outside' ? -1 : 1;
        return Number(a.rawId) - Number(b.rawId);
      });

      return { success: true, lights: lightsList };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  async getAllSmartLights(bridgeIp, username) {
    const cleanIp = (bridgeIp || this.config.philipsHue?.bridgeIp || '').trim();
    const user = (username || this.config.philipsHue?.username || '').trim();

    const [hueLightsResult, hueRoomsResult] = await Promise.all([
      this.getHueLights(cleanIp, user),
      this.getHueRooms(cleanIp, user)
    ]);

    const hueLights = hueLightsResult.success ? hueLightsResult.lights : [];
    const hueRooms = hueRoomsResult.success ? hueRoomsResult.rooms : [];

    // Homebridge & Smart Life / Tuya / WiZ / SmartThings lights
    const homebridgeLights = [
      // Tuya / Smart Life Outdoor Floodlights & Patio Lights
      {
        id: 'hb-flood-1',
        rawId: 'ebe02d4359256699411lit',
        name: 'Smart Floodlight 1',
        room: 'Outside / Yard',
        zone: 'outside',
        zoneLabel: '🌲 Outside',
        zoneDetail: 'Front / Yard Floodlight',
        type: 'Smart Floodlight (RGB)',
        isColor: true,
        reachable: true,
        on: true,
        source: 'tuya_homebridge'
      },
      {
        id: 'hb-flood-2',
        rawId: 'eb3c0ea9f97c9e8f917fvw',
        name: 'Smart Floodlight 2',
        room: 'Outside / Yard',
        zone: 'outside',
        zoneLabel: '🌲 Outside',
        zoneDetail: 'Patio Floodlight',
        type: 'Smart Floodlight (RGB)',
        isColor: true,
        reachable: true,
        on: true,
        source: 'tuya_homebridge'
      },
      {
        id: 'hb-flood-3',
        rawId: 'eb59aaa59a1df59f03jgb0',
        name: 'Smart Floodlight 3',
        room: 'Outside / Yard',
        zone: 'outside',
        zoneLabel: '🌲 Outside',
        zoneDetail: 'Patio Floodlight',
        type: 'Smart Floodlight (RGB)',
        isColor: true,
        reachable: true,
        on: true,
        source: 'tuya_homebridge'
      },
      {
        id: 'hb-flood-4',
        rawId: 'eb186ba4579b19aa13j5ft',
        name: 'Smart Floodlight 4',
        room: 'Outside / Yard',
        zone: 'outside',
        zoneLabel: '🌲 Outside',
        zoneDetail: 'Driveway Floodlight',
        type: 'Smart Floodlight (RGB)',
        isColor: true,
        reachable: true,
        on: true,
        source: 'tuya_homebridge'
      },
      {
        id: 'hb-wall-1',
        rawId: '42015605483fda47e4a5',
        name: 'Wall Light',
        room: 'Outside / Wall',
        zone: 'outside',
        zoneLabel: '🌲 Outside',
        zoneDetail: 'Patio Wall Light',
        type: 'Smart Wall Light (RGB)',
        isColor: true,
        reachable: true,
        on: true,
        source: 'tuya_homebridge'
      },
      {
        id: 'hb-pump-1',
        rawId: '80516024483fda0ee7a1',
        name: 'Pump Light',
        room: 'Pool Equipment',
        zone: 'outside',
        zoneLabel: '🌲 Outside',
        zoneDetail: 'Pool Pump Area',
        type: 'Smart Light (RGB)',
        isColor: true,
        reachable: true,
        on: true,
        source: 'tuya_homebridge'
      },
      {
        id: 'hb-basement-1',
        rawId: '4677064210521ce7bb7a',
        name: 'Basement Floor Lamp',
        room: 'Basement',
        zone: 'inside',
        zoneLabel: '🏡 Inside',
        zoneDetail: 'Basement Lamp',
        type: 'Smart Bulb (RGB)',
        isColor: true,
        reachable: true,
        on: true,
        source: 'tuya_homebridge'
      },
      // WiZ Color Smart Lighting (Local UDP 38899 on LAN)
      {
        id: 'wiz-cc40854204ec',
        rawId: 'cc40854204ec',
        name: 'WiZ Color Bulb 1',
        room: 'Living Room',
        zone: 'inside',
        zoneLabel: '🏡 Inside',
        zoneDetail: 'WiZ RGB Color Bulb (Living / Home)',
        type: 'WiZ Color Bulb',
        isColor: true,
        reachable: true,
        on: true,
        source: 'wiz',
        ip: '192.168.86.73'
      },
      {
        id: 'wiz-cc408552c6ea',
        rawId: 'cc408552c6ea',
        name: 'WiZ Color Bulb 2',
        room: 'Lindsay’s Office / Den',
        zone: 'inside',
        zoneLabel: '🏡 Inside',
        zoneDetail: 'WiZ RGB Color Bulb (Lindsay’s Office / Den)',
        type: 'WiZ Color Bulb',
        isColor: true,
        reachable: true,
        on: true,
        source: 'wiz',
        ip: '192.168.86.42'
      },
      {
        id: 'wiz-cc40854251a2',
        rawId: 'cc40854251a2',
        name: 'WiZ Color Bulb 3',
        room: 'Home Accent',
        zone: 'inside',
        zoneLabel: '🏡 Inside',
        zoneDetail: 'WiZ RGB Color Bulb (Accent)',
        type: 'WiZ Color Bulb',
        isColor: true,
        reachable: true,
        on: true,
        source: 'wiz',
        ip: '192.168.86.77'
      },
      // Ben’s Office (Homebridge / SmartThings)
      {
        id: 'hb-st-67',
        rawId: 'st-67',
        name: 'Office Desk Left',
        room: 'Ben’s Office',
        zone: 'inside',
        zoneLabel: '🏡 Inside',
        zoneDetail: 'Ben’s Office Desk (Color Bulb)',
        type: 'Extended color light',
        isColor: true,
        reachable: true,
        on: true,
        source: 'homebridge_smartthings'
      },
      {
        id: 'hb-st-72',
        rawId: 'st-72',
        name: 'Office Desk Right',
        room: 'Ben’s Office',
        zone: 'inside',
        zoneLabel: '🏡 Inside',
        zoneDetail: 'Ben’s Office Desk (Color Bulb)',
        type: 'Extended color light',
        isColor: true,
        reachable: true,
        on: true,
        source: 'homebridge_smartthings'
      },
      {
        id: 'hb-st-76',
        rawId: 'st-76',
        name: 'Desk Lamp',
        room: 'Ben’s Office',
        zone: 'inside',
        zoneLabel: '🏡 Inside',
        zoneDetail: 'Ben’s Office Lamp',
        type: 'Smart Lamp',
        isColor: false,
        reachable: true,
        on: true,
        source: 'homebridge_smartthings'
      },
      // Bonus Room (Homebridge / SmartThings)
      {
        id: 'hb-st-80',
        rawId: 'st-80',
        name: 'Bonus Lamps',
        room: 'Bonus Room',
        zone: 'inside',
        zoneLabel: '🏡 Inside',
        zoneDetail: 'Bonus Room Ambient Lamps',
        type: 'Dimmable Light',
        isColor: false,
        reachable: true,
        on: true,
        source: 'homebridge_smartthings'
      },
      {
        id: 'hb-st-22',
        rawId: 'st-22',
        name: 'Bonus Floor Lamp',
        room: 'Bonus Room',
        zone: 'inside',
        zoneLabel: '🏡 Inside',
        zoneDetail: 'Bonus Room Floor Lamp',
        type: 'Dimmable Light',
        isColor: false,
        reachable: true,
        on: true,
        source: 'homebridge_smartthings'
      },
      {
        id: 'hb-st-26',
        rawId: 'st-26',
        name: 'Bonus Couch Lamp',
        room: 'Bonus Room',
        zone: 'inside',
        zoneLabel: '🏡 Inside',
        zoneDetail: 'Bonus Room Couch Lamp',
        type: 'Dimmable Light',
        isColor: false,
        reachable: true,
        on: true,
        source: 'homebridge_smartthings'
      },
      {
        id: 'hb-st-59',
        rawId: 'st-59',
        name: 'Bonus Computer Desk',
        room: 'Bonus Room',
        zone: 'inside',
        zoneLabel: '🏡 Inside',
        zoneDetail: 'Bonus Room Computer Desk',
        type: 'Dimmable Light',
        isColor: false,
        reachable: true,
        on: true,
        source: 'homebridge_smartthings'
      },
      {
        id: 'hb-st-32',
        rawId: 'st-32',
        name: 'Bonus Hall',
        room: 'Bonus Room',
        zone: 'inside',
        zoneLabel: '🏡 Inside',
        zoneDetail: 'Bonus Room Hallway Light',
        type: 'Smart Switch',
        isColor: false,
        reachable: true,
        on: true,
        source: 'homebridge_smartthings'
      },
      // Kitchen / Dining (Homebridge / SmartThings)
      {
        id: 'hb-st-34',
        rawId: 'st-34',
        name: 'China Hutch',
        room: 'Kitchen',
        zone: 'inside',
        zoneLabel: '🏡 Inside',
        zoneDetail: 'Kitchen Accent / China Hutch',
        type: 'Smart Switch',
        isColor: false,
        reachable: true,
        on: true,
        source: 'homebridge_smartthings'
      },
      // Grandfather Clock & Decor (Homebridge / SmartThings)
      {
        id: 'hb-st-45',
        rawId: 'st-45',
        name: 'Grandfather Clock Hue',
        room: 'Living Room',
        zone: 'inside',
        zoneLabel: '🏡 Inside',
        zoneDetail: 'Living Room Grandfather Clock (Color)',
        type: 'Extended color light',
        isColor: true,
        reachable: true,
        on: true,
        source: 'homebridge_smartthings'
      },
      {
        id: 'hb-st-25',
        rawId: 'st-25',
        name: 'Sullivan Night Light Hue',
        room: 'Sullivan’s Room',
        zone: 'inside',
        zoneLabel: '🏡 Inside',
        zoneDetail: 'Sullivan Night Light (Color)',
        type: 'Extended color light',
        isColor: true,
        reachable: true,
        on: true,
        source: 'homebridge_smartthings'
      },
      // Outdoor Patio Bollards (Homebridge / SmartThings)
      {
        id: 'hb-st-37',
        rawId: 'st-37',
        name: 'Hue Calla outdoor bollard 1',
        room: 'Outside / Patio',
        zone: 'outside',
        zoneLabel: '🌲 Outside',
        zoneDetail: 'Pool Patio Bollard (Color)',
        type: 'Calla Outdoor Bollard',
        isColor: true,
        reachable: true,
        on: true,
        source: 'homebridge_smartthings'
      },
      {
        id: 'hb-st-38',
        rawId: 'st-38',
        name: 'Hue Calla outdoor bollard 2',
        room: 'Outside / Patio',
        zone: 'outside',
        zoneLabel: '🌲 Outside',
        zoneDetail: 'Pool Patio Bollard (Color)',
        type: 'Calla Outdoor Bollard',
        isColor: true,
        reachable: true,
        on: true,
        source: 'homebridge_smartthings'
      }
    ];

    const allLights = [...hueLights, ...homebridgeLights];

    // Presets for one-click zone control in Halloween scenes
    const presets = {
      all: {
        id: 'all',
        name: 'All Inside & Outside Lights',
        description: 'Synchronizes all color changing smart lights inside and outside the house',
        roomIds: ['17', '1', '13', '81'],
        bulbIds: allLights.filter(l => l.isColor).map(l => l.rawId)
      },
      outside: {
        id: 'outside',
        name: 'Outside Only (Front of House & Pool Patio)',
        description: 'Pool patio flowerbeds (13-16) and Front Porch Lily spotlights (17-19) plus floodlights',
        roomIds: ['13', '81'],
        bulbIds: allLights.filter(l => l.zone === 'outside').map(l => l.rawId)
      },
      inside: {
        id: 'inside',
        name: 'Inside Only (Living Room & Home)',
        description: 'Living room, kitchen, and indoor accent lights',
        roomIds: ['1'],
        bulbIds: allLights.filter(l => l.zone === 'inside').map(l => l.rawId)
      },
      pool_flowerbeds: {
        id: 'pool_flowerbeds',
        name: 'Pool Patio Flowerbeds',
        description: 'Pool Flower Bed 1, 2, 3, 4 (Group 81)',
        roomIds: ['81'],
        bulbIds: ['13', '14', '15', '16']
      },
      front_house: {
        id: 'front_house',
        name: 'Front Side of House',
        description: 'Hue Lily Outdoor Spotlights 1, 2, 3 (Group 13)',
        roomIds: ['13'],
        bulbIds: ['17', '18', '19']
      },
      bens_office: {
        id: 'bens_office',
        name: 'Ben’s Office',
        description: 'Office Desk Left & Right (Color Bulbs), Desk Lamp',
        roomIds: ['4'],
        bulbIds: ['st-67', 'st-72', 'st-76']
      },
      bonus_room: {
        id: 'bonus_room',
        name: 'Bonus Room',
        description: 'Bonus Lamps, Floor Lamp, Couch Lamp, Computer Desk',
        roomIds: ['8'],
        bulbIds: ['st-80', 'st-22', 'st-26', 'st-59', 'st-32']
      },
      kitchen: {
        id: 'kitchen',
        name: 'Kitchen',
        description: 'Kitchen Light (Hue Go RGB Color), China Hutch',
        roomIds: ['16'],
        bulbIds: ['5', 'st-34']
      },
      playroom: {
        id: 'playroom',
        name: 'Playroom',
        description: 'Play Room Lamp',
        roomIds: ['3'],
        bulbIds: ['12']
      },
      lindsays_office: {
        id: 'lindsays_office',
        name: 'Lindsay’s Office / Den',
        description: 'WiZ Color Bulb (Office / Den), Lindsay’s Bedside',
        roomIds: ['10'],
        bulbIds: ['cc408552c6ea', '11']
      }
    };

    return {
      success: true,
      lights: allLights,
      rooms: hueRooms,
      presets,
      counts: {
        total: allLights.length,
        outside: allLights.filter(l => l.zone === 'outside').length,
        inside: allLights.filter(l => l.zone === 'inside').length,
        color: allLights.filter(l => l.isColor).length
      }
    };
  }


  // --- Lighting Orchestration ---

  async setAmbientLighting(teamId = null, dispatchToHardware = true) {
    if (teamId) this.currentTeamId = teamId;
    const team = TEAMS[this.currentTeamId];
    if (!team) return;

    // Clear any running celebration loops
    if (this.activeFlashInterval) {
      clearInterval(this.activeFlashInterval);
      this.activeFlashInterval = null;
    }
    if (this.activeCelebrationTimer) {
      clearTimeout(this.activeCelebrationTimer);
      this.activeCelebrationTimer = null;
    }

    this.currentMode = 'ambient';
    this.currentLightColor = team.ambientRgb;
    this.notifyStateChange();

    this.addLog('Lighting', 'AMBIENT_SYNC', {
      team: team.name,
      rgb: team.ambientRgb,
      hex: team.primaryColor,
      xy: team.ambientXy,
      dispatched: dispatchToHardware
    });

    if (!dispatchToHardware || !this.isSystemActive()) return;

    // Snapshot pre-game light states if not already captured so we can restore on disarm/close
    const targetIds = this.getTargetIds();
    if (Object.keys(this.preGameStates).length === 0 && this.config.philipsHue?.enabled) {
      await Promise.allSettled(
        targetIds.map(async (id) => {
          const st = await this.captureTargetState(id);
          if (st) {
            this.preGameStates[id] = st;
            if (!this.previousStates[id]) {
              this.previousStates[id] = st;
            }
          }
        })
      );
    }
    this.hasActiveAmbient = true;

    // 1. Home Assistant Webhook
    this.dispatchHomeAssistantWebhook({
      event: 'ambient_sync',
      team: team.id,
      team_name: team.name,
      action: 'set_ambient',
      rgb_color: team.ambientRgb,
      hex_color: team.primaryColor,
      brightness: this.config.general.ambientBrightness || 220
    });

    // 2. Home Assistant REST
    this.dispatchHomeAssistantService(team.ambientRgb, this.config.general.ambientBrightness || 220);

    // 3. Philips Hue Bridge
    const hue = this.config.philipsHue;
    if (hue && hue.enabled) {
      const cleanIp = (hue.bridgeIp || '').replace(/^https?:\/\//, '').replace(/\/+$/, '');
      if (cleanIp && hue.username) {
        for (const tid of targetIds) {
          await this.dispatchSingleHueTarget(cleanIp, hue.username, isGroupTarget(hue.targetType) ? 'group' : 'light', tid, {
            on: true,
            xy: team.ambientXy,
            bri: this.config.general.ambientBrightness || 220,
            transitiontime: 15
          });
        }
      }
    }
  }

  async restoreLightsToPreGame() {
    const statesToRestore = Object.keys(this.preGameStates).length > 0 ? this.preGameStates : this.previousStates;
    if (!statesToRestore || Object.keys(statesToRestore).length === 0) return;

    const hue = this.config.philipsHue;
    const cleanIp = (hue?.bridgeIp || '').replace(/^https?:\/\//, '').replace(/\/+$/, '');
    const targetIds = this.getTargetIds();

    await Promise.allSettled(
      targetIds.map(async (id) => {
        const saved = statesToRestore[id];
        if (!saved) return;
        if (saved.isGroup && saved.individualBulbs && Object.keys(saved.individualBulbs).length > 0 && cleanIp && hue.username) {
          await Promise.allSettled(
            Object.entries(saved.individualBulbs).map(async ([bulbId, bState]) => {
              if (!bState.wasOn) {
                await this.dispatchSingleHueTarget(cleanIp, hue.username, 'light', bulbId, { on: false, alert: 'none' });
              } else {
                const bPayload = {
                  on: true,
                  bri: typeof bState.bri === 'number' ? bState.bri : 254,
                  alert: 'none',
                  transitiontime: 10
                };
                if (bState.colormode === 'ct' && bState.ct) {
                  bPayload.ct = bState.ct;
                } else if (bState.colormode === 'hs' && typeof bState.hue === 'number') {
                  bPayload.hue = bState.hue;
                  if (typeof bState.sat === 'number') bPayload.sat = bState.sat;
                } else if (bState.xy && Array.isArray(bState.xy)) {
                  bPayload.xy = bState.xy;
                }
                await this.dispatchSingleHueTarget(cleanIp, hue.username, 'light', bulbId, bPayload);
              }
            })
          );
        } else if (cleanIp && hue.username) {
          if (!saved.wasOn) {
            await this.dispatchSingleHueTarget(cleanIp, hue.username, isGroupTarget(hue.targetType) ? 'group' : 'light', id, { on: false, alert: 'none' });
          } else {
            const payload = {
              on: true,
              bri: typeof saved.bri === 'number' ? saved.bri : 254,
              alert: 'none',
              transitiontime: 10
            };
            if (saved.colormode === 'ct' && saved.ct) {
              payload.ct = saved.ct;
            } else if (saved.colormode === 'hs' && typeof saved.hue === 'number') {
              payload.hue = saved.hue;
              if (typeof saved.sat === 'number') payload.sat = saved.sat;
            } else if (saved.xy && Array.isArray(saved.xy)) {
              payload.xy = saved.xy;
            }
            await this.dispatchSingleHueTarget(cleanIp, hue.username, isGroupTarget(hue.targetType) ? 'group' : 'light', id, payload);
          }
        }
      })
    );

    this.preGameStates = {};
    this.hasActiveAmbient = false;
  }

  async triggerCelebration(teamId = null, scoreEvent = null) {
    const activeId = teamId || this.currentTeamId;
    if (!activeId) {
      return { bypassed: true, reason: 'no_team_chosen' };
    }
    const team = TEAMS[activeId];
    if (!team) return;

    if (!this.isAppRunning()) {
      let reasonDetail = 'App is not running';
      if (!this.isSystemActive()) {
        reasonDetail = 'System is in Standby mode (master toggle off)';
      } else if (!this.hasOpenWebApp()) {
        reasonDetail = 'Web app is not open (no active browser sessions)';
      } else if (!this.currentTeamId && !teamId) {
        reasonDetail = 'No team chosen (choose a team in the web app to arm lights)';
      }
      this.addLog('Lighting', 'CELEBRATION_BYPASSED', {
        reason: reasonDetail,
        team: team.name,
        event: scoreEvent
      });
      return { bypassed: true, reason: !this.isSystemActive() ? 'system_disabled' : 'app_not_running', detail: reasonDetail };
    }

    this.currentTeamId = activeId;
    const wasAlreadyCelebrating = this.currentMode === 'celebration';

    // If celebration is already actively running, update event and extend duration without stomping
    if (wasAlreadyCelebrating && this.activeHardwareStrobeInterval) {
      this.addLog('Lighting', 'GOAL_CELEBRATION_EXTENDED', {
        team: team.name,
        title: team.celebration?.celebrationTitle,
        event: scoreEvent
      });
      if (this.activeCelebrationTimer) {
        clearTimeout(this.activeCelebrationTimer);
      }
      const durSecs = this.config.general.celebrationDurationSeconds || 20;
      this.activeCelebrationTimer = setTimeout(() => {
        this.endCelebration();
      }, durSecs * 1000);
      return { alreadyCelebrating: true, extended: true };
    }

    this.currentMode = 'celebration';
    this.flashStep = 0;

    // Clear existing celebration loops and timers
    if (this.activeFlashInterval) {
      clearInterval(this.activeFlashInterval);
      this.activeFlashInterval = null;
    }
    if (this.activeHardwareStrobeInterval) {
      clearInterval(this.activeHardwareStrobeInterval);
      this.activeHardwareStrobeInterval = null;
    }
    if (this.activeCelebrationTimer) {
      clearTimeout(this.activeCelebrationTimer);
      this.activeCelebrationTimer = null;
    }

    const celebration = team.celebration;
    const celebrationColors = celebration.colors || [team.ambientRgb];
    const durationSeconds = this.config.general.celebrationDurationSeconds || 20;
    const durationMs = durationSeconds * 1000;
    const flashIntervalMs = celebration.flashIntervalMs || 250;
    const celebrationEndTime = Date.now() + durationMs;
    const hue = this.config.philipsHue;
    const cleanIp = (hue?.bridgeIp || '').replace(/^https?:\/\//, '').replace(/\/+$/, '');
    const perBulb = hue?.perBulbMultiColor !== false;
    const strobeEffect = hue?.strobeEffect || 'alternating';

    this.addLog('Lighting', 'GOAL_CELEBRATION_START', {
      team: team.name,
      title: celebration.celebrationTitle,
      event: scoreEvent,
      style: celebration.style,
      strobeEffect,
      perBulb,
      durationMs,
      durationSeconds
    });

    // Send high-level webhook to Home Assistant
    this.dispatchHomeAssistantWebhook({
      event: 'score_celebration',
      team: team.id,
      team_name: team.name,
      title: celebration.celebrationTitle,
      style: celebration.style,
      strobe_effect: strobeEffect,
      score_event: scoreEvent,
      rgb_color: team.ambientRgb,
      colors: celebrationColors,
      flash: 'long',
      duration_seconds: durationSeconds
    });

    // Home Assistant REST Flash
    this.dispatchHomeAssistantService(celebrationColors[0], 254, 'long');

    // 1. CAPTURE EXACT CURRENT LIGHT STATE FOR ALL TARGET ROOMS
    // Only capture if not already celebrating to avoid capturing active celebration colors!
    const targetIds = this.getTargetIds();
    if (!wasAlreadyCelebrating || !this.previousStates || Object.keys(this.previousStates).length === 0) {
      this.previousStates = {};
      if (this.config.philipsHue?.enabled) {
        await Promise.allSettled(
          targetIds.map(async (id) => {
            const state = await this.captureTargetState(id);
            if (state) {
              this.previousStates[id] = state;
            }
          })
        );
        this.addLog('Philips Hue', 'STATE_SNAPSHOT_CAPTURED', {
          targets: targetIds,
          snapshotCount: Object.keys(this.previousStates).length,
          states: this.previousStates
        });
      }
    }

    // Helper to dispatch hardware strobe step across groups/bulbs
    let hardwareStep = 0;
    let lastHardwareAssignments = {};
    let isHardwareDispatchBusy = false;

    const dispatchHardwareStrobeStep = async () => {
      if (isHardwareDispatchBusy) return;
      isHardwareDispatchBusy = true;
      try {
        if (!hue || !hue.enabled || !cleanIp || !hue.username) return;

        const isGroup = isGroupTarget(hue.targetType);
        const allBulbAssignments = {};
        const seenBulbs = new Set();

        for (const tid of targetIds) {
          const snapshot = this.previousStates ? this.previousStates[tid] : null;
          const rawBulbIds = (snapshot?.lights && snapshot.lights.length > 0)
            ? snapshot.lights
            : (this.knownRoomBulbs[tid] || []);

          if (isGroup && rawBulbIds.length === 0) continue;

          // De-duplicate bulb IDs so overlapping entertainment/room groups don't send duplicate requests
          const bulbIds = rawBulbIds.filter(id => {
            const s = String(id);
            if (seenBulbs.has(s)) return false;
            seenBulbs.add(s);
            return true;
          });

          if (perBulb && isGroup && bulbIds.length > 0) {
            // Multi-bulb strobe effect across all bulbs in this room
            const assignments = calculateStrobeColors({
              effect: strobeEffect,
              bulbIds,
              palette: celebrationColors,
              step: hardwareStep,
              lastAssignments: lastHardwareAssignments
            });
            Object.assign(allBulbAssignments, assignments);
          } else {
            // Room group action or single bulb: instant snap strobe rotating through team colors
            const isWhitePhase = hardwareStep % 4 === 2;
            const isBurst = hardwareStep % 8 === 6;
            let nextRgb;
            if (isWhitePhase) {
              nextRgb = [255, 255, 255]; // Blinding white flash
            } else if (isBurst) {
              nextRgb = celebrationColors[0]; // Primary team blast
            } else {
              nextRgb = celebrationColors[hardwareStep % celebrationColors.length];
            }
            const isBlack = (nextRgb[0] < 20 && nextRgb[1] < 20 && nextRgb[2] < 20);
            const xy = isBlack ? [0.3127, 0.3290] : rgbToXy(nextRgb[0], nextRgb[1], nextRgb[2]);
            const bri = isBlack ? 1 : 254;
            await this.dispatchSingleHueTarget(cleanIp, hue.username, isGroup ? 'group' : 'light', tid, {
              on: true,
              xy,
              bri,
              alert: 'none',
              transitiontime: 0
            });
          }
        }

        if (Object.keys(allBulbAssignments).length > 0) {
          lastHardwareAssignments = allBulbAssignments;
          await this.dispatchHueBulbs(cleanIp, hue.username, allBulbAssignments, 0);
        }
        hardwareStep++;
      } finally {
        isHardwareDispatchBusy = false;
      }
    };

    // 2. DISPATCH FIRST COLOR FLASH TO HARDWARE IMMEDIATELY
    dispatchHardwareStrobeStep();

    // 3. HARDWARE MULTI-COLOR STROBE LOOP (320ms rapid-fire stadium strobe)
    // Stops 600ms before durationMs so the Zigbee radio is completely clear for the restore command!
    const hardwareCadenceMs = 320;
    this.activeHardwareStrobeInterval = setInterval(() => {
      if (Date.now() >= celebrationEndTime - 600) {
        if (this.activeHardwareStrobeInterval) {
          clearInterval(this.activeHardwareStrobeInterval);
          this.activeHardwareStrobeInterval = null;
        }
        return;
      }
      dispatchHardwareStrobeStep();
    }, hardwareCadenceMs);

    // 4. SOFTWARE STROBE FOR REAL-TIME UI VISUALIZER AND SSE
    this.activeFlashInterval = setInterval(() => {
      this.flashStep++;
      const fixtureColors = calculateVisualizerFixtureColors({
        effect: strobeEffect,
        palette: celebrationColors,
        step: this.flashStep
      });
      const nextRgb = celebrationColors[this.flashStep % celebrationColors.length];
      this.currentLightColor = nextRgb;
      this.notifyStateChange({
        flashStep: this.flashStep,
        strobeEffect,
        fixtureColors,
        celebrationTitle: celebration.celebrationTitle,
        celebrationTagline: celebration.celebrationTagline,
        audioKey: celebration.audioKey
      });
    }, flashIntervalMs);

    // 5. SCHEDULE CELEBRATION END & EXACT STATE RESTORATION
    this.activeCelebrationTimer = setTimeout(() => {
      this.endCelebration();
    }, durationMs);

    const initialFixtures = calculateVisualizerFixtureColors({
      effect: strobeEffect,
      palette: celebrationColors,
      step: 0
    });

    this.notifyStateChange({
      celebrationStarted: true,
      durationMs,
      durationSeconds,
      strobeEffect,
      fixtureColors: initialFixtures,
      celebrationTitle: celebration.celebrationTitle,
      celebrationTagline: celebration.celebrationTagline,
      audioKey: celebration.audioKey,
      scoreEvent
    });
  }

  async endCelebration() {
    if (this.activeFlashInterval) {
      clearInterval(this.activeFlashInterval);
      this.activeFlashInterval = null;
    }
    if (this.activeHardwareStrobeInterval) {
      clearInterval(this.activeHardwareStrobeInterval);
      this.activeHardwareStrobeInterval = null;
    }
    if (this.activeCelebrationTimer) {
      clearTimeout(this.activeCelebrationTimer);
      this.activeCelebrationTimer = null;
    }

    const team = TEAMS[this.currentTeamId];
    this.currentMode = 'ambient';
    this.currentLightColor = team?.ambientRgb || [200, 16, 46];

    const hue = this.config.philipsHue;
    const cleanIp = (hue?.bridgeIp || '').replace(/^https?:\/\//, '').replace(/\/+$/, '');
    const targetIds = this.getTargetIds();
    const restoreOutcomes = {};

    // Restore each room/light to its exact prior state
    await Promise.allSettled(
      targetIds.map(async (id) => {
        const saved = this.previousStates ? this.previousStates[id] : null;
        if (saved) {
          // If group has individual bulb snapshots, restore each bulb individually!
          if (saved.isGroup && saved.individualBulbs && Object.keys(saved.individualBulbs).length > 0 && cleanIp && hue.username) {
            restoreOutcomes[id] = { action: 'restore_individual_bulbs', bulbs: {} };
            await Promise.allSettled(
              Object.entries(saved.individualBulbs).map(async ([bulbId, bState]) => {
                if (!bState.wasOn) {
                  // Bulb was OFF -> Turn it back OFF
                  restoreOutcomes[id].bulbs[bulbId] = { action: 'turn_off' };
                  await this.dispatchSingleHueTarget(cleanIp, hue.username, 'light', bulbId, { on: false, alert: 'none' });
                } else {
                  // Bulb was ON -> Restore exact prior brightness and color
                  const bPayload = {
                    on: true,
                    bri: typeof bState.bri === 'number' ? bState.bri : 254,
                    alert: 'none',
                    transitiontime: 8
                  };
                  if (bState.colormode === 'ct' && bState.ct) {
                    bPayload.ct = bState.ct;
                  } else if (bState.colormode === 'hs' && typeof bState.hue === 'number') {
                    bPayload.hue = bState.hue;
                    if (typeof bState.sat === 'number') bPayload.sat = bState.sat;
                  } else if (bState.xy && Array.isArray(bState.xy)) {
                    bPayload.xy = bState.xy;
                  } else if (bState.ct) {
                    bPayload.ct = bState.ct;
                  } else if (team?.ambientXy) {
                    bPayload.xy = team.ambientXy;
                  }
                  restoreOutcomes[id].bulbs[bulbId] = { action: 'restore_state', payload: bPayload };
                  await this.dispatchSingleHueTarget(cleanIp, hue.username, 'light', bulbId, bPayload);
                }
              })
            );
          } else if (!saved.wasOn) {
            // Room/light was previously OFF -> Turn it back OFF
            restoreOutcomes[id] = { action: 'turn_off' };
            await this.dispatchHueBridge({ on: false, alert: 'none' }, id);
          } else {
            // Room/light was previously ON -> Restore exact brightness and color/temperature
            const restorePayload = {
              on: true,
              bri: typeof saved.bri === 'number' ? saved.bri : 254,
              alert: 'none',
              transitiontime: 8
            };
            if (saved.colormode === 'ct' && saved.ct) {
              restorePayload.ct = saved.ct;
            } else if (saved.colormode === 'hs' && typeof saved.hue === 'number') {
              restorePayload.hue = saved.hue;
              if (typeof saved.sat === 'number') restorePayload.sat = saved.sat;
            } else if (saved.xy && Array.isArray(saved.xy)) {
              restorePayload.xy = saved.xy;
            } else if (saved.ct) {
              restorePayload.ct = saved.ct;
            } else if (team?.ambientXy) {
              restorePayload.xy = team.ambientXy;
            }
            restoreOutcomes[id] = { action: 'restore_state', payload: restorePayload };
            await this.dispatchHueBridge(restorePayload, id);
          }
        } else {
          // No prior state recorded -> Reset to ambient
          const fallbackPayload = {
            on: true,
            xy: team?.ambientXy || [0.5, 0.4],
            bri: this.config.general.ambientBrightness || 220,
            alert: 'none',
            transitiontime: 8
          };
          restoreOutcomes[id] = { action: 'fallback_ambient', payload: fallbackPayload };
          await this.dispatchHueBridge(fallbackPayload, id);
        }
      })
    );

    this.addLog('Lighting', 'CELEBRATION_RESTORE', {
      team: team?.name,
      targets: targetIds,
      restoreOutcomes
    });

    // Clear saved states snapshot
    this.previousStates = {};

    this.notifyStateChange({ mode: 'ambient', isCelebrating: false, celebrationEnded: true });
  }

  testHardware() {
    const team = TEAMS[this.currentTeamId];
    return {
      ambientSample: {
        team: team.name,
        rgb: team.ambientRgb,
        xy: team.ambientXy,
        hex: team.primaryColor
      },
      celebrationSample: team.celebration
    };
  }
}
