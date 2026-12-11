'use strict';

const http = require('http');
const https = require('https');
const { URL } = require('url');

const PLUGIN_NAME = 'homebridge-game-day-lights';
const PLATFORM_NAME = 'GameDayLights';

let Accessory, Service, Characteristic, UUIDGen;

module.exports = (api) => {
  Accessory = api.platformAccessory;
  Service = api.hap.Service;
  Characteristic = api.hap.Characteristic;
  UUIDGen = api.hap.uuid;

  api.registerPlatform(PLUGIN_NAME, PLATFORM_NAME, GameDayLightsPlatform);
};

class GameDayLightsPlatform {
  constructor(log, config, api) {
    this.log = log;
    this.config = config || {};
    this.api = api;
    this.accessories = new Map(); // uuid -> PlatformAccessory
    this.switchServices = new Map(); // id -> Service.Switch

    this.serverUrl = (this.config.serverUrl || 'http://192.168.86.38:3300').replace(/\/+$/, '');
    this.celebrationSwitchName = this.config.celebrationSwitchName || 'Game Day Goal Celebration';
    this.exposeTeamCelebrationSwitches = Boolean(this.config.exposeTeamCelebrationSwitches);
    this.exposeSystemSwitch = Boolean(this.config.exposeSystemSwitch);

    this.isCelebrating = false;
    this.celebratingTeam = null;
    this.systemEnabled = true;
    this.sseReq = null;
    this.sseReconnectTimer = null;
    this.resetTimer = null;
    this.isShuttingDown = false;

    if (!this.api) {
      return;
    }

    this.api.on('didFinishLaunching', () => {
      this.log.info(`[GameDayLights] Initializing platform connecting to ${this.serverUrl}`);
      this.setupAccessories();
      this.syncInitialState();
      this.connectEventStream();
    });

    this.api.on('shutdown', () => {
      this.isShuttingDown = true;
      if (this.sseReconnectTimer) clearTimeout(this.sseReconnectTimer);
      if (this.resetTimer) clearTimeout(this.resetTimer);
      if (this.sseReq) {
        try {
          this.sseReq.destroy();
        } catch (_) {}
      }
    });
  }

  configureAccessory(accessory) {
    this.log.info(`[GameDayLights] Restoring cached accessory: ${accessory.displayName}`);
    this.accessories.set(accessory.UUID, accessory);
  }

