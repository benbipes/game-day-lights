// server/sonosService.js - Real UPnP/SOAP Sonos Multi-Room Controller & Audio Sync Engine
// Supports SomaFM, Nightride FM, Classical Organ, Ambient & Holiday Streams + Real-Time Audio Beat Analysis

import { EventEmitter } from 'events';
import dgram from 'dgram';
import http from 'http';
import https from 'https';

const SONOS_SSDP_ADDR = '239.255.255.250';
const SONOS_SSDP_PORT = 1900;
const SONOS_SEARCH_TARGET = 'urn:schemas-upnp-org:device:ZonePlayer:1';

// Known Sonos Speakers on Ben's network (Auto-seeded + dynamically refreshed via SSDP & ZoneGroupTopology)
const DEFAULT_KNOWN_SPEAKERS = [
  { id: 'RINCON_949F3ED1DFAA01400', name: 'Living Room Sonos', ip: '192.168.86.193', port: 1400, model: 'Sonos Beam' },
  { id: 'RINCON_F0F6C1656A0001400', name: 'Patio', ip: '192.168.86.85', port: 1400, model: 'Sonos Beam' },
  { id: 'RINCON_5CAAFDD3108401400', name: 'Move Speaker', ip: '192.168.86.59', port: 1400, model: 'Sonos Move' },
  { id: 'RINCON_B8E937D826FA01400', name: 'Workout Room', ip: '192.168.86.95', port: 1400, model: 'Sonos Play:3' }
];

// Curated Holiday & Seasonal Audio Stations (Verified Live High-Reliability Streams)
export const HOLIDAY_STATIONS = {
  halloween: [
    {
      id: 'halloween_dark_ambient',
      name: 'SomaFM: Drone Zone (Haunted Crypt)',
      category: 'halloween',
      genre: 'Dark Ambient & Eerie Textures',
      description: 'Deep, chilling atmospheric soundscapes for a haunted house vibe',
      streamUrl: 'http://ice2.somafm.com/dronezone-128-mp3',
      sonosUri: 'x-rincon-mp3radio://ice2.somafm.com/dronezone-128-mp3',
      bpm: 72,
      vibe: 'spooky_ambient'
    },
    {
      id: 'halloween_darksynth',
      name: 'Nightride FM: Chillsynth & Horror Synth',
      category: 'halloween',
      genre: '80s Horror Synthwave / Carpenter',
      description: 'Retro 1980s John Carpenter-style analog synthwave & dark pulsing beats',
      streamUrl: 'https://stream.nightride.fm/chillsynth.mp3',
      sonosUri: 'x-rincon-mp3radio://stream.nightride.fm/chillsynth.mp3',
      bpm: 112,
      vibe: 'horror_synth'
    },
    {
      id: 'halloween_organ',
      name: 'Phantom Pipe Organ & Classical Nocturnes',
      category: 'halloween',
      genre: 'Gothic Cathedral Organ & Dark Classical',
      description: 'Dracula-style cathedral pipe organ, Bach toccatas & dramatic minor-key works',
      streamUrl: 'https://live.musopen.org:8085/streamvbr0',
      sonosUri: 'x-rincon-mp3radio://live.musopen.org:8085/streamvbr0',
      bpm: 84,
      vibe: 'gothic_organ'
    },
    {
      id: 'halloween_monster_party',
      name: 'SomaFM: Doomed (Gothic & Industrial)',
      category: 'halloween',
      genre: 'Dark Industrial & Monster Mash Vibes',
      description: 'Dark gothic industrial rhythms and haunting Halloween party energy',
      streamUrl: 'http://ice2.somafm.com/doomed-128-mp3',
      sonosUri: 'x-rincon-mp3radio://ice2.somafm.com/doomed-128-mp3',
      bpm: 120,
      vibe: 'monster_party'
    },
    {
      id: 'halloween_secret_agent',
      name: 'SomaFM: Secret Agent (Mystery Lounge)',
      category: 'halloween',
      genre: 'Spooky Spy Lounge & Vintage Mystery',
      description: 'Shadowy vintage lounge, theremins, and mysterious detective soundtracks',
      streamUrl: 'http://ice2.somafm.com/secretagent-128-mp3',
      sonosUri: 'x-rincon-mp3radio://ice2.somafm.com/secretagent-128-mp3',
      bpm: 105,
      vibe: 'mystery_lounge'
    },
    {
      id: 'halloween_party',
      name: 'Halloween Party Hits & Monster Mash',
      category: 'halloween',
      genre: 'Upbeat Halloween Party Classics',
      description: 'High-energy Halloween party hits and dark club grooves',
      streamUrl: 'http://ice2.somafm.com/doomed-128-mp3',
      sonosUri: 'x-rincon-mp3radio://ice2.somafm.com/doomed-128-mp3',
      bpm: 124,
      vibe: 'monster_party'
    }
  ],
  christmas: [
    {
      id: 'xmas_lounge',
      name: 'SomaFM: Christmas Lounge',
      category: 'christmas',
      genre: 'Chilled Holiday Grooves & Cozy Classics',
      description: 'Chilled holiday grooves, warm fireplace jazz, and classic winter lounge',
      streamUrl: 'http://ice2.somafm.com/christmas-128-mp3',
      sonosUri: 'x-rincon-mp3radio://ice2.somafm.com/christmas-128-mp3',
      bpm: 92,
      vibe: 'cozy_christmas'
    },
    {
      id: 'xmas_rocks',
      name: 'SomaFM: Christmas Rocks!',
      category: 'christmas',
      genre: 'Upbeat Indie & Rock Holiday Hits',
      description: 'Festive indie, rock, and energetic holiday favorites',
      streamUrl: 'http://ice2.somafm.com/xmasrocks-128-mp3',
      sonosUri: 'x-rincon-mp3radio://ice2.somafm.com/xmasrocks-128-mp3',
      bpm: 126,
      vibe: 'upbeat_christmas'
    },
    {
      id: 'xmas_symphony',
      name: 'SomaFM: Jolly Ol\' Soul & Classical',
      category: 'christmas',
      genre: 'Classic Holiday Soul & Orchestral',
      description: 'Timeless holiday soul, motown warmth, and traditional seasonal cheer',
      streamUrl: 'http://ice2.somafm.com/jollysoul-128-mp3',
      sonosUri: 'x-rincon-mp3radio://ice2.somafm.com/jollysoul-128-mp3',
      bpm: 98,
      vibe: 'classic_christmas'
    },
    {
      id: 'xmas_party',
      name: 'Christmas Party Hits',
      category: 'christmas',
      genre: 'Festive Holiday Party Classics',
      description: 'Upbeat holiday party favorites',
      streamUrl: 'http://ice2.somafm.com/xmasrocks-128-mp3',
      sonosUri: 'x-rincon-mp3radio://ice2.somafm.com/xmasrocks-128-mp3',
      bpm: 120,
      vibe: 'upbeat_christmas'
    },
    {
      id: 'xmas_cozy',
      name: 'Cozy Holiday Fireplace & Jazz',
      category: 'christmas',
      genre: 'Warm Acoustic & Fireplace Jazz',
      description: 'Cozy holiday lounge and smooth winter jazz',
      streamUrl: 'http://ice2.somafm.com/christmas-128-mp3',
      sonosUri: 'x-rincon-mp3radio://ice2.somafm.com/christmas-128-mp3',
      bpm: 72,
      vibe: 'cozy_christmas'
    }
  ],
  party: [
    {
      id: 'party_synthwave',
      name: 'Nightride FM: Synthwave Club',
      category: 'party',
      genre: 'High-Energy Outrun & Club Synth',
      description: 'Driving 128 BPM electronic club beats for party strobe synchronization',
      streamUrl: 'https://stream.nightride.fm/nightride.mp3',
      sonosUri: 'x-rincon-mp3radio://stream.nightride.fm/nightride.mp3',
      bpm: 128,
      vibe: 'club_synth'
    },
    {
      id: 'party_spacestation',
      name: 'SomaFM: Space Station Soma',
      category: 'party',
      genre: 'Mid-Tempo Electronica & Ambient House',
      description: 'Futuristic electronic beats and deep cosmic grooves',
      streamUrl: 'http://ice2.somafm.com/spacestation-128-mp3',
      sonosUri: 'x-rincon-mp3radio://ice2.somafm.com/spacestation-128-mp3',
      bpm: 118,
      vibe: 'electronic_groove'
    }
  ]
};

