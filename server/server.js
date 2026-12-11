import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { TEAMS, DEFAULT_USER_CONFIG } from './config.js';
import { LightService, rgbToXy, hexToRgb } from './lightService.js';
import { EspnService } from './espnService.js';
import { SonosService, HOLIDAY_STATIONS } from './sonosService.js';
import { SceneEngine, PALETTES } from './sceneEngine.js';

// Philips Hue Bridge uses internal self-signed TLS certificates on local private LAN
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

// Prevent macOS idle/system sleep while server is running
if (os.platform() === 'darwin') {
  try {
    const caf = spawn('caffeinate', ['-d', '-i', '-s', '-m', '-w', String(process.pid)], {
      detached: true,
      stdio: 'ignore'
    });
    caf.unref();
    console.log(`☕ macOS sleep prevention enabled (caffeinate asserting for PID ${process.pid})`);
  } catch (err) {
    console.warn('[Power] Could not launch caffeinate sleep inhibitor:', err.message);
  }
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const CONFIG_FILE = path.join(DATA_DIR, 'config.json');

// Ensure data dir
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Load or initialize config
let userConfig = { ...DEFAULT_USER_CONFIG };
if (fs.existsSync(CONFIG_FILE)) {
  try {
    const saved = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
    userConfig = {
      ...userConfig,
      ...saved,
      homeAssistant: { ...userConfig.homeAssistant, ...(saved.homeAssistant || {}) },
      philipsHue: { ...userConfig.philipsHue, ...(saved.philipsHue || {}) },
      general: { ...userConfig.general, ...(saved.general || {}) }
    };
  } catch (err) {
    console.error('Error loading config file, using defaults:', err);
  }
}

// Merge any saved custom teams into runtime TEAMS
if (userConfig.customTeams && typeof userConfig.customTeams === 'object') {
  for (const [key, t] of Object.entries(userConfig.customTeams)) {
    const primaryRgb = hexToRgb(t.primaryColor || '#CC0000');
    const primaryXy = rgbToXy(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
    TEAMS[key] = {
      ...t,
      ambientRgb: primaryRgb,
      ambientXy: primaryXy
    };
  }
}

function saveConfigToFile(cfg) {
  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to save config:', err);
  }
}

// Services
const lightService = new LightService(userConfig);
const espnService = new EspnService(lightService);
const sonosService = new SonosService();
const sceneEngine = new SceneEngine(lightService, sonosService);
sonosService.init().catch(err => console.warn('[SonosService] Initial discovery notice:', err.message));

// Do not auto-start any lighting scenes on server boot; wait for explicit user action.

// Require an open web app session and explicit team selection to arm
lightService.enableWebAppRequirement(true);
lightService.currentTeamId = null;
lightService.currentMode = 'standby';

// Connected SSE clients for real-time reactivity
const sseClients = new Set();
let clientDisconnectTimeout = null;

function broadcastSse(eventName, data) {
  const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch (err) {
      sseClients.delete(res);
    }
  }
}

// Broadcast light state updates
lightService.onStateChange((state) => {
  broadcastSse('state_update', {
    ...state,
    match: espnService.getMatch(lightService.currentTeamId)
  });
});

// Broadcast real ESPN schedule and score updates
espnService.onMatchesUpdate = (matches) => {
  broadcastSse('matches_update', {
    matches,
    activeMatch: espnService.getMatch(lightService.currentTeamId)
  });
};

// Broadcast Scene Engine visualizer animation ticks & mode updates
sceneEngine.on('tick', (tickData) => {
  broadcastSse('scene_tick', tickData);
});
sceneEngine.on('mode_change', (data) => {
  broadcastSse('mode_update', data);
});
sceneEngine.on('started', (data) => {
  broadcastSse('scene_started', { mode: data.mode, state: sceneEngine.getState() });
  broadcastSse('mode_update', { mode: data.mode, state: sceneEngine.getState() });
});
sceneEngine.on('stopped', () => {
  broadcastSse('scene_stopped', { state: sceneEngine.getState() });
  broadcastSse('mode_update', { mode: sceneEngine.currentMode, state: sceneEngine.getState() });
});
sceneEngine.on('manual_trigger', (data) => {
  broadcastSse('scene_trigger', data);
});
sceneEngine.on('bulb_externally_deselected', (data) => {
  if (userConfig.philipsHue) {
    userConfig.philipsHue.targetIds = data.remainingTargetIds;
    userConfig.philipsHue.targetId = data.remainingTargetIds.join(', ');
    saveConfigToFile(userConfig);
    lightService.updateConfig(userConfig);
  }
  broadcastSse('bulb_externally_deselected', data);
  broadcastSse('config_update', { config: userConfig });
  lightService.addLog('Smart Lights', 'BULB_EXTERNALLY_DESELECTED', {
    bulbId: data.rawId,
    name: data.name,
    source: data.source,
    remainingCount: data.remainingTargetIds.length
  }, true);
});

// Broadcast Sonos playback, room and configuration updates
sonosService.on('playback_change', (nowPlaying) => {
  broadcastSse('sonos_playback', nowPlaying);
});
sonosService.on('rooms_update', (rooms) => {
  broadcastSse('sonos_rooms', rooms);
});
sonosService.on('config_updated', (cfg) => {
  broadcastSse('sonos_config', cfg);
});