  async requestJson(method, path, body = null) {
    const urlObj = new URL(`${this.serverUrl}${path}`);
    const transport = urlObj.protocol === 'https:' ? https : http;

    const headers = { Accept: 'application/json' };
    let payload = null;
    if (body !== null) {
      payload = JSON.stringify(body);
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = Buffer.byteLength(payload);
    }

    return new Promise((resolve, reject) => {
      const req = transport.request(
        urlObj,
        { method, headers, timeout: 8000 },
        (res) => {
          let raw = '';
          res.setEncoding('utf8');
          res.on('data', (chunk) => (raw += chunk));
          res.on('end', () => {
            try {
              const parsed = raw ? JSON.parse(raw) : {};
              if (res.statusCode >= 200 && res.statusCode < 300) {
                resolve(parsed);
              } else {
                reject(new Error(`HTTP ${res.statusCode}: ${parsed.error || raw}`));
              }
            } catch (err) {
              reject(new Error(`Invalid JSON from ${path}: ${err.message}`));
            }
          });
        }
      );

      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy(new Error(`Request timeout on ${method} ${path}`));
      });

      if (payload) req.write(payload);
      req.end();
    });
  }

  setupAccessories() {
    const desiredSpecs = [
      {
        id: 'celebration-main',
        name: this.celebrationSwitchName,
        type: 'momentary-celebration',
        teamId: null,
        model: 'Goal Celebration Scene Trigger',
        serial: 'GDL-CELEBRATION-MAIN'
      }
    ];

    if (this.exposeTeamCelebrationSwitches) {
      const teams = [
        { id: 'canes', name: 'Canes Goal Celebration', serial: 'GDL-CEL-CANES' },
        { id: 'wolfpack', name: 'Wolfpack Touchdown Celebration', serial: 'GDL-CEL-WOLFPACK' },
        { id: 'vikings', name: 'Vikings Touchdown Celebration', serial: 'GDL-CEL-VIKINGS' },
        { id: 'vols', name: 'Vols Touchdown Celebration', serial: 'GDL-CEL-VOLS' }
      ];
      for (const t of teams) {
        desiredSpecs.push({
          id: `celebration-${t.id}`,
          name: t.name,
          type: 'momentary-celebration',
          teamId: t.id,
          model: `${t.name} Trigger`,
          serial: t.serial
        });
      }
    }

    if (this.exposeSystemSwitch) {
      desiredSpecs.push({
        id: 'system-armed',
        name: 'Game Day Lights Armed',
        type: 'system-toggle',
        teamId: null,
        model: 'Game Day Master Switch',
        serial: 'GDL-SYSTEM-ARMED'
      });
    }

    const activeUuids = new Set();

    for (const spec of desiredSpecs) {
      const uuid = UUIDGen.generate(`game-day-lights-${spec.id}`);
      activeUuids.add(uuid);

      let accessory = this.accessories.get(uuid);
      if (!accessory) {
        this.log.info(`[GameDayLights] Registering new HomeKit accessory: ${spec.name}`);
        accessory = new Accessory(spec.name, uuid);
        accessory.context.specId = spec.id;
        this.accessories.set(uuid, accessory);
        this.api.registerPlatformAccessories(PLUGIN_NAME, PLATFORM_NAME, [accessory]);
      } else {
        accessory.displayName = spec.name;
      }

      const infoService =
        accessory.getService(Service.AccessoryInformation) ||
        accessory.addService(Service.AccessoryInformation);

      infoService
        .setCharacteristic(Characteristic.Manufacturer, 'Game Day Lights')
        .setCharacteristic(Characteristic.Model, spec.model)
        .setCharacteristic(Characteristic.SerialNumber, spec.serial)
        .setCharacteristic(Characteristic.FirmwareRevision, '1.0.0');

      const switchService =
        accessory.getService(Service.Switch) ||
        accessory.addService(Service.Switch, spec.name);

      switchService.setCharacteristic(Characteristic.Name, spec.name);

      if (spec.type === 'momentary-celebration') {
        switchService
          .getCharacteristic(Characteristic.On)
          .onGet(() => {
            if (!this.isCelebrating) return false;
            if (!spec.teamId) return true;
            return this.celebratingTeam === spec.teamId;
          })
          .onSet(async (value) => {
            const turnOn = Boolean(value);
            if (turnOn) {
              this.log.info(
                `[GameDayLights] HomeKit Scene triggered Goal Celebration (${spec.teamId || 'active team'})!`
              );
              this.isCelebrating = true;
              this.celebratingTeam = spec.teamId || this.celebratingTeam;
              try {
                const payload = spec.teamId ? { teamId: spec.teamId } : {};
                await this.requestJson('POST', '/api/test-celebration', payload);
              } catch (err) {
                this.log.error(`[GameDayLights] Failed to trigger celebration: ${err.message}`);
              }
              // Momentary switch behavior: automatically reset switch to OFF after 1.5s so HomeKit scenes can re-trigger anytime
              if (this.resetTimer) clearTimeout(this.resetTimer);
              this.resetTimer = setTimeout(() => {
                this.isCelebrating = false;
                switchService.updateCharacteristic(Characteristic.On, false);
              }, 1500);
            } else {
              this.log.info('[GameDayLights] Stopping celebration & restoring ambient lights');
              this.isCelebrating = false;
              if (this.resetTimer) clearTimeout(this.resetTimer);
              try {
                await this.requestJson('POST', '/api/test-ambient', {});
              } catch (err) {
                this.log.error(`[GameDayLights] Failed to restore ambient lighting: ${err.message}`);
              }
            }
          });
      } else if (spec.type === 'system-toggle') {
        switchService
          .getCharacteristic(Characteristic.On)
          .onGet(() => this.systemEnabled)
          .onSet(async (value) => {
            const enabled = Boolean(value);
            this.systemEnabled = enabled;
            this.log.info(`[GameDayLights] Setting Game Day Lights systemEnabled = ${enabled}`);
            try {
              await this.requestJson('POST', '/api/system/toggle', { systemEnabled: enabled });
            } catch (err) {
              this.log.error(`[GameDayLights] Failed to toggle system: ${err.message}`);
            }
          });
      }

      this.switchServices.set(spec.id, switchService);
    }

    // Unregister any removed cached accessories
    for (const [uuid, staleAccessory] of this.accessories.entries()) {
      if (!activeUuids.has(uuid)) {
        this.log.info(`[GameDayLights] Removing stale accessory: ${staleAccessory.displayName}`);
        try {
          this.api.unregisterPlatformAccessories(PLUGIN_NAME, PLATFORM_NAME, [staleAccessory]);
        } catch (err) {
          this.log.warn(`[GameDayLights] Failed to unregister stale accessory: ${err.message}`);
        }
        this.accessories.delete(uuid);
      }
    }
  }

  async syncInitialState() {
    try {
      const state = await this.requestJson('GET', '/api/state');
      this.applyServerState(state);
    } catch (err) {
      this.log.debug(`[GameDayLights] Initial state check failed (${this.serverUrl}): ${err.message}`);
    }
  }

  applyServerState(state) {
    if (!state || typeof state !== 'object') return;
    if (typeof state.systemEnabled === 'boolean') {
      this.systemEnabled = state.systemEnabled;
      const sysSwitch = this.switchServices.get('system-armed');
      if (sysSwitch) {
        sysSwitch.updateCharacteristic(Characteristic.On, this.systemEnabled);
      }
    }
    if (typeof state.isCelebrating === 'boolean' || state.mode) {
      const celebrating = state.isCelebrating ?? state.mode === 'celebration';
      this.isCelebrating = celebrating;
      this.celebratingTeam = state.activeTeam || state.teamId || this.celebratingTeam;
      const mainSwitch = this.switchServices.get('celebration-main');
      if (mainSwitch && !celebrating) {
        mainSwitch.updateCharacteristic(Characteristic.On, false);
      }
    }
  }

  connectEventStream() {
    if (this.isShuttingDown) return;

    try {
      const urlObj = new URL(`${this.serverUrl}/api/events/stream`);
      const transport = urlObj.protocol === 'https:' ? https : http;

      this.sseReq = transport.request(
        urlObj,
        { method: 'GET', headers: { Accept: 'text/event-stream' } },
        (res) => {
          if (res.statusCode !== 200) {
            this.scheduleSseReconnect();
            return;
          }
          this.log.info('[GameDayLights] Connected to Game Day Lights real-time event stream');
          let buffer = '';
          res.setEncoding('utf8');
          res.on('data', (chunk) => {
            buffer += chunk;
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';
            for (const line of lines) {
              const trimmed = line.trim();
              if (trimmed.startsWith('data:')) {
                const jsonStr = trimmed.slice(5).trim();
                try {
                  const data = JSON.parse(jsonStr);
                  this.applyServerState(data);
                } catch (_) {}
              }
            }
          });
          res.on('end', () => this.scheduleSseReconnect());
        }
      );

      this.sseReq.on('error', () => this.scheduleSseReconnect());
      this.sseReq.end();
    } catch (_) {
      this.scheduleSseReconnect();
    }
  }

  scheduleSseReconnect() {
    if (this.isShuttingDown) return;
    if (this.sseReconnectTimer) clearTimeout(this.sseReconnectTimer);
    this.sseReconnectTimer = setTimeout(() => this.connectEventStream(), 5000);
  }
}