export class SonosService extends EventEmitter {
  constructor() {
    super();
    this.rooms = new Map();
    this.snapshots = new Map();
    this.activeRooms = new Set();
    this.isPlaying = false;
    this.isPaused = false;
    this.currentStation = null;
    this.monitorInterval = null;
    this.streamAbortController = null;
    this.liveAudioEnergy = 0;
    this.liveBeatPeak = false;
    this.lastBeatTime = 0;

    // Live audio telemetry from active Sonos speakers
    this.nowPlaying = {
      room: 'Living Room Sonos',
      state: 'STOPPED', // PLAYING, PAUSED_PLAYBACK, STOPPED, TRANSITIONING
      title: '',
      artist: '',
      album: '',
      albumArtUri: '',
      uri: '',
      volume: 25,
      muted: false,
      isHtaStream: false, // TV HDMI eARC stream
      estimatedBpm: 115,
      beatEnergy: 0.75,
      lastUpdated: null
    };

    this.config = {
      enabled: true,
      knownIps: DEFAULT_KNOWN_SPEAKERS.map(s => s.ip),
      selectedRooms: ['Living Room Sonos', 'Patio', 'Move Speaker', 'Workout Room'],
      volume: 25,
      roomVolumes: {
        'Living Room Sonos': 25,
        'Patio': 25,
        'Move Speaker': 25,
        'Workout Room': 25
      },
      stationId: 'halloween_dark_ambient',
      autoPlayWithScene: false
    };

    this.onPlaybackUpdate = null; // Callback for SSE broadcast
    this.onRoomsDiscovered = null;

    // Seed known speakers immediately so UI is responsive at startup
    for (const spk of DEFAULT_KNOWN_SPEAKERS) {
      this.rooms.set(spk.name, {
        ...spk,
        coordinatorIp: spk.ip,
        coordinatorUuid: spk.id,
        isCoordinator: true,
        groupMembers: [spk.name],
        volume: this.config.roomVolumes[spk.name] ?? 25,
        muted: false,
        transportState: 'STOPPED'
      });
    }
  }

  getAllStations() {
    return [
      ...HOLIDAY_STATIONS.halloween,
      ...HOLIDAY_STATIONS.christmas,
      ...HOLIDAY_STATIONS.party
    ];
  }

  getStations() {
    const map = {};
    for (const st of this.getAllStations()) {
      map[st.id] = st;
    }
    return map;
  }

  getStationById(stationId) {
    return this.getAllStations().find(s => s.id === stationId) || HOLIDAY_STATIONS.halloween[0];
  }

  getStation() {
    return this.currentStation || this.getStationById(this.config.stationId);
  }

  getNowPlaying() {
    return this.nowPlaying;
  }

  getLiveAudioMetrics() {
    return {
      bpm: this.nowPlaying.estimatedBpm || this.currentStation?.bpm || 116,
      energy: this.liveAudioEnergy > 0 ? this.liveAudioEnergy : (this.isPlaying ? 0.78 : 0.15),
      isPeak: this.liveBeatPeak
    };
  }