// Helper: parse request JSON body
function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 1e6) {
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

// Helper: JSON response
function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  });
  res.end(JSON.stringify(data));
}

// Helper: static file MIME types
const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function serveStatic(req, res, pathname) {
  let filePath = path.join(PUBLIC_DIR, pathname === '/' ? 'index.html' : pathname);
  
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(PUBLIC_DIR, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      return res.end('Not Found');
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
}

function generateHomeAssistantYaml(config) {
  const webhookId = config.homeAssistant.webhookId || 'game_day_score_celebration';
  const entityId = config.homeAssistant.entityId || 'light.living_room_lights';

  return `# Home Assistant Automation for Game Day Lights
# Paste this into your automations.yaml or Home Assistant Automation Editor

- id: 'game_day_lights_webhook'
  alias: 'Game Day Lights - Score Celebration & Ambient Sync'
  description: 'Synchronizes lights to team colors and triggers flashing goal celebrations'
  trigger:
    - platform: webhook
      webhook_id: "${webhookId}"
      allowed_methods:
        - POST
      local_only: false
  action:
    - choose:
        # 1. Goal / Touchdown Celebration Flash
        - conditions:
            - condition: template
              value_template: "{{ trigger.json.event == 'score_celebration' }}"
          sequence:
            # Flash light in primary team color
            - service: light.turn_on
              target:
                entity_id: "${entityId}"
              data:
                rgb_color: "{{ trigger.json.rgb_color }}"
                brightness: 255
                flash: long
            # Wait for celebration duration then restore
            - delay:
                seconds: "{{ trigger.json.duration_seconds | default(12) }}"
            - service: light.turn_on
              target:
                entity_id: "${entityId}"
              data:
                rgb_color: "{{ trigger.json.rgb_color }}"
                brightness: 220
                transition: 2

        # 2. Ambient Game Day Sync
        - conditions:
            - condition: template
              value_template: "{{ trigger.json.event == 'ambient_sync' }}"
          sequence:
            - service: light.turn_on
              target:
                entity_id: "${entityId}"
              data:
                rgb_color: "{{ trigger.json.rgb_color }}"
                brightness: "{{ trigger.json.brightness | default(220) }}"
                transition: 3
`;
}

// HTTP Server Request Handler
async function handleRequest(req, res) {
  const parsedUrl = new URL(req.url, `http://${req.headers.host}`);
  const pathname = parsedUrl.pathname;

  // Handle CORS Preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    return res.end();
  }

  // --- API Routes ---

  // SSE Stream: /api/events/stream
  // SSE Stream: /api/events/stream
  if (pathname === '/api/events/stream' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*'
    });
    res.write('\n');

    if (clientDisconnectTimeout) {
      clearTimeout(clientDisconnectTimeout);
      clientDisconnectTimeout = null;
    }
    sseClients.add(res);
    lightService.setWebClientsCount(sseClients.size);

    // Send initial snapshot
    const initialData = {
      activeTeam: lightService.currentTeamId,
      mode: lightService.currentMode,
      currentColor: lightService.currentLightColor,
      isCelebrating: lightService.currentMode === 'celebration',
      systemEnabled: lightService.isSystemActive(),
      hasOpenWebApp: true,
      appRunning: lightService.isAppRunning(),
      match: lightService.currentTeamId ? espnService.getMatch(lightService.currentTeamId) : null,
      matches: espnService.getAllMatches(),
      config: userConfig,
      logs: lightService.logs.slice(0, 30),
      sceneState: sceneEngine.getState(),
      sonosState: sonosService.getStatus(),
      holidayStations: HOLIDAY_STATIONS
    };
    res.write(`event: initial_state\ndata: ${JSON.stringify(initialData)}\n\n`);

    req.on('close', () => {
      sseClients.delete(res);
      if (sseClients.size === 0) {
        if (clientDisconnectTimeout) clearTimeout(clientDisconnectTimeout);
        clientDisconnectTimeout = setTimeout(() => {
          if (sseClients.size === 0) {
            lightService.setWebClientsCount(0);
            espnService.cancelAllPendingCelebrations();
            if (sceneEngine.currentMode === 'gameday' || !sceneEngine.isForced) {
              sceneEngine.stop(true);
              if (sonosService.isPlaying) {
                sonosService.stopPlayback(true).catch(() => {});
              }
            }
            broadcastSse('state_update', {
              appRunning: false,
              activeTeam: null,
              mode: 'standby'
            });
          }
        }, 3500);
      } else {
        lightService.setWebClientsCount(sseClients.size);
      }
    });
    return;
  }

  // POST /api/client/leave - Fast unload beacon from web browser
  if (pathname === '/api/client/leave' && req.method === 'POST') {
    if (sseClients.size <= 1) {
      if (clientDisconnectTimeout) clearTimeout(clientDisconnectTimeout);
      clientDisconnectTimeout = setTimeout(() => {
        if (sseClients.size === 0) {
          lightService.setWebClientsCount(0);
          espnService.cancelAllPendingCelebrations();
          if (sceneEngine.currentMode === 'gameday' || !sceneEngine.isForced) {
            sceneEngine.stop(true);
            if (sonosService.isPlaying) {
              sonosService.stopPlayback(true).catch(() => {});
            }
          }
        }
      }, 1500);
    }
    return sendJson(res, 200, { success: true });
  }

  // POST /api/disarm - Disarm chosen team/scene and restore lights
  if (pathname === '/api/disarm' && req.method === 'POST') {
    await lightService.disarm();
    espnService.cancelAllPendingCelebrations();
    await sceneEngine.stop(true);
    if (sonosService.isPlaying) {
      await sonosService.stopPlayback(true).catch(() => {});
    }
    broadcastSse('state_update', {
      appRunning: false,
      activeTeam: null,
      mode: 'standby'
    });
    return sendJson(res, 200, { success: true, appRunning: false });
  }

  // GET /api/status - Compatibility endpoint for Halloween Lights launcher & Homebridge plugin
  if (pathname === '/api/status' && req.method === 'GET') {
    const isHalloweenActive = (sceneEngine.currentMode === 'halloween' && sceneEngine.isActive);
    return sendJson(res, 200, {
      engine: {
        active: isHalloweenActive,
        mode: sceneEngine.currentMode || 'halloween',
        cycleDuration: sceneEngine.config?.halloween?.cycleDuration || 7.74,
        restorePreviousState: true
      },
      currentMode: sceneEngine.currentMode,
      isActive: sceneEngine.isActive,
      scenes: sceneEngine.getState(),
      system: lightService.isSystemActive(),
      activeTeam: lightService.currentTeamId
    });
  }

  // GET /api/modes - All operational modes & active state
  if (pathname === '/api/modes' && req.method === 'GET') {
    return sendJson(res, 200, {
      currentMode: sceneEngine.currentMode,
      isActive: sceneEngine.isActive,
      modes: [
        { id: 'gameday', name: 'Game Day Lights', icon: '🏒', description: 'Live ESPN score sync & flashing goal celebrations' },
        { id: 'halloween', name: 'Halloween Smart Lights', icon: '🎃', description: 'Orange & Purple sweep, lightning strikes, haunted flicker & spooky audio' },
        { id: 'christmas', name: 'Christmas Smart Lights', icon: '🎄', description: 'Peppermint twist, evergreen glow, tree twinkle & cozy holiday stations' },
        { id: 'candlelight', name: 'Candlelight Simulation', icon: '🕯️', description: 'Organic warm amber flame flicker with independent bulb de-sync & draft breeze' },
        { id: 'party', name: 'Party Colors & Strobes', icon: '🎉', description: 'Rainbow flow, neon club swap, rave strobes, police siren & blackout bass drops' },
        { id: 'music_sync', name: 'Sonos Music Sync', icon: '🎵', description: 'Real-time light pulse and rhythm synchronization to live Sonos audio' }
      ],
      state: sceneEngine.getState()
    });
  }

  // POST /api/mode/select - Switch between modes
  if (pathname === '/api/mode/select' && req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      const mode = body.mode;
      const forceStart = body.options?.forceStart ?? (mode !== 'gameday');
      const state = await sceneEngine.setMode(mode, { forceStart, ...(body.options || {}) });
      broadcastSse('mode_update', { mode, state });
      return sendJson(res, 200, { success: true, mode, state });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  // POST /api/system/reset - Full system reset: cleanly stop scenes & audio, disarm celebrations, reset lights
  if (pathname === '/api/system/reset' && req.method === 'POST') {
    try {
      await sceneEngine.stop(true);
      await lightService.disarm();
      await sonosService.stopPlayback(true).catch(() => {});
      broadcastSse('scene_stopped', { state: sceneEngine.getState() });
      broadcastSse('state_update', {
        mode: 'standby',
        activeTeam: null,
        appRunning: false
      });
      return sendJson(res, 200, { success: true, message: 'System reset cleanly' });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // POST /api/scenes/config - Update scene engine config
  if (pathname === '/api/scenes/config' && req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      const mode = body.mode;
      sceneEngine.updateModeConfig(mode, body.config || {});
      return sendJson(res, 200, { success: true, mode, config: sceneEngine.config[mode] });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  // POST /api/scenes/trigger - Manual interactive action
  if (pathname === '/api/scenes/trigger' && req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      const type = body.type;
      if (type === 'lightning') sceneEngine.triggerLightningStrike();
      else if (type === 'bass_drop') sceneEngine.triggerBassDrop();
      else if (type === 'blowout') sceneEngine.triggerCandleBlowout();
      return sendJson(res, 200, { success: true, triggered: type });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err.message });
    }
  }

  // POST /api/scenes/stop - Stop active scene and restore lights
  if (pathname === '/api/scenes/stop' && req.method === 'POST') {
    try {
      await sceneEngine.stop(true);
      return sendJson(res, 200, { success: true, stopped: true });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // --- Sonos Multi-Room Endpoints ---

  // GET /api/sonos/status
  if (pathname === '/api/sonos/status' && req.method === 'GET') {
    return sendJson(res, 200, sonosService.getStatus());
  }

  // GET /api/sonos/rooms
  if (pathname === '/api/sonos/rooms' && req.method === 'GET') {
    return sendJson(res, 200, { rooms: sonosService.getRooms() });
  }

  // GET /api/sonos/stations
  if (pathname === '/api/sonos/stations' && req.method === 'GET') {
    return sendJson(res, 200, { stations: HOLIDAY_STATIONS });
  }

  // POST /api/sonos/discover
  if (pathname === '/api/sonos/discover' && req.method === 'POST') {
    try {
      const rooms = await sonosService.discover();
      return sendJson(res, 200, { success: true, rooms });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // POST /api/sonos/play
  if (pathname === '/api/sonos/play' && req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      const result = await sonosService.playStation(body.stationId, body.rooms, body.volume);
      broadcastSse('sonos_status', sonosService.getStatus());
      return sendJson(res, 200, { success: true, result, status: sonosService.getStatus() });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // POST /api/sonos/stop
  if (pathname === '/api/sonos/stop' && req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      await sonosService.stopPlayback(body.restore !== false);
      broadcastSse('sonos_status', sonosService.getStatus());
      return sendJson(res, 200, { success: true, status: sonosService.getStatus() });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // POST /api/sonos/pause
  if (pathname === '/api/sonos/pause' && req.method === 'POST') {
    try {
      await sonosService.pause();
      broadcastSse('sonos_status', sonosService.getStatus());
      return sendJson(res, 200, { success: true, status: sonosService.getStatus() });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // POST /api/sonos/resume
  if (pathname === '/api/sonos/resume' && req.method === 'POST') {
    try {
      await sonosService.resume();
      broadcastSse('sonos_status', sonosService.getStatus());
      return sendJson(res, 200, { success: true, status: sonosService.getStatus() });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // POST /api/sonos/next
  if (pathname === '/api/sonos/next' && req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      await sonosService.next(body.category || null);
      broadcastSse('sonos_status', sonosService.getStatus());
      return sendJson(res, 200, { success: true, status: sonosService.getStatus() });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // POST /api/sonos/previous
  if (pathname === '/api/sonos/previous' && req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      await sonosService.previous(body.category || null);
      broadcastSse('sonos_status', sonosService.getStatus());
      return sendJson(res, 200, { success: true, status: sonosService.getStatus() });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // POST /api/sonos/volume & /api/sonos/room-volume
  if ((pathname === '/api/sonos/volume' || pathname === '/api/sonos/room-volume') && req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      await sonosService.setVolume(body.volume, body.room);
      broadcastSse('sonos_status', sonosService.getStatus());
      return sendJson(res, 200, { success: true, volume: body.volume, room: body.room, status: sonosService.getStatus() });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // POST /api/sonos/room-mute
  if (pathname === '/api/sonos/room-mute' && req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      await sonosService.setRoomMute(body.room, !!body.muted);
      broadcastSse('sonos_status', sonosService.getStatus());
      return sendJson(res, 200, { success: true, room: body.room, muted: !!body.muted, status: sonosService.getStatus() });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // POST /api/sonos/mute-all
  if (pathname === '/api/sonos/mute-all' && req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      await sonosService.toggleMuteAll(!!body.muted);
      broadcastSse('sonos_status', sonosService.getStatus());
      return sendJson(res, 200, { success: true, muted: !!body.muted, status: sonosService.getStatus() });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // POST /api/sonos/select-rooms
  if (pathname === '/api/sonos/select-rooms' && req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      sonosService.setSelectedRooms(body.rooms || []);
      broadcastSse('sonos_status', sonosService.getStatus());
      return sendJson(res, 200, { success: true, rooms: sonosService.config.selectedRooms, status: sonosService.getStatus() });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // POST /api/start - Compatibility endpoint for Homebridge HalloweenLights plugin
  if (pathname === '/api/start' && req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      const mode = body.mode || 'halloween';
      const state = await sceneEngine.setMode(mode, { forceStart: true, ...(body.options || {}) });
      if (body.playAudio !== false && sonosService.config.autoPlayWithScene) {
        await sonosService.playStation(sonosService.config.stationId, sonosService.config.selectedRooms);
      }
      broadcastSse('mode_update', { mode, state });
      return sendJson(res, 200, { ok: true, success: true, running: true, mode, state });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // POST /api/scenes/start - Explicit start for active scene
  if (pathname === '/api/scenes/start' && req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      const mode = body.mode || sceneEngine.currentMode || 'halloween';
      const state = await sceneEngine.setMode(mode, { forceStart: true, ...(body.options || {}) });
      broadcastSse('mode_update', { mode, state });
      return sendJson(res, 200, { success: true, mode, state });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // POST /api/stop - Compatibility endpoint for Homebridge HalloweenLights plugin
  if (pathname === '/api/stop' && req.method === 'POST') {
    try {
      await sceneEngine.stop(true);
      await sonosService.stopPlayback(true).catch(() => {});
      broadcastSse('sonos_status', sonosService.getStatus());
      return sendJson(res, 200, { ok: true, success: true, running: false });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // GET /api/teams
  if (pathname === '/api/teams' && req.method === 'GET') {
    return sendJson(res, 200, { teams: TEAMS });
  }

  // GET /api/state
  if (pathname === '/api/state' && req.method === 'GET') {
    return sendJson(res, 200, {
      activeTeam: lightService.currentTeamId,
      mode: lightService.currentMode,
      currentColor: lightService.currentLightColor,
      isCelebrating: lightService.currentMode === 'celebration',
      systemEnabled: lightService.isSystemActive(),
      hasOpenWebApp: lightService.hasOpenWebApp(),
      appRunning: lightService.isAppRunning(),
      match: lightService.currentTeamId ? espnService.getMatch(lightService.currentTeamId) : null,
      matches: espnService.getAllMatches(),
      sceneState: sceneEngine.getState(),
      sonos: sonosService.getStatus(),
      logs: lightService.logs.slice(0, 50)
    });
  }

  // GET /api/matches
  if (pathname === '/api/matches' && req.method === 'GET') {
    return sendJson(res, 200, { success: true, matches: espnService.getAllMatches() });
  }

  // POST or GET /api/matches/refresh
  if (pathname === '/api/matches/refresh' && (req.method === 'POST' || req.method === 'GET')) {
    try {
      const matches = await espnService.refreshAllGames();
      return sendJson(res, 200, { success: true, matches });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // POST /api/select-team - Arm Game Day Lights for chosen team
  if (pathname === '/api/select-team' && req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      const teamId = body.teamId;

      if (!teamId || teamId === 'none' || teamId === 'disarm') {
        await lightService.disarm();
        espnService.cancelAllPendingCelebrations();
        broadcastSse('state_update', {
          appRunning: false,
          activeTeam: null,
          mode: 'standby'
        });
        return sendJson(res, 200, { success: true, disarmed: true, appRunning: false });
      }

      if (!TEAMS[teamId]) {
        return sendJson(res, 400, { error: 'Unknown team ID' });
      }

      userConfig.general.activeTeam = teamId;
      saveConfigToFile(userConfig);
      await lightService.selectTeam(teamId, true);

      broadcastSse('state_update', {
        activeTeam: teamId,
        appRunning: lightService.isAppRunning(),
        currentColor: TEAMS[teamId].ambientRgb,
        match: espnService.getMatch(teamId)
      });

      return sendJson(res, 200, {
        success: true,
        teamId,
        appRunning: lightService.isAppRunning(),
        match: espnService.getMatch(teamId)
      });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // POST /api/webhooks/score - Generic Inbound Webhook
  if (pathname === '/api/webhooks/score' && req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      const result = espnService.handleGenericScoreWebhook(body);
      return sendJson(res, 200, {
        success: true,
        message: 'Score webhook processed',
        result
      });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  // POST /api/webhooks/espn - ESPN Inbound Webhook
  if (pathname === '/api/webhooks/espn' && req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      const result = espnService.handleEspnWebhook(body);
      return sendJson(res, 200, {
        success: true,
        message: 'ESPN webhook processed',
        result
      });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  // POST /api/simulate-score
  if (pathname === '/api/simulate-score' && req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      const teamId = body.teamId || lightService.currentTeamId;
      const match = espnService.simulateScore(teamId, body);
      return sendJson(res, 200, { success: true, match });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // POST /api/simulate-opponent-score
  if (pathname === '/api/simulate-opponent-score' && req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      const teamId = body.teamId || lightService.currentTeamId;
      const match = espnService.simulateOpponentScore(teamId);
      return sendJson(res, 200, { success: true, match });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // POST /api/reset-match
  if (pathname === '/api/reset-match' && req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      const teamId = body.teamId || lightService.currentTeamId;
      const match = espnService.resetMatch(teamId);
      return sendJson(res, 200, { success: true, match });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // POST or GET /api/test-celebration (and /api/homebridge/celebrate)
  if ((pathname === '/api/test-celebration' || pathname === '/api/homebridge/celebrate') && (req.method === 'POST' || req.method === 'GET')) {
    try {
      const body = req.method === 'POST' ? await parseJsonBody(req) : {};
      const teamId = parsedUrl.searchParams.get('team') || body.teamId || lightService.currentTeamId;
      await lightService.triggerCelebration(teamId, {
        type: 'HOMEKIT SCENE',
        summary: 'Goal Celebration triggered via Homebridge / Dashboard'
      });
      return sendJson(res, 200, { success: true, teamId, status: 1 });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // POST or GET /api/test-ambient (Restore lights to prior state)
  if ((pathname === '/api/test-ambient' || pathname === '/api/homebridge/stop') && (req.method === 'POST' || req.method === 'GET')) {
    try {
      const body = req.method === 'POST' ? await parseJsonBody(req) : {};
      const teamId = parsedUrl.searchParams.get('team') || body.teamId || lightService.currentTeamId;
      await lightService.endCelebration();
      return sendJson(res, 200, { success: true, teamId, status: 0 });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // GET /api/homebridge/status - Returns 1 if celebrating, 0 otherwise
  if (pathname === '/api/homebridge/status' && req.method === 'GET') {
    const isCelebrating = lightService.currentMode === 'celebration';
    res.writeHead(200, { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*' });
    return res.end(isCelebrating ? '1' : '0');
  }

  // POST /api/hue/discover
  if (pathname === '/api/hue/discover' && req.method === 'POST') {
    try {
      const result = await lightService.discoverHueBridges();
      return sendJson(res, 200, result);
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // POST /api/hue/pair
  if (pathname === '/api/hue/pair' && req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      const bridgeIp = body.bridgeIp || userConfig.philipsHue.bridgeIp;
      const result = await lightService.pairHueBridge(bridgeIp);
      if (result.success) {
        userConfig.philipsHue.bridgeIp = result.bridgeIp;
        userConfig.philipsHue.username = result.username;
        saveConfigToFile(userConfig);
        broadcastSse('config_update', { config: userConfig });
      }
      return sendJson(res, 200, result);
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // GET /api/hue/rooms
  if (pathname === '/api/hue/rooms' && req.method === 'GET') {
    try {
      const bridgeIp = (parsedUrl.searchParams.get('bridgeIp') || userConfig.philipsHue.bridgeIp || '').trim();
      const username = (parsedUrl.searchParams.get('username') || userConfig.philipsHue.username || '').trim();
      if (!bridgeIp || !username) {
        return sendJson(res, 400, {
          success: false,
          error: 'Missing Bridge IP or Application Key (username).'
        });
      }
      const result = await lightService.getHueRooms(bridgeIp, username);
      if (result.success) {
        userConfig.philipsHue.bridgeIp = bridgeIp;
        userConfig.philipsHue.username = username;
        saveConfigToFile(userConfig);
      }
      return sendJson(res, 200, result);
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // GET /api/hue/lights - All individual Hue lights (indoor & outdoor categorized)
  if (pathname === '/api/hue/lights' && req.method === 'GET') {
    try {
      const bridgeIp = (parsedUrl.searchParams.get('bridgeIp') || userConfig.philipsHue.bridgeIp || '').trim();
      const username = (parsedUrl.searchParams.get('username') || userConfig.philipsHue.username || '').trim();
      const result = await lightService.getHueLights(bridgeIp, username);
      return sendJson(res, result.success ? 200 : 400, result);
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // GET /api/lights/all - Discovered Philips lights & Homebridge color smart lights
  if ((pathname === '/api/lights/all' || pathname === '/api/smart-lights') && req.method === 'GET') {
    try {
      const bridgeIp = (parsedUrl.searchParams.get('bridgeIp') || userConfig.philipsHue.bridgeIp || '').trim();
      const username = (parsedUrl.searchParams.get('username') || userConfig.philipsHue.username || '').trim();
      const result = await lightService.getAllSmartLights(bridgeIp, username);
      return sendJson(res, result.success ? 200 : 400, result);
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // POST /api/hue/control - Direct Control of all configured Hue Lights
  if (pathname === '/api/hue/control' && req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      const payload = {};
      if (typeof body.on === 'boolean') payload.on = body.on;
      if (typeof body.bri === 'number') payload.bri = Math.round(body.bri);
      if (Array.isArray(body.rgb)) {
        payload.xy = rgbToXy(body.rgb[0], body.rgb[1], body.rgb[2]);
      } else if (Array.isArray(body.xy)) {
        payload.xy = body.xy;
      }
      if (body.transitiontime !== undefined) payload.transitiontime = body.transitiontime;
      if (body.alert) payload.alert = body.alert;

      const result = await lightService.dispatchToHue(payload);
      return sendJson(res, 200, { success: true, result });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // GET /api/config

  if (pathname === '/api/config' && req.method === 'GET') {
    return sendJson(res, 200, { config: userConfig });
  }

  // POST /api/config
  if (pathname === '/api/config' && req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      userConfig = {
        ...userConfig,
        ...body,
        homeAssistant: { ...userConfig.homeAssistant, ...(body.homeAssistant || {}) },
        philipsHue: { ...userConfig.philipsHue, ...(body.philipsHue || {}) },
        general: { ...userConfig.general, ...(body.general || {}) }
      };
      saveConfigToFile(userConfig);
      lightService.updateConfig(userConfig);
      if (body.general?.streamDelaySeconds !== undefined) {
        espnService.setStreamDelaySeconds(userConfig.general.streamDelaySeconds);
      }
      broadcastSse('config_update', { config: userConfig });
      return sendJson(res, 200, { success: true, config: userConfig });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // POST /api/stream-sync - Sync live stream delay by TV clock (e.g. "4:31") or seconds offset
  if (pathname === '/api/stream-sync' && req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      const teamId = body.teamId || lightService.currentTeamId;
      let syncResult = null;

      if (body.tvClock !== undefined && String(body.tvClock).trim() !== '') {
        syncResult = espnService.syncByTvClock(teamId, String(body.tvClock));
        if (!syncResult.success) {
          return sendJson(res, 400, syncResult);
        }
      } else {
        const currentDelay = espnService.getStreamDelaySeconds();
        const targetDelay = body.deltaSeconds !== undefined
          ? currentDelay + Number(body.deltaSeconds)
          : Number(body.streamDelaySeconds ?? 0);
        const applied = espnService.setStreamDelaySeconds(targetDelay);
        const match = espnService.getMatch(teamId);
        syncResult = {
          success: true,
          teamId,
          streamDelaySeconds: applied,
          liveClock: match?.liveClock || match?.clock || '',
          match
        };
      }

      userConfig.general.streamDelaySeconds = syncResult.streamDelaySeconds;
      saveConfigToFile(userConfig);
      lightService.updateConfig(userConfig);

      broadcastSse('config_update', { config: userConfig });
      broadcastSse('matches_update', {
        matches: espnService.getAllMatches(),
        activeMatch: espnService.getMatch(lightService.currentTeamId)
      });

      return sendJson(res, 200, {
        ...syncResult,
        matches: espnService.getAllMatches()
      });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // POST /api/system/toggle
  if (pathname === '/api/system/toggle' && req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      const currentVal = userConfig.general.systemEnabled !== false;
      const newVal = typeof body.systemEnabled === 'boolean' ? body.systemEnabled : !currentVal;
      userConfig.general.systemEnabled = newVal;
      saveConfigToFile(userConfig);
      lightService.updateConfig(userConfig);
      if (!newVal && lightService.currentMode === 'celebration') {
        await lightService.endCelebration();
      }
      broadcastSse('config_update', { config: userConfig });
      broadcastSse('state_update', { systemEnabled: newVal });
      return sendJson(res, 200, { success: true, systemEnabled: newVal });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // GET /api/ticker - Live ESPN Scores Ticker across NCAAF, NFL, NHL, MLB
  if (pathname === '/api/ticker' && req.method === 'GET') {
    try {
      const force = parsedUrl.searchParams.get('refresh') === 'true';
      const games = await espnService.getTickerGames(force);
      return sendJson(res, 200, { success: true, count: games.length, games });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message, games: [] });
    }
  }

  // POST /api/custom-game/arm - Select & Arm any ESPN game and team
  if (pathname === '/api/custom-game/arm' && req.method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      const rawId = String(body.teamId || body.espnId || '').trim();
      const rawName = String(body.teamName || '').toLowerCase();
      let teamKey;
      if (rawId === '152' || rawName.includes('wolfpack')) {
        teamKey = 'wolfpack';
      } else if (rawId === '7' || rawName.includes('hurricanes')) {
        teamKey = 'canes';
      } else if (rawId === '16' || rawName.includes('vikings')) {
        teamKey = 'vikings';
      } else if (rawId === '2633' || rawName.includes('volunteers')) {
        teamKey = 'vols';
      } else {
        const cleanId = rawId ? rawId.toLowerCase().replace(/[^a-z0-9_-]/g, '_') : 'custom';
        teamKey = `team_${cleanId}`;
      }

      const primaryHex = body.primaryColor || '#CC0000';
      const secondaryHex = body.secondaryColor || '#FFFFFF';
      const accentHex = body.accentColor || '#000000';
      const primaryRgb = hexToRgb(primaryHex);
      const secondaryRgb = hexToRgb(secondaryHex);
      const accentRgb = hexToRgb(accentHex);
      const primaryXy = rgbToXy(primaryRgb[0], primaryRgb[1], primaryRgb[2]);

      const sport = body.sport || 'College Football';
      const sportStr = `${sport} ${body.league || ''} ${rawName}`.toLowerCase();
      const isFootball = sportStr.includes('football') || sportStr.includes('ncaaf') || sportStr.includes('nfl');
      const isHockey = sportStr.includes('hockey') || sportStr.includes('nhl');

      let celebrationColors;
      if (teamKey === 'wolfpack') {
        celebrationColors = [
          [204, 0, 0],
          [255, 255, 255],
          [255, 30, 30],
          [255, 255, 255]
        ];
      } else if (teamKey === 'canes') {
        celebrationColors = [
          [255, 0, 0],
          [255, 255, 255],
          [200, 16, 46],
          [150, 0, 0]
        ];
      } else if (teamKey === 'vikings') {
        celebrationColors = [
          [79, 38, 131],
          [255, 198, 47],
          [125, 60, 205],
          [255, 225, 90]
        ];
      } else if (teamKey === 'vols') {
        celebrationColors = [
          [255, 130, 0],
          [255, 255, 255],
          [255, 165, 0],
          [255, 255, 255]
        ];
      } else {
        const isDark = (rgb) => !rgb || (rgb[0] < 35 && rgb[1] < 35 && rgb[2] < 35);
        const safeSecondary = isDark(secondaryRgb) ? [255, 255, 255] : secondaryRgb;
        const safeAccent = isDark(accentRgb) ? [255, 255, 255] : accentRgb;
        celebrationColors = [
          primaryRgb,
          safeSecondary,
          safeAccent,
          safeSecondary
        ];
      }

      const audioKey = isHockey
        ? 'nhl_goal_horn'
        : (teamKey === 'wolfpack'
          ? 'wolfpack_touchdown'
          : (teamKey === 'vols'
            ? 'rocky_top'
            : (teamKey === 'vikings'
              ? 'gjallarhorn'
              : (isFootball ? 'football_touchdown' : 'nhl_goal_horn'))));

      const celebrationTitle = teamKey === 'wolfpack'
        ? 'TOUCHDOWN WOLFPACK!'
        : (isFootball
          ? `${(body.teamShort || baseTeam.short || 'TEAM').toUpperCase()} TOUCHDOWN!`
          : (isHockey
            ? `${(body.teamShort || baseTeam.short || 'TEAM').toUpperCase()} GOAL!`
            : `${(body.teamShort || baseTeam.short || 'TEAM').toUpperCase()} SCORE!`));

      const celebrationTagline = teamKey === 'wolfpack'
        ? 'CARTER-FINLEY STADIUM ERUPTS! 🐺 (NC State Fight Song from 0:12)'
        : `${(body.teamName || baseTeam.name || 'TEAM').toUpperCase()} CELEBRATION! 🚨⚡`;

      const soundDescription = teamKey === 'wolfpack'
        ? 'NC State Fight Song performance (audio from 0:12)'
        : (baseTeam.celebration?.soundDescription || (isFootball ? 'Touchdown Celebration Horn' : 'Goal Horn'));

      const baseTeam = TEAMS[teamKey] || {};
      const dynamicTeam = {
        ...baseTeam,
        id: teamKey,
        name: body.teamName || baseTeam.name || 'Custom Team',
        short: body.teamShort || body.abbreviation || baseTeam.short || 'Team',
        league: body.league || baseTeam.league || 'ESPN',
        sport: sport,
        location: body.location || baseTeam.location || '',
        espnId: String(body.teamId || body.espnId || baseTeam.espnId),
        sportPath: body.sportPath || baseTeam.sportPath || 'football/college-football',
        yahooLeague: isHockey ? 'nhl' : (sport.toLowerCase().includes('college') ? 'ncaaf' : 'nfl'),
        primaryColor: primaryHex,
        secondaryColor: secondaryHex,
        accentColor: accentHex,
        ambientRgb: primaryRgb,
        ambientXy: primaryXy,
        brightness: 254,
        logo: body.logo || baseTeam.logo || '',
        celebration: {
          style: isHockey ? 'siren_strobe' : 'touchdown_burst',
          colors: celebrationColors,
          durationMs: (userConfig.general?.celebrationDurationSeconds || 20) * 1000,
          flashIntervalMs: 220,
          audioKey: audioKey,
          celebrationTitle: celebrationTitle,
          celebrationTagline: celebrationTagline,
          soundDescription: soundDescription
        },
        defaultMatch: {
          opponent: body.opponent?.name || 'Opponent',
          opponentShort: body.opponent?.abbreviation || body.opponent?.short || 'OPP',
          opponentLogo: body.opponent?.logo || '',
          homeAway: body.homeAway || 'home',
          scoreTeam: body.scoreTeam || 0,
          scoreOpponent: body.scoreOpponent || 0,
          period: body.period || '1st',
          clock: body.clock || '15:00',
          lastEvent: `Matchup: ${body.teamName} vs ${body.opponent?.name || 'Opponent'}`,
          upcomingGames: []
        }
      };

      // Register team in runtime TEAMS
      TEAMS[teamKey] = dynamicTeam;

      // Update user config
      if (!userConfig.customTeams) userConfig.customTeams = {};
      userConfig.customTeams[teamKey] = dynamicTeam;
      userConfig.general.activeTeam = teamKey;

      saveConfigToFile(userConfig);
      lightService.updateConfig(userConfig);

      // Arm lights for chosen custom team!
      await lightService.selectTeam(teamKey, true);

      // Immediately fetch live game data for this team from ESPN
      await espnService.fetchTeamGame(teamKey);

      // Broadcast updates
      broadcastSse('teams_update', { teams: TEAMS });
      broadcastSse('config_update', { config: userConfig });
      broadcastSse('state_update', {
        activeTeam: teamKey,
        currentColor: primaryRgb,
        match: espnService.getMatch(teamKey)
      });

      return sendJson(res, 200, {
        success: true,
        teamKey,
        team: dynamicTeam,
        match: espnService.getMatch(teamKey)
      });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // GET /api/ha-yaml
  if (pathname === '/api/ha-yaml' && req.method === 'GET') {
    const yaml = generateHomeAssistantYaml(userConfig);
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end(yaml);
  }

  // GET /api/logs
  if (pathname === '/api/logs' && req.method === 'GET') {
    return sendJson(res, 200, { logs: lightService.logs });
  }

  // Serve static files
  return serveStatic(req, res, pathname);
}

const server = http.createServer(handleRequest);

let PORT = parseInt(process.env.PORT, 10) || 3300;
const extraServers = [];

function startServer(portToTry) {
  server.listen(portToTry, '0.0.0.0', () => {
    console.log(`\n🏒 Smart Lights Studio Server running at: http://localhost:${portToTry}`);
    console.log(`📡 Inbound Webhook endpoint: http://localhost:${portToTry}/api/webhooks/score`);
    console.log(`📡 ESPN Webhook endpoint:    http://localhost:${portToTry}/api/webhooks/espn`);

    const mirrorPorts = [3300, 3000, 5050].filter(p => p !== portToTry);
    for (const mirrorPort of mirrorPorts) {
      const mirrorSrv = http.createServer(handleRequest);
      mirrorSrv.on('error', () => { /* Port busy or in use, ignore gracefully */ });
      mirrorSrv.listen(mirrorPort, '0.0.0.0', () => {
        console.log(`🌐 Also accessible at: http://localhost:${mirrorPort}`);
      });
      extraServers.push(mirrorSrv);
    }
  });
}

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.log(`Port ${PORT} in use, trying ${PORT + 1}...`);
    PORT++;
    startServer(PORT);
  } else {
    console.error('Server error:', err);
  }
});

startServer(PORT);


