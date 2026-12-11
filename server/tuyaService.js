// server/tuyaService.js - Cloud & Local Orchestrator for Tuya / Smart Life Smart Lights
// Controls Floodlights 1-4, Patio Wall Light, Pump Light, and Basement Lamp
import crypto from 'node:crypto';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const CONFIG_FILE = path.join(DATA_DIR, 'tuya_config.json');

export function rgbToHsv(r, g, b) {
  r = Math.max(0, Math.min(255, r)) / 255;
  g = Math.max(0, Math.min(255, g)) / 255;
  b = Math.max(0, Math.min(255, b)) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  const s = max === 0 ? 0 : d / max;
  const v = max;

  if (max !== min) {
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return {
    h: Math.round(h * 360),
    s: Math.max(0, Math.min(1, s)),
    v: Math.max(0, Math.min(1, v))
  };
}

export class TuyaService {
  constructor() {
    this.clientId = process.env.TUYA_CLIENT_ID || '';
    this.secret = process.env.TUYA_SECRET || '';
    this.region = 'us';
    this.host = 'openapi.tuyaus.com';
    this.token = null;
    this.tokenExpiresAt = 0;
    this.devices = new Map();
    this.aliasMap = new Map();
    this.agent = new https.Agent({
      keepAlive: true,
      maxSockets: 4,
      timeout: 4000
    });
    this.circuitBreakerUntil = 0;
    this.lastCircuitErrorLog = 0;

    this.loadConfig();
  }

  isAvailable() {
    return Date.now() >= this.circuitBreakerUntil;
  }

  triggerCircuitBreaker(reason) {
    this.circuitBreakerUntil = Date.now() + 15000;
    const now = Date.now();
    if (now - this.lastCircuitErrorLog > 10000) {
      this.lastCircuitErrorLog = now;
      console.warn(`[TuyaService] Tuya Cloud network issue (${reason}). Backing off requests for 15s.`);
    }
  }

  loadConfig() {
    try {
      let data = null;
      if (fs.existsSync(CONFIG_FILE)) {
        data = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
      }
      if (data) {
        if (data.clientId) this.clientId = data.clientId;
        if (data.secret) this.secret = data.secret;
        if (data.region) {
          this.region = data.region;
          this.host = data.region === 'us-e' ? 'openapi-ueaz.tuyaus.com' : 'openapi.tuyaus.com';
        }
        if (Array.isArray(data.devices)) {
          for (const dev of data.devices) {
            this.registerDevice(dev);
          }
        }
      }
    } catch (err) {
      console.warn('[TuyaService] Error loading config:', err.message);
    }

    // Default devices if empty
    if (this.devices.size === 0) {
      const defaults = [
        { id: 'eb186ba4579b19aa13j5ft', name: 'Smart Floodlight 4', category: 'dd', ip: '192.168.86.102' },
        { id: 'ebe02d4359256699411lit', name: 'Smart Floodlight 1', category: 'dd', ip: '192.168.86.51' },
        { id: '42015605483fda47e4a5', name: 'Wall Light', category: 'dj', ip: '192.168.86.69' },
        { id: '80516024483fda0ee7a1', name: 'Pump Light', category: 'dj', ip: '192.168.86.101' },
        { id: 'eb3c0ea9f97c9e8f917fvw', name: 'Smart Floodlight 2', category: 'dd', ip: '192.168.86.22' },
        { id: 'eb59aaa59a1df59f03jgb0', name: 'Smart Floodlight 3', category: 'dd', ip: '192.168.86.86' },
        { id: '4677064210521ce7bb7a', name: 'Basement Floor Lamp', category: 'dj', ip: '192.168.86.89' }
      ];
      defaults.forEach(d => this.registerDevice(d));
    }
  }

  registerDevice(dev) {
    const d = {
      ...dev,
      lastSent: 0
    };
    this.devices.set(dev.id, d);
    this.aliasMap.set(dev.id, dev.id);
    this.aliasMap.set(`tuya-${dev.id}`, dev.id);

    // Map friendly aliases
    if (dev.id === 'ebe02d4359256699411lit') this.aliasMap.set('hb-flood-1', dev.id);
    if (dev.id === 'eb3c0ea9f97c9e8f917fvw') this.aliasMap.set('hb-flood-2', dev.id);
    if (dev.id === 'eb59aaa59a1df59f03jgb0') this.aliasMap.set('hb-flood-3', dev.id);
    if (dev.id === 'eb186ba4579b19aa13j5ft') this.aliasMap.set('hb-flood-4', dev.id);
    if (dev.id === '42015605483fda47e4a5') this.aliasMap.set('hb-wall-1', dev.id);
    if (dev.id === '80516024483fda0ee7a1') this.aliasMap.set('hb-pump-1', dev.id);
    if (dev.id === '4677064210521ce7bb7a') this.aliasMap.set('hb-basement-1', dev.id);
  }

  isTuyaDevice(targetId) {
    if (!targetId) return false;
    const clean = String(targetId).trim();
    return this.aliasMap.has(clean);
  }

  getDeviceId(targetId) {
    if (!targetId) return null;
    const clean = String(targetId).trim();
    return this.aliasMap.get(clean) || null;
  }

  async getAccessToken() {
    if (this.token && Date.now() < this.tokenExpiresAt - 60000) {
      return this.token;
    }

    const t = Date.now().toString();
    const nonce = '';
    const stringToSign = ['GET', crypto.createHash('sha256').update('').digest('hex'), '', '/v1.0/token?grant_type=1'].join('\n');
    const signStr = this.clientId + t + nonce + stringToSign;
    const sign = crypto.createHmac('sha256', this.secret).update(signStr).digest('hex').toUpperCase();

    const headers = {
      'client_id': this.clientId,
      'sign': sign,
      't': t,
      'sign_method': 'HMAC-SHA256',
      'Content-Type': 'application/json'
    };

    const res = await this.httpsRequest('GET', '/v1.0/token?grant_type=1', '', headers);
    if (res && res.success && res.result?.access_token) {
      this.token = res.result.access_token;
      this.tokenExpiresAt = Date.now() + ((res.result.expire_time || 7200) * 1000);
      return this.token;
    }

    throw new Error(res?.msg || 'Failed to obtain Tuya access token');
  }

  async sendRequest(method, apiPath, body = '') {
    const token = await this.getAccessToken();
    const t = Date.now().toString();
    const nonce = '';
    const contentHash = crypto.createHash('sha256').update(body).digest('hex');
    const stringToSign = [method, contentHash, '', apiPath].join('\n');
    const signStr = this.clientId + token + t + nonce + stringToSign;
    const sign = crypto.createHmac('sha256', this.secret).update(signStr).digest('hex').toUpperCase();

    const headers = {
      'client_id': this.clientId,
      'access_token': token,
      'sign': sign,
      't': t,
      'sign_method': 'HMAC-SHA256',
      'Content-Type': 'application/json'
    };

    return await this.httpsRequest(method, apiPath, body, headers);
  }

  httpsRequest(method, apiPath, body, headers) {
    if (!this.isAvailable()) {
      return Promise.reject(new Error('Tuya Cloud circuit breaker active'));
    }
    return new Promise((resolve, reject) => {
      const req = https.request({
        hostname: this.host,
        path: apiPath,
        method: method,
        headers: headers,
        agent: this.agent,
        timeout: 2500
      }, res => {
        let data = '';
        res.on('data', d => data += d);
        res.on('end', () => {
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            resolve({ success: false, error: data });
          }
        });
      });

      req.on('error', (err) => {
        if (err.code === 'ECONNRESET' || err.code === 'ENOTFOUND' || err.code === 'ETIMEDOUT') {
          this.triggerCircuitBreaker(err.code);
        }
        reject(err);
      });
      req.on('timeout', () => {
        req.destroy();
        this.triggerCircuitBreaker('Timeout');
        reject(new Error(`Timeout communicating with Tuya Cloud at ${this.host}`));
      });

      if (body) req.write(body);
      req.end();
    });
  }

  /**
   * Set color on a Tuya light fixture
   */
  async setLightColor(targetId, { r, g, b, brightness = 254, isInstant = false }) {
    if (!this.isAvailable()) return false;
    const rawId = this.getDeviceId(targetId);
    if (!rawId) return false;
    const dev = this.devices.get(rawId);
    if (!dev) return false;

    // Rate-limit per device to protect network (at least 850ms between commands unless instant)
    const now = Date.now();
    if (!isInstant && now - dev.lastSent < 850) {
      return true;
    }
    dev.lastSent = now;

    try {
      const commands = [];
      commands.push({ code: 'switch_led', value: true });

      const isWallOrPump = dev.id === '42015605483fda47e4a5' || dev.id === '80516024483fda0ee7a1';
      const isBasementLamp = dev.id === '4677064210521ce7bb7a';

      // Check if stark white / lightning flash
      const isWhite = (r >= 240 && g >= 240 && b >= 240);

      if (isInstant && isWhite) {
        commands.push({ code: 'work_mode', value: 'white' });
        const brightCode = isWallOrPump ? 'bright_value_v2' : 'bright_value';
        const maxBri = isBasementLamp ? 255 : 1000;
        commands.push({ code: brightCode, value: maxBri });
      } else {
        commands.push({ code: 'work_mode', value: 'colour' });
        const { h, s, v } = rgbToHsv(r, g, b);
        const briScale = Math.max(0.1, Math.min(1.0, brightness / 254));
        const finalV = v * briScale;

        if (isBasementLamp) {
          commands.push({
            code: 'colour_data',
            value: {
              h: Math.max(1, Math.min(360, h)),
              s: Math.max(1, Math.min(255, Math.round(s * 255))),
              v: Math.max(1, Math.min(255, Math.round(finalV * 255)))
            }
          });
        } else if (isWallOrPump) {
          commands.push({
            code: 'colour_data_v2',
            value: {
              h: Math.max(0, Math.min(360, h)),
              s: Math.max(0, Math.min(1000, Math.round(s * 1000))),
              v: Math.max(0, Math.min(1000, Math.round(finalV * 1000)))
            }
          });
        } else {
          // Floodlights (Category dd)
          commands.push({
            code: 'colour_data',
            value: {
              h: Math.max(0, Math.min(360, h)),
              s: Math.max(0, Math.min(1000, Math.round(s * 1000))),
              v: Math.max(0, Math.min(1000, Math.round(finalV * 1000)))
            }
          });
        }
      }

      const body = JSON.stringify({ commands });
      const res = await this.sendRequest('POST', `/v1.0/devices/${rawId}/commands`, body);
      return !!res.success;
    } catch (err) {
      console.warn(`[TuyaService] Error setting color on ${dev.name}:`, err.message);
      return false;
    }
  }

  /**
   * Dispatches colors to all selected Tuya devices in an active scene frame
   */
  async dispatchTuyaFixtures(targetIds, frame, isInstant = false) {
    if (!this.isAvailable()) return;
    if (!Array.isArray(targetIds) || targetIds.length === 0) return;

    // Resolve matching Tuya devices
    const matchedDevIds = new Set();
    const hasSyncAll = targetIds.some(t => {
      const s = String(t).toLowerCase();
      return s === 'all' || s === 'sync_all' || s === 'whole_home';
    });
    const hasOutsidePreset = targetIds.some(t => String(t).toLowerCase() === 'outside');

    if (hasSyncAll || hasOutsidePreset) {
      // If outside preset or sync all is active, dispatch to all outdoor Tuya devices
      for (const dev of this.devices.values()) {
        matchedDevIds.add(dev.id);
      }
    } else {
      for (const tid of targetIds) {
        const devId = this.getDeviceId(tid);
        if (devId) {
          matchedDevIds.add(devId);
        }
      }
    }

    // Automatically restore any Tuya fixtures that were deselected while the scene was running
    if (this.lastActiveTuyaDevIds) {
      const deselected = [];
      for (const oldId of this.lastActiveTuyaDevIds) {
        if (!matchedDevIds.has(oldId)) {
          deselected.push(oldId);
        }
      }
      if (deselected.length > 0) {
        this.restoreTuyaLights(deselected).catch(() => {});
      }
    }
    this.lastActiveTuyaDevIds = new Set(matchedDevIds);

    if (matchedDevIds.size === 0) return;

    const fixtureKeys = frame.fixtures ? Object.keys(frame.fixtures) : [];
    let idx = 0;
    const promises = [];

    for (const devId of matchedDevIds) {
      let rgb = frame.primaryRgb;
      if (fixtureKeys.length > 0) {
        const key = fixtureKeys[idx % fixtureKeys.length];
        rgb = frame.fixtures[key] || frame.primaryRgb;
        idx++;
      }

      promises.push(
        this.setLightColor(devId, {
          r: rgb[0],
          g: rgb[1],
          b: rgb[2],
          brightness: frame.brightness || 254,
          isInstant
        }).catch(() => {})
      );
    }

    await Promise.all(promises);
  }

  /**
   * Resets Tuya lights to soft warm white when scene stops
   */
  async restoreTuyaLights(targetIds) {
    if (!this.isAvailable()) return;
    if (!Array.isArray(targetIds) || targetIds.length === 0) return;
    const matched = new Set();
    for (const tid of targetIds) {
      const devId = this.getDeviceId(tid);
      if (devId) matched.add(devId);
    }

    const promises = Array.from(matched).map(async (devId) => {
      try {
        const dev = this.devices.get(devId);
        if (!dev) return;
        const isWallOrPump = dev.id === '42015605483fda47e4a5' || dev.id === '80516024483fda0ee7a1';
        const brightCode = isWallOrPump ? 'bright_value_v2' : 'bright_value';
        const commands = [
          { code: 'switch_led', value: true },
          { code: 'work_mode', value: 'white' },
          { code: brightCode, value: 500 }
        ];
        await this.sendRequest('POST', `/v1.0/devices/${devId}/commands`, JSON.stringify({ commands })).catch(() => {});
      } catch (_) {}
    });

    await Promise.allSettled(promises);
  }
}

export const tuyaService = new TuyaService();