  isHolidayUri(uri) {
    if (!uri) return false;
    const allStations = this.getAllStations();
    return allStations.some(s => {
      const cleanUrl = s.streamUrl.replace(/^https?:\/\//, '');
      return uri.includes(cleanUrl) || uri === s.sonosUri || uri === s.streamUrl;
    });
  }

  async init() {
    try {
      await this.discover(2000);
      await this.pollNowPlaying();
    } catch (err) {
      console.warn('[SonosService] Initial discovery notice:', err.message);
    }

    // Poll speaker state every 3.5 seconds
    if (this.monitorInterval) clearInterval(this.monitorInterval);
    this.monitorInterval = setInterval(() => {
      this.pollNowPlaying().catch(() => {});
    }, 3500);
  }

  // SSDP Discovery + ZoneGroupTopology XML query
  async discover(timeoutMs = 2500) {
    const discoveredIps = new Set(DEFAULT_KNOWN_SPEAKERS.map(s => s.ip));

    await new Promise((resolve) => {
      let socket;
      try {
        socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
      } catch (e) {
        return resolve();
      }

      const searchPacket = Buffer.from(
        `M-SEARCH * HTTP/1.1\r\n` +
        `HOST: ${SONOS_SSDP_ADDR}:${SONOS_SSDP_PORT}\r\n` +
        `MAN: "ssdp:discover"\r\n` +
        `MX: 2\r\n` +
        `ST: ${SONOS_SEARCH_TARGET}\r\n\r\n`
      );

      socket.on('message', (msg, rinfo) => {
        const text = msg.toString();
        if (text.includes('Sonos') || text.includes('ZonePlayer')) {
          discoveredIps.add(rinfo.address);
        }
      });

      socket.on('error', () => {
        try { socket.close(); } catch (e) {}
        resolve();
      });

      socket.bind(0, () => {
        try {
          socket.send(searchPacket, 0, searchPacket.length, SONOS_SSDP_PORT, SONOS_SSDP_ADDR);
        } catch (e) {}
      });

      setTimeout(() => {
        try { socket.close(); } catch (e) {}
        resolve();
      }, timeoutMs);
    });

    // Query topology from first reachable speaker
    for (const ip of discoveredIps) {
      try {
        const parsed = await this.fetchZoneGroupState(ip);
        if (parsed && parsed.length > 0) {
          for (const rm of parsed) {
            const existing = this.rooms.get(rm.name) || {};
            const savedVol = this.config.roomVolumes?.[rm.name] ?? existing.volume ?? 25;
            this.rooms.set(rm.name, {
              ...existing,
              ...rm,
              volume: savedVol,
              muted: existing.muted ?? false
            });
            if (this.config.roomVolumes && this.config.roomVolumes[rm.name] === undefined) {
              this.config.roomVolumes[rm.name] = savedVol;
            }
          }
          break;
        }
      } catch (e) {
        // Try next speaker IP
      }
    }

    // Refresh live volume & mute state for each discovered room
    for (const [roomName, rm] of this.rooms.entries()) {
      try {
        const vol = await this.getVolume(rm.ip);
        const muted = await this.getMute(rm.ip);
        rm.volume = vol;
        rm.muted = muted;
        this.rooms.set(roomName, rm);
      } catch (e) {}
    }

    const roomList = this.getRooms();
    if (this.onRoomsDiscovered) {
      this.onRoomsDiscovered(roomList);
    }
    return roomList;
  }

  async fetchZoneGroupState(ip) {
    const body = `<u:GetZoneGroupState xmlns:u="urn:schemas-upnp-org:service:ZoneGroupTopology:1"></u:GetZoneGroupState>`;
    const resXml = await this.soapRequest(
      ip,
      1400,
      '/ZoneGroupTopology/Control',
      'urn:schemas-upnp-org:service:ZoneGroupTopology:1#GetZoneGroupState',
      body
    );

    const stateMatch = resXml.match(/<ZoneGroupState>([\s\S]*?)<\/ZoneGroupState>/);
    if (!stateMatch) return [];

    const innerXml = this.decodeXmlEntities(stateMatch[1]);
    const rooms = [];
    const groupRegex = /<ZoneGroup\s+Coordinator="([^"]+)"[^>]*>([\s\S]*?)<\/ZoneGroup>/g;
    let groupMatch;

    while ((groupMatch = groupRegex.exec(innerXml)) !== null) {
      const coordinatorUuid = groupMatch[1];
      const membersBlock = groupMatch[2];
      const memberRegex = /<ZoneGroupMember\s+([^>]+?)>/g;
      let memberMatch;
      const groupMembers = [];

      while ((memberMatch = memberRegex.exec(membersBlock)) !== null) {
        const attrs = memberMatch[1];
        if (attrs.includes('Invisible="1"')) continue;

        const uuid = this.extractAttr(attrs, 'UUID');
        const zoneName = this.decodeXmlEntities(this.extractAttr(attrs, 'ZoneName') || 'Sonos Room');
        const location = this.extractAttr(attrs, 'Location') || '';
        const ipMatch = location.match(/http:\/\/([\d.]+):(\d+)/);

        if (ipMatch) {
          groupMembers.push({
            id: uuid,
            name: zoneName,
            ip: ipMatch[1],
            port: parseInt(ipMatch[2], 10) || 1400,
            coordinatorUuid,
            isCoordinator: uuid === coordinatorUuid
          });
        }
      }

      const coordMember = groupMembers.find(m => m.id === coordinatorUuid) || groupMembers[0];
      const memberNames = groupMembers.map(m => m.name);

      for (const m of groupMembers) {
        rooms.push({
          ...m,
          coordinatorIp: coordMember ? coordMember.ip : m.ip,
          groupMembers: memberNames
        });
      }
    }

    return rooms;
  }

  // Poll active Sonos speaker for live Now Playing metadata, transport state & volume
  async pollNowPlaying() {
    const primaryRoomName = this.config.selectedRooms[0] || 'Living Room Sonos';
    const room = this.rooms.get(primaryRoomName) || Array.from(this.rooms.values())[0];
    if (!room) return this.nowPlaying;

    const targetIp = room.coordinatorIp || room.ip;

    try {
      // 1. Get Transport State (PLAYING, PAUSED_PLAYBACK, STOPPED)
      const transportBody = `<u:GetTransportInfo xmlns:u="urn:schemas-upnp-org:service:AVTransport:1"><InstanceID>0</InstanceID></u:GetTransportInfo>`;
      const transportXml = await this.soapRequest(
        targetIp,
        1400,
        '/MediaRenderer/AVTransport/Control',
        'urn:schemas-upnp-org:service:AVTransport:1#GetTransportInfo',
        transportBody
      );
      const stateMatch = transportXml.match(/<CurrentTransportState>([^<]+)<\/CurrentTransportState>/);
      const transportState = stateMatch ? stateMatch[1] : 'STOPPED';

      // 2. Get Position / Track Metadata
      const posBody = `<u:GetPositionInfo xmlns:u="urn:schemas-upnp-org:service:AVTransport:1"><InstanceID>0</InstanceID></u:GetPositionInfo>`;
      const posXml = await this.soapRequest(
        targetIp,
        1400,
        '/MediaRenderer/AVTransport/Control',
        'urn:schemas-upnp-org:service:AVTransport:1#GetPositionInfo',
        posBody
      );

      const trackUriMatch = posXml.match(/<TrackURI>([\s\S]*?)<\/TrackURI>/);
      const metaMatch = posXml.match(/<TrackMetaData>([\s\S]*?)<\/TrackMetaData>/);
      const trackUri = trackUriMatch ? this.decodeXmlEntities(trackUriMatch[1]) : '';
      const rawMeta = metaMatch ? this.decodeXmlEntities(metaMatch[1]) : '';

      let title = this.extractXmlTag(rawMeta, 'dc:title') || this.extractXmlTag(rawMeta, 'r:streamContent') || '';
      let artist = this.extractXmlTag(rawMeta, 'dc:creator') || '';
      let album = this.extractXmlTag(rawMeta, 'upnp:album') || '';
      let albumArtUri = this.extractXmlTag(rawMeta, 'upnp:albumArtURI') || '';

      if (albumArtUri && albumArtUri.startsWith('/')) {
        albumArtUri = `http://${targetIp}:1400${albumArtUri}`;
      }

      const isHtaStream = trackUri.startsWith('x-sonos-htastream:');
      if (isHtaStream && !title) {
        title = 'TV / HDMI Audio Stream';
        artist = room.name;
      }

      // Check if it matches one of our Holiday stations
      const matchedStation = this.getAllStations().find(st =>
        trackUri.includes(st.streamUrl.replace(/^https?:\/\//, '')) ||
        (this.currentStation && this.currentStation.id === st.id && transportState === 'PLAYING')
      );

      if (matchedStation) {
        const liveTrack = this.currentStation?.currentTrack;
        if (liveTrack) {
          title = liveTrack;
          artist = matchedStation.name;
        } else if (!title || title.includes('.mp3') || title.includes('stream')) {
          title = matchedStation.name;
          artist = matchedStation.genre;
        }
        album = matchedStation.description;
      }

      // 3. Get Volume & Mute
      const vol = await this.getVolume(room.ip);
      const muted = await this.getMute(room.ip);
      room.volume = vol;
      room.muted = muted;
      room.transportState = transportState;

      // Estimate BPM and dynamic beat energy from track/station
      const estimatedBpm = matchedStation
        ? matchedStation.bpm
        : this.estimateTrackBpm(title, artist, isHtaStream);

      const prevState = this.nowPlaying.state;
      const prevTitle = this.nowPlaying.title;

      this.nowPlaying = {
        room: room.name,
        state: transportState,
        title: title || (transportState === 'PLAYING' ? 'Live Audio Stream' : 'Idle'),
        artist: artist || (transportState === 'PLAYING' ? room.name : ''),
        album,
        albumArtUri,
        uri: trackUri,
        volume: vol,
        muted,
        isHtaStream,
        estimatedBpm,
        beatEnergy: transportState === 'PLAYING' ? (this.liveAudioEnergy > 0 ? this.liveAudioEnergy : 0.85) : 0.1,
        stationId: matchedStation ? matchedStation.id : null,
        lastUpdated: new Date().toISOString()
      };

      this.isPlaying = (transportState === 'PLAYING');
      this.isPaused = (transportState === 'PAUSED_PLAYBACK');

      if (prevState !== transportState || prevTitle !== this.nowPlaying.title) {
        this.emit('playback_change', this.nowPlaying);
        if (this.onPlaybackUpdate) {
          this.onPlaybackUpdate(this.nowPlaying);
        }
      }
    } catch (err) {
      // Keep last known state on transient timeout
    }

    return this.nowPlaying;
  }

  estimateTrackBpm(title = '', artist = '', isHtaStream = false) {
    if (isHtaStream) return 118;
    const str = `${title} ${artist}`;
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    // Map deterministically between 96 BPM and 136 BPM
    return 96 + (Math.abs(hash) % 41);
  }

  // Real-time audio beat state for SceneEngine music sync & Halloween/Christmas music pulse
  getMusicSyncFrame(nowMs = Date.now()) {
    const isPlaying = this.nowPlaying.state === 'PLAYING' || this.isPlaying;
    const bpm = this.nowPlaying.estimatedBpm || (this.currentStation?.bpm) || 116;
    const beatPeriodMs = 60000 / bpm;
    const beatPhase = (nowMs % beatPeriodMs) / beatPeriodMs; // 0.0 -> 1.0 within each beat
    const barIndex = Math.floor(nowMs / beatPeriodMs);

    // If live HTTP stream monitor is active, blend real MP3 global_gain audio energy & beat peaks!
    const hasLiveStreamEnergy = this.streamAbortController !== null && this.liveAudioEnergy > 0;
    const isOnBeat = hasLiveStreamEnergy
      ? (this.liveBeatPeak || beatPhase < 0.22)
      : (beatPhase < 0.28);

    const pulseEnvelope = Math.pow(Math.max(0, 1 - beatPhase * 1.4), 2);
    const energy = isPlaying
      ? (hasLiveStreamEnergy
        ? Math.min(1.0, Math.max(0.25, this.liveAudioEnergy * 0.8 + pulseEnvelope * 0.35))
        : (0.45 + 0.55 * pulseEnvelope))
      : 0.15;

    return {
      active: isPlaying,
      bpm,
      beatPhase,
      barIndex,
      isOnBeat,
      pulseEnvelope,
      energy,
      liveStreamActive: hasLiveStreamEnergy,
      trackTitle: this.nowPlaying.title,
      trackArtist: this.nowPlaying.artist,
      room: this.nowPlaying.room
    };
  }

  /**
   * Monitors the live HTTP MP3 audio stream to extract real-time audio energy,
   * beat peaks (from MP3 frame global_gain side-information), and ICY track metadata.
   */
  startStreamMonitor(station) {
    this.stopStreamMonitor();
    if (!station || !station.streamUrl) return;

    const controller = new AbortController();
    this.streamAbortController = controller;

    const connectStream = (url, redirectCount = 0) => {
      if (redirectCount > 3 || controller.signal.aborted) return;

      const client = url.startsWith('https:') ? https : http;
      const req = client.get(url, {
        headers: {
          'Icy-MetaData': '1',
          'User-Agent': 'Sonos/1.0 (SmartLightsStudio; AudioAnalyzer)'
        },
        signal: controller.signal
      }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          return connectStream(res.headers.location, redirectCount + 1);
        }

        const metaInt = parseInt(res.headers['icy-metaint'] || '0', 10);
        let audioBytesRead = 0;
        let metaBytesRemaining = 0;
        let metaChunks = [];

        let rollingGainAvg = 155;

        res.on('data', (chunk) => {
          if (controller.signal.aborted) return;

          let offset = 0;
          while (offset < chunk.length) {
            if (metaBytesRemaining > 0) {
              const take = Math.min(metaBytesRemaining, chunk.length - offset);
              metaChunks.push(chunk.subarray(offset, offset + take));
              offset += take;
              metaBytesRemaining -= take;

              if (metaBytesRemaining === 0) {
                const metaStr = Buffer.concat(metaChunks).toString('utf8');
                const titleMatch = metaStr.match(/StreamTitle='([^']*)'/);
                if (titleMatch && titleMatch[1] && this.currentStation) {
                  const cleanTitle = titleMatch[1].trim();
                  if (cleanTitle && this.currentStation.currentTrack !== cleanTitle) {
                    this.currentStation.currentTrack = cleanTitle;
                    this.nowPlaying.title = cleanTitle;
                    if (this.onPlaybackUpdate) {
                      this.onPlaybackUpdate(this.nowPlaying);
                    }
                  }
                }
                metaChunks = [];
              }
            } else if (metaInt > 0) {
              const remainingBeforeMeta = metaInt - audioBytesRead;
              const take = Math.min(remainingBeforeMeta, chunk.length - offset);
              const audioSlice = chunk.subarray(offset, offset + take);
              this.analyzeMp3AudioSlice(audioSlice, (avgGain, maxGain) => {
                rollingGainAvg = rollingGainAvg * 0.92 + avgGain * 0.08;
                const normEnergy = Math.max(0.05, Math.min(1.0, (avgGain - 110) / 85));
                this.liveAudioEnergy = this.liveAudioEnergy * 0.55 + normEnergy * 0.45;

                const now = Date.now();
                if (maxGain > rollingGainAvg + 10 && (now - this.lastBeatTime) > 220) {
                  this.liveBeatPeak = true;
                  this.lastBeatTime = now;
                } else if (now - this.lastBeatTime > 120) {
                  this.liveBeatPeak = false;
                }
              });

              offset += take;
              audioBytesRead += take;

              if (audioBytesRead === metaInt && offset < chunk.length) {
                const metaLenByte = chunk[offset];
                offset += 1;
                metaBytesRemaining = metaLenByte * 16;
                audioBytesRead = 0;
              }
            } else {
              const audioSlice = chunk.subarray(offset);
              this.analyzeMp3AudioSlice(audioSlice, (avgGain, maxGain) => {
                rollingGainAvg = rollingGainAvg * 0.92 + avgGain * 0.08;
                const normEnergy = Math.max(0.05, Math.min(1.0, (avgGain - 110) / 85));
                this.liveAudioEnergy = this.liveAudioEnergy * 0.55 + normEnergy * 0.45;

                const now = Date.now();
                if (maxGain > rollingGainAvg + 10 && (now - this.lastBeatTime) > 220) {
                  this.liveBeatPeak = true;
                  this.lastBeatTime = now;
                } else if (now - this.lastBeatTime > 120) {
                  this.liveBeatPeak = false;
                }
              });
              offset = chunk.length;
            }
          }
        });

        res.on('error', () => {});
      });

      req.on('error', () => {});
    };

    connectStream(station.streamUrl);
  }

  /**
   * Scans MP3 frames in a buffer slice and extracts the 8-bit `global_gain` field
   * from the MPEG-1 Layer III side information header.
   */
  analyzeMp3AudioSlice(buf, callback) {
    if (!buf || buf.length < 16) return;
    let gainsSum = 0;
    let maxGain = 0;
    let count = 0;

    for (let i = 0; i < buf.length - 12; i++) {
      if (buf[i] === 0xFF && (buf[i + 1] & 0xE0) === 0xE0) {
        const version = (buf[i + 1] >> 3) & 0x03;
        const layer = (buf[i + 1] >> 1) & 0x03;
        const bitrateIdx = (buf[i + 2] >> 4) & 0x0F;
        const sampleIdx = (buf[i + 2] >> 2) & 0x03;
        if (version === 3 && layer === 1 && bitrateIdx > 0 && bitrateIdx < 15 && sampleIdx < 3) {
          const hasCrc = (buf[i + 1] & 0x01) === 0;
          const sideInfoOffset = i + 4 + (hasCrc ? 2 : 0);
          if (sideInfoOffset + 5 < buf.length) {
            const b2 = buf[sideInfoOffset + 2];
            const b3 = buf[sideInfoOffset + 3];
            const b4 = buf[sideInfoOffset + 4];
            const globalGain = ((b2 & 0x01) << 7) | ((b3 & 0xFE) >> 1);
            const globalGainCh1 = ((b3 & 0x01) << 7) | ((b4 & 0xFE) >> 1);
            const g = Math.max(globalGain, globalGainCh1);

            if (g >= 80 && g <= 230) {
              gainsSum += g;
              if (g > maxGain) maxGain = g;
              count++;
              i += 36;
            }
          }
        }
      }
    }

    if (count > 0) {
      callback(gainsSum / count, maxGain);
    }
  }

  stopStreamMonitor() {
    if (this.streamAbortController) {
      try {
        this.streamAbortController.abort();
      } catch (e) {}
      this.streamAbortController = null;
    }
    this.liveAudioEnergy = 0;
    this.liveBeatPeak = false;
  }

  // Save current state of target speakers before starting holiday stream so we can restore afterwards
  async snapshotTargetRooms(roomNames) {
    for (const name of roomNames) {
      const room = this.rooms.get(name);
      if (!room) continue;
      try {
        const ip = room.coordinatorIp || room.ip;
        const posBody = `<u:GetPositionInfo xmlns:u="urn:schemas-upnp-org:service:AVTransport:1"><InstanceID>0</InstanceID></u:GetPositionInfo>`;
        const posXml = await this.soapRequest(ip, 1400, '/MediaRenderer/AVTransport/Control', 'urn:schemas-upnp-org:service:AVTransport:1#GetPositionInfo', posBody);
        const uriMatch = posXml.match(/<TrackURI>([\s\S]*?)<\/TrackURI>/);
        const metaMatch = posXml.match(/<TrackMetaData>([\s\S]*?)<\/TrackMetaData>/);

        const transBody = `<u:GetTransportInfo xmlns:u="urn:schemas-upnp-org:service:AVTransport:1"><InstanceID>0</InstanceID></u:GetTransportInfo>`;
        const transXml = await this.soapRequest(ip, 1400, '/MediaRenderer/AVTransport/Control', 'urn:schemas-upnp-org:service:AVTransport:1#GetTransportInfo', transBody);
        const stateMatch = transXml.match(/<CurrentTransportState>([^<]+)<\/CurrentTransportState>/);

        const vol = await this.getVolume(room.ip);
        const currentUri = uriMatch ? this.decodeXmlEntities(uriMatch[1]) : '';

        // Never overwrite a clean pre-holiday snapshot with a holiday stream URL
        if (this.snapshots.has(name) && this.isHolidayUri(currentUri)) {
          continue;
        }

        if (!this.isHolidayUri(currentUri)) {
          this.snapshots.set(name, {
            ip: room.ip,
            coordinatorIp: ip,
            uri: currentUri,
            metadata: metaMatch ? this.decodeXmlEntities(metaMatch[1]) : '',
            transportState: stateMatch ? stateMatch[1] : 'STOPPED',
            volume: vol
          });
        }
      } catch (e) {}
    }
  }

  // Play a curated holiday / party station on selected Sonos rooms
  async playStation(stationId, targetRooms = null, volume = null) {
    const station = this.getStationById(stationId || this.config.stationId);
    const rooms = Array.isArray(targetRooms) && targetRooms.length > 0
      ? targetRooms
      : this.config.selectedRooms;

    this.config.stationId = station.id;
    if (Array.isArray(targetRooms) && targetRooms.length > 0) {
      this.config.selectedRooms = targetRooms;
    }
    if (volume !== null && volume !== undefined) {
      this.config.volume = Number(volume);
    }

    await this.snapshotTargetRooms(rooms);

    const didlMetadata = this.buildRadioDidlMetadata(station);
    const escapedMeta = this.encodeXmlEntities(didlMetadata);
    const results = [];

    for (const roomName of rooms) {
      const room = this.rooms.get(roomName);
      if (!room) continue;

      this.activeRooms.add(roomName);
      const targetIp = room.ip;

      try {
        // 1. If speaker is slaved to another group, make it standalone coordinator first
        if (room.coordinatorUuid && room.id && room.coordinatorUuid !== room.id) {
          const standaloneBody = `<u:BecomeCoordinatorOfStandaloneGroup xmlns:u="urn:schemas-upnp-org:service:AVTransport:1"><InstanceID>0</InstanceID></u:BecomeCoordinatorOfStandaloneGroup>`;
          await this.soapRequest(
            targetIp,
            1400,
            '/MediaRenderer/AVTransport/Control',
            'urn:schemas-upnp-org:service:AVTransport:1#BecomeCoordinatorOfStandaloneGroup',
            standaloneBody
          ).catch(() => {});
          room.coordinatorIp = room.ip;
          room.coordinatorUuid = room.id;
          room.isCoordinator = true;
        }

        // 2. Set individual room volume
        const roomVol = (volume !== null && volume !== undefined)
          ? Number(volume)
          : (this.config.roomVolumes?.[roomName] ?? this.config.volume ?? 25);
        await this.setVolume(roomVol, roomName);

        // 3. Load Radio Stream URI
        const setUriBody =
          `<u:SetAVTransportURI xmlns:u="urn:schemas-upnp-org:service:AVTransport:1">` +
          `<InstanceID>0</InstanceID>` +
          `<CurrentURI>${this.encodeXmlEntities(station.sonosUri)}</CurrentURI>` +
          `<CurrentURIMetaData>${escapedMeta}</CurrentURIMetaData>` +
          `</u:SetAVTransportURI>`;

        await this.soapRequest(
          targetIp,
          1400,
          '/MediaRenderer/AVTransport/Control',
          'urn:schemas-upnp-org:service:AVTransport:1#SetAVTransportURI',
          setUriBody
        );

        // 4. Send Play command
        const playBody = `<u:Play xmlns:u="urn:schemas-upnp-org:service:AVTransport:1"><InstanceID>0</InstanceID><Speed>1</Speed></u:Play>`;
        await this.soapRequest(
          targetIp,
          1400,
          '/MediaRenderer/AVTransport/Control',
          'urn:schemas-upnp-org:service:AVTransport:1#Play',
          playBody
        );

        room.transportState = 'PLAYING';
        results.push({ room: roomName, ip: targetIp, success: true, volume: roomVol });
      } catch (err) {
        // Fallback: try direct HTTP MP3 URI if x-rincon-mp3radio is rejected by a model
        try {
          const fallbackBody =
            `<u:SetAVTransportURI xmlns:u="urn:schemas-upnp-org:service:AVTransport:1">` +
            `<InstanceID>0</InstanceID>` +
            `<CurrentURI>${this.encodeXmlEntities(station.streamUrl)}</CurrentURI>` +
            `<CurrentURIMetaData></CurrentURIMetaData>` +
            `</u:SetAVTransportURI>`;
          await this.soapRequest(targetIp, 1400, '/MediaRenderer/AVTransport/Control', 'urn:schemas-upnp-org:service:AVTransport:1#SetAVTransportURI', fallbackBody);

          const playBody = `<u:Play xmlns:u="urn:schemas-upnp-org:service:AVTransport:1"><InstanceID>0</InstanceID><Speed>1</Speed></u:Play>`;
          await this.soapRequest(targetIp, 1400, '/MediaRenderer/AVTransport/Control', 'urn:schemas-upnp-org:service:AVTransport:1#Play', playBody);
          room.transportState = 'PLAYING';
          results.push({ room: roomName, ip: targetIp, success: true, fallback: true });
        } catch (fallbackErr) {
          results.push({ room: roomName, ip: targetIp, success: false, error: fallbackErr.message });
        }
      }
    }

    this.currentStation = { ...station, currentTrack: null };
    this.isPlaying = results.some(r => r.success);
    this.isPaused = false;

    if (this.isPlaying) {
      this.startStreamMonitor(station);
    }

    await this.pollNowPlaying();
    return { station, results };
  }

  // Stop playback and optionally restore previous speaker state
  async stopPlayback(restoreState = true) {
    this.stopStreamMonitor();
    if (!this.isPlaying && (!this.activeRooms || this.activeRooms.length === 0)) {
      return;
    }

    const stopBody = `<u:Stop xmlns:u="urn:schemas-upnp-org:service:AVTransport:1"><InstanceID>0</InstanceID></u:Stop>`;
    const pauseBody = `<u:Pause xmlns:u="urn:schemas-upnp-org:service:AVTransport:1"><InstanceID>0</InstanceID></u:Pause>`;

    // Collect every room that could possibly be playing
    const roomsToStop = new Set([
      ...this.activeRooms,
      ...this.snapshots.keys(),
      ...(this.config.selectedRooms || [])
    ]);

    for (const [roomName, rm] of this.rooms.entries()) {
      if (rm.transportState === 'PLAYING' || rm.transportState === 'TRANSITIONING') {
        roomsToStop.add(roomName);
      }
    }

    for (const roomName of roomsToStop) {
      const room = this.rooms.get(roomName);
      if (!room) continue;

      const ipsToStop = new Set([room.ip]);
      if (room.coordinatorIp && room.coordinatorIp !== room.ip) {
        ipsToStop.add(room.coordinatorIp);
      }

      for (const ip of ipsToStop) {
        try {
          await this.soapRequest(ip, 1400, '/MediaRenderer/AVTransport/Control', 'urn:schemas-upnp-org:service:AVTransport:1#Pause', pauseBody).catch(() => {});
          await this.soapRequest(ip, 1400, '/MediaRenderer/AVTransport/Control', 'urn:schemas-upnp-org:service:AVTransport:1#Stop', stopBody).catch(() => {});
        } catch (e) {}
      }

      // Restore previous non-holiday URI and volume if requested
      if (restoreState && this.snapshots.has(roomName)) {
        const snap = this.snapshots.get(roomName);
        if (snap.volume !== undefined) {
          await this.setVolume(snap.volume, roomName).catch(() => {});
        }
        if (snap.uri && !this.isHolidayUri(snap.uri) && !snap.uri.startsWith('x-rincon:')) {
          const restoreUriBody =
            `<u:SetAVTransportURI xmlns:u="urn:schemas-upnp-org:service:AVTransport:1">` +
            `<InstanceID>0</InstanceID>` +
            `<CurrentURI>${this.encodeXmlEntities(snap.uri)}</CurrentURI>` +
            `<CurrentURIMetaData>${this.encodeXmlEntities(snap.metadata || '')}</CurrentURIMetaData>` +
            `</u:SetAVTransportURI>`;
          await this.soapRequest(room.ip, 1400, '/MediaRenderer/AVTransport/Control', 'urn:schemas-upnp-org:service:AVTransport:1#SetAVTransportURI', restoreUriBody).catch(() => {});
        }
      }

      // Verify speaker actually stopped; if still PLAYING, force Stop again
      for (const ip of ipsToStop) {
        try {
          const transBody = `<u:GetTransportInfo xmlns:u="urn:schemas-upnp-org:service:AVTransport:1"><InstanceID>0</InstanceID></u:GetTransportInfo>`;
          const transXml = await this.soapRequest(ip, 1400, '/MediaRenderer/AVTransport/Control', 'urn:schemas-upnp-org:service:AVTransport:1#GetTransportInfo', transBody);
          if (transXml.includes('<CurrentTransportState>PLAYING</CurrentTransportState>') ||
              transXml.includes('<CurrentTransportState>TRANSITIONING</CurrentTransportState>')) {
            await this.soapRequest(ip, 1400, '/MediaRenderer/AVTransport/Control', 'urn:schemas-upnp-org:service:AVTransport:1#Stop', stopBody).catch(() => {});
          }
        } catch (e) {}
      }

      room.transportState = 'STOPPED';
    }

    this.snapshots.clear();
    this.activeRooms.clear();
    this.isPlaying = false;
    this.isPaused = false;
    this.currentStation = null;
    await this.pollNowPlaying();
    return { stopped: true };
  }

  async pause() {
    this.stopStreamMonitor();
    const pauseBody = `<u:Pause xmlns:u="urn:schemas-upnp-org:service:AVTransport:1"><InstanceID>0</InstanceID></u:Pause>`;
    const stopBody = `<u:Stop xmlns:u="urn:schemas-upnp-org:service:AVTransport:1"><InstanceID>0</InstanceID></u:Stop>`;

    const targetRooms = this.activeRooms.size > 0
      ? Array.from(this.activeRooms)
      : (this.config.selectedRooms || ['Living Room Sonos']);

    for (const roomName of targetRooms) {
      const room = this.rooms.get(roomName);
      if (!room) continue;
      const ip = room.coordinatorIp || room.ip;
      try {
        await this.soapRequest(ip, 1400, '/MediaRenderer/AVTransport/Control', 'urn:schemas-upnp-org:service:AVTransport:1#Pause', pauseBody);
      } catch (e) {
        // Live radio streams that don't support Pause can be stopped without clearing snapshots
        await this.soapRequest(ip, 1400, '/MediaRenderer/AVTransport/Control', 'urn:schemas-upnp-org:service:AVTransport:1#Stop', stopBody).catch(() => {});
      }
      room.transportState = 'PAUSED_PLAYBACK';
    }
    this.isPlaying = false;
    this.isPaused = true;
    await this.pollNowPlaying();
    return { isPlaying: false, isPaused: true };
  }

  async resume() {
    const playBody = `<u:Play xmlns:u="urn:schemas-upnp-org:service:AVTransport:1"><InstanceID>0</InstanceID><Speed>1</Speed></u:Play>`;
    const targetRooms = this.activeRooms.size > 0
      ? Array.from(this.activeRooms)
      : (this.config.selectedRooms || ['Living Room Sonos']);

    let anyResumed = false;
    for (const roomName of targetRooms) {
      const room = this.rooms.get(roomName);
      if (!room) continue;
      const ip = room.coordinatorIp || room.ip;
      try {
        await this.soapRequest(ip, 1400, '/MediaRenderer/AVTransport/Control', 'urn:schemas-upnp-org:service:AVTransport:1#Play', playBody);
        room.transportState = 'PLAYING';
        anyResumed = true;
      } catch (e) {}
    }

    if (!anyResumed && this.config.stationId) {
      return await this.playStation(this.config.stationId, targetRooms);
    }

    this.isPlaying = true;
    this.isPaused = false;
    if (this.currentStation) {
      this.startStreamMonitor(this.currentStation);
    }
    await this.pollNowPlaying();
    return { isPlaying: true, isPaused: false };
  }

  // Skip to Next Station (if in Holiday/Party radio mode) or Next Track on Sonos queue
  async next(category = null) {
    const currentCat = category || this.currentStation?.category;
    if (currentCat && HOLIDAY_STATIONS[currentCat]) {
      const list = HOLIDAY_STATIONS[currentCat];
      const currentId = this.currentStation?.id || this.config.stationId;
      const idx = list.findIndex(s => s.id === currentId);
      const nextStation = list[(idx + 1) % list.length];
      this.config.stationId = nextStation.id;
      const targetRooms = this.activeRooms.size > 0 ? Array.from(this.activeRooms) : this.config.selectedRooms;
      return await this.playStation(nextStation.id, targetRooms);
    }

    // If playing regular Sonos queue / Spotify / Apple Music, send UPnP Next
    const primaryRoomName = this.config.selectedRooms[0] || 'Living Room Sonos';
    const room = this.rooms.get(primaryRoomName);
    if (room) {
      const ip = room.coordinatorIp || room.ip;
      const nextBody = `<u:Next xmlns:u="urn:schemas-upnp-org:service:AVTransport:1"><InstanceID>0</InstanceID></u:Next>`;
      await this.soapRequest(ip, 1400, '/MediaRenderer/AVTransport/Control', 'urn:schemas-upnp-org:service:AVTransport:1#Next', nextBody).catch(() => {});
      await this.pollNowPlaying();
    }
    return { status: this.getStatus() };
  }

  // Previous Station (if in Holiday/Party radio mode) or Previous Track on Sonos queue
  async previous(category = null) {
    const currentCat = category || this.currentStation?.category;
    if (currentCat && HOLIDAY_STATIONS[currentCat]) {
      const list = HOLIDAY_STATIONS[currentCat];
      const currentId = this.currentStation?.id || this.config.stationId;
      const idx = list.findIndex(s => s.id === currentId);
      const prevStation = list[(idx - 1 + list.length) % list.length];
      this.config.stationId = prevStation.id;
      const targetRooms = this.activeRooms.size > 0 ? Array.from(this.activeRooms) : this.config.selectedRooms;
      return await this.playStation(prevStation.id, targetRooms);
    }

    const primaryRoomName = this.config.selectedRooms[0] || 'Living Room Sonos';
    const room = this.rooms.get(primaryRoomName);
    if (room) {
      const ip = room.coordinatorIp || room.ip;
      const prevBody = `<u:Previous xmlns:u="urn:schemas-upnp-org:service:AVTransport:1"><InstanceID>0</InstanceID></u:Previous>`;
      await this.soapRequest(ip, 1400, '/MediaRenderer/AVTransport/Control', 'urn:schemas-upnp-org:service:AVTransport:1#Previous', prevBody).catch(() => {});
      await this.pollNowPlaying();
    }
    return { status: this.getStatus() };
  }

  async getVolume(ip) {
    const body =
      `<u:GetVolume xmlns:u="urn:schemas-upnp-org:service:RenderingControl:1">` +
      `<InstanceID>0</InstanceID>` +
      `<Channel>Master</Channel>` +
      `</u:GetVolume>`;
    const xml = await this.soapRequest(
      ip,
      1400,
      '/MediaRenderer/RenderingControl/Control',
      'urn:schemas-upnp-org:service:RenderingControl:1#GetVolume',
      body
    );
    const match = xml.match(/<CurrentVolume>(\d+)<\/CurrentVolume>/);
    return match ? parseInt(match[1], 10) : 25;
  }

  async getMute(ip) {
    const body =
      `<u:GetMute xmlns:u="urn:schemas-upnp-org:service:RenderingControl:1">` +
      `<InstanceID>0</InstanceID>` +
      `<Channel>Master</Channel>` +
      `</u:GetMute>`;
    const xml = await this.soapRequest(
      ip,
      1400,
      '/MediaRenderer/RenderingControl/Control',
      'urn:schemas-upnp-org:service:RenderingControl:1#GetMute',
      body
    );
    const match = xml.match(/<CurrentMute>(\d+)<\/CurrentMute>/);
    return match ? match[1] === '1' : false;
  }

  async setVolume(volume, roomName = null) {
    const clamped = Math.max(0, Math.min(100, Math.round(Number(volume) || 20)));
    if (!this.config.roomVolumes) this.config.roomVolumes = {};

    const targets = roomName ? [roomName] : this.config.selectedRooms;
    if (!roomName) {
      this.config.volume = clamped;
    }

    for (const name of targets) {
      this.config.roomVolumes[name] = clamped;
      const room = this.rooms.get(name);
      if (!room) continue;
      const body =
        `<u:SetVolume xmlns:u="urn:schemas-upnp-org:service:RenderingControl:1">` +
        `<InstanceID>0</InstanceID>` +
        `<Channel>Master</Channel>` +
        `<DesiredVolume>${clamped}</DesiredVolume>` +
        `</u:SetVolume>`;
      try {
        await this.soapRequest(
          room.ip,
          1400,
          '/MediaRenderer/RenderingControl/Control',
          'urn:schemas-upnp-org:service:RenderingControl:1#SetVolume',
          body
        );
        room.volume = clamped;
      } catch (e) {}
    }

    if (!roomName || roomName === this.nowPlaying.room) {
      this.nowPlaying.volume = clamped;
    }
    return clamped;
  }

  async setRoomVolume(roomName, volume) {
    return await this.setVolume(volume, roomName);
  }

  async setRoomMute(roomName, muted) {
    const room = this.rooms.get(roomName);
    if (!room) return false;
    const muteVal = muted ? 1 : 0;
    const body =
      `<u:SetMute xmlns:u="urn:schemas-upnp-org:service:RenderingControl:1">` +
      `<InstanceID>0</InstanceID>` +
      `<Channel>Master</Channel>` +
      `<DesiredMute>${muteVal}</DesiredMute>` +
      `</u:SetMute>`;
    try {
      await this.soapRequest(
        room.ip,
        1400,
        '/MediaRenderer/RenderingControl/Control',
        'urn:schemas-upnp-org:service:RenderingControl:1#SetMute',
        body
      );
      room.muted = !!muted;
      if (roomName === this.nowPlaying.room) {
        this.nowPlaying.muted = !!muted;
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  async toggleMuteAll(muted) {
    const targets = this.config.selectedRooms.length > 0
      ? this.config.selectedRooms
      : Array.from(this.rooms.keys());
    for (const name of targets) {
      await this.setRoomMute(name, muted);
    }
    return { muted: !!muted };
  }

  setSelectedRooms(rooms) {
    if (Array.isArray(rooms)) {
      this.config.selectedRooms = rooms;
    }
    return this.config.selectedRooms;
  }

  getRooms() {
    const selectedSet = new Set(this.config.selectedRooms || []);
    return Array.from(this.rooms.values()).map(r => ({
      ...r,
      selected: selectedSet.has(r.name),
      configuredVolume: this.config.roomVolumes?.[r.name] ?? r.volume ?? 25
    }));
  }

  getStatus() {
    return {
      enabled: this.config.enabled !== false,
      selectedRooms: this.config.selectedRooms || [],
      isPlaying: this.isPlaying,
      isPaused: this.isPaused,
      currentStation: this.currentStation,
      nowPlaying: this.nowPlaying,
      config: this.config,
      rooms: this.getRooms(),
      stations: HOLIDAY_STATIONS
    };
  }

  buildRadioDidlMetadata(station) {
    return (
      `<DIDL-Lite xmlns:dc="http://purl.org/dc/elements/1.1/" ` +
      `xmlns:upnp="urn:schemas-upnp-org:metadata-1-0/upnp/" ` +
      `xmlns:r="urn:schemas-rinconnetworks-com:metadata-1-0/" ` +
      `xmlns="urn:schemas-upnp-org:metadata-1-0/DIDL-Lite/">` +
      `<item id="R:0/0/0" parentID="R:0/0" restricted="true">` +
      `<dc:title>${station.name}</dc:title>` +
      `<upnp:class>object.item.audioItem.audioBroadcast</upnp:class>` +
      `<desc id="cdudn" nameSpace="urn:schemas-rinconnetworks-com:metadata-1-0/">SA_RINCON65031_</desc>` +
      `</item>` +
      `</DIDL-Lite>`
    );
  }

  soapRequest(ip, port, path, soapAction, bodyXml, timeoutMs = 2500) {
    const envelope =
      `<?xml version="1.0" encoding="utf-8"?>` +
      `<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/">` +
      `<s:Body>${bodyXml}</s:Body>` +
      `</s:Envelope>`;

    return new Promise((resolve, reject) => {
      const req = http.request(
        {
          hostname: ip,
          port: port || 1400,
          path,
          method: 'POST',
          timeout: timeoutMs,
          headers: {
            'Content-Type': 'text/xml; charset="utf-8"',
            'SOAPACTION': `"${soapAction}"`,
            'Content-Length': Buffer.byteLength(envelope)
          }
        },
        (res) => {
          let data = '';
          res.on('data', chunk => { data += chunk; });
          res.on('end', () => {
            if (res.statusCode >= 200 && res.statusCode < 300) {
              resolve(data);
            } else {
              reject(new Error(`Sonos SOAP HTTP ${res.statusCode}`));
            }
          });
        }
      );

      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Sonos SOAP request timed out'));
      });
      req.on('error', reject);
      req.write(envelope);
      req.end();
    });
  }

  extractAttr(str, attrName) {
    const regex = new RegExp(`${attrName}="([^"]*)"`);
    const m = str.match(regex);
    return m ? m[1] : '';
  }

  extractXmlTag(xml, tag) {
    const regex = new RegExp(`<${tag}(?=[\\s>])[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
    const m = xml.match(regex);
    return m ? this.decodeXmlEntities(m[1].trim()) : '';
  }

  decodeXmlEntities(str) {
    if (!str) return '';
    return str
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, '&');
  }

  encodeXmlEntities(str) {
    if (!str) return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }
}
