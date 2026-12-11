// app.js - Game Day Lights Client Engine, Web Audio Synthesizer & Interactive Controller

// ==========================================================================
// YouTube Celebration Audio Engine (Canes, Tennessee, NC State & Minnesota Vikings)
// Canes: Video 6yP1tcy9a10 starting at 1:06 (66s)
// Tennessee: Video 7f3yfEocubs starting at 0:42
// NC State: Video kENBfEHJUCc starting at 0:12
// Minnesota Vikings: Video sv0XGMCeU-I starting at 0:11
// ==========================================================================
let tennesseeYtPlayer = null;
let isTennesseeYtReady = false;
let ytTennesseePlayPending = false;

let wolfpackYtPlayer = null;
let isWolfpackYtReady = false;
let ytWolfpackPlayPending = false;

let vikingsYtPlayer = null;
let isVikingsYtReady = false;
let ytVikingsPlayPending = false;

let canesYtPlayer = null;
let isCanesYtReady = false;
let ytCanesPlayPending = false;

function initCelebrationYouTubePlayers() {
  const mountPlayers = () => {
    if (typeof YT === 'undefined' || !YT.Player) return;

    // 1. Tennessee "Rocky Top" Player
    if (!tennesseeYtPlayer) {
      try {
        tennesseeYtPlayer = new YT.Player('yt-player-rocky-top', {
          width: '280',
          height: '158',
          videoId: '7f3yfEocubs',
          playerVars: {
            start: 42,
            autoplay: 0,
            controls: 1,
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            enablejsapi: 1,
            origin: (window.location.origin && window.location.origin !== 'null') ? window.location.origin : undefined
          },
          events: {
            onReady: (event) => {
              isTennesseeYtReady = true;
              try {
                event.target.seekTo(42, true);
                event.target.pauseVideo();
              } catch (e) {}
              if (ytTennesseePlayPending) {
                ytTennesseePlayPending = false;
                playTennesseeYouTubeAudio();
              }
            },
            onError: (err) => {
              console.warn('[GameDay] Tennessee YouTube Player notice:', err);
            }
          }
        });
      } catch (e) {
        console.warn('[GameDay] Error mounting Tennessee player:', e);
      }
    }

    // 2. NC State Fight Song Player
    if (!wolfpackYtPlayer) {
      try {
        wolfpackYtPlayer = new YT.Player('yt-player-wolfpack', {
          width: '280',
          height: '158',
          videoId: 'kENBfEHJUCc',
          playerVars: {
            start: 12,
            autoplay: 0,
            controls: 1,
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            enablejsapi: 1,
            origin: (window.location.origin && window.location.origin !== 'null') ? window.location.origin : undefined
          },
          events: {
            onReady: (event) => {
              isWolfpackYtReady = true;
              try {
                event.target.seekTo(12, true);
                event.target.pauseVideo();
              } catch (e) {}
              if (ytWolfpackPlayPending) {
                ytWolfpackPlayPending = false;
                playWolfpackYouTubeAudio();
              }
            },
            onError: (err) => {
              console.warn('[GameDay] NC State YouTube Player notice:', err);
            }
          }
        });
      } catch (e) {
        console.warn('[GameDay] Error mounting NC State player:', e);
      }
    }

    // 3. Minnesota Vikings "Skol Vikings" Player
    if (!vikingsYtPlayer) {
      try {
        vikingsYtPlayer = new YT.Player('yt-player-vikings', {
          width: '280',
          height: '158',
          videoId: 'sv0XGMCeU-I',
          playerVars: {
            start: 11,
            autoplay: 0,
            controls: 1,
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            enablejsapi: 1,
            origin: (window.location.origin && window.location.origin !== 'null') ? window.location.origin : undefined
          },
          events: {
            onReady: (event) => {
              isVikingsYtReady = true;
              try {
                event.target.seekTo(11, true);
                event.target.pauseVideo();
              } catch (e) {}
              if (ytVikingsPlayPending) {
                ytVikingsPlayPending = false;
                playVikingsYouTubeAudio();
              }
            },
            onError: (err) => {
              console.warn('[GameDay] Vikings YouTube Player notice:', err);
            }
          }
        });
      } catch (e) {
        console.warn('[GameDay] Error mounting Vikings player:', e);
      }
    }

    // 4. Carolina Hurricanes "Rock You Like A Hurricane" Player
    if (!canesYtPlayer) {
      try {
        canesYtPlayer = new YT.Player('yt-player-canes', {
          width: '280',
          height: '158',
          videoId: '6yP1tcy9a10',
          playerVars: {
            start: 66,
            autoplay: 0,
            controls: 1,
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            enablejsapi: 1,
            origin: (window.location.origin && window.location.origin !== 'null') ? window.location.origin : undefined
          },
          events: {
            onReady: (event) => {
              isCanesYtReady = true;
              try {
                event.target.seekTo(66, true);
                event.target.pauseVideo();
              } catch (e) {}
              if (ytCanesPlayPending) {
                ytCanesPlayPending = false;
                playCanesYouTubeAudio();
              }
            },
            onError: (err) => {
              console.warn('[GameDay] Canes YouTube Player notice:', err);
            }
          }
        });
      } catch (e) {
        console.warn('[GameDay] Error mounting Canes player:', e);
      }
    }
  };

  if (window.YT && window.YT.Player) {
    mountPlayers();
  } else {
    const prevOnReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function() {
      if (typeof prevOnReady === 'function') prevOnReady();
      mountPlayers();
    };
  }
}

// Backwards-compatible alias for init
const initRockyTopYouTubePlayer = initCelebrationYouTubePlayers;

function playTennesseeYouTubeAudio() {
  if (typeof state !== 'undefined' && state.sound && !state.sound.enabled) return;

  // Pause other players if active
  if (wolfpackYtPlayer && typeof wolfpackYtPlayer.pauseVideo === 'function') {
    try {
      wolfpackYtPlayer.pauseVideo();
      wolfpackYtPlayer.seekTo(12, true);
    } catch (e) {}
  }
  if (vikingsYtPlayer && typeof vikingsYtPlayer.pauseVideo === 'function') {
    try {
      vikingsYtPlayer.pauseVideo();
      vikingsYtPlayer.seekTo(11, true);
    } catch (e) {}
  }
  if (canesYtPlayer && typeof canesYtPlayer.pauseVideo === 'function') {
    try {
      canesYtPlayer.pauseVideo();
      canesYtPlayer.seekTo(66, true);
    } catch (e) {}
  }

  const widget = document.getElementById('yt-celebration-widget') || document.getElementById('yt-rocky-top-widget');
  const frameRockyTop = document.getElementById('yt-player-rocky-top');
  const frameWolfpack = document.getElementById('yt-player-wolfpack');
  const frameVikings = document.getElementById('yt-player-vikings');
  const frameCanes = document.getElementById('yt-player-canes');
  const badge = document.getElementById('yt-widget-badge');
  const title = document.getElementById('yt-widget-title');
  const status = document.getElementById('yt-widget-status');
  const source = document.getElementById('yt-widget-source');

  if (widget) {
    widget.classList.remove('yt-theme-wolfpack', 'yt-theme-vikings', 'yt-theme-canes');
    widget.classList.add('yt-theme-vols');
    widget.classList.remove('yt-hidden');
    widget.classList.add('yt-active');
  }

  if (badge) badge.textContent = '🍊 LIVE CELEBRATION AUDIO';
  if (title) title.textContent = 'The Osborne Brothers — "Rocky Top" (0:42)';
  if (status) status.textContent = 'Playing from 0:42';
  if (source) source.textContent = 'YouTube: 7f3yfEocubs';

  if (frameRockyTop) frameRockyTop.style.display = 'block';
  if (frameWolfpack) frameWolfpack.style.display = 'none';
  if (frameVikings) frameVikings.style.display = 'none';
  if (frameCanes) frameCanes.style.display = 'none';

  if (tennesseeYtPlayer && isTennesseeYtReady && typeof tennesseeYtPlayer.seekTo === 'function') {
    try {
      tennesseeYtPlayer.seekTo(42, true);
      tennesseeYtPlayer.unMute();
      tennesseeYtPlayer.setVolume(100);
      tennesseeYtPlayer.playVideo();
    } catch (e) {
      console.warn('[GameDay] Playback attempt error:', e);
    }
  } else {
    ytTennesseePlayPending = true;
  }
}

function playWolfpackYouTubeAudio() {
  if (typeof state !== 'undefined' && state.sound && !state.sound.enabled) return;

  // Pause other players if active
  if (tennesseeYtPlayer && typeof tennesseeYtPlayer.pauseVideo === 'function') {
    try {
      tennesseeYtPlayer.pauseVideo();
      tennesseeYtPlayer.seekTo(42, true);
    } catch (e) {}
  }
  if (vikingsYtPlayer && typeof vikingsYtPlayer.pauseVideo === 'function') {
    try {
      vikingsYtPlayer.pauseVideo();
      vikingsYtPlayer.seekTo(11, true);
    } catch (e) {}
  }
  if (canesYtPlayer && typeof canesYtPlayer.pauseVideo === 'function') {
    try {
      canesYtPlayer.pauseVideo();
      canesYtPlayer.seekTo(66, true);
    } catch (e) {}
  }

  const widget = document.getElementById('yt-celebration-widget') || document.getElementById('yt-rocky-top-widget');
  const frameRockyTop = document.getElementById('yt-player-rocky-top');
  const frameWolfpack = document.getElementById('yt-player-wolfpack');
  const frameVikings = document.getElementById('yt-player-vikings');
  const frameCanes = document.getElementById('yt-player-canes');
  const badge = document.getElementById('yt-widget-badge');
  const title = document.getElementById('yt-widget-title');
  const status = document.getElementById('yt-widget-status');
  const source = document.getElementById('yt-widget-source');

  if (widget) {
    widget.classList.remove('yt-theme-vols', 'yt-theme-vikings', 'yt-theme-canes');
    widget.classList.add('yt-theme-wolfpack');
    widget.classList.remove('yt-hidden');
    widget.classList.add('yt-active');
  }

  if (badge) badge.textContent = '🐺 LIVE CELEBRATION AUDIO';
  if (title) title.textContent = 'NC State Fight Song (0:12)';
  if (status) status.textContent = 'Playing from 0:12';
  if (source) source.textContent = 'YouTube: kENBfEHJUCc';

  if (frameRockyTop) frameRockyTop.style.display = 'none';
  if (frameWolfpack) frameWolfpack.style.display = 'block';
  if (frameVikings) frameVikings.style.display = 'none';
  if (frameCanes) frameCanes.style.display = 'none';

  if (wolfpackYtPlayer && isWolfpackYtReady && typeof wolfpackYtPlayer.seekTo === 'function') {
    try {
      wolfpackYtPlayer.seekTo(12, true);
      wolfpackYtPlayer.unMute();
      wolfpackYtPlayer.setVolume(100);
      wolfpackYtPlayer.playVideo();
    } catch (e) {
      console.warn('[GameDay] Playback attempt error:', e);
    }
  } else {
    ytWolfpackPlayPending = true;
  }
}

function playVikingsYouTubeAudio() {
  if (typeof state !== 'undefined' && state.sound && !state.sound.enabled) return;

  // Pause other players if active
  if (tennesseeYtPlayer && typeof tennesseeYtPlayer.pauseVideo === 'function') {
    try {
      tennesseeYtPlayer.pauseVideo();
      tennesseeYtPlayer.seekTo(42, true);
    } catch (e) {}
  }
  if (wolfpackYtPlayer && typeof wolfpackYtPlayer.pauseVideo === 'function') {
    try {
      wolfpackYtPlayer.pauseVideo();
      wolfpackYtPlayer.seekTo(12, true);
    } catch (e) {}
  }
  if (canesYtPlayer && typeof canesYtPlayer.pauseVideo === 'function') {
    try {
      canesYtPlayer.pauseVideo();
      canesYtPlayer.seekTo(66, true);
    } catch (e) {}
  }

  const widget = document.getElementById('yt-celebration-widget') || document.getElementById('yt-rocky-top-widget');
  const frameRockyTop = document.getElementById('yt-player-rocky-top');
  const frameWolfpack = document.getElementById('yt-player-wolfpack');
  const frameVikings = document.getElementById('yt-player-vikings');
  const frameCanes = document.getElementById('yt-player-canes');
  const badge = document.getElementById('yt-widget-badge');
  const title = document.getElementById('yt-widget-title');
  const status = document.getElementById('yt-widget-status');
  const source = document.getElementById('yt-widget-source');

  if (widget) {
    widget.classList.remove('yt-theme-vols', 'yt-theme-wolfpack', 'yt-theme-canes');
    widget.classList.add('yt-theme-vikings');
    widget.classList.remove('yt-hidden');
    widget.classList.add('yt-active');
  }

  if (badge) badge.textContent = '⚔️ LIVE CELEBRATION AUDIO';
  if (title) title.textContent = 'Official Fight Song — "Skol Vikings" (0:11)';
  if (status) status.textContent = 'Playing from 0:11';
  if (source) source.textContent = 'YouTube: sv0XGMCeU-I';

  if (frameRockyTop) frameRockyTop.style.display = 'none';
  if (frameWolfpack) frameWolfpack.style.display = 'none';
  if (frameVikings) frameVikings.style.display = 'block';
  if (frameCanes) frameCanes.style.display = 'none';

  if (vikingsYtPlayer && isVikingsYtReady && typeof vikingsYtPlayer.seekTo === 'function') {
    try {
      vikingsYtPlayer.seekTo(11, true);
      vikingsYtPlayer.unMute();
      vikingsYtPlayer.setVolume(100);
      vikingsYtPlayer.playVideo();
    } catch (e) {
      console.warn('[GameDay] Playback attempt error:', e);
    }
  } else {
    ytVikingsPlayPending = true;
  }
}

function playCanesYouTubeAudio() {
  if (typeof state !== 'undefined' && state.sound && !state.sound.enabled) return;

  // Pause other players if active
  if (tennesseeYtPlayer && typeof tennesseeYtPlayer.pauseVideo === 'function') {
    try {
      tennesseeYtPlayer.pauseVideo();
      tennesseeYtPlayer.seekTo(42, true);
    } catch (e) {}
  }
  if (wolfpackYtPlayer && typeof wolfpackYtPlayer.pauseVideo === 'function') {
    try {
      wolfpackYtPlayer.pauseVideo();
      wolfpackYtPlayer.seekTo(12, true);
    } catch (e) {}
  }
  if (vikingsYtPlayer && typeof vikingsYtPlayer.pauseVideo === 'function') {
    try {
      vikingsYtPlayer.pauseVideo();
      vikingsYtPlayer.seekTo(11, true);
    } catch (e) {}
  }

  const widget = document.getElementById('yt-celebration-widget') || document.getElementById('yt-rocky-top-widget');
  const frameRockyTop = document.getElementById('yt-player-rocky-top');
  const frameWolfpack = document.getElementById('yt-player-wolfpack');
  const frameVikings = document.getElementById('yt-player-vikings');
  const frameCanes = document.getElementById('yt-player-canes');
  const badge = document.getElementById('yt-widget-badge');
  const title = document.getElementById('yt-widget-title');
  const status = document.getElementById('yt-widget-status');
  const source = document.getElementById('yt-widget-source');

  if (widget) {
    widget.classList.remove('yt-theme-vols', 'yt-theme-wolfpack', 'yt-theme-vikings');
    widget.classList.add('yt-theme-canes');
    widget.classList.remove('yt-hidden');
    widget.classList.add('yt-active');
  }

  if (badge) badge.textContent = '🌀 LIVE CELEBRATION AUDIO';
  if (title) title.textContent = 'Scorpions — "Rock You Like A Hurricane" (1:06)';
  if (status) status.textContent = 'Playing from 1:06';
  if (source) source.textContent = 'YouTube: 6yP1tcy9a10';

  if (frameRockyTop) frameRockyTop.style.display = 'none';
  if (frameWolfpack) frameWolfpack.style.display = 'none';
  if (frameVikings) frameVikings.style.display = 'none';
  if (frameCanes) frameCanes.style.display = 'block';

  if (canesYtPlayer && isCanesYtReady && typeof canesYtPlayer.seekTo === 'function') {
    try {
      canesYtPlayer.seekTo(66, true);
      canesYtPlayer.unMute();
      canesYtPlayer.setVolume(100);
      canesYtPlayer.playVideo();
    } catch (e) {
      console.warn('[GameDay] Playback attempt error:', e);
    }
  } else {
    ytCanesPlayPending = true;
  }
}

function stopCelebrationYouTubeAudio() {
  ytTennesseePlayPending = false;
  ytWolfpackPlayPending = false;
  ytVikingsPlayPending = false;
  ytCanesPlayPending = false;

  if (tennesseeYtPlayer && typeof tennesseeYtPlayer.pauseVideo === 'function') {
    try {
      tennesseeYtPlayer.pauseVideo();
      tennesseeYtPlayer.seekTo(42, true);
    } catch (e) {}
  }

  if (wolfpackYtPlayer && typeof wolfpackYtPlayer.pauseVideo === 'function') {
    try {
      wolfpackYtPlayer.pauseVideo();
      wolfpackYtPlayer.seekTo(12, true);
    } catch (e) {}
  }

  if (vikingsYtPlayer && typeof vikingsYtPlayer.pauseVideo === 'function') {
    try {
      vikingsYtPlayer.pauseVideo();
      vikingsYtPlayer.seekTo(11, true);
    } catch (e) {}
  }

  if (canesYtPlayer && typeof canesYtPlayer.pauseVideo === 'function') {
    try {
      canesYtPlayer.pauseVideo();
      canesYtPlayer.seekTo(66, true);
    } catch (e) {}
  }

  const widget = document.getElementById('yt-celebration-widget') || document.getElementById('yt-rocky-top-widget');
  if (widget) {
    widget.classList.remove('yt-active');
    widget.classList.add('yt-hidden');
  }
}

const stopTennesseeYouTubeAudio = stopCelebrationYouTubeAudio;
const stopWolfpackYouTubeAudio = stopCelebrationYouTubeAudio;
const stopVikingsYouTubeAudio = stopCelebrationYouTubeAudio;
const stopCanesYouTubeAudio = stopCelebrationYouTubeAudio;

class SoundSynthesizer {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.masterGain = null;
    this.activeNodes = [];
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.8;
        this.masterGain.connect(this.ctx.destination);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  stopAll() {
    for (const node of this.activeNodes) {
      try {
        if (node.stop) node.stop();
        if (node.disconnect) node.disconnect();
      } catch (e) {}
    }
    this.activeNodes = [];
    stopCelebrationYouTubeAudio();
  }

  // Helper: Play collegiate marching snare hit / cadence roll
  playSnare(time, duration = 0.12, gainLevel = 0.15) {
    if (!this.ctx) return;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1000, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainLevel, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    noise.start(time);
    noise.stop(time + duration);
    this.activeNodes.push(noise);
  }

  // Helper: Play stadium / marching bass drum
  playBassDrum(time, startFreq = 120, endFreq = 38, duration = 0.5, gainLevel = 0.35) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, time);
    osc.frequency.exponentialRampToValueAtTime(endFreq, time + duration);

    gain.gain.setValueAtTime(gainLevel, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(time);
    osc.stop(time + duration);
    this.activeNodes.push(osc);
  }

  // Helper: Play rich brass lead note (Sawtooth + Square harmonic with lowpass envelope)
  playBrassNote(freq, startTime, dur, vol = 0.16) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const oscHarmonic = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, startTime);

    oscHarmonic.type = 'square';
    oscHarmonic.frequency.setValueAtTime(freq * 2, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1200, startTime);
    filter.frequency.linearRampToValueAtTime(2200, startTime + 0.04);
    filter.frequency.exponentialRampToValueAtTime(1100, startTime + dur);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(vol, startTime + 0.035);
    gain.gain.setValueAtTime(vol * 0.9, startTime + dur * 0.8);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

    osc.connect(filter);
    oscHarmonic.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(startTime);
    oscHarmonic.start(startTime);
    osc.stop(startTime + dur + 0.05);
    oscHarmonic.stop(startTime + dur + 0.05);
    this.activeNodes.push(osc, oscHarmonic);
  }

  // Helper: Play church / cathedral pipe organ chord
  playOrganChord(frequencies, startTime, dur, vol = 0.12) {
    if (!this.ctx) return;
    frequencies.forEach(f => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, startTime);

      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.linearRampToValueAtTime(vol, startTime + 0.1);
      gain.gain.setValueAtTime(vol * 0.85, startTime + dur - 0.2);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(startTime);
      osc.stop(startTime + dur);
      this.activeNodes.push(osc);
    });
  }

  // 1. Carolina Hurricanes - Official "Rock You Like A Hurricane" Celebration Audio (Scorpions - Audio from 1:06)
  playNhlGoalHorn() {
    if (!this.enabled) return;
    this.stopAll();
    if (typeof playCanesYouTubeAudio === 'function') {
      playCanesYouTubeAudio();
    }
  }

  playCanesGoal() {
    this.playNhlGoalHorn();
  }

  // 2. Minnesota Vikings - Official "Skol, Vikings" Fight Song Audio (from 0:11)
  playGjallarhorn() {
    if (!this.enabled) return;
    this.stopAll();
    if (typeof playVikingsYouTubeAudio === 'function') {
      playVikingsYouTubeAudio();
    }
  }

  // 3. NC State Wolfpack - Official Fight Song Celebration Audio (from 0:12)
  playWolfpackTouchdown() {
    if (!this.enabled) return;
    this.stopAll();
    if (typeof playWolfpackYouTubeAudio === 'function') {
      playWolfpackYouTubeAudio();
    }
  }

  // 5. Tennessee Volunteers - Official "Rocky Top" Celebration Audio (The Osborne Brothers - Audio from 0:42)
  playRockyTop() {
    if (!this.enabled) return;
    this.stopAll();
    if (typeof playTennesseeYouTubeAudio === 'function') {
      playTennesseeYouTubeAudio();
    }
  }

  // 6. Generic Football / Stadium Touchdown Horn & Fanfare
  playTouchdownHorn() {
    if (!this.enabled) return;
    this.stopAll();
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    [0, 0.35, 0.70].forEach((offset) => {
      this.playBrassNote(220, now + offset, 0.22, 0.25);
      this.playBrassNote(277.18, now + offset, 0.22, 0.25);
      this.playBrassNote(329.63, now + offset, 0.22, 0.25);
      this.playBassDrum(now + offset, 110, 36, 0.35, 0.3);
    });

    const finaleTime = now + 1.1;
    this.playBrassNote(440, finaleTime, 2.2, 0.3);
    this.playBrassNote(554.37, finaleTime, 2.2, 0.28);
    this.playBrassNote(659.25, finaleTime, 2.2, 0.28);
    this.playBassDrum(finaleTime, 120, 32, 0.8, 0.4);
    this.playSnare(finaleTime + 0.1, 0.4, 0.2);
  }

  playByAudioKey(key) {
    if (key === 'nhl_goal_horn' || key === 'canes_goal') this.playNhlGoalHorn();
    else if (key === 'gjallarhorn') this.playGjallarhorn();
    else if (key === 'wolfpack_touchdown') this.playWolfpackTouchdown();
    else if (key === 'rocky_top') this.playRockyTop();
    else if (key === 'football_touchdown' || key === 'touchdown_horn') this.playTouchdownHorn();
    else this.playNhlGoalHorn();
  }
}

// Authentic Scalable Vector Graphics for Featured Teams & Opponents
const TEAM_SVGS = {
  canes: `<svg viewBox="0 0 120 70" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg">
    <g transform="rotate(-15 60 35)">
      <ellipse cx="60" cy="35" rx="54" ry="24" stroke="currentColor" stroke-width="4.5" fill="none"/>
      <path d="M60 19 C82 19 98 27 98 35 C98 40 88 44 80 44 C82 39 80 34 74 31 C68 28 58 28 48 31 C38 34 32 40 32 46 C32 49 35 52 40 54 C26 53 18 45 18 37 C18 27 36 19 60 19 Z" fill="currentColor"/>
      <path d="M60 51 C38 51 22 43 22 35 C22 30 32 26 40 26 C38 31 40 36 46 39 C52 42 62 42 72 39 C82 36 88 30 88 24 C88 21 85 18 80 16 C94 17 102 25 102 33 C102 43 84 51 60 51 Z" fill="currentColor"/>
      <ellipse cx="60" cy="35" rx="10" ry="5.5" fill="currentColor"/>
    </g>
  </svg>`,
  wolfpack: `<svg viewBox="0 0 100 100" width="100%" height="100%" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">
    <path d="M38 22 C38 14 62 14 62 22 Z" fill="currentColor" stroke-width="2"/>
    <ellipse cx="50" cy="22" rx="16" ry="4" fill="#000" stroke="currentColor" stroke-width="2.5"/>
    <path d="M32 26 L22 10 L30 32" stroke-width="2.5" fill="none"/>
    <path d="M68 26 L78 10 L70 32" stroke-width="2.5" fill="none"/>
    <path d="M26 15 L30 28" stroke-width="1.5"/>
    <path d="M74 15 L70 28" stroke-width="1.5"/>
    <path d="M30 32 C22 36 16 46 20 54 C16 57 14 65 22 72 C18 76 20 84 28 86" stroke-width="2.5"/>
    <path d="M70 32 C78 36 84 46 80 54 C84 57 86 65 78 72 C82 76 80 84 72 86" stroke-width="2.5"/>
    <path d="M34 44 L44 48 L46 45" stroke-width="2.5"/>
    <path d="M66 44 L56 48 L54 45" stroke-width="2.5"/>
    <polygon points="38,47 43,49 39,52" fill="currentColor"/>
    <polygon points="62,47 57,49 61,52" fill="currentColor"/>
    <path d="M46 51 C46 54 54 54 54 51" stroke-width="2"/>
    <polygon points="46,58 54,58 50,63" fill="currentColor"/>
    <path d="M36 67 C42 63 58 63 64 67 C58 75 42 75 36 67 Z" stroke-width="2.5" fill="none"/>
    <path d="M40 65 L42 69 L45 65 L48 69 L50 65 L52 69 L55 65 L58 69 L60 65" stroke-width="2"/>
    <path d="M42 76 C46 81 54 81 58 76" stroke-width="2.5"/>
  </svg>`,
  vikings: `<svg viewBox="0 0 100 100" width="100%" height="100%" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">
    <path d="M42 30 C30 25 20 12 28 6 C36 12 40 22 46 26" stroke-width="2.5" fill="none"/>
    <path d="M42 30 C38 32 36 34 35 37" stroke-width="2"/>
    <path d="M42 28 C56 22 75 28 78 42 L38 42 C38 36 40 30 42 28 Z" stroke-width="2.5" fill="none"/>
    <ellipse cx="41" cy="34" rx="4" ry="7" stroke-width="2"/>
    <path d="M36 42 L80 42 C81 44 80 47 78 48 L37 48 Z" stroke-width="2" fill="none"/>
    <path d="M72 48 L76 58 L70 59" stroke-width="2.5"/>
    <path d="M64 49 L68 51 L63 53" stroke-width="2"/>
    <path d="M68 59 C74 61 82 66 84 72 C78 72 70 66 64 64 C60 68 54 70 48 70 C54 65 60 62 68 59 Z" stroke-width="2" fill="none"/>
    <path d="M68 67 C66 74 60 78 52 80" stroke-width="2.5"/>
    <path d="M38 48 C32 58 30 70 34 88 C38 88 40 84 42 78 C44 72 46 64 48 58" stroke-width="2.5"/>
    <path d="M35 56 C38 58 42 57 44 54" stroke-width="2"/>
    <path d="M34 66 C37 68 41 67 43 64" stroke-width="2"/>
    <path d="M33 76 C36 78 40 77 42 74" stroke-width="2"/>
  </svg>`,
  vols: `<svg viewBox="0 0 100 100" width="100%" height="100%" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
    <polygon points="12,16 88,16 88,34 76,34 76,28 62,28 62,72 74,72 74,84 26,84 26,72 38,72 38,28 24,28 24,34 12,34"/>
  </svg>`,
  panthers: `<svg viewBox="0 0 100 100" width="100%" height="100%" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">
    <path d="M22 16 L78 16 C78 46 68 74 50 88 C32 74 22 46 22 16 Z" stroke-width="3" fill="none"/>
    <path d="M27 21 L73 21 C73 45 64 69 50 81 C36 69 27 45 27 21 Z" stroke-width="1.5" fill="none"/>
    <path d="M37 32 L34 24 L43 28" stroke-width="2"/>
    <path d="M63 32 L66 24 L57 28" stroke-width="2"/>
    <polygon points="43,39 47,40 44,42" fill="currentColor"/>
    <polygon points="57,39 53,40 56,42" fill="currentColor"/>
    <path d="M48 46 L52 46 L50 49 Z" fill="currentColor"/>
    <path d="M44 51 C47 54 53 54 56 51" stroke-width="2"/>
    <path d="M46 52 L47 56 L49 52" stroke-width="1.5"/>
    <path d="M54 52 L53 56 L51 52" stroke-width="1.5"/>
    <path d="M46 58 C48 61 52 61 54 58" stroke-width="2"/>
  </svg>`,
  rangers: `<svg viewBox="0 0 100 100" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="2.5" xmlns="http://www.w3.org/2000/svg">
    <path d="M20 18 L80 18 L80 60 L50 86 L20 60 Z" fill="none"/>
    <text x="50" y="52" fill="currentColor" font-size="14" font-weight="bold" font-family="sans-serif" text-anchor="middle">NYR</text>
  </svg>`,
  packers: `<svg viewBox="0 0 100 100" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="3" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="50" cy="50" rx="38" ry="26" fill="none"/>
    <text x="50" y="58" fill="currentColor" font-size="28" font-weight="900" font-family="sans-serif" text-anchor="middle">G</text>
  </svg>`,
  tarheels: `<svg viewBox="0 0 100 100" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="3" xmlns="http://www.w3.org/2000/svg">
    <text x="50" y="62" fill="currentColor" font-size="34" font-weight="900" font-family="sans-serif" text-anchor="middle">NC</text>
  </svg>`,
  crimson_tide: `<svg viewBox="0 0 100 100" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="3" xmlns="http://www.w3.org/2000/svg">
    <text x="50" y="66" fill="currentColor" font-size="44" font-weight="900" font-family="serif" text-anchor="middle">A</text>
  </svg>`
};

// Built-in Fallback Teams Data
const FALLBACK_TEAMS = {
  canes: {
    id: 'canes',
    name: 'Carolina Hurricanes',
    short: 'Canes',
    league: 'NHL',
    sport: 'Hockey',
    espnId: '7',
    sportPath: 'hockey/nhl',
    primaryColor: '#E00000',
    secondaryColor: '#000000',
    accentColor: '#FFFFFF',
    accentLabel: '#E00000',
    ambientRgb: [224, 0, 0],
    celebration: {
      colors: [[255, 0, 0], [255, 255, 255], [200, 16, 46], [150, 0, 0]],
      durationMs: 20000,
      flashIntervalMs: 250,
      audioKey: 'nhl_goal_horn',
      celebrationTitle: 'CANES GOAL!',
      celebrationTagline: 'THE SIREN SOUNDS IN RALEIGH! 🚨 (Rock You Like A Hurricane from 1:06)',
      soundDescription: 'Scorpions - "Rock You Like A Hurricane" (audio from 1:06)'
    },
    defaultMatch: {
      opponent: 'Florida Panthers',
      opponentShort: 'FLA',
      homeAway: 'away',
      scoreTeam: 2,
      scoreOpponent: 0,
      period: '1st Period',
      clock: '14:36',
      winProbability: 74,
      pregameWinProbability: 74,
      broadcast: 'PEACOCK',
      odds: {
        provider: 'DraftKings',
        details: '3.5',
        overUnder: '8.5',
        moneyLineHome: '-800',
        moneyLineAway: '+550'
      },
      lastEvent: 'Upcoming Matchup: Carolina Hurricanes at Florida Panthers - Sun, September 20th at 7:00 PM EDT',
      upcomingGames: [
        { desc: 'Sun, 9/20 · at FLA (7:00 PM)', opponent: 'FLA', isHome: false, dateStr: 'Sun, 9/20' },
        { desc: 'Tue, 9/22 · vs FLA (7:00 PM)', opponent: 'FLA', isHome: true, dateStr: 'Tue, 9/22' },
        { desc: 'Thu, 9/24 · vs NSH (7:00 PM)', opponent: 'NSH', isHome: true, dateStr: 'Thu, 9/24' }
      ]
    }
  },
  wolfpack: {
    id: 'wolfpack',
    name: 'NC State Wolfpack',
    short: 'Wolfpack',
    league: 'NCAA',
    sport: 'College Football',
    espnId: '152',
    sportPath: 'football/college-football',
    primaryColor: '#CC0000',
    secondaryColor: '#FFFFFF',
    accentColor: '#000000',
    accentLabel: '#CC0000',
    ambientRgb: [204, 0, 0],
    celebration: {
      colors: [[204, 0, 0], [255, 255, 255], [255, 30, 30], [255, 255, 255]],
      durationMs: 20000,
      flashIntervalMs: 220,
      audioKey: 'wolfpack_touchdown',
      celebrationTitle: 'TOUCHDOWN WOLFPACK!',
      celebrationTagline: 'CARTER-FINLEY STADIUM ERUPTS! 🐺 (NC State Fight Song from 0:12)',
      soundDescription: 'NC State Fight Song performance (audio from 0:12)'
    },
    defaultMatch: {
      opponent: 'Vanderbilt Commodores',
      opponentShort: 'VANDY',
      homeAway: 'away',
      scoreTeam: 24,
      scoreOpponent: 17,
      period: '4th Quarter',
      clock: '02:45',
      winProbability: 68,
      pregameWinProbability: 68,
      broadcast: 'SEC NETWORK',
      odds: {
        provider: 'DraftKings',
        details: '-3.5',
        overUnder: '54.5',
        moneyLineHome: '-165',
        moneyLineAway: '+140'
      },
      lastEvent: 'Upcoming Matchup: NC State Wolfpack at Vanderbilt Commodores - Sat, September 19th at 12:00 PM EDT',
      upcomingGames: [
        { desc: 'Sat, 9/19 · at VANDY (12:00 PM)', opponent: 'VANDY', isHome: false, dateStr: 'Sat, 9/19' },
        { desc: 'Sat, 9/26 · vs APP (2:00 PM)', opponent: 'APP', isHome: true, dateStr: 'Sat, 9/26' },
        { desc: 'Sat, 10/3 · vs LOU (3:30 PM)', opponent: 'LOU', isHome: true, dateStr: 'Sat, 10/3' }
      ]
    }
  },
  vikings: {
    id: 'vikings',
    name: 'Minnesota Vikings',
    short: 'Vikings',
    league: 'NFL',
    sport: 'Football',
    espnId: '16',
    sportPath: 'football/nfl',
    primaryColor: '#4F2683',
    secondaryColor: '#FFC62F',
    accentColor: '#FFC62F',
    accentLabel: '#FFC62F',
    ambientRgb: [79, 38, 131],
    celebration: {
      colors: [[79, 38, 131], [255, 198, 47], [125, 60, 205], [255, 225, 90]],
      durationMs: 20000,
      flashIntervalMs: 280,
      audioKey: 'gjallarhorn',
      celebrationTitle: 'VIKINGS TOUCHDOWN!',
      celebrationTagline: 'SKOL! THE GJALLARHORN SOUNDS! ⚔️ (Official Fight Song from 0:11)',
      soundDescription: 'Official "Skol Vikings" Fight Song performance (audio from 0:11)'
    },
    defaultMatch: {
      opponent: 'Chicago Bears',
      opponentShort: 'CHI',
      homeAway: 'away',
      scoreTeam: 24,
      scoreOpponent: 17,
      period: '4th Quarter',
      clock: '03:18',
      winProbability: 72,
      pregameWinProbability: 72,
      broadcast: 'FOX',
      odds: {
        provider: 'DraftKings',
        details: '-2.5',
        overUnder: '44.0',
        moneyLineHome: '-140',
        moneyLineAway: '+120'
      },
      lastEvent: 'Upcoming Matchup: Minnesota Vikings at Chicago Bears - Sun, September 20th at 1:00 PM EDT',
      upcomingGames: [
        { desc: 'Sun, 9/20 · at CHI (1:00 PM)', opponent: 'CHI', isHome: false, dateStr: 'Sun, 9/20' },
        { desc: 'Sun, 9/27 · at TB (1:00 PM)', opponent: 'TB', isHome: false, dateStr: 'Sun, 9/27' },
        { desc: 'Sun, 10/4 · vs MIA (1:00 PM)', opponent: 'MIA', isHome: true, dateStr: 'Sun, 10/4' }
      ]
    }
  },
  vols: {
    id: 'vols',
    name: 'Tennessee Volunteers',
    short: 'Vols',
    league: 'NCAA',
    sport: 'College Football',
    espnId: '2633',
    sportPath: 'football/college-football',
    primaryColor: '#FF8200',
    secondaryColor: '#FFFFFF',
    accentColor: '#58595B',
    accentLabel: '#FF8200',
    ambientRgb: [255, 130, 0],
    celebration: {
      colors: [[255, 130, 0], [255, 255, 255], [255, 100, 0], [88, 89, 91]],
      durationMs: 20000,
      flashIntervalMs: 250,
      audioKey: 'rocky_top',
      celebrationTitle: 'TOUCHDOWN TENNESSEE!',
      celebrationTagline: 'ROCKY TOP YOU\'LL ALWAYS BE HOME SWEET HOME TO ME! 🍊🏈',
      soundDescription: 'The Osborne Brothers - "Rocky Top" live performance (audio from 0:42)'
    },
    defaultMatch: {
      opponent: 'Kennesaw State Owls',
      opponentShort: 'KSU',
      homeAway: 'home',
      scoreTeam: 35,
      scoreOpponent: 10,
      period: '4th Quarter',
      clock: '01:15',
      winProbability: 64,
      pregameWinProbability: 64,
      broadcast: 'SEC NETWORK+',
      odds: {
        provider: 'DraftKings',
        details: '-38.5',
        overUnder: '58.5',
        moneyLineHome: '-5000',
        moneyLineAway: '+1800'
      },
      lastEvent: 'Upcoming Matchup: Kennesaw State Owls at Tennessee Volunteers - Sat, September 19th at 4:00 PM EDT',
      upcomingGames: [
        { desc: 'Sat, 9/19 · vs KSU (4:00 PM)', opponent: 'KSU', isHome: true, dateStr: 'Sat, 9/19' },
        { desc: 'Sat, 9/26 · vs TEX (3:30 PM)', opponent: 'TEX', isHome: true, dateStr: 'Sat, 9/26' },
        { desc: 'Sat, 10/3 · vs AUB (3:30 PM)', opponent: 'AUB', isHome: true, dateStr: 'Sat, 10/3' }
      ]
    }
  }
};

// LocalStorage Persistence Keys
const STORAGE_KEYS = {
  CONFIG: 'game_day_lights_config_v1',
  ACTIVE_TEAM: 'game_day_lights_active_team',
  SOUND: 'game_day_lights_sound_enabled'
};

// Application State
const state = {
  teams: FALLBACK_TEAMS,
  activeTeam: null,
  currentRgb: [200, 16, 46],
  mode: 'standby',
  isCelebrating: false,
  isStandalone: false,
  sound: new SoundSynthesizer(),
  match: JSON.parse(JSON.stringify(FALLBACK_TEAMS.canes.defaultMatch)),
  matches: {},
  config: {
    homeAssistant: {
      enabled: false,
      mode: 'webhook',
      host: 'http://homeassistant.local:8123',
      webhookId: 'game_day_score_celebration',
      entityId: 'light.living_room_lights',
      accessToken: ''
    },
    philipsHue: {
      enabled: true,
      bridgeIp: '',
      username: '',
      targetType: 'group',
      targetId: '1',
      useAlertStrobe: true
    },
    general: {
      activeTeam: 'canes',
      ambientBrightness: 220,
      celebrationDurationSeconds: 20,
      streamDelaySeconds: 0
    }
  },
  cachedHueRooms: [],
  logs: []
};

// DOM References Container
let elements = {};

function initElements() {
  elements = {
    celebrationOverlay: document.getElementById('celebration-overlay'),
    celebrationTitle: document.getElementById('celebration-title'),
    celebrationTagline: document.getElementById('celebration-tagline'),
    celebrationBadge: document.getElementById('celebration-badge'),
    celebrationProgressBar: document.getElementById('celebration-progress-bar'),

    statusLabel: document.getElementById('status-label'),
    systemStatusIndicator: document.getElementById('system-status-indicator'),
    headerBulbIndicator: document.getElementById('header-bulb-indicator'),
    btnMasterSystemToggle: document.getElementById('btn-master-system-toggle'),
    masterSystemLabel: document.getElementById('master-system-label'),
    systemPowerIcon: document.getElementById('system-power-icon'),
    modalSystemMaster: document.getElementById('modal-system-master'),
    modalMasterStatusPill: document.getElementById('modal-master-status-pill'),
    modalMasterStatusText: document.getElementById('modal-master-status-text'),
    appStandbyBanner: document.getElementById('app-standby-banner'),
    btnBannerTurnOn: document.getElementById('btn-banner-turn-on'),
    armedPrefixLabel: document.getElementById('armed-prefix-label'),
    armedTeamTitle: document.getElementById('armed-team-title'),
    armedStatusDot: document.getElementById('armed-status-dot'),
    btnSoundToggle: document.getElementById('btn-sound-toggle'),
    soundIcon: document.getElementById('sound-icon'),
    soundLabel: document.getElementById('sound-label'),
    btnQuickCelebrate: document.getElementById('btn-quick-celebrate'),
    btnQuickAmbient: document.getElementById('btn-quick-ambient'),

    // Scoreboard
    matchLeagueBadge: document.getElementById('match-league-badge'),
    matchBroadcastBadge: document.getElementById('match-broadcast-badge'),
    matchVenueBadge: document.getElementById('match-venue-badge'),
    matchPeriodClock: document.getElementById('match-period-clock'),
    clockSyncStatusPill: document.getElementById('clock-sync-status-pill'),
    streamSyncBar: document.getElementById('stream-sync-bar'),
    streamSyncBadge: document.getElementById('stream-sync-badge'),
    streamSyncLiveRef: document.getElementById('stream-sync-live-ref'),
    streamClockInput: document.getElementById('stream-clock-input'),
    btnStreamClockSync: document.getElementById('btn-stream-clock-sync'),
    streamDelayReadout: document.getElementById('stream-delay-readout'),
    btnStreamSyncReset: document.getElementById('btn-stream-sync-reset'),
    streamSyncFeedback: document.getElementById('stream-sync-feedback'),
    matchDateDisplay: document.getElementById('match-date-display'),
    btnRefreshScores: document.getElementById('btn-refresh-scores'),
    liveSourceIndicator: document.getElementById('live-source-indicator'),
    liveSourceText: document.getElementById('live-source-text'),
    scoreTeamLogoWrap: document.getElementById('score-team-badge'),
    scoreTeamName: document.getElementById('score-team-name'),
    scoreTeamPts: document.getElementById('score-team-pts'),
    scoreOpponentName: document.getElementById('score-opponent-name'),
    scoreOpponentPts: document.getElementById('score-opponent-pts'),
    matchLastEvent: document.getElementById('match-last-event'),
    btnSimScoreText: document.getElementById('btn-sim-score-text'),

    // Betting Lines & Odds
    oddsSpreadVal: document.getElementById('odds-spread-val'),
    oddsOuVal: document.getElementById('odds-ou-val'),
    oddsMlVal: document.getElementById('odds-ml-val'),
    oddsProviderName: document.getElementById('odds-provider-name'),

    // Win Probability Tracker
    probTeamName: document.getElementById('prob-team-name'),
    probOppName: document.getElementById('prob-opp-name'),
    teamWinProbVal: document.getElementById('team-win-prob-val'),
    oppWinProbVal: document.getElementById('opp-win-prob-val'),
    winProbFill: document.getElementById('win-prob-fill'),

    // Visualizer
    colorRgbDisplay: document.getElementById('color-rgb-display'),
    roomAmbientWash: document.getElementById('room-ambient-wash'),
    tvScreen: document.getElementById('tv-screen'),
    screenTeamIcon: document.getElementById('screen-team-icon'),
    screenMatchupText: document.getElementById('screen-matchup-text'),
    screenClockText: document.getElementById('screen-clock-text'),
    strobeModeText: document.getElementById('strobe-mode-text'),

    // Tabs
    tabButtons: document.querySelectorAll('.tab-btn'),
    tabPanels: document.querySelectorAll('.tab-panel'),

    // HA & Hue Config
    haYamlBlock: document.getElementById('ha-yaml-block'),
    btnCopyYaml: document.getElementById('btn-copy-yaml'),
    btnSaveHa: document.getElementById('btn-save-ha'),
    btnTestHa: document.getElementById('btn-test-ha'),
    btnSaveHue: document.getElementById('btn-save-hue'),
    btnTestHue: document.getElementById('btn-test-hue'),
    haModeSelect: document.getElementById('ha-mode'),
    groupHaToken: document.getElementById('group-ha-token'),

    // Webhook
    webhookUrlDisplay: document.getElementById('webhook-url-display'),
    webhookEspnUrlDisplay: document.getElementById('webhook-espn-url-display'),
    btnCopyWebhookUrl: document.getElementById('btn-copy-webhook-url'),
    btnCopyEspnUrl: document.getElementById('btn-copy-espn-url'),
    testWebhookPayload: document.getElementById('test-webhook-payload'),
    btnSendTestWebhook: document.getElementById('btn-send-test-webhook'),
    testWebhookResult: document.getElementById('test-webhook-result'),

    // Logs
    logsContainer: document.getElementById('logs-container'),
    logCount: document.getElementById('log-count'),
    btnClearLogs: document.getElementById('btn-clear-logs')
  };
}

// Helper: escape HTML string
function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Helpers: get Hue IP and Username inputs (supports both id 'hue-ip'/'hue-bridge-ip' & 'hue-user'/'hue-username')
function getHueIpEl() {
  return document.getElementById('hue-ip') || document.getElementById('hue-bridge-ip');
}

function getHueUserEl() {
  return document.getElementById('hue-user') || document.getElementById('hue-username');
}

// Generate client-side fallback YAML snippet
function generateClientHaYaml() {
  const webhookId = state.config?.homeAssistant?.webhookId || 'game_day_score_celebration';
  const entityId = state.config?.homeAssistant?.entityId || 'light.living_room_lights';
  return `- id: 'game_day_lights_webhook'
  alias: 'Game Day Lights - Score Celebration & Ambient Sync'
  trigger:
    - platform: webhook
      webhook_id: "${webhookId}"
      allowed_methods:
        - POST
  action:
    - choose:
        - conditions:
            - condition: template
              value_template: "{{ trigger.json.event == 'score_celebration' }}"
          sequence:
            - service: light.turn_on
              target:
                entity_id: "${entityId}"
              data:
                rgb_color: "{{ trigger.json.rgb_color }}"
                brightness: 255
                flash: long
            - delay:
                seconds: 12
            - service: light.turn_on
              target:
                entity_id: "${entityId}"
              data:
                rgb_color: "{{ trigger.json.rgb_color }}"
                brightness: 220
                transition: 2`;
}

// Fetch or generate Home Assistant YAML
async function fetchHaYaml() {
  if (!elements.haYamlBlock) return;
  const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';

  if (!isHttp || !isLocalEnvironment()) {
    elements.haYamlBlock.innerHTML = `<code>${escapeHtml(generateClientHaYaml())}</code>`;
    return;
  }

  try {
    const res = await fetch('/api/ha-yaml');
    if (res.ok) {
      const text = await res.text();
      elements.haYamlBlock.innerHTML = `<code>${escapeHtml(text)}</code>`;
    } else {
      elements.haYamlBlock.innerHTML = `<code>${escapeHtml(generateClientHaYaml())}</code>`;
    }
  } catch (err) {
    elements.haYamlBlock.innerHTML = `<code>${escapeHtml(generateClientHaYaml())}</code>`;
  }
}

// LocalStorage Persistence & Config Management
function loadSavedConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CONFIG);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        state.config = {
          ...state.config,
          ...parsed,
          homeAssistant: { ...state.config.homeAssistant, ...(parsed.homeAssistant || {}) },
          philipsHue: { ...state.config.philipsHue, ...(parsed.philipsHue || {}) },
          general: { ...state.config.general, ...(parsed.general || {}) }
        };
      }
    }

    // Do not auto-arm a team on startup; wait for the user to explicitly choose one
    const savedSound = localStorage.getItem(STORAGE_KEYS.SOUND);
    if (savedSound !== null) {
      state.sound.enabled = savedSound === 'true';
    }
  } catch (err) {
    console.warn('Could not read from localStorage:', err);
  }
}

// Environment Detection & Safe Network Fetching
function isLocalEnvironment() {
  const h = window.location.hostname;
  return h === 'localhost' ||
         h === '127.0.0.1' ||
         h === '::1' ||
         h.endsWith('.local') ||
         h.endsWith('.lan') ||
         h.startsWith('192.168.') ||
         h.startsWith('10.') ||
         window.location.port === '3300' ||
         window.location.port === '3000' ||
         window.location.port === '5050';
}

async function safeFetchJson(url, options = {}) {
  try {
    const res = await fetch(url, options);
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      const text = await res.text().catch(() => '');
      return {
        ok: false,
        status: res.status,
        isJson: false,
        text,
        data: null,
        error: `Server returned non-JSON response (${res.status} ${res.statusText || ''})`
      };
    }
    const data = await res.json().catch(() => null);
    return {
      ok: res.ok,
      status: res.status,
      isJson: true,
      data,
      error: res.ok ? null : (data?.message || data?.error || `Request failed with status ${res.status}`)
    };
  } catch (netErr) {
    return {
      ok: false,
      status: 0,
      isJson: false,
      data: null,
      error: netErr.message || 'Network request failed'
    };
  }
}

async function saveConfig(partial = null) {
  if (partial) {
    state.config = {
      ...state.config,
      ...partial,
      homeAssistant: { ...state.config.homeAssistant, ...(partial.homeAssistant || {}) },
      philipsHue: { ...state.config.philipsHue, ...(partial.philipsHue || {}) },
      general: { ...state.config.general, ...(partial.general || {}) }
    };
  }

  // Always persist immediately to browser localStorage
  try {
    localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(state.config));
  } catch (err) {
    console.warn('Could not write config to localStorage:', err);
  }

  // Also send to backend server if running in local server mode
  const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';
  if (isHttp && isLocalEnvironment()) {
    try {
      await fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state.config)
      });
    } catch (err) {
      // Backend offline or unreachable
    }
  }
}

async function syncServerConfig() {
  const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';
  if (!isHttp || !isLocalEnvironment()) return;

  try {
    const res = await safeFetchJson('/api/config');
    if (res.ok && res.data && res.data.config) {
      const data = res.data;
      if (data && data.config) {
        const localHue = state.config.philipsHue || {};
        const serverHue = data.config.philipsHue || {};

        state.config = {
          ...data.config,
          homeAssistant: {
            ...data.config.homeAssistant,
            ...(state.config.homeAssistant || {})
          },
          philipsHue: {
            ...serverHue,
            ...localHue,
            bridgeIp: localHue.bridgeIp || serverHue.bridgeIp || '',
            username: localHue.username || serverHue.username || ''
          },
          general: {
            ...data.config.general,
            ...(state.config.general || {})
          }
        };

        try {
          localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(state.config));
        } catch (e) {}

        renderConfigForms();
        fetchHaYaml();
      }
    }
  } catch (err) {}
}

// Populate config forms
function renderConfigForms() {
  if (!state.config) return;

  const ha = state.config.homeAssistant || {};
  const haEnabledEl = document.getElementById('ha-enabled');
  if (haEnabledEl) haEnabledEl.checked = !!ha.enabled;
  const haModeEl = document.getElementById('ha-mode');
  if (haModeEl) haModeEl.value = ha.mode || 'webhook';
  const haHostEl = document.getElementById('ha-host');
  if (haHostEl) haHostEl.value = ha.host || 'http://homeassistant.local:8123';
  const haWebhookEl = document.getElementById('ha-webhook-id');
  if (haWebhookEl) haWebhookEl.value = ha.webhookId || 'game_day_score_celebration';
  const haEntityEl = document.getElementById('ha-entity-id');
  if (haEntityEl) haEntityEl.value = ha.entityId || 'light.living_room_lights';
  const haTokenEl = document.getElementById('ha-token');
  if (haTokenEl && ha.accessToken) haTokenEl.value = ha.accessToken;
  toggleHaModeFields(ha.mode || 'webhook');

  const hue = state.config.philipsHue || {};
  const hueEnabledEl = document.getElementById('hue-enabled');
  if (hueEnabledEl) hueEnabledEl.checked = !!hue.enabled;
  const hueIpEl = getHueIpEl();
  if (hueIpEl) hueIpEl.value = hue.bridgeIp || '192.168.86.174';
  const hueUserEl = getHueUserEl();
  if (hueUserEl) hueUserEl.value = hue.username || '';
  const hueTypeEl = document.getElementById('hue-target-type');
  if (hueTypeEl) {
    const rawType = String(hue.targetType || 'group').toLowerCase();
    hueTypeEl.value = (rawType === 'group' || rawType === 'groups') ? 'group' : 'light';
  }
  const hueTargetIdEl = document.getElementById('hue-target-id');
  if (hueTargetIdEl) {
    if (Array.isArray(hue.targetIds) && hue.targetIds.length > 0) {
      hueTargetIdEl.value = hue.targetIds.join(', ');
    } else {
      hueTargetIdEl.value = hue.targetId || '1';
    }
  }
  const hueAlertEl = document.getElementById('hue-alert-strobe');
  if (hueAlertEl) hueAlertEl.checked = !!hue.useAlertStrobe;
  const huePerBulbEl = document.getElementById('hue-per-bulb');
  if (huePerBulbEl) huePerBulbEl.checked = hue.perBulbMultiColor !== false;
  const hueStrobeEl = document.getElementById('hue-strobe-effect');
  if (hueStrobeEl) hueStrobeEl.value = hue.strobeEffect || 'alternating';
  const modalMasterEl = document.getElementById('modal-system-master');
  if (modalMasterEl) modalMasterEl.checked = state.config?.general?.systemEnabled !== false;

  if (Array.isArray(state.cachedHueRooms) && state.cachedHueRooms.length > 0) {
    renderRoomsGrid(state.cachedHueRooms);
  }

  const origin = window.location.origin || 'http://localhost:3300';
  if (elements.webhookUrlDisplay) {
    elements.webhookUrlDisplay.textContent = `${origin}/api/webhooks/score`;
  }
  if (elements.webhookEspnUrlDisplay) {
    elements.webhookEspnUrlDisplay.textContent = `${origin}/api/webhooks/espn`;
  }
}

function toggleHaModeFields(mode) {
  if (elements.groupHaToken) {
    elements.groupHaToken.style.display = mode === 'service' ? 'block' : 'none';
  }
}

// Render activity logs
function renderLogs() {
  if (!elements.logsContainer) return;
  if (elements.logCount) elements.logCount.textContent = state.logs.length;
  elements.logsContainer.innerHTML = '';

  if (state.logs.length === 0) {
    elements.logsContainer.innerHTML = '<div style="color: #64748b; padding: 1rem; text-align: center;">No activity recorded yet. Trigger a celebration or webhook to see live telemetry.</div>';
    return;
  }

  for (const log of state.logs.slice(0, 30)) {
    const el = document.createElement('div');
    el.className = log.success === false ? 'log-entry error' : 'log-entry';

    const time = log.timestamp ? new Date(log.timestamp).toLocaleTimeString() : '';
    const detailsStr = typeof log.details === 'object' ? JSON.stringify(log.details) : String(log.details || '');

    el.innerHTML = `
      <span class="log-time">${escapeHtml(time)}</span>
      <span class="log-badge">${escapeHtml(log.source || 'App')}</span>
      <span class="log-badge">${escapeHtml(log.type || 'EVENT')}</span>
      <span class="log-details">${escapeHtml(detailsStr)}</span>
    `;
    elements.logsContainer.appendChild(el);
  }
}

// Strobe Effect Helper for Virtual Fixtures
function calculateVisualizerFixtureColors({ effect = 'alternating', palette = [], step = 0 }) {
  if (!palette || palette.length === 0) palette = [[255, 255, 255]];
  const fixtures = ['pendantLeft', 'pendantRight', 'tvBacklight', 'floorLeft', 'floorRight'];
  const assignments = {};
  const len = palette.length;

  switch (effect) {
    case 'scatter': {
      fixtures.forEach((id, idx) => {
        const colorIdx = (idx + step + Math.floor(Math.random() * len)) % len;
        assignments[id] = palette[colorIdx];
      });
      break;
    }
    case 'wave': {
      fixtures.forEach((id, idx) => {
        assignments[id] = palette[(idx + step) % len];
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
      const color1 = palette[cycle % len];
      const color2 = palette[(cycle + 1) % len] || [255, 255, 255];
      const burstColor = palette[Math.floor(step / 4) % len] || palette[0];

      fixtures.forEach((id, idx) => {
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
      const rotColor = palette[Math.floor(step / 2) % len];
      if (phase === 0) {
        // Full room blinding white flash
        fixtures.forEach(id => { assignments[id] = [255, 255, 255]; });
      } else if (phase === 3) {
        // Full room team color blast (rotates through palette)
        fixtures.forEach(id => { assignments[id] = rotColor; });
      } else {
        // Rapid alternating color swap rotating through palette
        const isOddPhase = phase % 2 === 1;
        const colorA = palette[step % len];
        const colorB = palette[(step + 1) % len] || [255, 255, 255];
        fixtures.forEach((id, idx) => {
          const isEvenBulb = idx % 2 === 0;
          assignments[id] = (isEvenBulb === isOddPhase) ? colorA : colorB;
        });
      }
      break;
    }
    case 'alternating':
    default: {
      // Alternating dual-tone: Odd and even bulbs alternate team colors and rotate through palette
      const shift = Math.floor(step / 2) % len;
      const colorA = palette[shift];
      const colorB = palette[(shift + 1) % len] || [255, 255, 255];
      const isEvenStep = step % 2 === 0;
      fixtures.forEach((id, idx) => {
        const isEvenBulb = idx % 2 === 0;
        assignments[id] = (isEvenBulb === isEvenStep) ? colorA : colorB;
      });
      break;
    }
  }
  return assignments;
}

function applyFixtureColors(fixtures) {
  if (!fixtures) return;
  const p1 = document.getElementById('bulb-pendant-1');
  const p2 = document.getElementById('bulb-pendant-2');
  const tv = document.getElementById('tv-lightstrip-glow');
  const f1 = document.getElementById('bulb-floor-1');
  const f2 = document.getElementById('bulb-floor-2');

  if (p1 && fixtures.pendantLeft) p1.style.setProperty('--fixture-rgb', fixtures.pendantLeft.join(', '));
  if (p2 && fixtures.pendantRight) p2.style.setProperty('--fixture-rgb', fixtures.pendantRight.join(', '));
  if (tv && fixtures.tvBacklight) tv.style.setProperty('--fixture-rgb', fixtures.tvBacklight.join(', '));
  if (f1 && fixtures.floorLeft) f1.style.setProperty('--fixture-rgb', fixtures.floorLeft.join(', '));
  if (f2 && fixtures.floorRight) f2.style.setProperty('--fixture-rgb', fixtures.floorRight.join(', '));
}

// Dynamic sport type classification helper
function getSportType(team, match) {
  const t = team || (state.teams && state.activeTeam ? state.teams[state.activeTeam] : null) || {};
  const m = match || (state.matches && state.activeTeam ? state.matches[state.activeTeam] : null) || state.match || {};
  const s = `${t.sport || ''} ${t.league || ''} ${t.sportPath || ''} ${t.id || ''} ${t.name || ''} ${m.sport || ''} ${m.league || ''} ${m.sportPath || ''}`.toLowerCase();

  if (s.includes('football') || s.includes('ncaaf') || s.includes('nfl') || s.includes('wolfpack') || s.includes('vikings') || s.includes('vols')) {
    return 'football';
  }
  if (s.includes('hockey') || s.includes('nhl') || s.includes('canes') || s.includes('hurricanes')) {
    return 'hockey';
  }
  if (s.includes('baseball') || s.includes('mlb')) {
    return 'baseball';
  }
  if (s.includes('basketball') || s.includes('nba') || s.includes('ncaam') || s.includes('ncaaw')) {
    return 'basketball';
  }
  if (s.includes('soccer') || s.includes('mls') || s.includes('epl')) {
    return 'soccer';
  }
  return 'football';
}

function getScoreButtonInfo(team, match) {
  const sport = getSportType(team, match);
  switch (sport) {
    case 'football':
      return { text: 'TOUCHDOWN +6', event: 'TOUCHDOWN', points: 6, periodName: 'Quarter', totalPeriods: 4 };
    case 'hockey':
      return { text: 'GOAL +1', event: 'GOAL', points: 1, periodName: 'Period', totalPeriods: 3 };
    case 'baseball':
      return { text: 'HOME RUN +1', event: 'HOME RUN', points: 1, periodName: 'Inning', totalPeriods: 9 };
    case 'basketball':
      return { text: '3-POINTER +3', event: '3-POINTER', points: 3, periodName: 'Quarter', totalPeriods: 4 };
    case 'soccer':
      return { text: 'GOAL +1', event: 'GOAL', points: 1, periodName: 'Half', totalPeriods: 2 };
    default:
      return { text: 'TOUCHDOWN +6', event: 'TOUCHDOWN', points: 6, periodName: 'Quarter', totalPeriods: 4 };
  }
}

// Update Dynamic CSS Variables and theme
function updateThemeColors() {
  const root = document.documentElement;
  const rgbStr = state.currentRgb.join(', ');
  root.style.setProperty('--current-light-rgb', rgbStr);
  root.style.setProperty('--current-light-glow', `rgba(${rgbStr}, 0.5)`);

  const team = state.teams[state.activeTeam];
  if (team) {
    root.style.setProperty('--team-primary', team.primaryColor);
    root.style.setProperty('--team-secondary', team.secondaryColor);
    root.style.setProperty('--team-accent', team.accentColor);
    root.style.setProperty('--team-accent-label', team.accentLabel || team.primaryColor);
    root.style.setProperty('--team-glow', `rgba(${rgbStr}, 0.4)`);

    const armedTitle = document.getElementById('armed-team-title');
    if (armedTitle) armedTitle.textContent = team.name;

    const armedSelect = document.getElementById('armed-team-select');
    if (armedSelect) armedSelect.value = team.id;

    const soundStateText = document.getElementById('sound-state-text');
    if (soundStateText) soundStateText.textContent = state.sound.enabled ? 'On' : 'Off';

    const btnSimScoreText = document.getElementById('btn-sim-score-text');
    if (btnSimScoreText) {
      const sportInfo = getScoreButtonInfo(team, state.match);
      btnSimScoreText.textContent = sportInfo.text;
    }

    const hueTeamBtnText = document.getElementById('hue-team-btn-text');
    if (hueTeamBtnText) {
      hueTeamBtnText.textContent = `Sync ${team.short} Colors`;
    }

    const hueStatusText = document.getElementById('hue-status-text');
    const hasBridge = !!(state.config?.philipsHue?.bridgeIp && state.config?.philipsHue?.username);
    if (hueStatusText) {
      hueStatusText.textContent = hasBridge ? `Bridge: ${state.config.philipsHue.bridgeIp}` : 'Hue Bridge Active';
    }
  } else {
    root.style.setProperty('--team-primary', '#64748b');
    root.style.setProperty('--team-secondary', '#1e293b');
    root.style.setProperty('--team-accent', '#f59e0b');
    root.style.setProperty('--team-accent-label', '#f59e0b');
    root.style.setProperty('--team-glow', 'rgba(100, 116, 139, 0.4)');

    const armedTitle = document.getElementById('armed-team-title');
    if (armedTitle) armedTitle.textContent = 'Choose a Team';

    const armedSelect = document.getElementById('armed-team-select');
    if (armedSelect) armedSelect.value = '';

    const soundStateText = document.getElementById('sound-state-text');
    if (soundStateText) soundStateText.textContent = state.sound.enabled ? 'On' : 'Off';

    const btnSimScoreText = document.getElementById('btn-sim-score-text');
    if (btnSimScoreText) btnSimScoreText.textContent = 'Simulate Score';
  }

  if (elements.colorRgbDisplay) {
    elements.colorRgbDisplay.textContent = `RGB(${rgbStr})`;
  }

  const strobeEffect = state.config?.philipsHue?.strobeEffect || 'alternating';
  const perBulb = state.config?.philipsHue?.perBulbMultiColor !== false;

  const strobeLabels = {
    alternating: '⚡ Alternating Strobe',
    scatter: '🌈 Palette Scatter',
    wave: '🌊 Chasing Wave',
    pulse: '🚨 Pulse Strobe'
  };

  const strobeBadge = document.getElementById('visualizer-strobe-badge');
  if (strobeBadge) {
    strobeBadge.textContent = strobeLabels[strobeEffect] || '⚡ Alternating Strobe';
  }

  // Multi-bulb ambient distribution on virtual fixtures when not in active celebration
  if (!state.isCelebrating) {
    if (perBulb && team?.celebration?.colors && team.celebration.colors.length > 1) {
      const c = team.celebration.colors;
      applyFixtureColors({
        pendantLeft: c[0],
        pendantRight: c[1] || c[0],
        tvBacklight: c[2] || c[0],
        floorLeft: c[1] || c[0],
        floorRight: c[0]
      });
    } else {
      const p1 = document.getElementById('bulb-pendant-1');
      const p2 = document.getElementById('bulb-pendant-2');
      const tv = document.getElementById('tv-lightstrip-glow');
      const f1 = document.getElementById('bulb-floor-1');
      const f2 = document.getElementById('bulb-floor-2');
      if (p1) p1.style.removeProperty('--fixture-rgb');
      if (p2) p2.style.removeProperty('--fixture-rgb');
      if (tv) tv.style.removeProperty('--fixture-rgb');
      if (f1) f1.style.removeProperty('--fixture-rgb');
      if (f2) f2.style.removeProperty('--fixture-rgb');
    }
  }

  const systemEnabled = state.config?.general?.systemEnabled !== false;
  const isAppArmed = systemEnabled && Boolean(state.activeTeam);

  if (elements.btnMasterSystemToggle) {
    if (!systemEnabled) {
      elements.btnMasterSystemToggle.classList.remove('system-active');
      elements.btnMasterSystemToggle.classList.add('system-standby');
      elements.btnMasterSystemToggle.title = 'App is OFF: Light flashing muted. Click to turn ON';
      if (elements.masterSystemLabel) elements.masterSystemLabel.textContent = 'OFF';
    } else if (isAppArmed) {
      elements.btnMasterSystemToggle.classList.remove('system-standby');
      elements.btnMasterSystemToggle.classList.add('system-active');
      elements.btnMasterSystemToggle.title = 'App is ON: Flashing celebrations active. Click to disarm/mute';
      if (elements.masterSystemLabel) elements.masterSystemLabel.textContent = 'ON';
    } else {
      elements.btnMasterSystemToggle.classList.remove('system-active');
      elements.btnMasterSystemToggle.classList.add('system-standby');
      elements.btnMasterSystemToggle.title = 'App is in STANDBY: Choose a team below to arm lights';
      if (elements.masterSystemLabel) elements.masterSystemLabel.textContent = 'STANDBY';
    }
  }

  if (elements.modalSystemMaster) {
    elements.modalSystemMaster.checked = systemEnabled;
  }
  if (elements.modalMasterStatusText) {
    elements.modalMasterStatusText.textContent = systemEnabled ? 'App Mode: Active (ON)' : 'App Mode: Standby (OFF)';
  }
  if (elements.modalMasterStatusPill) {
    elements.modalMasterStatusPill.className = systemEnabled ? 'master-status-pill status-active' : 'master-status-pill status-standby';
  }

  if (elements.appStandbyBanner) {
    if (systemEnabled && isAppArmed) {
      elements.appStandbyBanner.classList.add('hidden');
    } else {
      elements.appStandbyBanner.classList.remove('hidden');
    }
  }

  if (elements.systemStatusIndicator) {
    if (isAppArmed && team) {
      elements.systemStatusIndicator.classList.remove('system-standby');
      if (elements.armedStatusDot) {
        elements.armedStatusDot.classList.add('pulsing');
        elements.armedStatusDot.style.background = '';
        elements.armedStatusDot.style.boxShadow = '';
      }
      if (elements.armedPrefixLabel) {
        elements.armedPrefixLabel.textContent = 'Lights Armed:';
      }
      if (elements.armedTeamTitle) {
        elements.armedTeamTitle.textContent = team.name;
      }
    } else if (!systemEnabled) {
      elements.systemStatusIndicator.classList.add('system-standby');
      if (elements.armedStatusDot) {
        elements.armedStatusDot.classList.remove('pulsing');
        elements.armedStatusDot.style.background = '#f59e0b';
        elements.armedStatusDot.style.boxShadow = 'none';
      }
      if (elements.armedPrefixLabel) {
        elements.armedPrefixLabel.textContent = 'Lights Muted:';
      }
      if (elements.armedTeamTitle) {
        elements.armedTeamTitle.textContent = team ? `${team.short} (Muted)` : 'Muted';
      }
    } else {
      elements.systemStatusIndicator.classList.add('system-standby');
      if (elements.armedStatusDot) {
        elements.armedStatusDot.classList.remove('pulsing');
        elements.armedStatusDot.style.background = '#f59e0b';
        elements.armedStatusDot.style.boxShadow = 'none';
      }
      if (elements.armedPrefixLabel) {
        elements.armedPrefixLabel.textContent = 'App Ready:';
      }
      if (elements.armedTeamTitle) {
        elements.armedTeamTitle.textContent = 'Choose a Team';
      }
    }
  }

  if (elements.statusLabel && elements.strobeModeText) {
    if (state.isCelebrating) {
      elements.statusLabel.textContent = '🚨 CELEBRATION STROBE ACTIVE';
      elements.strobeModeText.textContent = `${(strobeLabels[strobeEffect] || 'STROBE').toUpperCase()} ACTIVE`;
      elements.strobeModeText.style.color = '#ffc62f';
    } else if (!systemEnabled) {
      elements.statusLabel.textContent = '⏸️ System Standby (Lights Muted)';
      elements.strobeModeText.textContent = 'STANDBY / AWAY';
      elements.strobeModeText.style.color = '#fbbf24';
    } else if (!state.activeTeam) {
      elements.statusLabel.textContent = 'App Ready: Choose a team below to arm lights';
      elements.strobeModeText.textContent = 'CHOOSE A TEAM';
      elements.strobeModeText.style.color = '#94a3b8';
    } else {
      const modeSuffix = state.isStandalone ? ' (Standalone)' : '';
      elements.statusLabel.textContent = `Lights Armed: ${team?.name || 'Canes'}${modeSuffix}`;
      elements.strobeModeText.textContent = perBulb ? 'MULTI-BULB AMBIENT' : 'LIGHTS ARMED';
      elements.strobeModeText.style.color = 'var(--team-primary)';
    }
  }
}

// Helper: Format game date & time
function formatGameDate(dateStr) {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) + ' · ' +
           d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  } catch (e) {
    return dateStr;
  }
}

// Render scoreboard
function renderScoreboard() {
  const team = state.teams[state.activeTeam];
  const m = state.match;
  if (!team || !m) return;

  const teamIcons = { canes: '🌀', wolfpack: '🐺', vikings: '⚔️', vols: '🍊' };
  const oppIcons = {
    'New York Rangers': '🗽', 'Green Bay Packers': '🧀', 'North Carolina Tar Heels': '🐏',
    'Manchester City': '⛵', 'Alabama Crimson Tide': '🐘', 'Kennesaw State Owls': '🦉',
    'Chicago Bears': '🐻', 'Vanderbilt Commodores': '⚓', 'Florida Panthers': '🐆',
    'Newcastle United': '🏰'
  };

  if (elements.matchLeagueBadge) elements.matchLeagueBadge.textContent = `${team.league} • ${team.sport.toUpperCase()}`;

  // Game state styling & clock
  const isLive = m.isLive || m.gameState === 'in' || m.status === 'LIVE';
  const isFinal = m.gameState === 'post' || m.status === 'FINAL';
  const isScheduled = !isLive && !isFinal;

  // Period & Clock Display (Mockup Stadium Style)
  const sportInfo = getScoreButtonInfo(team, m);
  const periodLabel = document.getElementById('period-label-text');
  if (periodLabel) {
    periodLabel.textContent = sportInfo.periodName;
  }

  // Update Period Dots
  const periodWrap = document.getElementById('period-dots-wrap');
  if (periodWrap) {
    const totalPeriods = sportInfo.totalPeriods;
    const periodStr = (m.period || '').toLowerCase();
    let currentPeriod = 1;
    if (periodStr.includes('2')) currentPeriod = 2;
    else if (periodStr.includes('3')) currentPeriod = 3;
    else if (periodStr.includes('4')) currentPeriod = 4;
    else if (periodStr.includes('ot')) currentPeriod = totalPeriods;

    let dotsHtml = '';
    for (let i = 1; i <= totalPeriods; i++) {
      const activeClass = i === currentPeriod ? 'active' : '';
      const dotSymbol = i === currentPeriod ? '●' : '○';
      dotsHtml += `<span class="p-dot ${activeClass}">${dotSymbol}</span>`;
    }
    periodWrap.innerHTML = dotsHtml;
  }

  // Clock
  if (elements.matchPeriodClock) {
    if (isFinal) {
      elements.matchPeriodClock.textContent = 'FINAL';
    } else {
      elements.matchPeriodClock.textContent = m.clock || '14:36';
    }
  }

  // Date Display
  if (elements.matchDateDisplay) {
    if (isLive) {
      elements.matchDateDisplay.textContent = '🔥 Game In Progress Right Now';
    } else if (isFinal) {
      elements.matchDateDisplay.textContent = `🏁 Final Score • ${m.gameDate ? formatGameDate(m.gameDate) : 'Completed'}`;
    } else if (m.gameDate) {
      elements.matchDateDisplay.textContent = `🗓️ Kickoff: ${formatGameDate(m.gameDate)}`;
    } else {
      elements.matchDateDisplay.textContent = '🗓️ Upcoming Game';
    }
  }

  // Broadcast
  const bcastEl = document.getElementById('odds-broadcast-name');
  if (bcastEl) {
    bcastEl.textContent = (m.broadcast && m.broadcast !== 'TBD') ? m.broadcast : 'PEACOCK';
  }

  // Actual Mockup Extracted Logos map
  const MOCKUP_LOGOS = {
    canes: 'assets/logo_canes.png',
    wolfpack: 'assets/logo_wolfpack.png',
    vikings: 'assets/logo_vikings.png',
    vols: 'assets/logo_vols.png',
    panthers: 'assets/logo_panthers.png'
  };

  // Team details & Logos
  if (elements.scoreTeamLogoWrap) {
    const mockupLogo = MOCKUP_LOGOS[team.id];
    if (mockupLogo) {
      elements.scoreTeamLogoWrap.innerHTML = `<img src="${mockupLogo}" alt="${team.name}" class="score-team-logo-img">`;
    } else if (m.teamLogo) {
      elements.scoreTeamLogoWrap.innerHTML = `<img src="${m.teamLogo}" alt="${team.name}" class="score-team-logo-img">`;
    } else if (TEAM_SVGS[team.id]) {
      elements.scoreTeamLogoWrap.innerHTML = TEAM_SVGS[team.id];
    } else {
      elements.scoreTeamLogoWrap.textContent = teamIcons[team.id] || '🏆';
    }
  }
  if (elements.scoreTeamName) elements.scoreTeamName.textContent = team.name;

  // Score display
  if (elements.scoreTeamPts) {
    elements.scoreTeamPts.textContent = m.scoreTeam ?? 0;
  }

  if (elements.scoreOpponentName) elements.scoreOpponentName.textContent = m.opponent || 'Opponent';
  if (elements.scoreOpponentPts) {
    elements.scoreOpponentPts.textContent = m.scoreOpponent ?? 0;
  }

  const oppBadge = document.getElementById('score-opponent-badge');
  if (oppBadge) {
    const oppName = (m.opponent || '').toLowerCase();
    if (oppName.includes('panther')) {
      oppBadge.innerHTML = `<img src="assets/logo_panthers.png" alt="Florida Panthers" class="score-team-logo-img">`;
    } else if (m.opponentLogo) {
      oppBadge.innerHTML = `<img src="${m.opponentLogo}" alt="${m.opponent}" class="score-team-logo-img">`;
    } else if (oppName.includes('ranger')) {
      oppBadge.innerHTML = TEAM_SVGS.rangers;
    } else if (oppName.includes('tar heel') || oppName.includes('north carolina')) {
      oppBadge.innerHTML = TEAM_SVGS.tarheels;
    } else if (oppName.includes('packer')) {
      oppBadge.innerHTML = TEAM_SVGS.packers;
    } else if (oppName.includes('crimson') || oppName.includes('alabama')) {
      oppBadge.innerHTML = TEAM_SVGS.crimson_tide;
    } else {
      oppBadge.innerHTML = `<img src="assets/logo_panthers.png" alt="Florida Panthers" class="score-team-logo-img">`;
    }
  }

  if (elements.matchLastEvent) {
    elements.matchLastEvent.textContent = m.lastEvent || `Upcoming Matchup: ${team.name} vs ${m.opponent}`;
  }

  // Betting Lines & Odds
  if (elements.oddsSpreadVal) {
    let spreadText = m.odds?.details || '3.5';
    elements.oddsSpreadVal.textContent = spreadText.replace(/spread\s*/i, '');
  }
  if (elements.oddsOuVal) {
    let ouText = m.odds?.overUnder ? String(m.odds.overUnder) : '8.5';
    elements.oddsOuVal.textContent = ouText.replace(/o\/u\s*/i, '');
  }
  if (elements.oddsMlVal) {
    let mlText = '-800';
    if (m.homeAway === 'home' && m.odds?.moneyLineHome) {
      mlText = m.odds.moneyLineHome;
    } else if (m.homeAway === 'away' && m.odds?.moneyLineAway) {
      mlText = m.odds.moneyLineAway;
    } else if (m.odds?.moneyLineHome || m.odds?.moneyLineAway) {
      mlText = m.odds.moneyLineHome || m.odds.moneyLineAway;
    }
    elements.oddsMlVal.textContent = mlText;
  }
  if (elements.oddsProviderName) {
    elements.oddsProviderName.textContent = m.odds?.provider || 'DraftKings';
  }

  // Win Probability
  const teamWinProb = typeof m.winProbability === 'number' ? m.winProbability : (m.pregameWinProbability || 74.0);
  const oppWinProb = Math.round((100 - teamWinProb) * 10) / 10;

  if (elements.probTeamName) elements.probTeamName.textContent = team.short.toUpperCase();
  if (elements.probOppName) elements.probOppName.textContent = (m.opponentShort || 'OPP').toUpperCase();
  if (elements.teamWinProbVal) elements.teamWinProbVal.textContent = `${Math.round(teamWinProb)}%`;
  if (elements.oppWinProbVal) elements.oppWinProbVal.textContent = `${Math.round(oppWinProb)}%`;

  if (elements.winProbFill) {
    const clampedWidth = Math.max(2, Math.min(98, teamWinProb));
    elements.winProbFill.style.width = `${clampedWidth}%`;
  }

  if (elements.screenTeamIcon) elements.screenTeamIcon.textContent = teamIcons[team.id] || '🏆';
  if (elements.screenMatchupText) elements.screenMatchupText.textContent = `${team.short.toUpperCase()} VS ${m.opponentShort || 'OPP'}`;
  if (elements.screenClockText) {
    if (isLive) {
      elements.screenClockText.textContent = `${m.period || ''} ${m.clock || ''}`;
    } else if (isFinal) {
      elements.screenClockText.textContent = 'FINAL';
    } else {
      elements.screenClockText.textContent = m.period || 'Upcoming';
    }
  }

  if (elements.btnSimScoreText) {
    elements.btnSimScoreText.textContent = sportInfo.text;
  }

  renderStreamSyncBar(m);
}

// ==========================================================================
// Live Stream Sync Engine (Client Controller & Standalone Support)
// ==========================================================================
let streamSyncFeedbackTimer = null;

function parseClockToSecondsClient(clockStr) {
  if (clockStr === null || clockStr === undefined) return null;
  const str = String(clockStr).trim();
  if (!str) return null;

  const colonMatch = str.match(/^(\d+):(\d+(?:\.\d+)?)$/);
  if (colonMatch) {
    const mins = parseInt(colonMatch[1], 10);
    const secs = parseFloat(colonMatch[2]);
    if (!isNaN(mins) && !isNaN(secs)) {
      return Math.round(mins * 60 + secs);
    }
  }

  const decMatch = str.match(/^(\d+\.\d+)$/);
  if (decMatch) {
    const secs = parseFloat(decMatch[1]);
    if (!isNaN(secs)) return Math.round(secs);
  }

  const intMatch = str.match(/^(\d{1,4})$/);
  if (intMatch) {
    const num = parseInt(intMatch[1], 10);
    if (num >= 100) {
      return Math.floor(num / 100) * 60 + (num % 100);
    }
    return num;
  }

  return null;
}

function formatSecondsToClockClient(sec, maxSeconds = 1200) {
  if (sec === null || sec === undefined || isNaN(sec)) return '0:00';
  const clamped = Math.max(0, Math.min(maxSeconds, Math.round(sec)));
  const mins = Math.floor(clamped / 60);
  const rem = clamped % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

function getStreamDelaySecondsClient(match = null) {
  if (match && typeof match.streamDelaySeconds === 'number' && !isNaN(match.streamDelaySeconds)) {
    return Math.max(0, Math.round(match.streamDelaySeconds));
  }
  const cfgVal = state.config?.general?.streamDelaySeconds;
  if (typeof cfgVal === 'number' && !isNaN(cfgVal)) {
    return Math.max(0, Math.round(cfgVal));
  }
  return 0;
}

function renderStreamSyncBar(m = state.match) {
  const delaySec = getStreamDelaySecondsClient(m);
  const isSynced = delaySec > 0;

  if (elements.streamDelayReadout) {
    elements.streamDelayReadout.textContent = isSynced ? `-${delaySec}s` : '0s';
  }

  if (elements.streamSyncBadge) {
    elements.streamSyncBadge.textContent = isSynced ? `SYNCED (-${delaySec}s)` : 'LIVE (0s)';
    elements.streamSyncBadge.classList.toggle('active', isSynced);
  }

  if (elements.streamSyncBar) {
    elements.streamSyncBar.classList.toggle('sync-active', isSynced);
  }

  if (elements.clockSyncStatusPill) {
    if (isSynced) {
      elements.clockSyncStatusPill.textContent = `📺 SYNCED -${delaySec}s`;
      elements.clockSyncStatusPill.classList.remove('hidden');
    } else {
      elements.clockSyncStatusPill.classList.add('hidden');
    }
  }

  if (elements.streamSyncLiveRef) {
    const liveClk = m?.liveClock;
    if (isSynced && liveClk && liveClk !== m?.clock) {
      elements.streamSyncLiveRef.textContent = `• ESPN Live: ${liveClk}`;
    } else {
      elements.streamSyncLiveRef.textContent = '';
    }
  }
}

function showStreamSyncFeedback(message, isError = false) {
  if (!elements.streamSyncFeedback) return;
  elements.streamSyncFeedback.textContent = message;
  elements.streamSyncFeedback.style.color = isError ? '#f87171' : '#38bdf8';
  elements.streamSyncFeedback.style.borderColor = isError ? 'rgba(248, 113, 113, 0.35)' : 'rgba(56, 189, 248, 0.25)';
  elements.streamSyncFeedback.classList.remove('hidden');

  if (streamSyncFeedbackTimer) clearTimeout(streamSyncFeedbackTimer);
  streamSyncFeedbackTimer = setTimeout(() => {
    if (elements.streamSyncFeedback) {
      elements.streamSyncFeedback.classList.add('hidden');
    }
  }, 6000);
}

async function syncStreamByClock(tvClockRaw) {
  const tvClockStr = String(tvClockRaw ?? elements.streamClockInput?.value ?? '').trim();
  if (!tvClockStr) {
    showStreamSyncFeedback('Enter the time remaining shown on your TV/stream (e.g. 4:31).', true);
    return;
  }

  const tvSec = parseClockToSecondsClient(tvClockStr);
  if (tvSec === null) {
    showStreamSyncFeedback('Invalid clock format. Enter MM:SS (e.g. 4:31).', true);
    return;
  }

  const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';
  if (isHttp && isLocalEnvironment()) {
    try {
      const res = await safeFetchJson('/api/stream-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teamId: state.activeTeam,
          tvClock: tvClockStr
        })
      });

      if (res.ok && res.data && res.data.success) {
        const appliedDelay = res.data.streamDelaySeconds ?? 0;
        if (!state.config.general) state.config.general = {};
        state.config.general.streamDelaySeconds = appliedDelay;
        try { localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(state.config)); } catch (e) {}

        if (res.data.matches) {
          state.matches = res.data.matches;
        }
        if (res.data.match) {
          state.match = res.data.match;
          state.matches[state.activeTeam] = res.data.match;
        }
        renderScoreboard();
        fetchTickerGames(true);

        const formattedTv = res.data.tvClock || formatSecondsToClockClient(tvSec);
        const liveClk = res.data.liveClock || 'Live';
        showStreamSyncFeedback(
          appliedDelay > 0
            ? `✅ Synced! Stream clock ${formattedTv} vs ESPN ${liveClk} → ${appliedDelay}s delay active (scores & Hue light celebrations synced).`
            : `✅ Stream is in real-time sync (0s delay).`
        );
        return;
      } else if (res.data?.error) {
        showStreamSyncFeedback(res.data.error, true);
        return;
      }
    } catch (err) {
      // Fallback to client-side calculation below
    }
  }

  // Standalone / client-side fallback
  const m = state.match || {};
  const liveClockStr = m.liveClock || m.clock || '0:00';
  const liveSec = parseClockToSecondsClient(liveClockStr) ?? 0;
  const delaySec = Math.max(0, Math.min(600, tvSec - liveSec));

  if (!state.config.general) state.config.general = {};
  state.config.general.streamDelaySeconds = delaySec;
  try { localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(state.config)); } catch (e) {}

  if (state.match) {
    state.match.liveClock = liveClockStr;
    state.match.streamDelaySeconds = delaySec;
    state.match.clock = formatSecondsToClockClient(liveSec + delaySec);
  }
  renderScoreboard();
  showStreamSyncFeedback(
    delaySec > 0
      ? `✅ Synced! Stream clock ${formatSecondsToClockClient(tvSec)} vs ESPN ${liveClockStr} → ${delaySec}s delay active.`
      : `✅ Stream is in real-time sync (0s delay).`
  );
}

async function adjustStreamDelay(deltaSec = 0, absoluteSec = null) {
  const currentDelay = getStreamDelaySecondsClient(state.match);
  const targetDelay = absoluteSec !== null
    ? Math.max(0, Math.min(600, Math.round(Number(absoluteSec) || 0)))
    : Math.max(0, Math.min(600, currentDelay + Math.round(Number(deltaSec) || 0)));

  const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';
  if (isHttp && isLocalEnvironment()) {
    try {
      const res = await safeFetchJson('/api/stream-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teamId: state.activeTeam,
          streamDelaySeconds: targetDelay
        })
      });

      if (res.ok && res.data && res.data.success) {
        const applied = res.data.streamDelaySeconds ?? targetDelay;
        if (!state.config.general) state.config.general = {};
        state.config.general.streamDelaySeconds = applied;
        try { localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(state.config)); } catch (e) {}

        if (res.data.matches) {
          state.matches = res.data.matches;
        }
        if (res.data.match) {
          state.match = res.data.match;
          state.matches[state.activeTeam] = res.data.match;
        }
        renderScoreboard();
        fetchTickerGames(true);
        showStreamSyncFeedback(
          applied > 0
            ? `📺 Stream delay set to -${applied}s (Clock: ${state.match?.clock || ''}).`
            : `⚡ Reset to live real-time ESPN feed (0s delay).`
        );
        return;
      }
    } catch (err) {
      // Fallback to standalone
    }
  }

  if (!state.config.general) state.config.general = {};
  state.config.general.streamDelaySeconds = targetDelay;
  try { localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(state.config)); } catch (e) {}

  if (state.match) {
    const liveClockStr = state.match.liveClock || state.match.clock;
    const liveSec = parseClockToSecondsClient(liveClockStr);
    state.match.liveClock = liveClockStr;
    state.match.streamDelaySeconds = targetDelay;
    if (liveSec !== null) {
      state.match.clock = targetDelay > 0 ? formatSecondsToClockClient(liveSec + targetDelay) : liveClockStr;
    }
  }
  renderScoreboard();
  showStreamSyncFeedback(
    targetDelay > 0
      ? `📺 Stream delay set to -${targetDelay}s.`
      : `⚡ Reset to live real-time ESPN feed (0s delay).`
  );
}

// Dynamically update team selector cards with next three games
function updateTeamCardsSchedule() {
  Object.keys(state.teams).forEach(teamId => {
    const card = document.getElementById(`card-${teamId}`);
    if (!card) return;

    const schedContainer = card.querySelector('.card-schedule-list');
    const m = state.matches[teamId] || state.teams[teamId]?.defaultMatch;
    if (!m) return;

    let games = m.upcomingGames;
    if (!games || !Array.isArray(games) || games.length === 0) {
      games = state.teams[teamId]?.defaultMatch?.upcomingGames || [];
    }

    if (schedContainer && games.length > 0) {
      let html = '';
      games.slice(0, 3).forEach((g, idx) => {
        const isFirst = idx === 0;
        const liveIndicator = isFirst && (m.isLive || m.gameState === 'in' || m.status === 'LIVE')
          ? '<span style="color:#ef4444;font-weight:700;">🔴 LIVE</span> '
          : '';
        const descText = typeof g === 'string' ? g : (g.desc || `${g.dateStr || ''} · ${g.opponent || ''}`);
        html += `
          <div class="card-game-row ${isFirst ? 'primary-game' : ''}">
            <span class="game-num">${idx + 1}.</span>
            <span class="game-desc">${liveIndicator}${descText}</span>
          </div>
        `;
      });
      schedContainer.innerHTML = html;
    }

    const oppEl = card.querySelector('.match-opponent-text');
    if (oppEl) {
      const prefix = m.homeAway === 'away' ? 'at' : 'vs';
      const opp = m.opponentShort || m.opponent || 'Opponent';
      oppEl.textContent = `${prefix} ${opp}`;
    }
  });
}

// Highlight Active Team Card
function highlightActiveTeamCard(teamId) {
  const cards = document.querySelectorAll('.team-card');
  if (cards) {
    cards.forEach(card => {
      const cardTeam = card.getAttribute('data-team');
      if (cardTeam === teamId) {
        card.classList.add('active');
      } else {
        card.classList.remove('active');
      }
    });
  }
}

// Celebration Overlay Display
let celebrationTimeout = null;

function triggerCelebrationDisplay(data = {}) {
  if (!elements.celebrationOverlay) return;
  elements.celebrationOverlay.classList.remove('hidden');

  const durMs = data.durationMs || (state.config?.general?.celebrationDurationSeconds || 20) * 1000;
  const durSec = durMs / 1000;

  if (elements.celebrationTitle) elements.celebrationTitle.textContent = data.celebrationTitle || 'GOAL!';
  if (elements.celebrationTagline) elements.celebrationTagline.textContent = data.celebrationTagline || 'CELEBRATION TRIGGERED!';
  if (elements.celebrationBadge) {
    elements.celebrationBadge.textContent = data.scoreEvent?.type ? `🚨 ${data.scoreEvent.type}!` : '🚨 SCORE!';
  }

  if (elements.celebrationProgressBar) {
    elements.celebrationProgressBar.style.transition = 'none';
    elements.celebrationProgressBar.style.width = '100%';
    setTimeout(() => {
      if (elements.celebrationProgressBar) {
        elements.celebrationProgressBar.style.transition = `width ${durSec}s linear`;
        elements.celebrationProgressBar.style.width = '0%';
      }
    }, 50);
  }

  if (elements.celebrationCloseBtn) {
    elements.celebrationCloseBtn.onclick = () => {
      hideCelebrationDisplay();
      stopTennesseeYouTubeAudio();
    };
  }

  if (data.audioKey) {
    state.sound.playByAudioKey(data.audioKey);
  }

  if (celebrationTimeout) clearTimeout(celebrationTimeout);
  celebrationTimeout = setTimeout(() => {
    hideCelebrationDisplay();
    stopCelebrationYouTubeAudio();
  }, durMs);
}

function hideCelebrationDisplay() {
  if (celebrationTimeout) {
    clearTimeout(celebrationTimeout);
    celebrationTimeout = null;
  }
  if (elements.celebrationOverlay) {
    elements.celebrationOverlay.classList.add('hidden');
  }
  if (elements.celebrationProgressBar) {
    elements.celebrationProgressBar.style.transition = 'none';
    elements.celebrationProgressBar.style.width = '100%';
  }
  stopTennesseeYouTubeAudio();
}

// Local Client-Side Celebration Runner
let localFlashInterval = null;

function runLocalCelebration(teamId, eventName = null) {
  const team = state.teams[teamId];
  if (!team) return;

  const sportInfo = getScoreButtonInfo(team, state.match);
  const resolvedEvent = eventName || sportInfo.event;

  const systemEnabled = state.config?.general?.systemEnabled !== false;
  if (!systemEnabled) {
    if (elements.matchLastEvent) {
      const orig = elements.matchLastEvent.textContent;
      elements.matchLastEvent.textContent = `⏸️ Score Event (${resolvedEvent}) — Light flashing suppressed (System in Standby)`;
      elements.matchLastEvent.style.color = '#fbbf24';
      setTimeout(() => {
        if (elements.matchLastEvent) {
          elements.matchLastEvent.textContent = orig;
          elements.matchLastEvent.style.color = '';
        }
      }, 4000);
    }
    return;
  }

  state.isCelebrating = true;
  updateThemeColors();

  const durationMs = (state.config?.general?.celebrationDurationSeconds || 20) * 1000;
  const defaultTitle = resolvedEvent === 'TOUCHDOWN'
    ? `${(team.short || team.name || 'TEAM').toUpperCase()} TOUCHDOWN!`
    : (resolvedEvent === 'GOAL'
      ? `${(team.short || team.name || 'TEAM').toUpperCase()} GOAL!`
      : `${(team.short || team.name || 'TEAM').toUpperCase()} SCORE!`);

  triggerCelebrationDisplay({
    celebrationTitle: team.celebration?.celebrationTitle || defaultTitle,
    celebrationTagline: team.celebration?.celebrationTagline || `${(team.name || 'TEAM').toUpperCase()} CELEBRATION! 🚨⚡`,
    audioKey: team.celebration?.audioKey,
    durationMs,
    scoreEvent: { type: resolvedEvent }
  });

  if (localFlashInterval) clearInterval(localFlashInterval);
  let step = 0;
  const colors = team.celebration?.colors || [[255, 0, 0], [255, 255, 255]];
  const intervalMs = team.celebration?.flashIntervalMs || 250;

  // Non-repeating random color selector from team celebration colors
  let lastColorIdx = -1;
  const getNextRandomColor = () => {
    if (!colors || colors.length === 0) return [255, 255, 255];
    if (colors.length === 1) return colors[0];
    let nextIdx;
    do {
      nextIdx = Math.floor(Math.random() * colors.length);
    } while (nextIdx === lastColorIdx);
    lastColorIdx = nextIdx;
    return colors[nextIdx];
  };

  const strobeEffect = state.config?.philipsHue?.strobeEffect || 'alternating';
  const perBulb = state.config?.philipsHue?.perBulbMultiColor !== false;

  const updateFlashFrame = () => {
    state.currentRgb = getNextRandomColor();
    if (perBulb && colors.length > 1) {
      const fixtureColors = calculateVisualizerFixtureColors({
        effect: strobeEffect,
        palette: colors,
        step
      });
      applyFixtureColors(fixtureColors);
    } else {
      applyFixtureColors({
        pendantLeft: state.currentRgb,
        pendantRight: state.currentRgb,
        tvBacklight: state.currentRgb,
        floorLeft: state.currentRgb,
        floorRight: state.currentRgb
      });
    }
    updateThemeColors();
  };

  // Immediate first flash
  updateFlashFrame();

  localFlashInterval = setInterval(() => {
    step++;
    updateFlashFrame();
  }, intervalMs);

  setTimeout(() => {
    runLocalAmbient(teamId);
  }, durationMs);
}

function runLocalAmbient(teamId) {
  if (localFlashInterval) {
    clearInterval(localFlashInterval);
    localFlashInterval = null;
  }
  state.isCelebrating = false;
  const team = state.teams[teamId];
  if (team) {
    state.currentRgb = team.ambientRgb;
  }
  hideCelebrationDisplay();
  updateThemeColors();
}

// Disarm / Standby Action
async function disarmTeam() {
  state.activeTeam = null;
  state.mode = 'standby';
  try {
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_TEAM);
  } catch (e) {}

  updateThemeColors();
  renderScoreboard();
  highlightActiveTeamCard(null);

  const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';
  if (isHttp && isLocalEnvironment()) {
    try {
      await fetch('/api/disarm', { method: 'POST' });
    } catch (e) {}
  }
}

// Beacon on tab close / window unload so server knows the web app is closed
window.addEventListener('beforeunload', () => {
  try {
    navigator.sendBeacon('/api/client/leave');
  } catch (e) {}
});

// Select Team Action
async function selectTeam(teamId) {
  if (!teamId || teamId === 'none' || teamId === 'disarm') {
    return disarmTeam();
  }
  state.activeTeam = teamId;
  state.mode = 'ambient';
  try {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_TEAM, teamId);
  } catch (e) {}

  const team = state.teams[teamId];
  if (team) {
    state.currentRgb = team.ambientRgb;
    if (state.matches && state.matches[teamId]) {
      state.match = state.matches[teamId];
    } else if (state.isStandalone || !state.match || state.match.teamId !== teamId) {
      state.match = JSON.parse(JSON.stringify(team.defaultMatch));
    }
  }
  updateThemeColors();
  renderScoreboard();
  highlightActiveTeamCard(teamId);

  const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';

  if (isHttp && isLocalEnvironment()) {
    try {
      const res = await fetch('/api/select-team', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teamId })
      });
      const data = await res.json();
      if (data.success && data.match) {
        state.match = data.match;
        state.matches[teamId] = data.match;
        renderScoreboard();
        updateTeamCardsSchedule();
      }
    } catch (err) {
      state.isStandalone = true;
    }
  } else {
    state.isStandalone = true;
    // On standalone / GitHub Pages, fetch ESPN schedule directly if not yet cached
    if (!state.matches || !state.matches[teamId] || state.matches[teamId].source !== 'ESPN Live Sports') {
      fetchEspnDirectForTeam(teamId).then(m => {
        if (m) {
          state.matches[teamId] = m;
          if (state.activeTeam === teamId) {
            state.match = m;
            renderScoreboard();
          }
          updateTeamCardsSchedule();
        }
      });
    }
  }
}

// Safe SSE Connection
function initSse() {
  const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';

  if (!isHttp || !isLocalEnvironment()) {
    state.isStandalone = true;
    updateThemeColors();
    return;
  }

  try {
    const evtSource = new EventSource('/api/events/stream');

    evtSource.addEventListener('initial_state', (e) => {
      try {
        const data = JSON.parse(e.data);
        state.activeTeam = data.activeTeam;
        state.currentRgb = data.currentColor;
        state.mode = data.mode;
        state.isCelebrating = data.isCelebrating;
        state.match = data.match;
        if (data.matches) {
          state.matches = data.matches;
          if (state.matches[state.activeTeam]) {
            state.match = state.matches[state.activeTeam];
          }
          updateTeamCardsSchedule();
        }
        if (data.config) {
          const localHue = state.config.philipsHue || {};
          const serverHue = data.config.philipsHue || {};
          state.config = {
            ...data.config,
            homeAssistant: {
              ...data.config.homeAssistant,
              ...(state.config.homeAssistant || {})
            },
            philipsHue: {
              ...serverHue,
              ...localHue,
              bridgeIp: localHue.bridgeIp || serverHue.bridgeIp || '',
              username: localHue.username || serverHue.username || ''
            },
            general: {
              ...(state.config.general || {}),
              ...(data.config.general || {})
            }
          };
          if (typeof data.systemEnabled === 'boolean') {
            state.config.general.systemEnabled = data.systemEnabled;
          }
          try {
            localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(state.config));
          } catch (err) {}
        } else if (typeof data.systemEnabled === 'boolean') {
          if (!state.config) state.config = {};
          if (!state.config.general) state.config.general = {};
          state.config.general.systemEnabled = data.systemEnabled;
        }
        state.logs = data.logs || [];

        updateThemeColors();
        renderScoreboard();
        renderLogs();
        renderConfigForms();
        fetchHaYaml();
        highlightActiveTeamCard(state.activeTeam);
        if (data.sceneState && typeof handleSceneState === 'function') {
          handleSceneState(data.sceneState);
        }
        if (data.sonosState && typeof handleSonosState === 'function') {
          handleSonosState(data.sonosState);
        }
      } catch (err) {}
    });

    evtSource.addEventListener('matches_update', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.matches) {
          state.matches = data.matches;
          if (state.matches[state.activeTeam]) {
            state.match = state.matches[state.activeTeam];
          }
          renderScoreboard();
          updateTeamCardsSchedule();
        }
      } catch (err) {}
    });

    evtSource.addEventListener('config_update', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.config) {
          state.config = {
            ...state.config,
            ...data.config,
            homeAssistant: { ...state.config.homeAssistant, ...(data.config.homeAssistant || {}) },
            philipsHue: { ...state.config.philipsHue, ...(data.config.philipsHue || {}) },
            general: { ...state.config.general, ...(data.config.general || {}) }
          };
          try {
            localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(state.config));
          } catch (err) {}
          renderConfigForms();
          updateThemeColors();
          fetchHaYaml();
        }
      } catch (err) {}
    });

    evtSource.addEventListener('teams_update', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.teams) {
          state.teams = { ...state.teams, ...data.teams };
          renderTeamSelectDropdown();
          updateThemeColors();
        }
      } catch (err) {}
    });

    evtSource.addEventListener('state_update', (e) => {
      try {
        const data = JSON.parse(e.data);
        if ('activeTeam' in data) {
          state.activeTeam = data.activeTeam;
          renderTeamSelectDropdown();
          if (typeof renderTickerCards === 'function') renderTickerCards();
        }
        if (data.currentColor) state.currentRgb = data.currentColor;
        if (data.mode) state.mode = data.mode;
        state.isCelebrating = !!data.isCelebrating;
        if (data.match) state.match = data.match;

        if (typeof data.systemEnabled === 'boolean') {
          if (!state.config) state.config = {};
          if (!state.config.general) state.config.general = {};
          state.config.general.systemEnabled = data.systemEnabled;
        }

        if (data.newLog) {
          state.logs.unshift(data.newLog);
          renderLogs();
        }

        if (data.celebrationStarted) {
          triggerCelebrationDisplay(data);
        }

        if (data.fixtureColors) {
          applyFixtureColors(data.fixtureColors);
        }

        if (data.strobeEffect && state.config?.philipsHue) {
          state.config.philipsHue.strobeEffect = data.strobeEffect;
        }

        if ((data.isCelebrating === false || data.celebrationEnded) && elements.celebrationOverlay && !elements.celebrationOverlay.classList.contains('hidden')) {
          hideCelebrationDisplay();
        }

        updateThemeColors();
        renderScoreboard();
        highlightActiveTeamCard(state.activeTeam);
      } catch (err) {}
    });

    evtSource.addEventListener('scene_tick', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (typeof handleSceneTick === 'function') {
          handleSceneTick(data);
        }
      } catch (err) {}
    });

    evtSource.addEventListener('mode_update', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (typeof switchModeTabUi === 'function') {
          switchModeTabUi(data.mode);
        }
        if (data.state && typeof handleSceneState === 'function') {
          handleSceneState(data.state);
        } else if (typeof updateScenePowerButtons === 'function') {
          updateScenePowerButtons({ isActive: Boolean(data.active), currentMode: data.mode });
        }
      } catch (err) {}
    });

    evtSource.addEventListener('scene_started', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.state && typeof handleSceneState === 'function') {
          handleSceneState(data.state);
        }
      } catch (err) {}
    });

    evtSource.addEventListener('scene_stopped', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.state && typeof handleSceneState === 'function') {
          handleSceneState(data.state);
        } else if (typeof updateScenePowerButtons === 'function') {
          updateScenePowerButtons({ isActive: false });
        }
      } catch (err) {}
    });

    evtSource.addEventListener('sonos_playback', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (typeof updateSonosNowPlayingCard === 'function') {
          updateSonosNowPlayingCard(data);
        }
      } catch (err) {}
    });

    evtSource.addEventListener('sonos_status', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (typeof handleSonosState === 'function') {
          handleSonosState(data);
        }
      } catch (err) {}
    });

    evtSource.addEventListener('sonos_rooms', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (typeof updateSonosRoomsUi === 'function') {
          updateSonosRoomsUi(data);
        }
      } catch (err) {}
    });

    evtSource.addEventListener('bulb_externally_deselected', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (!data || !data.rawId) return;

        const container = document.getElementById('halloween-lights-section');
        if (container) {
          const card = container.querySelector(`.light-item-card[data-raw-id="${data.rawId}"], .light-item-card[data-light-id="${data.rawId}"]`);
          if (card) {
            const cb = card.querySelector('.light-item-checkbox');
            if (cb) cb.checked = false;
            card.classList.remove('selected');
          }
          if (typeof window.updateHalloweenSummaryDisplay === 'function') {
            window.updateHalloweenSummaryDisplay();
          }
        }

        showExternalDeselectNotification(data.name || `Light ${data.rawId}`);
      } catch (err) {}
    });

    evtSource.onerror = () => {
      state.isStandalone = true;
      updateThemeColors();
    };
  } catch (err) {
    state.isStandalone = true;
    updateThemeColors();
  }
}

// ==========================================================================
// Settings Modal & Hue Rooms Controller (Top-Level Scope)
// ==========================================================================
function openSettingsModal(targetTab = null) {
  const settingsModal = document.getElementById('settings-modal');
  if (!settingsModal) return;
  settingsModal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';

  if (targetTab) {
    const tabBtn = document.querySelector(`.tab-btn[data-tab="${targetTab}"]`);
    if (tabBtn) tabBtn.click();
  }

  if (Array.isArray(state.cachedHueRooms) && state.cachedHueRooms.length === 0) {
    if (state.config?.philipsHue?.bridgeIp && state.config?.philipsHue?.username) {
      fetchHueRooms();
    }
  }
}

function closeSettingsModal() {
  const settingsModal = document.getElementById('settings-modal');
  if (!settingsModal) return;
  settingsModal.classList.add('hidden');
  document.body.style.overflow = '';
}

function getCurrentlySelectedTargetIds() {
  const rawInput = (document.getElementById('hue-target-id')?.value || '').trim();
  if (rawInput) {
    return [...new Set(rawInput.split(/[, ]+/).filter(Boolean))];
  }
  if (Array.isArray(state.config?.philipsHue?.targetIds) && state.config.philipsHue.targetIds.length > 0) {
    return state.config.philipsHue.targetIds.map(String);
  }
  if (state.config?.philipsHue?.targetId) {
    return [String(state.config.philipsHue.targetId)];
  }
  return ['1'];
}

function renderRoomsGrid(rooms) {
  const grid = document.getElementById('hue-rooms-grid') || document.getElementById('hue-rooms-selection-list');
  if (!grid) return;
  if (!rooms || rooms.length === 0) {
    grid.innerHTML = `
      <div class="rooms-placeholder" style="grid-column: 1 / -1; padding: 0.8rem; text-align: center; color: var(--text-muted); font-size: 0.85rem; border: 1px dashed rgba(255,255,255,0.15); border-radius: 8px;">
        No rooms found. Check your Bridge IP and Username.
      </div>
    `;
    grid.style.display = 'block';
    return;
  }

  state.cachedHueRooms = rooms;
  const selectedIds = getCurrentlySelectedTargetIds();

  grid.innerHTML = rooms.map(r => {
    const isSelected = selectedIds.includes(String(r.id));
    const lightCount = Array.isArray(r.lights) ? r.lights.length : 0;
    const isOutside = r.zone === 'outside';
    const zoneBadge = r.zoneLabel || (isOutside ? '🌲 Outside' : '🏡 Inside');
    const subtitle = r.subtitle ? `<div style="font-size: 0.72rem; color: #94a3b8; margin: 0.15rem 0 0.2rem 0; line-height: 1.2;">${escapeHtml(r.subtitle)}</div>` : '';
    return `
      <div class="hue-room-card ${isSelected ? 'selected' : ''}" data-room-id="${r.id}">
        <input type="checkbox" class="hue-room-checkbox" value="${r.id}" ${isSelected ? 'checked' : ''}>
        <div class="hue-room-details">
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.4rem;">
            <span class="hue-room-title">${escapeHtml(r.name)}</span>
            <span class="hue-room-badge" style="font-size: 0.65rem; background: ${isOutside ? 'rgba(16, 185, 129, 0.18)' : 'rgba(56, 189, 248, 0.14)'}; border: 1px solid ${isOutside ? 'rgba(16, 185, 129, 0.35)' : 'rgba(56, 189, 248, 0.25)'}; color: ${isOutside ? '#6ee7b7' : '#bae6fd'};">${zoneBadge}</span>
          </div>
          ${subtitle}
          <span class="hue-room-meta">
            <span>${escapeHtml(r.type || 'Room')}</span>
            <span class="hue-room-badge">ID: ${r.id}</span>
            ${lightCount > 0 ? `<span class="hue-room-badge">${lightCount} 💡</span>` : ''}
          </span>
        </div>
      </div>
    `;
  }).join('');

  grid.style.display = 'grid';

  // Add click listeners to cards and checkboxes
  grid.querySelectorAll('.hue-room-card').forEach(card => {
    card.addEventListener('click', async (e) => {
      const checkbox = card.querySelector('.hue-room-checkbox');
      if (e.target !== checkbox) {
        checkbox.checked = !checkbox.checked;
      }
      card.classList.toggle('selected', checkbox.checked);

      // Gather all selected IDs
      const checkedCards = grid.querySelectorAll('.hue-room-checkbox:checked');
      let newSelectedIds = Array.from(checkedCards).map(cb => cb.value);

      const targetEl = document.getElementById('hue-target-id');
      if (targetEl) {
        targetEl.value = newSelectedIds.join(', ');
      }

      const typeEl = document.getElementById('hue-target-type');
      if (typeEl) typeEl.value = 'group';

      await saveConfig({
        philipsHue: {
          ...state.config.philipsHue,
          targetType: 'group',
          targetId: newSelectedIds.join(', '),
          targetIds: newSelectedIds
        }
      });
    });
  });
}

function populateRoomsDropdown(rooms) {
  renderRoomsGrid(rooms);
}

async function fetchHueRooms(arg = false) {
  const isExplicitClick = arg === true || (arg && typeof arg === 'object' && arg.type === 'click');
  const ipEl = getHueIpEl();
  const userEl = getHueUserEl();
  const ip = (ipEl?.value || state.config.philipsHue?.bridgeIp || '192.168.86.174').trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const username = (userEl?.value || state.config.philipsHue?.username || '').trim();
  const btnFetchRooms = document.getElementById('btn-fetch-rooms') || document.getElementById('btn-fetch-hue-rooms');

  if (!username) {
    if (isExplicitClick) {
      alert('Please enter or pair your Hue API App Key / Username first.');
    }
    return;
  }

  if (!isLocalEnvironment()) {
    if (!isExplicitClick) return; // Don't pop prompt on initial background load in hosted env
    const userChoice = prompt(
      `🌐 On GitHub Pages, web browsers block connecting directly to local Wi-Fi devices.\n\n` +
      `Options to load your rooms:\n\n` +
      `1. Open http://localhost:3300 in your browser (all rooms load automatically in 1 click!)\n\n` +
      `2. Or in Terminal run:\ncurl -s http://${ip || '<IP>'}/api/${username}/groups\n\n` +
      `Paste that command's JSON output below to load the dropdown right now:`
    );
    if (userChoice && userChoice.trim()) {
      try {
        const groups = JSON.parse(userChoice.trim());
        const rooms = [];
        if (typeof groups === 'object' && !groups.error) {
          for (const [id, grp] of Object.entries(groups)) {
            rooms.push({ id: String(id), name: grp.name, type: grp.type || 'Room', lights: grp.lights || [] });
          }
        }
        if (rooms.length > 0) {
          populateRoomsDropdown(rooms);
          alert(`✅ Successfully loaded ${rooms.length} rooms!`);
          return;
        }
      } catch (parseErr) {
        alert('Could not parse JSON. You can also just type your room numbers directly into "Target ID" (e.g. 1, 81).');
      }
    }
    return;
  }

  // Local Mac Server flow
  if (btnFetchRooms) btnFetchRooms.textContent = '⏳ Loading...';
  try {
    const url = `/api/hue/rooms?bridgeIp=${encodeURIComponent(ip)}&username=${encodeURIComponent(username)}`;
    const res = await safeFetchJson(url);
    if (res.ok && res.data && res.data.rooms && res.data.rooms.length > 0) {
      populateRoomsDropdown(res.data.rooms);
      if (btnFetchRooms) btnFetchRooms.textContent = '✅ Loaded!';
      setTimeout(() => { if (btnFetchRooms) btnFetchRooms.textContent = '🔄 Load / Refresh Rooms'; }, 2500);
    } else {
      const msg = res.data?.error || res.error || 'Could not reach bridge';
      if (isExplicitClick) {
        alert(`Could not load rooms: ${msg}\nEnsure your Hue Bridge IP and Username are correct.`);
      } else {
        console.warn(`[Hue] Background room fetch notice: ${msg}`);
      }
      if (btnFetchRooms) btnFetchRooms.textContent = '🔄 Load / Refresh Rooms';
    }
  } catch (e) {
    if (btnFetchRooms) btnFetchRooms.textContent = '🔄 Load / Refresh Rooms';
  }
}

// Attach globally for inline HTML handlers & debugging
window.openSettingsModal = openSettingsModal;
window.closeSettingsModal = closeSettingsModal;
window.renderRoomsGrid = renderRoomsGrid;
window.fetchHueRooms = fetchHueRooms;

// Event Listeners Setup
function setupEventListeners() {
  // Team cards click
  const teamCards = document.querySelectorAll('.team-card');
  if (teamCards) {
    teamCards.forEach(card => {
      card.addEventListener('click', (e) => {
        e.preventDefault();
        const teamId = card.getAttribute('data-team');
        if (teamId) selectTeam(teamId);
      });
    });
  }

  // Armed team dropdown selection
  const armedSelect = document.getElementById('armed-team-select');
  if (armedSelect) {
    armedSelect.addEventListener('change', (e) => {
      const selectedId = e.target.value;
      if (selectedId && selectedId !== state.activeTeam) {
        selectTeam(selectedId);
      }
    });
  }

  // Master System Toggle Controller
  async function toggleMasterSystem(explicitVal = null) {
    const current = state.config?.general?.systemEnabled !== false;
    const targetVal = explicitVal !== null ? !!explicitVal : !current;
    if (!state.config) state.config = {};
    if (!state.config.general) state.config.general = {};
    state.config.general.systemEnabled = targetVal;

    try {
      localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(state.config));
    } catch (e) {}

    // When turning off, immediately halt any ongoing client celebrations, overlays, and audio
    if (!targetVal) {
      state.isCelebrating = false;
      hideCelebrationDisplay();
      stopCelebrationYouTubeAudio();
      state.sound.stopAll();
      if (localFlashInterval) {
        clearInterval(localFlashInterval);
        localFlashInterval = null;
      }
    }

    updateThemeColors();

    try {
      const res = await fetch('/api/system/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ systemEnabled: targetVal })
      });
      const data = await res.json();
      if (data.success && typeof data.systemEnabled === 'boolean') {
        state.config.general.systemEnabled = data.systemEnabled;
        updateThemeColors();
      }
    } catch (err) {
      // Standalone / offline fallback
    }
  }

  // Master System Toggle Button in Header
  if (elements.btnMasterSystemToggle) {
    elements.btnMasterSystemToggle.addEventListener('click', () => {
      toggleMasterSystem();
    });
  }

  // Standby Banner "Turn App ON" Button
  if (elements.btnBannerTurnOn) {
    elements.btnBannerTurnOn.addEventListener('click', () => {
      toggleMasterSystem(true);
    });
  }

  // Modal Master System Toggle Switch
  if (elements.modalSystemMaster) {
    elements.modalSystemMaster.addEventListener('change', (e) => {
      toggleMasterSystem(e.target.checked);
    });
  }

  // Sound Toggle
  if (elements.btnSoundToggle) {
    elements.btnSoundToggle.addEventListener('click', () => {
      state.sound.enabled = !state.sound.enabled;
      try {
        localStorage.setItem(STORAGE_KEYS.SOUND, String(state.sound.enabled));
      } catch (e) {}
      if (state.sound.enabled) {
        state.sound.init();
        if (elements.soundIcon) elements.soundIcon.textContent = '🔊';
        if (elements.soundLabel) elements.soundLabel.textContent = 'Sound ON';
      } else {
        state.sound.stopAll();
        if (elements.soundIcon) elements.soundIcon.textContent = '🔇';
        if (elements.soundLabel) elements.soundLabel.textContent = 'Sound MUTED';
      }
    });
  }

  // Quick Celebration Button
  if (elements.btnQuickCelebrate) {
    elements.btnQuickCelebrate.addEventListener('click', async () => {
      try {
        const res = await fetch('/api/test-celebration', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ teamId: state.activeTeam })
        });
        if (!res.ok) throw new Error('API unavailable');
      } catch (err) {
        runLocalCelebration(state.activeTeam, 'TEST CELEBRATION');
      }
    });
  }

  // Quick Ambient Reset Button
  if (elements.btnQuickAmbient) {
    elements.btnQuickAmbient.addEventListener('click', async () => {
      hideCelebrationDisplay();
      state.sound.stopAll();
      try {
        await fetch('/api/test-ambient', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ teamId: state.activeTeam })
        });
      } catch (err) {
        runLocalAmbient(state.activeTeam);
      }
    });
  }

  // Refresh Live Scores from ESPN
  if (elements.btnRefreshScores) {
    elements.btnRefreshScores.addEventListener('click', () => {
      fetchLiveSports(true);
    });
  }

  // Live Stream Sync Controls
  if (elements.btnStreamClockSync) {
    elements.btnStreamClockSync.addEventListener('click', () => {
      syncStreamByClock();
    });
  }

  if (elements.streamClockInput) {
    elements.streamClockInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        syncStreamByClock();
      }
    });
  }

  const nudgeBtns = document.querySelectorAll('.btn-sync-nudge');
  if (nudgeBtns) {
    nudgeBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const delta = parseInt(btn.getAttribute('data-delay-delta') || '0', 10);
        if (!isNaN(delta) && delta !== 0) {
          adjustStreamDelay(delta, null);
        }
      });
    });
  }

  if (elements.btnStreamSyncReset) {
    elements.btnStreamSyncReset.addEventListener('click', () => {
      if (elements.streamClockInput) elements.streamClockInput.value = '';
      adjustStreamDelay(0, 0);
    });
  }

  // Simulator Controls
  const btnSimScore = document.getElementById('btn-sim-score');
  if (btnSimScore) {
    btnSimScore.addEventListener('click', async () => {
      const team = state.teams[state.activeTeam];
      const sportInfo = getScoreButtonInfo(team, state.match);
      const pts = sportInfo.points;
      const evtName = sportInfo.event;

      try {
        const res = await fetch('/api/simulate-score', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            teamId: state.activeTeam,
            event: evtName,
            points: pts
          })
        });
        if (!res.ok) throw new Error('API unavailable');
        const data = await res.json();
        if (data.match) {
          state.match = data.match;
          renderScoreboard();
        }
      } catch (err) {
        if (state.match) {
          state.match.scoreTeam = (state.match.scoreTeam || 0) + pts;
          state.match.lastEvent = `${evtName} scored (+${pts} pts)`;
          state.match.winProbability = calculateClientWinProb(state.match, state.teams[state.activeTeam]);
          renderScoreboard();
        }
        runLocalCelebration(state.activeTeam, evtName);
      }
    });
  }

  const btnSimTd = document.getElementById('btn-sim-touchdown');
  if (btnSimTd) {
    btnSimTd.addEventListener('click', async () => {
      try {
        const res = await fetch('/api/simulate-score', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            teamId: state.activeTeam,
            event: 'TOUCHDOWN',
            points: 6
          })
        });
        if (!res.ok) throw new Error('API unavailable');
        const data = await res.json();
        if (data.match) {
          state.match = data.match;
          renderScoreboard();
        }
      } catch (err) {
        if (state.match) {
          state.match.scoreTeam = (state.match.scoreTeam || 0) + 6;
          state.match.lastEvent = `TOUCHDOWN scored (+6 pts)`;
          state.match.winProbability = calculateClientWinProb(state.match, state.teams[state.activeTeam]);
          renderScoreboard();
        }
        runLocalCelebration(state.activeTeam, 'TOUCHDOWN');
      }
    });
  }

  const btnSimOpp = document.getElementById('btn-sim-opp');
  if (btnSimOpp) {
    btnSimOpp.addEventListener('click', async () => {
      try {
        const res = await fetch('/api/simulate-opponent-score', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ teamId: state.activeTeam })
        });
        if (!res.ok) throw new Error('API unavailable');
        const data = await res.json();
        if (data.match) {
          state.match = data.match;
          renderScoreboard();
        }
      } catch (err) {
        if (state.match) {
          const team = state.teams[state.activeTeam];
          const sport = getSportType(team, state.match);
          const oppPts = sport === 'football' ? 3 : 1;
          state.match.scoreOpponent = (state.match.scoreOpponent || 0) + oppPts;
          state.match.lastEvent = `OPPONENT SCORE (+${oppPts} pt${oppPts > 1 ? 's' : ''})`;
          state.match.winProbability = calculateClientWinProb(state.match, state.teams[state.activeTeam]);
          renderScoreboard();
        }
      }
    });
  }

  const btnSimReset = document.getElementById('btn-sim-reset');
  if (btnSimReset) {
    btnSimReset.addEventListener('click', async () => {
      try {
        const res = await fetch('/api/reset-match', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ teamId: state.activeTeam })
        });
        if (!res.ok) throw new Error('API unavailable');
        const data = await res.json();
        if (data.match) {
          state.match = data.match;
          renderScoreboard();
        }
      } catch (err) {
        const team = state.teams[state.activeTeam];
        if (team) {
          state.match = JSON.parse(JSON.stringify(team.defaultMatch));
          state.match.winProbability = state.match.pregameWinProbability || 50.0;
          renderScoreboard();
          runLocalAmbient(state.activeTeam);
        }
      }
    });
  }

  // ==========================================================================
  // Section 4: All Hue Lights Controls Listeners
  // ==========================================================================
  const btnHueAllOn = document.getElementById('btn-hue-all-on');
  const btnHueAllOff = document.getElementById('btn-hue-all-off');
  const sliderBrightness = document.getElementById('hue-master-brightness');
  const valBrightness = document.getElementById('hue-brightness-val');
  const btnHueSyncTeam = document.getElementById('btn-hue-sync-team');
  const btnHueWarm = document.getElementById('btn-hue-warm');
  const btnHueDaylight = document.getElementById('btn-hue-daylight');
  const btnHueTestFlash = document.getElementById('btn-hue-test-flash');
  const btnHueRestoreQuick = document.getElementById('btn-hue-restore-quick');

  async function sendHueCommand(payload) {
    try {
      const res = await safeFetchJson('/api/hue/control', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      return res.data;
    } catch (e) {
      console.warn('[Hue] Command error:', e);
    }
  }

  if (btnHueAllOn) {
    btnHueAllOn.addEventListener('click', async () => {
      state.lightsOn = true;
      const team = state.teams[state.activeTeam];
      if (team) {
        state.currentRgb = team.ambientRgb || [224, 0, 0];
        updateThemeColors();
      }
      btnHueAllOn.style.borderColor = '#22c55e';
      setTimeout(() => { btnHueAllOn.style.borderColor = ''; }, 600);
      await sendHueCommand({ on: true, bri: parseInt(sliderBrightness?.value || '254', 10) });
    });
  }

  if (btnHueAllOff) {
    btnHueAllOff.addEventListener('click', async () => {
      state.lightsOn = false;
      applyFixtureColors({
        pendantLeft: [15, 15, 15],
        pendantRight: [15, 15, 15],
        tvBacklight: [15, 15, 15],
        floorLeft: [15, 15, 15],
        floorRight: [15, 15, 15]
      });
      btnHueAllOff.style.borderColor = '#ef4444';
      setTimeout(() => { btnHueAllOff.style.borderColor = ''; }, 600);
      await sendHueCommand({ on: false });
    });
  }

  let brightnessDebounce = null;
  if (sliderBrightness) {
    sliderBrightness.addEventListener('input', (e) => {
      const bri = parseInt(e.target.value, 10);
      const pct = Math.round((bri / 254) * 100);
      if (valBrightness) valBrightness.textContent = `${pct}%`;

      clearTimeout(brightnessDebounce);
      brightnessDebounce = setTimeout(async () => {
        await sendHueCommand({ on: true, bri });
      }, 150);
    });
  }

  if (btnHueSyncTeam) {
    btnHueSyncTeam.addEventListener('click', async () => {
      const team = state.teams[state.activeTeam];
      if (team) {
        state.currentRgb = team.ambientRgb || [224, 0, 0];
        updateThemeColors();
        btnHueSyncTeam.style.transform = 'scale(0.96)';
        setTimeout(() => { btnHueSyncTeam.style.transform = ''; }, 150);
        await sendHueCommand({ on: true, rgb: team.ambientRgb || [224, 0, 0] });
      }
    });
  }

  if (btnHueWarm) {
    btnHueWarm.addEventListener('click', async () => {
      state.currentRgb = [255, 197, 143];
      updateThemeColors();
      btnHueWarm.style.borderColor = '#f59e0b';
      setTimeout(() => { btnHueWarm.style.borderColor = ''; }, 600);
      await sendHueCommand({ on: true, rgb: [255, 197, 143] });
    });
  }

  if (btnHueDaylight) {
    btnHueDaylight.addEventListener('click', async () => {
      state.currentRgb = [255, 255, 255];
      updateThemeColors();
      btnHueDaylight.style.borderColor = '#38bdf8';
      setTimeout(() => { btnHueDaylight.style.borderColor = ''; }, 600);
      await sendHueCommand({ on: true, rgb: [255, 255, 255] });
    });
  }

  if (btnHueTestFlash) {
    btnHueTestFlash.addEventListener('click', async () => {
      btnHueTestFlash.style.borderColor = '#ef4444';
      setTimeout(() => { btnHueTestFlash.style.borderColor = ''; }, 800);
      if (elements.btnQuickCelebrate) {
        elements.btnQuickCelebrate.click();
      } else {
        runLocalCelebration(state.activeTeam, 'TEST STROBE');
        await safeFetchJson('/api/test-celebration', {
          method: 'POST',
          body: JSON.stringify({ teamId: state.activeTeam })
        });
      }
    });
  }

  if (btnHueRestoreQuick) {
    btnHueRestoreQuick.addEventListener('click', async () => {
      btnHueRestoreQuick.style.borderColor = '#c89b3c';
      setTimeout(() => { btnHueRestoreQuick.style.borderColor = ''; }, 600);
      if (elements.btnQuickAmbient) {
        elements.btnQuickAmbient.click();
      } else {
        await safeFetchJson('/api/test-ambient', {
          method: 'POST',
          body: JSON.stringify({ teamId: state.activeTeam })
        });
      }
    });
  }

  // ==========================================================================
  // Settings & Integrations Modal Controller
  // ==========================================================================
  const settingsModal = document.getElementById('settings-modal');
  const btnOpenSettings = document.getElementById('btn-open-settings');
  const btnOpenSettingsFooter = document.getElementById('btn-open-settings-footer');
  const btnCloseSettings = document.getElementById('btn-close-settings');
  const statusIndicator = document.getElementById('system-status-indicator');

  if (btnOpenSettings) {
    btnOpenSettings.addEventListener('click', (e) => {
      e.preventDefault();
      openSettingsModal();
    });
  }

  if (btnOpenSettingsFooter) {
    btnOpenSettingsFooter.addEventListener('click', (e) => {
      e.preventDefault();
      openSettingsModal();
    });
  }

  if (btnCloseSettings) {
    btnCloseSettings.addEventListener('click', (e) => {
      e.preventDefault();
      closeSettingsModal();
    });
  }

  if (statusIndicator) {
    statusIndicator.style.cursor = 'pointer';
    statusIndicator.title = 'Click to open Setup & Settings';
    statusIndicator.addEventListener('click', (e) => {
      e.preventDefault();
      openSettingsModal();
    });
  }

  if (settingsModal) {
    settingsModal.addEventListener('click', (e) => {
      if (e.target === settingsModal) {
        closeSettingsModal();
      }
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && settingsModal && !settingsModal.classList.contains('hidden')) {
      closeSettingsModal();
    }
  });

  // Tabs Switching
  const tabButtons = document.querySelectorAll('.tab-btn');
  const tabPanels = document.querySelectorAll('.tab-panel');
  if (tabButtons && tabButtons.length > 0) {
    tabButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const tabId = btn.getAttribute('data-tab');
        if (!tabId) return;

        const targetPanel = document.getElementById(tabId);
        if (!targetPanel) return;

        tabButtons.forEach(b => b.classList.remove('active'));
        if (tabPanels) tabPanels.forEach(p => p.classList.remove('active'));

        btn.classList.add('active');
        targetPanel.classList.add('active');

        if (tabId === 'tab-philips-hue' && Array.isArray(state.cachedHueRooms) && state.cachedHueRooms.length === 0) {
          fetchHueRooms();
        }
      });
    });
  }

  // HA Mode toggle
  if (elements.haModeSelect) {
    elements.haModeSelect.addEventListener('change', (e) => {
      toggleHaModeFields(e.target.value);
    });
  }

  // Save HA Config
  if (elements.btnSaveHa) {
    elements.btnSaveHa.addEventListener('click', async () => {
      const updatedHa = {
        enabled: document.getElementById('ha-enabled')?.checked || false,
        mode: document.getElementById('ha-mode')?.value || 'webhook',
        host: (document.getElementById('ha-host')?.value || '').trim() || 'http://homeassistant.local:8123',
        webhookId: (document.getElementById('ha-webhook-id')?.value || '').trim() || 'game_day_score_celebration',
        entityId: (document.getElementById('ha-entity-id')?.value || '').trim() || 'light.living_room_lights',
        accessToken: (document.getElementById('ha-token')?.value || '').trim()
      };
      await saveConfig({ homeAssistant: updatedHa });
      fetchHaYaml();
      alert('✅ Home Assistant settings saved successfully!');
    });
  }

  // Save Philips Hue Config
  if (elements.btnSaveHue) {
    elements.btnSaveHue.addEventListener('click', async () => {
      const bridgeIp = (getHueIpEl()?.value || state.config?.philipsHue?.bridgeIp || '').trim();
      const username = (getHueUserEl()?.value || state.config?.philipsHue?.username || '').trim();
      const rawTargetType = document.getElementById('hue-target-type')?.value || 'group';
      const targetType = (rawTargetType === 'group' || rawTargetType === 'groups') ? 'group' : 'light';
      const targetId = (document.getElementById('hue-target-id')?.value || '1').trim();
      const useAlertStrobe = document.getElementById('hue-alert-strobe')?.checked ?? false;
      const perBulbMultiColor = document.getElementById('hue-per-bulb') ? document.getElementById('hue-per-bulb').checked : true;
      const strobeEffect = document.getElementById('hue-strobe-effect')?.value || 'alternating';
      const enabled = document.getElementById('hue-enabled')?.checked ?? true;
      const targetIds = targetId.split(/[, ]+/).filter(Boolean);
      const updatedHue = {
        enabled,
        bridgeIp,
        username,
        targetType,
        targetId,
        targetIds: targetIds.length > 0 ? targetIds : ['1'],
        useAlertStrobe,
        perBulbMultiColor,
        strobeEffect
      };

      await saveConfig({ philipsHue: updatedHue });
      renderConfigForms();
      alert(`✅ Philips Hue settings saved!\n\nBridge IP: ${bridgeIp || '(none entered)'}\nTarget(s): ${targetType} ${targetIds.join(', ')}`);
    });
  }

  // Real-time autosave on input change/blur/typing so entering IP is never lost
  const hueIpInput = getHueIpEl();
  if (hueIpInput) {
    const onIpChange = () => {
      const val = hueIpInput.value.trim();
      if (!state.config.philipsHue) state.config.philipsHue = {};
      state.config.philipsHue.bridgeIp = val;
      try {
        localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(state.config));
      } catch (e) {}
    };
    hueIpInput.addEventListener('change', onIpChange);
    hueIpInput.addEventListener('input', onIpChange);
    hueIpInput.addEventListener('blur', onIpChange);
  }

  const hueUserInput = getHueUserEl();
  if (hueUserInput) {
    const onUserChange = () => {
      const val = hueUserInput.value.trim();
      if (!state.config.philipsHue) state.config.philipsHue = {};
      state.config.philipsHue.username = val;
      try {
        localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(state.config));
      } catch (e) {}
    };
    hueUserInput.addEventListener('change', onUserChange);
    hueUserInput.addEventListener('input', onUserChange);
    hueUserInput.addEventListener('blur', onUserChange);
  }

  // Auto-Detect Hue Bridge
  const btnDiscoverHue = document.getElementById('btn-discover-hue');
  if (btnDiscoverHue) {
    btnDiscoverHue.addEventListener('click', async () => {
      btnDiscoverHue.textContent = 'Searching...';
      try {
        let bridges = null;
        if (isLocalEnvironment()) {
          const res = await safeFetchJson('/api/hue/discover', { method: 'POST' });
          if (res.ok && res.data && res.data.bridges && res.data.bridges.length > 0) {
            bridges = res.data.bridges;
          }
        }

        // Direct cloud discovery fallback (supports CORS, works on both GitHub Pages & local server)
        if (!bridges || bridges.length === 0) {
          try {
            const cloudRes = await fetch('https://discovery.meethue.com/', { signal: AbortSignal.timeout(5000) });
            if (cloudRes.ok) {
              const list = await cloudRes.json();
              if (Array.isArray(list) && list.length > 0) {
                bridges = list.map(b => ({ id: b.id, ip: b.internalipaddress }));
              }
            }
          } catch (e) {
            console.warn('Direct Hue cloud discovery error:', e);
          }
        }

        if (bridges && bridges.length > 0) {
          const detectedIp = bridges[0].ip;
          const ipEl = getHueIpEl();
          if (ipEl) ipEl.value = detectedIp;
          await saveConfig({
            philipsHue: {
              ...state.config.philipsHue,
              bridgeIp: detectedIp
            }
          });
          alert(`Found Hue Bridge at: ${detectedIp}\nBridge IP saved to settings!`);
        } else {
          alert('Could not auto-detect Bridge via cloud. Please enter the Bridge IP shown in your Hue iPhone app (Settings ➔ Bridge settings ➔ Network settings).');
        }
      } catch (err) {
        alert('Could not reach discovery service. Please enter the Bridge IP manually.');
      } finally {
        btnDiscoverHue.textContent = '🔍 Auto-Detect IP';
      }
    });
  }

  // Pair Hue Bridge (Press Button)
  const btnPairHue = document.getElementById('btn-pair-hue');
  const pairFeedback = document.getElementById('hue-pair-feedback');
  if (btnPairHue) {
    btnPairHue.addEventListener('click', async () => {
      const ipEl = getHueIpEl();
      const rawIp = (ipEl ? ipEl.value.trim() : '') || (state.config?.philipsHue?.bridgeIp || '').trim() || '192.168.86.174';
      const ip = rawIp.replace(/^https?:\/\//, '').replace(/\/+$/, '');
      if (!ip) {
        alert('Please enter your Hue Bridge IP address first (e.g. 192.168.86.174).');
        return;
      }
      if (ipEl) ipEl.value = ip;
      if (!state.config.philipsHue) state.config.philipsHue = {};
      state.config.philipsHue.bridgeIp = ip;
      btnPairHue.textContent = 'Pairing...';
      if (pairFeedback) {
        pairFeedback.style.display = 'block';
        pairFeedback.style.color = '#e2e8f0';
        pairFeedback.innerHTML = `<span>⏳ Contacting Hue Bridge at <strong>${escapeHtml(ip)}</strong>...</span>`;
      }

      // Local Server vs Public GitHub Pages handling
      if (isLocalEnvironment()) {
        try {
          const res = await safeFetchJson('/api/hue/pair', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ bridgeIp: ip })
          });

          if (res.ok && res.data && res.data.success) {
            const userEl = getHueUserEl();
            if (userEl) userEl.value = res.data.username;
            if (pairFeedback) {
              pairFeedback.style.color = '#4ade80';
              pairFeedback.innerHTML = '✅ <strong>Bridge paired successfully!</strong> Application Key saved.';
            }
            await saveConfig({
              philipsHue: {
                ...state.config.philipsHue,
                bridgeIp: ip,
                username: res.data.username
              }
            });
            alert(`✅ Bridge paired successfully!\n\nBridge IP: ${ip}\nApplication Key: ${res.data.username}`);
            fetchHueRooms();
          } else if (res.data && res.data.linkButtonRequired) {
            if (pairFeedback) {
              pairFeedback.style.color = '#fbbf24';
              pairFeedback.innerHTML = '🔘 <strong>Link button not pressed!</strong> Press the large round button on top of your Hue Bridge, then click <strong>Link Button Pairing</strong> again within 30 seconds.';
            }
            alert('🔘 Link button not pressed!\n\nPress the large round button on top of your Hue Bridge, then click "Link Button Pairing" again within 30 seconds.');
          } else {
            const errMsg = res.error || res.data?.error || res.data?.message || 'Could not connect to bridge';
            if (pairFeedback) {
              pairFeedback.style.color = '#ef4444';
              pairFeedback.innerHTML = `⚠️ <strong>Pairing failed:</strong> ${escapeHtml(errMsg)}`;
            }
            alert(`Pairing failed: ${errMsg}`);
          }
        } catch (err) {
          if (pairFeedback) {
            pairFeedback.style.color = '#ef4444';
            pairFeedback.innerHTML = '⚠️ <strong>Error connecting:</strong> ' + escapeHtml(err.message || 'Unknown network error');
          }
          alert(`Error connecting to Hue Bridge at ${ip}:\n${err.message}`);
        } finally {
          btnPairHue.textContent = '🔘 Link Button Pairing';
        }
      } else {
        // GitHub Pages / External HTTPS mode:
        // Browsers block public HTTPS sites from fetching local private LAN IPs (Mixed Content & PNA)
        btnPairHue.textContent = '🔘 Pair Bridge (Press Button)';
        if (pairFeedback) {
          pairFeedback.style.color = '';
          pairFeedback.innerHTML = `
            <div style="background: rgba(30, 41, 59, 0.95); border: 1px solid rgba(251, 191, 36, 0.4); border-radius: 8px; padding: 1rem; margin-top: 0.5rem; text-align: left;">
              <div style="display: flex; align-items: center; gap: 0.4rem; color: #fbbf24; font-weight: 600; font-size: 0.9rem; margin-bottom: 0.5rem;">
                <span>🌐</span> <span>Browser Security Restriction on GitHub Pages</span>
              </div>
              <p style="font-size: 0.8rem; color: #cbd5e1; margin: 0 0 0.75rem 0; line-height: 1.45;">
                You are viewing this site on GitHub Pages (public HTTPS). Web browsers strictly block public websites from connecting directly to local home devices (<code style="background: rgba(0,0,0,0.3); padding: 2px 5px; border-radius: 4px; color: #38bdf8;">http://${escapeHtml(ip)}</code>).
              </p>
              
              <div style="margin-bottom: 0.85rem; padding-bottom: 0.75rem; border-bottom: 1px solid rgba(255,255,255,0.1);">
                <div style="font-size: 0.85rem; font-weight: 600; color: #4ade80; margin-bottom: 0.25rem;">Option 1: Recommended (Automatic 1-Click Pairing)</div>
                <p style="font-size: 0.78rem; color: #94a3b8; margin: 0 0 0.4rem 0;">
                  Your local Mac server is running right now with direct access to your home network:
                </p>
                <a href="http://localhost:3300" target="_blank" class="btn btn-xs btn-primary" style="display: inline-block; text-decoration: none; padding: 0.35rem 0.75rem; font-size: 0.8rem;">
                  🚀 Open http://localhost:3300
                </a>
              </div>

              <div>
                <div style="font-size: 0.85rem; font-weight: 600; color: #60a5fa; margin-bottom: 0.25rem;">Option 2: Pair via Mac Terminal (Stay on GitHub Pages)</div>
                <p style="font-size: 0.78rem; color: #94a3b8; margin: 0 0 0.35rem 0;">
                  1. Press the big round button on top of your Hue Bridge.<br>
                  2. Open Terminal on your Mac and run:
                </p>
                <pre style="background: #0f172a; padding: 0.5rem 0.6rem; border-radius: 6px; font-size: 0.73rem; overflow-x: auto; color: #38bdf8; margin: 0 0 0.4rem 0; border: 1px solid rgba(255,255,255,0.1);"><code>curl -s -X POST http://${escapeHtml(ip)}/api -d '{"devicetype":"game_day_lights#mac"}'</code></pre>
                <p style="font-size: 0.75rem; color: #94a3b8; margin: 0;">
                  3. Copy the <code style="color: #4ade80;">"username"</code> value from the response, paste it into <strong>Hue API App Key</strong> above, and click <strong>Save Hue Settings</strong>.
                </p>
              </div>
            </div>
          `;
        }
      }
    });
  }



  // Manual Target ID input synchronization
  const targetIdInput = document.getElementById('hue-target-id');
  if (targetIdInput) {
    targetIdInput.addEventListener('change', async () => {
      const selectedIds = getCurrentlySelectedTargetIds();
      const grid = document.getElementById('hue-rooms-grid') || document.getElementById('hue-rooms-selection-list');
      if (grid) {
        grid.querySelectorAll('.hue-room-card').forEach(card => {
          const id = card.getAttribute('data-room-id');
          const isSel = selectedIds.includes(String(id));
          card.classList.toggle('selected', isSel);
          const cb = card.querySelector('.hue-room-checkbox');
          if (cb) cb.checked = isSel;
        });
      }
      await saveConfig({
        philipsHue: {
          ...state.config.philipsHue,
          targetId: targetIdInput.value,
          targetIds: selectedIds
        }
      });
    });
  }

  const btnFetchRooms = document.getElementById('btn-fetch-rooms') || document.getElementById('btn-fetch-hue-rooms');
  if (btnFetchRooms) {
    btnFetchRooms.addEventListener('click', fetchHueRooms);
  }

  // Test Hue Flash
  if (elements.btnTestHue) {
    elements.btnTestHue.addEventListener('click', async () => {
      runLocalCelebration(state.activeTeam, 'HUE TEST');
      try {
        await fetch('/api/test-celebration', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ teamId: state.activeTeam })
        });
      } catch (e) {}
    });
  }

  // Copy YAML
  if (elements.btnCopyYaml) {
    elements.btnCopyYaml.addEventListener('click', () => {
      if (elements.haYamlBlock) {
        const yaml = elements.haYamlBlock.innerText;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(yaml).catch(() => {});
        }
        elements.btnCopyYaml.textContent = '✅ Copied!';
        setTimeout(() => {
          if (elements.btnCopyYaml) elements.btnCopyYaml.textContent = '📋 Copy YAML';
        }, 2000);
      }
    });
  }

  // Copy Webhook URLs
  if (elements.btnCopyWebhookUrl) {
    elements.btnCopyWebhookUrl.addEventListener('click', () => {
      if (elements.webhookUrlDisplay && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(elements.webhookUrlDisplay.textContent).catch(() => {});
        elements.btnCopyWebhookUrl.textContent = 'Copied!';
        setTimeout(() => {
          if (elements.btnCopyWebhookUrl) elements.btnCopyWebhookUrl.textContent = 'Copy';
        }, 2000);
      }
    });
  }

  if (elements.btnCopyEspnUrl) {
    elements.btnCopyEspnUrl.addEventListener('click', () => {
      if (elements.webhookEspnUrlDisplay && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(elements.webhookEspnUrlDisplay.textContent).catch(() => {});
        elements.btnCopyEspnUrl.textContent = 'Copied!';
        setTimeout(() => {
          if (elements.btnCopyEspnUrl) elements.btnCopyEspnUrl.textContent = 'Copy';
        }, 2000);
      }
    });
  }

  // Webhook Tester Presets
  const presets = {
    canes: { team: 'canes', event: 'GOAL', player: 'Sebastian Aho', scoreTeam: 4, scoreOpponent: 2 },
    wolfpack: { team: 'wolfpack', event: 'TOUCHDOWN', player: 'KC Concepcion', scoreTeam: 35, scoreOpponent: 20 },
    vols: { team: 'vols', event: 'TOUCHDOWN', player: 'Squirrel White', scoreTeam: 35, scoreOpponent: 28 },
    vikings: { team: 'vikings', event: 'TOUCHDOWN', player: 'Justin Jefferson', scoreTeam: 31, scoreOpponent: 17 }
  };

  const btnPresetCanes = document.getElementById('btn-preset-canes');
  if (btnPresetCanes) {
    btnPresetCanes.addEventListener('click', () => {
      if (elements.testWebhookPayload) elements.testWebhookPayload.value = JSON.stringify(presets.canes, null, 2);
    });
  }

  const btnPresetWolf = document.getElementById('btn-preset-wolfpack');
  if (btnPresetWolf) {
    btnPresetWolf.addEventListener('click', () => {
      if (elements.testWebhookPayload) elements.testWebhookPayload.value = JSON.stringify(presets.wolfpack, null, 2);
    });
  }

  const btnPresetVols = document.getElementById('btn-preset-vols');
  if (btnPresetVols) {
    btnPresetVols.addEventListener('click', () => {
      if (elements.testWebhookPayload) elements.testWebhookPayload.value = JSON.stringify(presets.vols, null, 2);
    });
  }

  const btnPresetVik = document.getElementById('btn-preset-vikings');
  if (btnPresetVik) {
    btnPresetVik.addEventListener('click', () => {
      if (elements.testWebhookPayload) elements.testWebhookPayload.value = JSON.stringify(presets.vikings, null, 2);
    });
  }

  // Send Inbound Test Webhook
  if (elements.btnSendTestWebhook) {
    elements.btnSendTestWebhook.addEventListener('click', async () => {
      if (!elements.testWebhookResult || !elements.testWebhookPayload) return;
      elements.testWebhookResult.classList.remove('hidden');
      elements.testWebhookResult.textContent = 'Sending webhook...';

      try {
        const payload = JSON.parse(elements.testWebhookPayload.value);
        const res = await fetch('/api/webhooks/score', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        elements.testWebhookResult.textContent = `Status ${res.status}:\n${JSON.stringify(data, null, 2)}`;
      } catch (err) {
        elements.testWebhookResult.textContent = `Error: ${err.message}`;
      }
    });
  }

  // Clear Logs
  if (elements.btnClearLogs) {
    elements.btnClearLogs.addEventListener('click', () => {
      state.logs = [];
      renderLogs();
    });
  }
}

// Render dynamic options in the top header armed-team-select dropdown
function renderTeamSelectDropdown() {
  const select = document.getElementById('armed-team-select');
  if (!select) return;

  const currentVal = state.activeTeam;
  select.innerHTML = '';

  for (const [key, t] of Object.entries(state.teams)) {
    const opt = document.createElement('option');
    opt.value = key;
    opt.textContent = t.name || key;
    if (key === currentVal) opt.selected = true;
    select.appendChild(opt);
  }
}

// ==========================================================================
// Section: ESPN Live Score Ticker & Game Selection Modal Engine
// ==========================================================================

let tickerGamesList = [];
let currentTickerFilter = 'all';
let selectedTickerGame = null;
let selectedPickerRole = 'home';
let miniStrobeInterval = null;

// Parse hex to RGB array [r, g, b]
function hexToRgbClient(hex) {
  if (!hex) return [255, 255, 255];
  let clean = String(hex).replace(/^#/, '').trim();
  if (clean.length === 3) {
    clean = clean.split('').map(c => c + c).join('');
  }
  const num = parseInt(clean, 16);
  if (isNaN(num) || clean.length !== 6) return [255, 255, 255];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

// Fetch live ticker games from local backend or direct ESPN API
async function fetchTickerGames(forceRefresh = false) {
  const refreshBtn = document.getElementById('ticker-refresh-btn');
  if (refreshBtn) refreshBtn.classList.add('spinning');

  const countLabel = document.getElementById('ticker-count-label');
  if (countLabel && (!tickerGamesList || tickerGamesList.length === 0)) {
    countLabel.textContent = 'Updating scores...';
  }

  let games = [];
  const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';
  if (isHttp && isLocalEnvironment()) {
    try {
      const url = `/api/ticker${forceRefresh ? '?refresh=true' : ''}`;
      const res = await safeFetchJson(url);
      if (res.ok && res.data && Array.isArray(res.data.games)) {
        games = res.data.games;
      }
    } catch (e) {
      console.warn('[Ticker] Server fetch error:', e);
    }
  }

  // Fallback for standalone / GitHub Pages: direct ESPN scoreboards
  if (!games || games.length === 0) {
    try {
      const now = Date.now();
      const endpoints = [
        { sport: 'College Football', league: 'NCAAF', sportPath: 'football/college-football', url: `https://site.api.espn.com/apis/site/v2/sports/football/college-football/scoreboard?groups=80&limit=100&_t=${now}` },
        { sport: 'Football', league: 'NFL', sportPath: 'football/nfl', url: `https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?_t=${now}` },
        { sport: 'Hockey', league: 'NHL', sportPath: 'hockey/nhl', url: `https://site.api.espn.com/apis/site/v2/sports/hockey/nhl/scoreboard?_t=${now}` },
        { sport: 'Baseball', league: 'MLB', sportPath: 'baseball/mlb', url: `https://site.api.espn.com/apis/site/v2/sports/baseball/mlb/scoreboard?_t=${now}` }
      ];

      const settled = await Promise.allSettled(endpoints.map(async (ep) => {
        const res = await fetch(ep.url);
        if (!res.ok) return [];
        const data = await res.json();
        const events = data.events || [];

        return events.map(ev => {
          const comp = ev.competitions?.[0] || {};
          const compState = comp.status?.type?.state || 'pre';
          const isLive = compState === 'in';
          const isFinal = compState === 'post';
          const status = isLive ? 'LIVE' : (isFinal ? 'FINAL' : 'UPCOMING');

          const home = comp.competitors?.find(c => c.homeAway === 'home') || comp.competitors?.[0];
          const away = comp.competitors?.find(c => c.homeAway === 'away') || comp.competitors?.[1];

          const homeColor = home?.team?.color ? `#${home.team.color.replace(/^#/, '')}` : '#CC0000';
          const homeAltColor = home?.team?.alternateColor ? `#${home.team.alternateColor.replace(/^#/, '')}` : '#FFFFFF';
          const awayColor = away?.team?.color ? `#${away.team.color.replace(/^#/, '')}` : '#002244';
          const awayAltColor = away?.team?.alternateColor ? `#${away.team.alternateColor.replace(/^#/, '')}` : '#FFFFFF';

          const broadcast = comp.broadcasts?.[0]?.names?.[0] || comp.broadcasts?.[0]?.media?.shortName || '';
          const venue = comp.venue?.fullName || '';

          return {
            id: ev.id,
            name: ev.name || `${away?.team?.displayName || 'Away'} at ${home?.team?.displayName || 'Home'}`,
            shortName: ev.shortName || `${away?.team?.abbreviation || 'AWY'} @ ${home?.team?.abbreviation || 'HME'}`,
            date: ev.date,
            sportPath: ep.sportPath,
            sport: ep.sport,
            league: ep.league,
            status,
            gameState: compState,
            statusDetail: comp.status?.type?.shortDetail || comp.status?.type?.detail || (isLive ? 'In Progress' : (isFinal ? 'Final' : 'Upcoming')),
            clock: comp.status?.displayClock || '',
            period: comp.status?.period ? (ep.sport.includes('Football') ? `Q${comp.status.period}` : `P${comp.status.period}`) : '',
            venue,
            broadcast,
            homeTeam: {
              id: home?.team?.id || '',
              name: home?.team?.displayName || 'Home Team',
              short: home?.team?.shortDisplayName || home?.team?.name || 'Home',
              abbreviation: home?.team?.abbreviation || 'HME',
              score: home?.score !== undefined ? (parseInt(home.score, 10) || 0) : 0,
              color: homeColor,
              alternateColor: homeAltColor,
              logo: home?.team?.logo || ''
            },
            awayTeam: {
              id: away?.team?.id || '',
              name: away?.team?.displayName || 'Away Team',
              short: away?.team?.shortDisplayName || away?.team?.name || 'Away',
              abbreviation: away?.team?.abbreviation || 'AWY',
              score: away?.score !== undefined ? (parseInt(away.score, 10) || 0) : 0,
              color: awayColor,
              alternateColor: awayAltColor,
              logo: away?.team?.logo || ''
            }
          };
        });
      }));

      games = settled.flatMap(s => s.status === 'fulfilled' ? s.value : []);
      games.sort((a, b) => {
        const priority = { LIVE: 0, UPCOMING: 1, FINAL: 2 };
        const pA = priority[a.status] ?? 3;
        const pB = priority[b.status] ?? 3;
        if (pA !== pB) return pA - pB;
        if (a.date && b.date) return new Date(a.date) - new Date(b.date);
        return 0;
      });
    } catch (directErr) {
      console.warn('[Ticker] Direct ESPN fetch error:', directErr);
    }
  }

  tickerGamesList = games || [];
  renderTickerCards();

  if (refreshBtn) {
    setTimeout(() => { refreshBtn.classList.remove('spinning'); }, 500);
  }
}

// Render the game cards in the ticker track
function renderTickerCards() {
  const track = document.getElementById('ticker-track');
  const countLabel = document.getElementById('ticker-count-label');
  if (!track) return;

  if (!tickerGamesList || tickerGamesList.length === 0) {
    track.innerHTML = `
      <div class="ticker-placeholder" style="color: #64748b; font-size: 0.75rem; padding: 0.5rem 1rem;">
        No active ESPN games found right now.
      </div>
    `;
    if (countLabel) countLabel.textContent = '0 Games';
    return;
  }

  // Filter games
  let filtered = tickerGamesList;
  if (currentTickerFilter === 'live') {
    filtered = tickerGamesList.filter(g => g.status === 'LIVE' || g.gameState === 'in');
  } else if (currentTickerFilter !== 'all') {
    filtered = tickerGamesList.filter(g => (g.league || '').toLowerCase() === currentTickerFilter.toLowerCase());
  }

  const liveCount = tickerGamesList.filter(g => g.status === 'LIVE' || g.gameState === 'in').length;
  if (countLabel) {
    countLabel.textContent = `${filtered.length} Games (${liveCount} Live)`;
  }

  if (filtered.length === 0) {
    track.innerHTML = `
      <div class="ticker-placeholder" style="color: #64748b; font-size: 0.75rem; padding: 0.5rem 1rem;">
        No ${currentTickerFilter.toUpperCase()} games right now.
      </div>
    `;
    return;
  }

  const activeEspnId = String(state.teams[state.activeTeam]?.espnId || '');
  const activeShort = (state.teams[state.activeTeam]?.short || '').toLowerCase();

  track.innerHTML = filtered.map(game => {
    const isLive = game.status === 'LIVE' || game.gameState === 'in';
    const isFinal = game.status === 'FINAL' || game.gameState === 'post';

    // Is this game the currently armed game?
    const homeName = (game.homeTeam?.name || '').toLowerCase();
    const awayName = (game.awayTeam?.name || '').toLowerCase();
    const isArmed = (activeEspnId && (String(game.homeTeam?.id) === activeEspnId || String(game.awayTeam?.id) === activeEspnId)) ||
      (activeShort && (homeName.includes(activeShort) || awayName.includes(activeShort)));

    let statusDisplay = game.statusDetail || 'Upcoming';
    if (isLive) {
      statusDisplay = `● ${game.period || ''} ${game.clock || ''}`.trim() || '● LIVE';
    } else if (isFinal) {
      statusDisplay = 'FINAL';
    } else if (game.date) {
      try {
        const d = new Date(game.date);
        statusDisplay = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
      } catch (e) {}
    }

    const awayScore = game.awayTeam?.score ?? 0;
    const homeScore = game.homeTeam?.score ?? 0;
    const awayWinning = (isLive || isFinal) && awayScore > homeScore;
    const homeWinning = (isLive || isFinal) && homeScore > awayScore;

    return `
      <div class="ticker-game-card ${isArmed ? 'armed' : ''}" data-game-id="${escapeHtml(game.id)}" title="Click to select & arm lights for this game">
        <div class="ticker-card-header">
          <span class="ticker-sport-tag">${escapeHtml(game.league || game.sport)}</span>
          <span class="ticker-status-tag ${isLive ? 'live' : ''}">${escapeHtml(statusDisplay)}</span>
          ${isArmed ? '<span class="ticker-arm-badge">ARMED ⚡</span>' : ''}
        </div>

        <div class="ticker-team-row ticker-competitor away" data-select-role="away">
          <div class="ticker-team-left">
            ${game.awayTeam?.logo
              ? `<img src="${escapeHtml(game.awayTeam.logo)}" alt="" class="ticker-team-logo" onerror="this.style.display='none'">`
              : `<span class="ticker-team-logo-placeholder">🏈</span>`}
            <span class="ticker-team-name" title="${escapeHtml(game.awayTeam?.name || 'Away')}">${escapeHtml(game.awayTeam?.short || game.awayTeam?.abbreviation || 'AWY')}</span>
          </div>
          <span class="ticker-team-score ${awayWinning ? 'winning' : ''}">${isLive || isFinal ? awayScore : ''}</span>
        </div>

        <div class="ticker-team-row ticker-competitor home" data-select-role="home">
          <div class="ticker-team-left">
            ${game.homeTeam?.logo
              ? `<img src="${escapeHtml(game.homeTeam.logo)}" alt="" class="ticker-team-logo" onerror="this.style.display='none'">`
              : `<span class="ticker-team-logo-placeholder">🏈</span>`}
            <span class="ticker-team-name" title="${escapeHtml(game.homeTeam?.name || 'Home')}">${escapeHtml(game.homeTeam?.short || game.homeTeam?.abbreviation || 'HME')}</span>
          </div>
          <span class="ticker-team-score ${homeWinning ? 'winning' : ''}">${isLive || isFinal ? homeScore : ''}</span>
        </div>

        <div class="ticker-card-footer">
          <span>${escapeHtml(game.broadcast || '')}</span>
          <span class="ticker-click-hint">⚡ Select & Arm</span>
        </div>
      </div>
    `;
  }).join('');

  // Attach card click handlers
  track.querySelectorAll('.ticker-game-card').forEach(card => {
    card.addEventListener('click', (e) => {
      const gameId = card.getAttribute('data-game-id');
      const found = tickerGamesList.find(g => String(g.id) === String(gameId));
      if (!found) return;

      const competitorEl = e.target.closest('[data-select-role]');
      const clickedRole = competitorEl ? competitorEl.getAttribute('data-select-role') : null;
      openGamePickerModal(found, clickedRole);
    });
  });
}

// Open the Game & Team Picker Modal
function openGamePickerModal(game, preferredRole = null) {
  selectedTickerGame = game;
  const modal = document.getElementById('game-picker-modal');
  if (!modal) return;

  const isLive = game.status === 'LIVE' || game.gameState === 'in';
  const isFinal = game.status === 'FINAL' || game.gameState === 'post';

  // Summary Banner
  const summaryLeague = document.getElementById('picker-summary-league');
  const summaryTitle = document.getElementById('picker-summary-title');
  const summaryStatus = document.getElementById('picker-summary-status');
  const summaryMeta = document.getElementById('picker-summary-meta');

  if (summaryLeague) summaryLeague.textContent = `${game.league || game.sport} • ${game.sport.toUpperCase()}`;
  if (summaryTitle) summaryTitle.textContent = `${game.awayTeam?.name} vs ${game.homeTeam?.name}`;
  if (summaryStatus) {
    let statText = game.statusDetail || 'Upcoming';
    if (isLive) statText = `● LIVE ${game.period || ''} ${game.clock || ''}`.trim();
    else if (isFinal) statText = '🏁 FINAL';
    summaryStatus.textContent = statText;
    summaryStatus.style.color = isLive ? '#ef4444' : (isFinal ? '#4ade80' : '#ffd700');
  }
  if (summaryMeta) {
    const metaParts = [game.venue, game.broadcast].filter(Boolean);
    summaryMeta.textContent = metaParts.join(' • ') || 'Live ESPN Data';
  }

  // Away Card
  const awayLogo = document.getElementById('picker-logo-away');
  const awayName = document.getElementById('picker-name-away');
  const awayAbbr = document.getElementById('picker-abbr-away');
  const awayScore = document.getElementById('picker-score-away');

  if (awayLogo) {
    awayLogo.src = game.awayTeam?.logo || '';
    awayLogo.style.display = game.awayTeam?.logo ? 'block' : 'none';
  }
  if (awayName) awayName.textContent = game.awayTeam?.name || 'Away Team';
  if (awayAbbr) awayAbbr.textContent = game.awayTeam?.abbreviation || game.awayTeam?.short || 'AWY';
  if (awayScore) awayScore.textContent = isLive || isFinal ? String(game.awayTeam?.score ?? 0) : '-';

  // Home Card
  const homeLogo = document.getElementById('picker-logo-home');
  const homeName = document.getElementById('picker-name-home');
  const homeAbbr = document.getElementById('picker-abbr-home');
  const homeScore = document.getElementById('picker-score-home');

  if (homeLogo) {
    homeLogo.src = game.homeTeam?.logo || '';
    homeLogo.style.display = game.homeTeam?.logo ? 'block' : 'none';
  }
  if (homeName) homeName.textContent = game.homeTeam?.name || 'Home Team';
  if (homeAbbr) homeAbbr.textContent = game.homeTeam?.abbreviation || game.homeTeam?.short || 'HME';
  if (homeScore) homeScore.textContent = isLive || isFinal ? String(game.homeTeam?.score ?? 0) : '-';

  // Selection priority:
  // 1. Explicitly clicked role from ticker ('home' or 'away')
  // 2. Active team match (if user already had that team armed)
  // 3. Default to home team
  let roleToSelect = 'home';
  if (preferredRole === 'away' || preferredRole === 'home') {
    roleToSelect = preferredRole;
  } else {
    const activeEspnId = String(state.teams[state.activeTeam]?.espnId || '');
    if (activeEspnId && String(game.awayTeam?.id) === activeEspnId) {
      roleToSelect = 'away';
    } else {
      roleToSelect = 'home';
    }
  }
  selectPickerCompetitor(roleToSelect);

  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closeGamePickerModal() {
  const modal = document.getElementById('game-picker-modal');
  if (!modal) return;
  modal.classList.add('hidden');
  document.body.style.overflow = '';
  if (miniStrobeInterval) {
    clearInterval(miniStrobeInterval);
    miniStrobeInterval = null;
  }
}

// Select whether rooting for Away or Home competitor
function selectPickerCompetitor(role) {
  selectedPickerRole = role;
  if (!selectedTickerGame) return;

  const competitor = role === 'away' ? selectedTickerGame.awayTeam : selectedTickerGame.homeTeam;
  const cardAway = document.getElementById('picker-card-away');
  const cardHome = document.getElementById('picker-card-home');

  if (cardAway && cardHome) {
    if (role === 'away') {
      cardAway.classList.add('selected');
      cardHome.classList.remove('selected');
    } else {
      cardHome.classList.add('selected');
      cardAway.classList.remove('selected');
    }
  }

  // Canonical presets & official team colors
  const rawId = String(competitor?.id || '').trim();
  const rawName = String(competitor?.name || '').toLowerCase();
  const isWolfpack = rawId === '152' || rawName.includes('wolfpack');
  const isCanes = rawId === '7' || rawName.includes('hurricanes');
  const isVikings = rawId === '16' || rawName.includes('vikings');
  const isVols = rawId === '2633' || rawName.includes('volunteers');
  const isWake = rawId === '154' || rawName.includes('wake forest');

  let primaryHex, secondaryHex, accentHex;
  if (isWolfpack) {
    primaryHex = '#CC0000';
    secondaryHex = '#FFFFFF';
    accentHex = '#000000';
  } else if (isCanes) {
    primaryHex = '#C8102E';
    secondaryHex = '#000000';
    accentHex = '#FFFFFF';
  } else if (isVikings) {
    primaryHex = '#4F2683';
    secondaryHex = '#FFC62F';
    accentHex = '#FFFFFF';
  } else if (isVols) {
    primaryHex = '#FF8200';
    secondaryHex = '#FFFFFF';
    accentHex = '#000000';
  } else if (isWake) {
    primaryHex = '#9E7E38';
    secondaryHex = '#000000';
    accentHex = '#FFFFFF';
  } else {
    primaryHex = competitor?.color || (role === 'away' ? '#002244' : '#CC0000');
    secondaryHex = competitor?.alternateColor || '#FFFFFF';
    accentHex = '#FFFFFF';
  }

  setPickerColor('primary', primaryHex);
  setPickerColor('secondary', secondaryHex);
  setPickerColor('accent', accentHex);

  // Update button label
  const armBtn = document.getElementById('btn-arm-game-team');
  if (armBtn) {
    const teamShort = competitor?.short || competitor?.name || 'Team';
    armBtn.innerHTML = `<span>⚡ Arm Smart Lights for ${escapeHtml(teamShort)}</span>`;
  }

  updateMiniFixturesPreview();
}

// Set a picker color and update inputs & preview
function setPickerColor(type, hexVal) {
  if (!hexVal) return;
  const hex = hexVal.startsWith('#') ? hexVal : `#${hexVal}`;
  const inputNative = document.getElementById(`picker-color-${type}`);
  const inputHex = document.getElementById(`picker-hex-${type}`);
  const dot = document.getElementById(`picker-${type}-dot`);

  if (inputNative) inputNative.value = hex;
  if (inputHex) inputHex.value = hex.toUpperCase();
  if (dot) dot.style.backgroundColor = hex;

  updateMiniFixturesPreview();
}

// Update the 4 mini preview bulbs in the modal
function updateMiniFixturesPreview() {
  const primary = document.getElementById('picker-color-primary')?.value || '#CC0000';
  const secondary = document.getElementById('picker-color-secondary')?.value || '#FFFFFF';

  const f1 = document.querySelector('#picker-fixtures-strip .mini-f1');
  const f2 = document.querySelector('#picker-fixtures-strip .mini-f2');
  const f3 = document.querySelector('#picker-fixtures-strip .mini-f3');
  const f4 = document.querySelector('#picker-fixtures-strip .mini-f4');

  if (f1) { f1.style.background = primary; f1.style.boxShadow = `0 0 16px ${primary}`; }
  if (f2) { f2.style.background = secondary; f2.style.boxShadow = `0 0 16px ${secondary}`; }
  if (f3) { f3.style.background = primary; f3.style.boxShadow = `0 0 16px ${primary}`; }
  if (f4) { f4.style.background = secondary; f4.style.boxShadow = `0 0 16px ${secondary}`; }
}

// Test 3-Second Strobe in the modal
function testPickerMiniStrobe() {
  if (miniStrobeInterval) clearInterval(miniStrobeInterval);

  const primary = document.getElementById('picker-color-primary')?.value || '#CC0000';
  const secondary = document.getElementById('picker-color-secondary')?.value || '#FFFFFF';
  const accent = document.getElementById('picker-color-accent')?.value || '#000000';
  const palette = [primary, secondary, accent, '#FFFFFF'];

  const fixtures = [
    document.querySelector('#picker-fixtures-strip .mini-f1'),
    document.querySelector('#picker-fixtures-strip .mini-f2'),
    document.querySelector('#picker-fixtures-strip .mini-f3'),
    document.querySelector('#picker-fixtures-strip .mini-f4')
  ].filter(Boolean);

  let step = 0;
  miniStrobeInterval = setInterval(() => {
    step++;
    fixtures.forEach((f, idx) => {
      const isEven = (idx + step) % 2 === 0;
      const color = isEven ? palette[step % palette.length] : palette[(step + 1) % palette.length];
      f.style.background = color;
      f.style.boxShadow = `0 0 20px ${color}`;
    });
  }, 160);

  setTimeout(() => {
    if (miniStrobeInterval) {
      clearInterval(miniStrobeInterval);
      miniStrobeInterval = null;
      updateMiniFixturesPreview();
    }
  }, 3000);
}

// Arm the chosen team for smart lights
async function armSelectedGameTeam() {
  if (!selectedTickerGame) return;

  const role = selectedPickerRole;
  const competitor = role === 'away' ? selectedTickerGame.awayTeam : selectedTickerGame.homeTeam;
  const opponent = role === 'away' ? selectedTickerGame.homeTeam : selectedTickerGame.awayTeam;

  const primaryHex = document.getElementById('picker-color-primary')?.value || competitor.color || '#CC0000';
  const secondaryHex = document.getElementById('picker-color-secondary')?.value || competitor.alternateColor || '#FFFFFF';
  const accentHex = document.getElementById('picker-color-accent')?.value || '#000000';

  const primaryRgb = hexToRgbClient(primaryHex);
  const secondaryRgb = hexToRgbClient(secondaryHex);
  const accentRgb = hexToRgbClient(accentHex);

  const rawId = String(competitor.id || '').trim();
  const rawName = String(competitor.name || '').toLowerCase();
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

  const sportStr = `${selectedTickerGame.sport || ''} ${selectedTickerGame.league || ''} ${selectedTickerGame.sportPath || ''} ${rawName}`.toLowerCase();
  const isFootball = sportStr.includes('football') || sportStr.includes('ncaaf') || sportStr.includes('nfl');
  const isHockey = sportStr.includes('hockey') || sportStr.includes('nhl');
  const isBaseball = sportStr.includes('baseball') || sportStr.includes('mlb');
  const isBasketball = sportStr.includes('basketball') || sportStr.includes('nba');

  const baseTeam = state.teams[teamKey] || {};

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
      ? `${(competitor.short || competitor.name || baseTeam.short || 'TEAM').toUpperCase()} TOUCHDOWN!`
      : (isHockey
        ? `${(competitor.short || competitor.name || baseTeam.short || 'TEAM').toUpperCase()} GOAL!`
        : (isBaseball
          ? `${(competitor.short || competitor.name || baseTeam.short || 'TEAM').toUpperCase()} HOME RUN!`
          : `${(competitor.short || competitor.name || baseTeam.short || 'TEAM').toUpperCase()} SCORE!`)));

  const celebrationTagline = teamKey === 'wolfpack'
    ? 'CARTER-FINLEY STADIUM ERUPTS! 🐺 (NC State Fight Song from 0:12)'
    : `${(competitor.name || baseTeam.name || 'TEAM').toUpperCase()} CELEBRATION! 🚨⚡`;

  const soundDescription = teamKey === 'wolfpack'
    ? 'NC State Fight Song performance (audio from 0:12)'
    : (baseTeam.celebration?.soundDescription || (isFootball ? 'Touchdown Celebration Horn' : 'Goal Horn'));

  const celebrationStyle = isHockey ? 'siren_strobe' : 'touchdown_burst';

  const dynamicTeam = {
    ...baseTeam,
    id: teamKey,
    name: competitor.name || baseTeam.name || 'Custom Team',
    short: competitor.short || competitor.abbreviation || baseTeam.short || 'Team',
    league: selectedTickerGame.league || baseTeam.league || 'ESPN',
    sport: selectedTickerGame.sport || baseTeam.sport || (isFootball ? 'College Football' : (isHockey ? 'Hockey' : 'Sports')),
    espnId: String(competitor.id || baseTeam.espnId || ''),
    sportPath: selectedTickerGame.sportPath || baseTeam.sportPath || (isFootball ? 'football/college-football' : 'hockey/nhl'),
    yahooLeague: isHockey ? 'nhl' : (isFootball ? (selectedTickerGame.league === 'NFL' ? 'nfl' : 'ncaaf') : 'mlb'),
    primaryColor: primaryHex,
    secondaryColor: secondaryHex,
    accentColor: accentHex,
    ambientRgb: primaryRgb,
    brightness: 254,
    logo: competitor.logo || baseTeam.logo || '',
    celebration: {
      style: celebrationStyle,
      colors: celebrationColors,
      durationMs: (state.config?.general?.celebrationDurationSeconds || 20) * 1000,
      flashIntervalMs: 220,
      audioKey: audioKey,
      celebrationTitle: celebrationTitle,
      celebrationTagline: celebrationTagline,
      soundDescription: soundDescription
    },
    defaultMatch: {
      opponent: opponent?.name || 'Opponent',
      opponentShort: opponent?.abbreviation || opponent?.short || 'OPP',
      opponentLogo: opponent?.logo || '',
      teamLogo: competitor.logo || '',
      homeAway: role,
      scoreTeam: competitor.score || 0,
      scoreOpponent: opponent?.score || 0,
      period: selectedTickerGame.period || (isFootball ? '1st' : 'P1'),
      clock: selectedTickerGame.clock || (isFootball ? '15:00' : '20:00'),
      lastEvent: `Matchup: ${competitor.name} vs ${opponent?.name || 'Opponent'}`,
      isLive: selectedTickerGame.status === 'LIVE' || selectedTickerGame.gameState === 'in',
      venue: selectedTickerGame.venue || '',
      broadcast: selectedTickerGame.broadcast || '',
      upcomingGames: []
    }
  };

  // Register in client state
  state.teams[teamKey] = dynamicTeam;
  state.activeTeam = teamKey;
  state.currentRgb = primaryRgb;
  state.match = JSON.parse(JSON.stringify(dynamicTeam.defaultMatch));

  try {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_TEAM, teamKey);
  } catch (e) {}

  renderTeamSelectDropdown();
  updateThemeColors();
  renderScoreboard();
  closeGamePickerModal();

  // Highlight card in ticker
  renderTickerCards();

  // If local server, POST to backend to sync Philips Hue hardware lights & ESPN polling
  const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';
  if (isHttp && isLocalEnvironment()) {
    try {
      const payload = {
        teamId: competitor.id,
        teamName: competitor.name,
        teamShort: competitor.short,
        abbreviation: competitor.abbreviation,
        league: selectedTickerGame.league,
        sport: selectedTickerGame.sport,
        sportPath: selectedTickerGame.sportPath,
        primaryColor: primaryHex,
        secondaryColor: secondaryHex,
        accentColor: accentHex,
        logo: competitor.logo,
        homeAway: role,
        scoreTeam: competitor.score,
        scoreOpponent: opponent?.score,
        period: selectedTickerGame.period,
        clock: selectedTickerGame.clock,
        opponent: {
          name: opponent?.name,
          short: opponent?.short,
          abbreviation: opponent?.abbreviation,
          logo: opponent?.logo
        }
      };

      const res = await safeFetchJson('/api/custom-game/arm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok && res.data) {
        if (res.data.teamKey) {
          state.activeTeam = res.data.teamKey;
        }
        if (res.data.team) {
          state.teams[state.activeTeam] = res.data.team;
        }
        if (res.data.match) {
          state.match = res.data.match;
          state.matches[state.activeTeam] = res.data.match;
        }
        updateThemeColors();
        renderScoreboard();
        updateTeamCardsSchedule();
      }
    } catch (netErr) {
      console.warn('[Arm] Backend notification error:', netErr);
    }
  }

  // Toast / notification notice
  const statusLabel = document.getElementById('status-label');
  if (statusLabel) {
    statusLabel.textContent = `⚡ Armed: ${competitor.name} (${primaryHex})`;
  }
}

// Event listeners for ticker & picker
function setupTickerAndPickerListeners() {
  // Navigation scroll buttons
  const scrollLeftBtn = document.getElementById('ticker-scroll-left');
  const scrollRightBtn = document.getElementById('ticker-scroll-right');
  const trackWrap = document.getElementById('ticker-track-wrap');

  if (scrollLeftBtn && trackWrap) {
    scrollLeftBtn.addEventListener('click', () => {
      trackWrap.scrollBy({ left: -320, behavior: 'smooth' });
    });
  }

  if (scrollRightBtn && trackWrap) {
    scrollRightBtn.addEventListener('click', () => {
      trackWrap.scrollBy({ left: 320, behavior: 'smooth' });
    });
  }

  // Refresh scores button
  const refreshBtn = document.getElementById('ticker-refresh-btn');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => {
      fetchTickerGames(true);
    });
  }

  // Filter pills
  const pills = document.querySelectorAll('#ticker-filter-pills .ticker-pill');
  if (pills) {
    pills.forEach(pill => {
      pill.addEventListener('click', () => {
        pills.forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        currentTickerFilter = pill.getAttribute('data-sport') || 'all';
        renderTickerCards();
      });
    });
  }

  // Modal Competitor card selection
  const cardAway = document.getElementById('picker-card-away');
  const cardHome = document.getElementById('picker-card-home');
  if (cardAway) {
    cardAway.addEventListener('click', () => selectPickerCompetitor('away'));
  }
  if (cardHome) {
    cardHome.addEventListener('click', () => selectPickerCompetitor('home'));
  }

  // Color picker native inputs & hex inputs
  ['primary', 'secondary', 'accent'].forEach(type => {
    const nativeInput = document.getElementById(`picker-color-${type}`);
    const hexInput = document.getElementById(`picker-hex-${type}`);
    const dot = document.getElementById(`picker-${type}-dot`);

    if (nativeInput) {
      nativeInput.addEventListener('input', (e) => {
        const val = e.target.value;
        if (hexInput) hexInput.value = val.toUpperCase();
        if (dot) dot.style.backgroundColor = val;
        updateMiniFixturesPreview();
      });
    }

    if (hexInput) {
      hexInput.addEventListener('input', (e) => {
        let val = e.target.value.trim();
        if (val && !val.startsWith('#')) val = `#${val}`;
        if (/^#[0-9A-Fa-f]{6}$/.test(val)) {
          if (nativeInput) nativeInput.value = val;
          if (dot) dot.style.backgroundColor = val;
          updateMiniFixturesPreview();
        }
      });
    }
  });

  // Swatch buttons
  const swatches = document.querySelectorAll('.picker-swatches .swatch-btn');
  if (swatches) {
    swatches.forEach(swatch => {
      swatch.addEventListener('click', (e) => {
        e.preventDefault();
        const targetType = swatch.getAttribute('data-target');
        const color = swatch.getAttribute('data-color');
        if (targetType && color) {
          setPickerColor(targetType, color);
        }
      });
    });
  }

  // Test mini strobe button
  const testStrobeBtn = document.getElementById('btn-picker-test-strobe');
  if (testStrobeBtn) {
    testStrobeBtn.addEventListener('click', (e) => {
      e.preventDefault();
      testPickerMiniStrobe();
    });
  }

  // Arm team button
  const armBtn = document.getElementById('btn-arm-game-team');
  if (armBtn) {
    armBtn.addEventListener('click', (e) => {
      e.preventDefault();
      armSelectedGameTeam();
    });
  }
}

// Make functions accessible to HTML buttons
window.openGamePickerModal = openGamePickerModal;
window.closeGamePickerModal = closeGamePickerModal;
window.selectPickerCompetitor = selectPickerCompetitor;
window.testPickerMiniStrobe = testPickerMiniStrobe;
window.armSelectedGameTeam = armSelectedGameTeam;

// Fetch Initial Teams Data
async function loadTeams() {
  const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';
  if (!isHttp || !isLocalEnvironment()) {
    renderTeamSelectDropdown();
    return;
  }

  try {
    const res = await safeFetchJson('/api/teams');
    if (res.ok && res.data && res.data.teams) {
      state.teams = res.data.teams;
      renderTeamSelectDropdown();
      updateThemeColors();
      renderScoreboard();
    } else {
      renderTeamSelectDropdown();
    }
  } catch (err) {
    renderTeamSelectDropdown();
  }
}

// Calculate live win probability client-side
function calculateClientWinProb(match, team) {
  if (!match) return 50.0;
  if (match.gameState === 'post' || match.status === 'FINAL') {
    if (match.scoreTeam > match.scoreOpponent) return 100.0;
    if (match.scoreTeam < match.scoreOpponent) return 0.0;
    return 50.0;
  }
  const scoreDiff = (match.scoreTeam || 0) - (match.scoreOpponent || 0);
  const sport = getSportType(team, match);
  const isFootball = sport === 'football';
  const isSoccer = sport === 'soccer';
  const isHockey = sport === 'hockey';

  let scale = 14.0;
  if (isSoccer) scale = 2.2;
  else if (isHockey) scale = 3.0;

  const pregameProb = typeof match.pregameWinProbability === 'number' ? match.pregameWinProbability : 50.0;
  const clampedP0 = Math.max(0.01, Math.min(0.99, pregameProb / 100.0));
  const logOdds0 = Math.log(clampedP0 / (1.0 - clampedP0));

  let periodNum = 2;
  if (typeof match.period === 'string') {
    const matchPeriod = match.period.match(/\d+/);
    if (matchPeriod) periodNum = parseInt(matchPeriod[0], 10);
  }
  const maxPeriods = isFootball ? 4 : (isHockey ? 3 : 2);
  const timeProgress = Math.min(1.0, Math.max(0.2, periodNum / maxPeriods));

  const scoreLogOdds = (scoreDiff / scale) * 4.0;
  const blendedLogOdds = logOdds0 * (1.0 - timeProgress * 0.75) + scoreLogOdds * (0.5 + timeProgress * 0.8);

  const prob = 1.0 / (1.0 + Math.exp(-blendedLogOdds));
  return Math.round(Math.max(0.1, Math.min(99.9, prob * 100)) * 10) / 10;
}

// Client-side ESPN parser for GitHub Pages or remote standalone operation
async function fetchEspnDirectForTeam(teamId) {
  const team = state.teams[teamId];
  if (!team || !team.sportPath || !team.espnId) return null;

  try {
    const schedUrl = `https://site.api.espn.com/apis/site/v2/sports/${team.sportPath}/teams/${team.espnId}/schedule?_t=${Date.now()}`;
    const res = await fetch(schedUrl);
    if (!res.ok) return null;

    const data = await res.json();
    const events = data.events || [];
    if (events.length === 0) return null;

    // Prioritize: 1. In-progress ('in'), 2. Next upcoming ('pre'), 3. Most recent completed ('post')
    let event = events.find(e => e.competitions?.[0]?.status?.type?.state === 'in');
    if (!event) {
      event = events.find(e => e.competitions?.[0]?.status?.type?.state === 'pre');
    }
    if (!event) {
      const completed = events.filter(e => e.competitions?.[0]?.status?.type?.state === 'post');
      if (completed.length > 0) event = completed[completed.length - 1];
    }
    if (!event) return null;

    const comp = event.competitions?.[0] || {};
    const compState = comp.status?.type?.state || 'pre';
    const isLive = compState === 'in';

    const teamComp = comp.competitors?.find(c =>
      String(c.team?.id) === String(team.espnId) ||
      (c.team?.displayName && c.team.displayName.toLowerCase().includes(team.short.toLowerCase()))
    ) || comp.competitors?.[0];
    const oppComp = comp.competitors?.find(c => c !== teamComp) || comp.competitors?.[1];

    const homeAway = teamComp?.homeAway || 'home';
    const statusType = isLive ? 'LIVE' : (compState === 'post' ? 'FINAL' : 'SCHEDULED');
    let rawScoreTeam = teamComp?.score?.value ?? (teamComp?.score?.displayValue ? parseInt(teamComp.score.displayValue, 10) : (teamComp?.score !== undefined ? parseInt(teamComp.score, 10) : null));
    let rawScoreOpp = oppComp?.score?.value ?? (oppComp?.score?.displayValue ? parseInt(oppComp.score.displayValue, 10) : (oppComp?.score !== undefined ? parseInt(oppComp.score, 10) : null));

    const venueName = comp.venue?.fullName || 'TBD';
    const venueCity = comp.venue?.address?.city ? ` (${comp.venue.address.city})` : '';
    const venue = `${venueName}${venueCity}`;

    const broadcast = comp.broadcasts?.[0]?.media?.shortName ||
                      comp.broadcasts?.[0]?.names?.[0] ||
                      'TBD';

    let detail = comp.status?.type?.detail || comp.status?.type?.description || 'Upcoming';
    let period = 'Upcoming';
    let clock = 'Pregame';

    if (isLive) {
      period = comp.status?.period ? (team.sport.includes('Football') ? `Q${comp.status.period}` : `Period ${comp.status.period}`) : 'Live';
      clock = comp.status?.displayClock || 'Live';
    } else if (compState === 'post') {
      period = 'Final';
      clock = 'Final';
    } else {
      period = 'Upcoming';
      clock = detail;
    }

    // Query ESPN summary for live betting lines and predictor
    let summaryData = null;
    if (team.sportPath && event.id) {
      try {
        const sumUrl = `https://site.api.espn.com/apis/site/v2/sports/${team.sportPath}/summary?event=${event.id}&_t=${Date.now()}`;
        const sumRes = await fetch(sumUrl);
        if (sumRes.ok) summaryData = await sumRes.json();
      } catch (sumErr) {}
    }

    const sumHeaderComp = summaryData?.header?.competitions?.[0];
    if (sumHeaderComp) {
      const sumTeamComp = sumHeaderComp.competitors?.find(c =>
        String(c.team?.id) === String(team.espnId) ||
        (c.team?.displayName && c.team.displayName.toLowerCase().includes(team.short.toLowerCase()))
      );
      const sumOppComp = sumHeaderComp.competitors?.find(c => c !== sumTeamComp);
      if (sumTeamComp && sumTeamComp.score !== undefined && sumTeamComp.score !== null) {
        rawScoreTeam = parseInt(sumTeamComp.score, 10);
      }
      if (sumOppComp && sumOppComp.score !== undefined && sumOppComp.score !== null) {
        rawScoreOpp = parseInt(sumOppComp.score, 10);
      }
      if (sumHeaderComp.status?.type?.detail) {
        detail = sumHeaderComp.status.type.detail;
      }
      if (sumHeaderComp.status?.displayClock) {
        clock = sumHeaderComp.status.displayClock;
      }
      if (sumHeaderComp.status?.period) {
        period = team.sport.includes('Football') ? `Q${sumHeaderComp.status.period}` : `Period ${sumHeaderComp.status.period}`;
      }
    }

    let lastEventText = '';
    if (isLive) {
      const latestDrivePlay = summaryData?.drives?.current?.plays?.slice(-1)[0]?.text;
      const lastScoringPlay = summaryData?.scoringPlays?.slice(-1)[0]?.text;
      const compPlay = comp.situation?.lastPlay?.text;
      const playText = latestDrivePlay || compPlay || lastScoringPlay;
      lastEventText = playText
        ? `LIVE: ${playText}`
        : `LIVE: ${team.short} ${rawScoreTeam ?? 0} - ${rawScoreOpp ?? 0} ${oppComp?.team?.abbreviation || 'OPP'}`;
    } else if (compState === 'post') {
      lastEventText = `FINAL: ${teamComp?.team?.shortDisplayName || team.short} ${rawScoreTeam ?? 0}, ${oppComp?.team?.shortDisplayName || 'OPP'} ${rawScoreOpp ?? 0}`;
    } else {
      lastEventText = `Upcoming Matchup: ${event.name} • ${detail}`;
    }

    // Odds
    const pick = summaryData?.pickcenter?.[0] || comp.odds?.[0];
    const oddsDetails = pick?.details || 'Even';
    const overUnder = pick?.overUnder !== undefined ? pick.overUnder : null;
    const spreadVal = pick?.spread !== undefined ? pick.spread : null;
    const providerName = pick?.provider?.name || 'DraftKings';
    const mlHome = pick?.homeTeamOdds?.moneyLine || null;
    const mlAway = pick?.awayTeamOdds?.moneyLine || null;

    // Win Probability
    let pregameWinProbability = 50.0;
    if (summaryData?.predictor) {
      const homeProj = parseFloat(summaryData.predictor.homeTeam?.gameProjection);
      const awayProj = parseFloat(summaryData.predictor.awayTeam?.gameProjection);
      if (homeAway === 'home' && !isNaN(homeProj)) {
        pregameWinProbability = homeProj;
      } else if (homeAway === 'away' && !isNaN(awayProj)) {
        pregameWinProbability = awayProj;
      }
    } else if (spreadVal !== null) {
      const isFavored = (homeAway === 'home' && spreadVal < 0) || (homeAway === 'away' && spreadVal > 0);
      const absSpread = Math.abs(spreadVal);
      const calcP = 1.0 / (1.0 + Math.pow(10, (isFavored ? -absSpread : absSpread) / 14));
      pregameWinProbability = Math.round(calcP * 1000) / 10;
    }

    let winProbability = pregameWinProbability;
    if (compState === 'post') {
      winProbability = (rawScoreTeam > rawScoreOpp) ? 100.0 : ((rawScoreTeam < rawScoreOpp) ? 0.0 : 50.0);
    } else if (isLive) {
      if (summaryData?.winprobability && summaryData.winprobability.length > 0) {
        const lastWp = summaryData.winprobability[summaryData.winprobability.length - 1];
        const homeWp = lastWp.homeWinPercentage;
        if (typeof homeWp === 'number') {
          winProbability = homeAway === 'home' ? Math.round(homeWp * 1000) / 10 : Math.round((1 - homeWp) * 1000) / 10;
        }
      } else {
        winProbability = calculateClientWinProb({
          scoreTeam: rawScoreTeam,
          scoreOpponent: rawScoreOpp,
          period,
          pregameWinProbability,
          gameState: compState
        }, team);
      }
    }

    const delaySec = getStreamDelaySecondsClient();
    const rawClock = clock;
    let displayClock = clock;
    if (isLive && delaySec > 0) {
      const liveSec = parseClockToSecondsClient(clock);
      if (liveSec !== null) {
        const maxPeriodSec = (team.sport || '').toLowerCase().includes('hockey') ? 1200 : 900;
        displayClock = formatSecondsToClockClient(liveSec + delaySec, maxPeriodSec);
      }
    }

    const matchObj = {
      teamId,
      teamName: team.name,
      teamShort: team.short,
      sport: team.sport,
      league: team.league,
      status: statusType,
      gameState: compState,
      statusDetail: detail,
      period,
      clock: displayClock,
      liveClock: rawClock,
      streamDelaySeconds: delaySec,
      gameDate: event.date || null,
      opponent: oppComp?.team?.displayName || team.defaultMatch.opponent,
      opponentShort: oppComp?.team?.abbreviation || oppComp?.team?.shortDisplayName || team.defaultMatch.opponentShort,
      opponentLogo: oppComp?.team?.logo || '',
      teamLogo: teamComp?.team?.logo || '',
      homeAway,
      scoreTeam: rawScoreTeam ?? 0,
      scoreOpponent: rawScoreOpp ?? 0,
      venue,
      broadcast,
      odds: {
        provider: providerName,
        details: oddsDetails,
        spread: spreadVal,
        overUnder,
        moneyLineHome: mlHome,
        moneyLineAway: mlAway,
        formatted: `Spread: ${oddsDetails} • O/U: ${overUnder ?? 'N/A'} • ${providerName}`
      },
      pregameWinProbability,
      winProbability,
      lastEvent: lastEventText,
      isLive,
      source: 'ESPN Live Sports',
      lastUpdated: new Date().toISOString()
    };

    return matchObj;
  } catch (err) {
    return null;
  }
}

// Unified Live Sports Fetcher (Works locally via backend or standalone via direct ESPN API)
async function fetchLiveSports(force = false) {
  if (elements.btnRefreshScores) {
    elements.btnRefreshScores.classList.add('spinning');
  }

  const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';
  let fetchedFromServer = false;

  if (isHttp && isLocalEnvironment()) {
    try {
      const endpoint = force ? '/api/matches/refresh' : '/api/matches';
      const method = force ? 'POST' : 'GET';
      const res = await fetch(endpoint, { method });
      if (res.ok) {
        const data = await res.json();
        if (data.matches) {
          state.matches = data.matches;
          if (state.matches[state.activeTeam]) {
            state.match = state.matches[state.activeTeam];
          }
          fetchedFromServer = true;
        }
      }
    } catch (err) {
      fetchedFromServer = false;
    }
  }

  // If not on local server or server query failed (e.g. GitHub Pages), query ESPN directly
  if (!fetchedFromServer) {
    const promises = Object.keys(state.teams).map(async (teamId) => {
      const match = await fetchEspnDirectForTeam(teamId);
      if (match) {
        state.matches[teamId] = match;
        if (state.activeTeam === teamId) {
          state.match = match;
        }
      }
    });
    await Promise.allSettled(promises);
  }

  renderScoreboard();
  updateTeamCardsSchedule();

  if (elements.btnRefreshScores) {
    setTimeout(() => {
      elements.btnRefreshScores.classList.remove('spinning');
    }, 450);
  }
}

// Initialize Application
function initApp() {
  loadSavedConfig();
  initElements();
  if (elements.soundIcon && elements.soundLabel) {
    elements.soundIcon.textContent = state.sound.enabled ? '🔊' : '🔇';
    elements.soundLabel.textContent = state.sound.enabled ? 'Sound ON' : 'Sound MUTED';
  }
  setupEventListeners();
  setupTickerAndPickerListeners();
  renderTeamSelectDropdown();
  updateThemeColors();
  renderScoreboard();
  highlightActiveTeamCard(state.activeTeam);
  renderConfigForms();
  fetchHaYaml();
  renderLogs();
  loadTeams();
  syncServerConfig();
  initSse();
  fetchLiveSports(false);
  fetchTickerGames(false);
  initMultiModeStudio();

  // Auto-load Hue rooms if bridge is configured
  setTimeout(() => {
    if (state.config.philipsHue?.bridgeIp && state.config.philipsHue?.username) {
      fetchHueRooms();
    }
  }, 800);

  // Background auto-refresh of live sports & ticker every 30 seconds
  setInterval(() => {
    fetchLiveSports(false);
    fetchTickerGames(false);
  }, 30000);

  // High-frequency live score refresh (every 5 seconds) when active game is LIVE
  setInterval(() => {
    if (state.match && state.match.isLive) {
      fetchLiveSports(false);
    }
  }, 5000);

  // Initialize Tennessee Rocky Top YouTube Audio Engine
  initRockyTopYouTubePlayer();
  const btnCloseYt = document.getElementById('btn-close-yt-widget');
  if (btnCloseYt) {
    btnCloseYt.addEventListener('click', () => {
      stopTennesseeYouTubeAudio();
    });
  }

  // Show local server guidance banner if viewing on GitHub Pages / remote HTTPS
  if (!isLocalEnvironment()) {
    const ghNotice = document.getElementById('hue-ghpages-notice');
    if (ghNotice) ghNotice.style.display = 'block';
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}



// ==========================================================================
// Smart Lighting Multi-Mode Studio Client Engine
// Drives Halloween, Christmas, Candlelight, Party & Strobes, and Sonos Sync
// ==========================================================================

let activeLightingMode = 'gameday';
let holidayStationsCatalog = {};
let sonosRoomsList = [
  { name: 'Living Room Sonos', ip: '192.168.86.193', model: 'Sonos Beam', isCoordinator: true, volume: 25, muted: false, selected: true },
  { name: 'Patio', ip: '192.168.86.85', model: 'Sonos Beam', isCoordinator: true, volume: 25, muted: false, selected: true },
  { name: 'Move Speaker', ip: '192.168.86.59', model: 'Sonos Move', isCoordinator: true, volume: 25, muted: false, selected: true },
  { name: 'Workout Room', ip: '192.168.86.95', model: 'Sonos Play:3', isCoordinator: true, volume: 25, muted: false, selected: true }
];
let sonosSelectedRooms = new Set(['Living Room Sonos', 'Patio', 'Move Speaker', 'Workout Room']);
let sonosRoomVolumes = {
  'Living Room Sonos': 25,
  'Patio': 25,
  'Move Speaker': 25,
  'Workout Room': 25
};
let sonosAllMuted = false;

// Switch UI tab and active view panel
function switchModeTabUi(mode) {
  if (!mode) return;
  activeLightingMode = mode;

  // 1. Update Mode Tab Buttons
  const tabBtns = document.querySelectorAll('.mode-tab-btn');
  tabBtns.forEach(btn => {
    if (btn.dataset.mode === mode) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  // 2. Update Mode Panels
  const allPanels = document.querySelectorAll('.mode-panel');
  allPanels.forEach(p => p.classList.add('hidden'));

  const targetPanel = document.getElementById(`panel-${mode}`);
  if (targetPanel) {
    targetPanel.classList.remove('hidden');
  }

  // Update page title
  const titles = {
    gameday: 'Game Day Lights 🏒',
    halloween: 'Halloween Smart Lights 🎃',
    christmas: 'Christmas Smart Lights 🎄',
    candlelight: 'Candlelight Simulation 🕯️',
    party: 'Party Colors & Strobes 🎉',
    music_sync: 'Sonos Music Sync 🎵'
  };
  if (titles[mode]) {
    document.title = `${titles[mode]} — Holiday & Game Day Lights`;
  }
}

const SCENE_POWER_BUTTONS = [
  { id: 'btn-halloween-power', mode: 'halloween', activeText: '⏻ Scene Active', stoppedText: '⏻ Start Scene' },
  { id: 'btn-xmas-power', mode: 'christmas', activeText: '⏻ Scene Active', stoppedText: '⏻ Start Scene' },
  { id: 'btn-candle-power', mode: 'candlelight', activeText: '🔥 Flame Active', stoppedText: '🔥 Start Flame' },
  { id: 'btn-party-power', mode: 'party', activeText: '⏻ Party Active', stoppedText: '⏻ Start Party' },
  { id: 'btn-music-power', mode: 'music_sync', activeText: '⏻ Sync Active', stoppedText: '⏻ Start Sync' }
];

function updateScenePowerButtons(sceneState) {
  const isActive = Boolean(sceneState && sceneState.isActive);
  const currentMode = sceneState ? sceneState.currentMode : null;

  SCENE_POWER_BUTTONS.forEach(({ id, mode, activeText, stoppedText }) => {
    const btn = document.getElementById(id);
    if (!btn) return;
    const isThisActive = isActive && (currentMode === mode);
    btn.classList.toggle('active', isThisActive);
    btn.innerHTML = `<span>${isThisActive ? activeText : stoppedText}</span>`;
  });
}
window.updateScenePowerButtons = updateScenePowerButtons;

// Handle Scene Engine state from server
function handleSceneState(sceneState) {
  if (!sceneState) return;
  if (sceneState.currentMode) {
    switchModeTabUi(sceneState.currentMode);
  }
  updateScenePowerButtons(sceneState);

  // Restore Halloween UI
  if (sceneState.config?.halloween) {
    const hCfg = sceneState.config.halloween;
    document.querySelectorAll('[data-halloween-effect]').forEach(c => {
      c.classList.toggle('active', c.dataset.halloweenEffect === hCfg.effect);
    });
    const spdSlider = document.getElementById('halloween-speed-slider');
    const spdVal = document.getElementById('halloween-speed-val');
    if (spdSlider && hCfg.cycleDuration) {
      spdSlider.value = hCfg.cycleDuration;
      if (spdVal) spdVal.textContent = `${hCfg.cycleDuration}s`;
    }
    const freqSlider = document.getElementById('halloween-freq-slider');
    const freqVal = document.getElementById('halloween-freq-val');
    if (freqSlider && hCfg.lightningFrequency) {
      freqSlider.value = hCfg.lightningFrequency;
      if (freqVal) freqVal.textContent = `Every ~${hCfg.lightningFrequency}s`;
    }
  }

  // Restore Christmas UI
  if (sceneState.config?.christmas) {
    const xCfg = sceneState.config.christmas;
    document.querySelectorAll('[data-xmas-effect]').forEach(c => {
      c.classList.toggle('active', c.dataset.xmasEffect === xCfg.effect);
    });
    const spdSlider = document.getElementById('xmas-speed-slider');
    const spdVal = document.getElementById('xmas-speed-val');
    if (spdSlider && xCfg.cycleDuration) {
      spdSlider.value = xCfg.cycleDuration;
      if (spdVal) spdVal.textContent = `${xCfg.cycleDuration}s`;
    }
  }

  // Restore Candlelight UI
  if (sceneState.config?.candlelight) {
    const cCfg = sceneState.config.candlelight;
    document.querySelectorAll('.candle-preset-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.warmth === cCfg.warmth);
    });
    const briSlider = document.getElementById('candle-bri-slider');
    const briVal = document.getElementById('candle-bri-val');
    if (briSlider && cCfg.brightness) {
      briSlider.value = cCfg.brightness;
      if (briVal) briVal.textContent = `${Math.round((cCfg.brightness / 254) * 100)}%`;
    }
  }

  // Restore Party UI
  if (sceneState.config?.party) {
    const pCfg = sceneState.config.party;
    document.querySelectorAll('[data-party-effect]').forEach(c => {
      c.classList.toggle('active', c.dataset.partyEffect === pCfg.effect);
    });
  }

  // Restore Music Sync UI
  if (sceneState.config?.music_sync) {
    const mCfg = sceneState.config.music_sync;
    document.querySelectorAll('.palette-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.palette === mCfg.palette);
    });
  }
}

// Handle real-time animation & music beat tick from Scene Engine (80ms)
function handleSceneTick(tickData) {
  if (!tickData || !tickData.frame) return;

  // Update audio beat pulse & EQ visualizer
  if (tickData.musicData && tickData.musicData.active) {
    const m = tickData.musicData;
    const beatRing = document.getElementById('audio-beat-ring');
    if (beatRing) {
      beatRing.classList.toggle('punch', !!m.isOnBeat);
    }

    const bpmLabel = document.getElementById('sonos-bpm-label');
    if (bpmLabel && m.bpm) {
      bpmLabel.textContent = `⚡ ${m.bpm} BPM`;
    }

    const phaseLabel = document.getElementById('sonos-downbeat-label');
    if (phaseLabel) {
      phaseLabel.textContent = m.isOnBeat ? '● DOWNBEAT PUNCH' : '○ Off-Beat Dip';
    }

    // Dynamic EQ bars bounce
    const eqBars = document.querySelectorAll('.eq-bar');
    if (eqBars.length > 0) {
      const energy = m.energy || 0.7;
      eqBars.forEach((bar, idx) => {
        const offset = Math.sin((Date.now() / 120) + idx * 0.8) * 0.35 + 0.55;
        const heightPct = Math.max(15, Math.min(100, Math.round(energy * offset * 100)));
        bar.style.height = `${heightPct}%`;
      });
    }
  }
}

// Handle Sonos state snapshot from server
function handleSonosState(sonosState) {
  if (!sonosState) return;
  if (sonosState.config) {
    if (Array.isArray(sonosState.config.selectedRooms)) {
      sonosSelectedRooms = new Set(sonosState.config.selectedRooms);
    }
    if (sonosState.config.roomVolumes && typeof sonosState.config.roomVolumes === 'object') {
      sonosRoomVolumes = { ...sonosRoomVolumes, ...sonosState.config.roomVolumes };
    }
  }
  if (sonosState.rooms) {
    updateSonosRoomsUi(sonosState.rooms);
  }
  if (sonosState.nowPlaying) {
    updateSonosNowPlayingCard(sonosState.nowPlaying);
  }
  if (sonosState.isPlaying !== undefined) {
    updateSonosPlayerPlayback(sonosState.isPlaying, sonosState.currentStation, sonosState.isPaused);
  }
}

// Update Now Playing card with live audio metadata from Ben's Sonos speakers
function updateSonosNowPlayingCard(np) {
  if (!np) return;

  const titleEl = document.getElementById('sonos-track-title');
  const artistEl = document.getElementById('sonos-track-artist');
  const albumEl = document.getElementById('sonos-track-album');
  const stateBadge = document.getElementById('sonos-playback-state-badge');
  const speakerDot = document.getElementById('sonos-speaker-dot');
  const roomLabel = document.getElementById('sonos-active-room-label');

  if (titleEl) titleEl.textContent = np.title || 'No Active Track';
  if (artistEl) artistEl.textContent = np.artist || (np.isHtaStream ? 'Living Room Beam + Surrounds' : 'Sonos Idle');
  if (albumEl) albumEl.textContent = np.album || (np.isHtaStream ? 'TV HDMI eARC Audio' : 'Sonos Network');

  const isPlaying = (np.state === 'PLAYING');
  if (stateBadge) {
    stateBadge.textContent = np.state || 'STOPPED';
    stateBadge.className = isPlaying ? 'now-playing-badge' : 'now-playing-badge status-stopped';
  }

  if (speakerDot) {
    speakerDot.className = isPlaying ? 'speaker-dot live' : 'speaker-dot';
  }

  if (roomLabel && np.room) {
    const selCount = sonosSelectedRooms.size;
    roomLabel.textContent = selCount > 1 ? `${np.room} + ${selCount - 1} more` : np.room;
  }

  // Album Art
  const imgEl = document.getElementById('sonos-album-art');
  const fallbackEl = document.getElementById('sonos-album-art-fallback');
  if (imgEl && fallbackEl) {
    if (np.albumArtUri && !np.isHtaStream) {
      imgEl.src = np.albumArtUri;
      imgEl.classList.remove('hidden');
      fallbackEl.classList.add('hidden');
    } else {
      imgEl.classList.add('hidden');
      fallbackEl.classList.remove('hidden');
      fallbackEl.textContent = np.isHtaStream ? '📺' : '🎵';
    }
  }
}

// Render Per-Room Sonos Checkboxes, Mute Toggles & Individual Volume Sliders
function updateSonosRoomsUi(rooms) {
  if (Array.isArray(rooms) && rooms.length > 0) {
    sonosRoomsList = rooms;
    rooms.forEach(r => {
      if (r.configuredVolume !== undefined) {
        sonosRoomVolumes[r.name] = r.configuredVolume;
      } else if (r.volume !== undefined && sonosRoomVolumes[r.name] === undefined) {
        sonosRoomVolumes[r.name] = r.volume;
      }
      if (r.selected === true) sonosSelectedRooms.add(r.name);
      else if (r.selected === false) sonosSelectedRooms.delete(r.name);
    });
  }

  const grids = document.querySelectorAll('.sonos-rooms-volume-grid');
  grids.forEach(grid => {
    grid.innerHTML = '';
    sonosRoomsList.forEach(r => {
      const isSelected = sonosSelectedRooms.has(r.name);
      const vol = sonosRoomVolumes[r.name] ?? r.volume ?? 25;
      const isMuted = !!r.muted;

      const card = document.createElement('div');
      card.className = `sonos-room-vol-card${isSelected ? ' selected' : ''}${isMuted ? ' muted' : ''}`;
      card.innerHTML = `
        <div class="room-vol-top">
          <label class="room-check-label">
            <input type="checkbox" class="sonos-room-checkbox" data-room="${escapeHtml(r.name)}" ${isSelected ? 'checked' : ''}>
            <span class="room-name-text">${escapeHtml(r.name)}</span>
          </label>
          <div class="room-vol-badges">
            <button type="button" class="btn-room-mute" data-room="${escapeHtml(r.name)}" data-muted="${isMuted ? '1' : '0'}" title="${isMuted ? 'Unmute' : 'Mute'} ${escapeHtml(r.name)}">
              ${isMuted ? '🔇' : '🔈'}
            </button>
            <span class="room-vol-pct" data-room-pct="${escapeHtml(r.name)}">${vol}%</span>
          </div>
        </div>
        <div class="room-vol-slider-row">
          <input type="range" class="hue-range-slider sonos-room-vol-slider" data-room="${escapeHtml(r.name)}" min="0" max="100" value="${vol}">
        </div>
      `;

      // Room checkbox listener
      const checkbox = card.querySelector('.sonos-room-checkbox');
      if (checkbox) {
        checkbox.addEventListener('change', async () => {
          if (checkbox.checked) {
            sonosSelectedRooms.add(r.name);
          } else {
            sonosSelectedRooms.delete(r.name);
          }
          // Sync all grids immediately
          document.querySelectorAll(`.sonos-room-checkbox[data-room="${r.name}"]`).forEach(cb => {
            cb.checked = checkbox.checked;
            const parentCard = cb.closest('.sonos-room-vol-card');
            if (parentCard) parentCard.classList.toggle('selected', checkbox.checked);
          });
          try {
            await fetch('/api/sonos/select-rooms', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ rooms: Array.from(sonosSelectedRooms) })
            });
          } catch (err) {}
        });
      }

      // Room mute button listener
      const muteBtn = card.querySelector('.btn-room-mute');
      if (muteBtn) {
        muteBtn.addEventListener('click', async () => {
          const nextMuted = muteBtn.getAttribute('data-muted') !== '1';
          r.muted = nextMuted;
          updateSonosRoomsUi(sonosRoomsList);
          try {
            await fetch('/api/sonos/room-mute', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ room: r.name, muted: nextMuted })
            });
          } catch (err) {}
        });
      }

      // Room volume slider listener
      const slider = card.querySelector('.sonos-room-vol-slider');
      if (slider) {
        slider.addEventListener('input', () => {
          const newVol = Number(slider.value);
          sonosRoomVolumes[r.name] = newVol;
          document.querySelectorAll(`[data-room-pct="${r.name}"]`).forEach(el => {
            el.textContent = `${newVol}%`;
          });
          document.querySelectorAll(`.sonos-room-vol-slider[data-room="${r.name}"]`).forEach(sl => {
            if (sl !== slider) sl.value = newVol;
          });
        });
        slider.addEventListener('change', async () => {
          const newVol = Number(slider.value);
          sonosRoomVolumes[r.name] = newVol;
          r.volume = newVol;
          try {
            await fetch('/api/sonos/room-volume', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ room: r.name, volume: newVol })
            });
          } catch (err) {}
        });
      }

      grid.appendChild(card);
    });
  });

  // Settings modal speakers list
  const listContainer = document.getElementById('sonos-speakers-list');
  if (listContainer) {
    listContainer.innerHTML = '';
    sonosRoomsList.forEach(r => {
      const vol = sonosRoomVolumes[r.name] ?? r.volume ?? 25;
      const row = document.createElement('div');
      row.className = 'sonos-speaker-row';
      row.innerHTML = `
        <div style="display: flex; align-items: center; gap: 0.6rem;">
          <span style="font-size: 1.1rem;">${r.muted ? '🔇' : (r.isCoordinator ? '🔊' : '🔈')}</span>
          <div>
            <strong style="font-size: 0.86rem; color: #ffffff;">${escapeHtml(r.name)}</strong>
            <span style="display: block; font-size: 0.74rem; color: #94a3b8;">${escapeHtml(r.ip || '')}:1400 ${r.isCoordinator ? '· Coordinator' : ''}</span>
          </div>
        </div>
        <div style="display: flex; align-items: center; gap: 0.6rem;">
          <input type="range" min="0" max="100" value="${vol}" class="hue-range-slider" style="width: 100px;" data-settings-room-vol="${escapeHtml(r.name)}">
          <span style="font-size: 0.78rem; color: #38bdf8; font-weight: 600; min-width: 34px;" data-room-pct="${escapeHtml(r.name)}">${vol}%</span>
        </div>
      `;
      const sl = row.querySelector(`[data-settings-room-vol="${r.name}"]`);
      if (sl) {
        sl.addEventListener('input', () => {
          const newVol = Number(sl.value);
          sonosRoomVolumes[r.name] = newVol;
          document.querySelectorAll(`[data-room-pct="${r.name}"]`).forEach(el => {
            el.textContent = `${newVol}%`;
          });
        });
        sl.addEventListener('change', async () => {
          const newVol = Number(sl.value);
          try {
            await fetch('/api/sonos/room-volume', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ room: r.name, volume: newVol })
            });
          } catch (err) {}
        });
      }
      listContainer.appendChild(row);
    });
  }

  // Update coordinator in settings
  const coord = sonosRoomsList.find(r => r.isCoordinator) || sonosRoomsList[0];
  if (coord) {
    const coordEl = document.getElementById('sonos-status-coordinator');
    const ipEl = document.getElementById('sonos-status-ip');
    if (coordEl) coordEl.textContent = coord.name;
    if (ipEl) ipEl.textContent = `${coord.ip}:1400`;
  }
}

function updateSonosPlayerPlayback(isPlaying, currentStation, isPaused = false) {
  const players = [
    { title: 'halloween-player-title', sub: 'halloween-player-sub', icon: 'halloween-player-icon' },
    { title: 'xmas-player-title', sub: 'xmas-player-sub', icon: 'xmas-player-icon' }
  ];

  const targetRoomsDesc = Array.from(sonosSelectedRooms).join(', ') || 'Selected Rooms';

  players.forEach(p => {
    const titleEl = document.getElementById(p.title);
    const subEl = document.getElementById(p.sub);
    const iconEl = document.getElementById(p.icon);

    if (isPlaying && currentStation) {
      const trackInfo = currentStation.currentTrack ? ` · "${currentStation.currentTrack}"` : '';
      if (titleEl) titleEl.textContent = `${currentStation.name}${trackInfo}`;
      if (subEl) subEl.textContent = `Streaming live to: ${targetRoomsDesc}`;
      if (iconEl) iconEl.textContent = '🔊';
    } else if (isPaused && currentStation) {
      if (titleEl) titleEl.textContent = `${currentStation.name} (Paused)`;
      if (subEl) subEl.textContent = `Paused on ${targetRoomsDesc} — Click Play to resume`;
      if (iconEl) iconEl.textContent = '⏸️';
    } else {
      if (titleEl) titleEl.textContent = 'No Audio Playing';
      if (subEl) subEl.textContent = 'Click a station above or press Play to stream to selected Sonos rooms';
      if (iconEl) iconEl.textContent = '🔈';
    }
  });

  // Highlight active station card if any
  if (currentStation && currentStation.id) {
    document.querySelectorAll('.station-card').forEach(card => {
      card.classList.toggle('active', card.dataset.station === currentStation.id);
    });
  }
}

// Initialize Multi-Mode Studio interactions and event listeners
function initMultiModeStudio() {
  // Render initial per-room volume grids immediately
  updateSonosRoomsUi(sonosRoomsList);

  // Check URL hash or port for initial active tab
  const hash = window.location.hash.replace('#', '').toLowerCase();
  const port = window.location.port;
  if (hash && ['gameday', 'halloween', 'christmas', 'candlelight', 'party', 'music_sync'].includes(hash)) {
    switchModeTabUi(hash);
  } else if (port === '5050') {
    switchModeTabUi('halloween');
  }

  // 1. Mode Tab Navigation
  const modeTabs = document.querySelectorAll('.mode-tab-btn');
  modeTabs.forEach(tab => {
    tab.addEventListener('click', async () => {
      const mode = tab.dataset.mode;
      if (!mode) return;

      switchModeTabUi(mode);

      try {
        await fetch('/api/mode/select', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode })
        });
      } catch (err) {
        console.warn('[Studio] Error selecting mode:', err);
      }
    });
  });

  // Scene Power Toggle Buttons (#btn-halloween-power, #btn-xmas-power, #btn-candle-power, #btn-party-power, #btn-music-power)
  SCENE_POWER_BUTTONS.forEach(({ id, mode, activeText, stoppedText }) => {
    const btn = document.getElementById(id);
    if (!btn) return;
    btn.addEventListener('click', async () => {
      const isCurrentlyActive = btn.classList.contains('active');
      if (isCurrentlyActive) {
        btn.classList.remove('active');
        btn.innerHTML = `<span>${stoppedText}</span>`;
        try {
          await fetch('/api/scenes/stop', { method: 'POST' });
          await fetch('/api/sonos/stop', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ restore: true })
          });
        } catch (err) {}
      } else {
        btn.classList.add('active');
        btn.innerHTML = `<span>${activeText}</span>`;
        try {
          await fetch('/api/scenes/start', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ mode, forceStart: true })
          });
        } catch (err) {}
      }
    });
  });

  // 2. Halloween Effects
  const halloweenCards = document.querySelectorAll('[data-halloween-effect]');
  halloweenCards.forEach(card => {
    card.addEventListener('click', async () => {
      const effect = card.dataset.halloweenEffect;
      halloweenCards.forEach(c => c.classList.remove('active'));
      card.classList.add('active');

      try {
        await fetch('/api/scenes/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'halloween', config: { effect } })
        });
      } catch (err) {}
    });
  });

  // Halloween Lightning Strike Trigger
  const btnStrike = document.getElementById('btn-halloween-strike');
  if (btnStrike) {
    btnStrike.addEventListener('click', async () => {
      try {
        await fetch('/api/scenes/trigger', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'lightning' })
        });
      } catch (err) {}
    });
  }

  // Halloween Speed Slider
  const hSpeed = document.getElementById('halloween-speed-slider');
  const hSpeedVal = document.getElementById('halloween-speed-val');
  if (hSpeed) {
    hSpeed.addEventListener('input', () => {
      if (hSpeedVal) hSpeedVal.textContent = `${hSpeed.value}s`;
    });
    hSpeed.addEventListener('change', async () => {
      try {
        await fetch('/api/scenes/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'halloween', config: { cycleDuration: Number(hSpeed.value) } })
        });
      } catch (err) {}
    });
  }

  // Halloween Lightning Frequency Slider
  const hFreq = document.getElementById('halloween-freq-slider');
  const hFreqVal = document.getElementById('halloween-freq-val');
  if (hFreq) {
    hFreq.addEventListener('input', () => {
      if (hFreqVal) hFreqVal.textContent = `Every ~${hFreq.value}s`;
    });
    hFreq.addEventListener('change', async () => {
      try {
        await fetch('/api/scenes/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'halloween', config: { lightningFrequency: Number(hFreq.value) } })
        });
      } catch (err) {}
    });
  }

  // 2b. Initialize Halloween Smart Lights & Zones Control (Inside & Outside)
  initHalloweenLightsControl();

  // 3. Christmas Effects
  const xmasCards = document.querySelectorAll('[data-xmas-effect]');
  xmasCards.forEach(card => {
    card.addEventListener('click', async () => {
      const effect = card.dataset.xmasEffect;
      xmasCards.forEach(c => c.classList.remove('active'));
      card.classList.add('active');

      try {
        await fetch('/api/scenes/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'christmas', config: { effect } })
        });
      } catch (err) {}
    });
  });

  // Christmas Sparkle Burst Trigger
  const btnSparkle = document.getElementById('btn-xmas-sparkle');
  if (btnSparkle) {
    btnSparkle.addEventListener('click', async () => {
      try {
        await fetch('/api/scenes/trigger', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'lightning' })
        });
      } catch (err) {}
    });
  }

  // Christmas Speed Slider
  const xSpeed = document.getElementById('xmas-speed-slider');
  const xSpeedVal = document.getElementById('xmas-speed-val');
  if (xSpeed) {
    xSpeed.addEventListener('input', () => {
      if (xSpeedVal) xSpeedVal.textContent = `${xSpeed.value}s`;
    });
    xSpeed.addEventListener('change', async () => {
      try {
        await fetch('/api/scenes/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'christmas', config: { cycleDuration: Number(xSpeed.value) } })
        });
      } catch (err) {}
    });
  }

  // Christmas Twinkle Density Slider
  const xTwinkle = document.getElementById('xmas-twinkle-slider');
  const xTwinkleVal = document.getElementById('xmas-twinkle-val');
  if (xTwinkle) {
    xTwinkle.addEventListener('input', () => {
      const v = Number(xTwinkle.value);
      const desc = v < 25 ? 'Subtle' : (v < 55 ? 'Medium' : 'Glittering');
      if (xTwinkleVal) xTwinkleVal.textContent = `${desc} (${v}%)`;
    });
    xTwinkle.addEventListener('change', async () => {
      try {
        await fetch('/api/scenes/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'christmas', config: { twinkleDensity: Number(xTwinkle.value) / 100 } })
        });
      } catch (err) {}
    });
  }

  // 4. Candlelight Controls
  const candleWarmthBtns = document.querySelectorAll('.candle-preset-btn');
  candleWarmthBtns.forEach(btn => {
    btn.addEventListener('click', async () => {
      const warmth = btn.dataset.warmth;
      candleWarmthBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      try {
        await fetch('/api/scenes/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'candlelight', config: { warmth } })
        });
      } catch (err) {}
    });
  });

  // Candlelight Brightness Slider
  const candleBri = document.getElementById('candle-bri-slider');
  const candleBriVal = document.getElementById('candle-bri-val');
  if (candleBri) {
    candleBri.addEventListener('input', () => {
      if (candleBriVal) candleBriVal.textContent = `${Math.round((candleBri.value / 254) * 100)}%`;
    });
    candleBri.addEventListener('change', async () => {
      try {
        await fetch('/api/scenes/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'candlelight', config: { brightness: Number(candleBri.value) } })
        });
      } catch (err) {}
    });
  }

  // Candlelight Flicker Intensity
  const candleFlickerBtns = document.querySelectorAll('#candle-flicker-seg .seg-btn');
  candleFlickerBtns.forEach(btn => {
    btn.addEventListener('click', async () => {
      const flickerIntensity = btn.dataset.flicker;
      candleFlickerBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      try {
        await fetch('/api/scenes/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'candlelight', config: { flickerIntensity } })
        });
      } catch (err) {}
    });
  });

  // Candlelight Draft Flutter
  const candleDraftBtns = document.querySelectorAll('#candle-draft-seg .seg-btn');
  candleDraftBtns.forEach(btn => {
    btn.addEventListener('click', async () => {
      const draftFrequency = btn.dataset.draft;
      candleDraftBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      try {
        await fetch('/api/scenes/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'candlelight', config: { draftFrequency } })
        });
      } catch (err) {}
    });
  });

  // Candle Blowout Trigger
  const btnBlowout = document.getElementById('btn-candle-blowout');
  if (btnBlowout) {
    btnBlowout.addEventListener('click', async () => {
      try {
        await fetch('/api/scenes/trigger', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'blowout' })
        });
      } catch (err) {}
    });
  }

  // 5. Party Controls
  const partyCards = document.querySelectorAll('[data-party-effect]');
  partyCards.forEach(card => {
    card.addEventListener('click', async () => {
      const effect = card.dataset.partyEffect;
      partyCards.forEach(c => c.classList.remove('active'));
      card.classList.add('active');

      try {
        await fetch('/api/scenes/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'party', config: { effect } })
        });
      } catch (err) {}
    });
  });

  // Bass Drop Trigger
  const btnBassDrop = document.getElementById('btn-party-bassdrop');
  if (btnBassDrop) {
    btnBassDrop.addEventListener('click', async () => {
      try {
        await fetch('/api/scenes/trigger', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'bass_drop' })
        });
      } catch (err) {}
    });
  }

  // Party Speed Slider
  const pSpeed = document.getElementById('party-speed-slider');
  const pSpeedVal = document.getElementById('party-speed-val');
  if (pSpeed) {
    pSpeed.addEventListener('input', () => {
      if (pSpeedVal) pSpeedVal.textContent = `${pSpeed.value}x`;
    });
    pSpeed.addEventListener('change', async () => {
      try {
        await fetch('/api/scenes/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'party', config: { speed: Number(pSpeed.value) } })
        });
      } catch (err) {}
    });
  }

  // Party Strobe Rate Slider
  const pStrobe = document.getElementById('party-strobe-slider');
  const pStrobeVal = document.getElementById('party-strobe-val');
  if (pStrobe) {
    pStrobe.addEventListener('input', () => {
      const ms = Number(pStrobe.value);
      const desc = ms < 140 ? 'Ultra Fast' : (ms < 220 ? 'Fast' : 'Smooth');
      if (pStrobeVal) pStrobeVal.textContent = `${desc} (${ms}ms)`;
    });
    pStrobe.addEventListener('change', async () => {
      try {
        await fetch('/api/scenes/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'party', config: { strobeRate: Number(pStrobe.value) } })
        });
      } catch (err) {}
    });
  }

  // 6. Music Sync Color Palette & Options
  const paletteBtns = document.querySelectorAll('.palette-btn');
  paletteBtns.forEach(btn => {
    btn.addEventListener('click', async () => {
      const palette = btn.dataset.palette;
      paletteBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      try {
        await fetch('/api/scenes/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'music_sync', config: { palette } })
        });
      } catch (err) {}
    });
  });

  // Music Tempo Slider
  const mTempo = document.getElementById('music-tempo-slider');
  const mTempoVal = document.getElementById('music-tempo-val');
  if (mTempo) {
    mTempo.addEventListener('input', () => {
      const v = Number(mTempo.value);
      const label = v === 0.5 ? '0.5x (Half-Time)' : (v === 1.0 ? '1.0x (Normal)' : (v === 1.5 ? '1.5x (Upbeat)' : '2.0x (Double-Time)'));
      if (mTempoVal) mTempoVal.textContent = label;
    });
    mTempo.addEventListener('change', async () => {
      try {
        await fetch('/api/scenes/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'music_sync', config: { tempoMultiplier: Number(mTempo.value) } })
        });
      } catch (err) {}
    });
  }

  // 7. Holiday Audio Station Play Buttons
  document.querySelectorAll('.btn-station-play').forEach(btn => {
    btn.addEventListener('click', async () => {
      const stationId = btn.dataset.stationId;
      const rooms = Array.from(sonosSelectedRooms);
      if (rooms.length === 0) {
        rooms.push('Living Room Sonos');
        sonosSelectedRooms.add('Living Room Sonos');
      }

      document.querySelectorAll('.station-card').forEach(card => {
        card.classList.toggle('active', card.dataset.station === stationId);
      });

      const origText = btn.textContent;
      btn.textContent = '⏳ Starting...';

      try {
        const res = await fetch('/api/sonos/play', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ stationId, rooms })
        });
        const data = await res.json();
        if (data.status) handleSonosState(data.status);
      } catch (err) {
        console.warn('[Sonos] Play error:', err);
      }
      btn.textContent = origText;
    });
  });

  // Allow clicking anywhere on a station card to trigger playback
  document.querySelectorAll('.station-card').forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('.btn-station-play')) return;
      const playBtn = card.querySelector('.btn-station-play');
      if (playBtn) playBtn.click();
    });
  });

  // 8. Music Transport Controls: Stop, Pause, Resume/Play, Next/Skip, Previous, Mute All
  document.querySelectorAll('.btn-sonos-stop').forEach(btn => {
    btn.addEventListener('click', async () => {
      try {
        const res = await fetch('/api/sonos/stop', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ restore: true })
        });
        const data = await res.json();
        if (data.status) handleSonosState(data.status);
      } catch (err) {}
    });
  });

  document.querySelectorAll('.btn-sonos-pause').forEach(btn => {
    btn.addEventListener('click', async () => {
      try {
        const res = await fetch('/api/sonos/pause', { method: 'POST' });
        const data = await res.json();
        if (data.status) handleSonosState(data.status);
      } catch (err) {}
    });
  });

  document.querySelectorAll('.btn-sonos-resume').forEach(btn => {
    btn.addEventListener('click', async () => {
      try {
        const res = await fetch('/api/sonos/resume', { method: 'POST' });
        const data = await res.json();
        if (data.status) handleSonosState(data.status);
      } catch (err) {}
    });
  });

  document.querySelectorAll('.btn-sonos-next').forEach(btn => {
    btn.addEventListener('click', async () => {
      const category = btn.dataset.category || null;
      try {
        const res = await fetch('/api/sonos/next', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ category })
        });
        const data = await res.json();
        if (data.status) handleSonosState(data.status);
      } catch (err) {}
    });
  });

  document.querySelectorAll('.btn-sonos-prev').forEach(btn => {
    btn.addEventListener('click', async () => {
      const category = btn.dataset.category || null;
      try {
        const res = await fetch('/api/sonos/previous', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ category })
        });
        const data = await res.json();
        if (data.status) handleSonosState(data.status);
      } catch (err) {}
    });
  });

  document.querySelectorAll('.btn-sonos-mute-all').forEach(btn => {
    btn.addEventListener('click', async () => {
      sonosAllMuted = !sonosAllMuted;
      document.querySelectorAll('.btn-sonos-mute-all').forEach(b => {
        b.textContent = sonosAllMuted ? '🔊 Unmute' : '🔇 Mute';
      });
      try {
        const res = await fetch('/api/sonos/mute-all', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ muted: sonosAllMuted })
        });
        const data = await res.json();
        if (data.status) handleSonosState(data.status);
      } catch (err) {}
    });
  });

  // Master Volume Slider in Settings
  const masterVolSlider = document.getElementById('sonos-master-vol');
  const masterVolLabel = document.getElementById('sonos-master-vol-label');
  if (masterVolSlider) {
    masterVolSlider.addEventListener('input', () => {
      if (masterVolLabel) masterVolLabel.textContent = `${masterVolSlider.value}%`;
    });
    masterVolSlider.addEventListener('change', async () => {
      const volume = Number(masterVolSlider.value);
      try {
        const res = await fetch('/api/sonos/volume', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ volume })
        });
        const data = await res.json();
        if (data.status) handleSonosState(data.status);
      } catch (err) {}
    });
  }

  // Discover Sonos Buttons (in Settings and inline in panels)
  const discoverBtns = [
    document.getElementById('btn-discover-sonos'),
    ...document.querySelectorAll('.btn-sonos-discover-inline')
  ].filter(Boolean);

  discoverBtns.forEach(btn => {
    btn.addEventListener('click', async () => {
      const orig = btn.textContent;
      btn.textContent = '⏳ Scanning...';
      try {
        const res = await fetch('/api/sonos/discover', { method: 'POST' });
        const data = await res.json();
        if (data.rooms) {
          updateSonosRoomsUi(data.rooms);
        }
      } catch (err) {}
      btn.textContent = orig;
    });
  });
}

// --- Target Smart Lights & Zones Controller (Inside & Outside) ---
async function initHalloweenLightsControl() {
  const container = document.getElementById('halloween-lights-section');
  if (!container) return;

  const outsideList = document.getElementById('outside-lights-list');
  const insideList = document.getElementById('inside-lights-list');
  const countBadge = document.getElementById('halloween-lights-count-badge');
  const outsideCountEl = document.getElementById('outside-lights-count');
  const insideCountEl = document.getElementById('inside-lights-count');
  const summaryTextEl = document.getElementById('halloween-active-targets-summary');
  const badgesEl = document.getElementById('halloween-selection-badges');
  const btnRefresh = document.getElementById('btn-refresh-smart-lights');

  let discoveredLights = [];
  let discoveredRooms = [];
  let discoveredPresets = {};

  async function loadLightsData() {
    if (countBadge) countBadge.textContent = 'Scanning lights...';
    try {
      const res = await safeFetchJson('/api/lights/all');
      if (res.ok && res.data && res.data.lights) {
        discoveredLights = res.data.lights;
        discoveredRooms = res.data.rooms || [];
        discoveredPresets = res.data.presets || {};
        renderSmartLightsUi();
      } else {
        const rRes = await safeFetchJson('/api/hue/rooms');
        if (rRes.ok && rRes.data && rRes.data.rooms) {
          discoveredRooms = rRes.data.rooms;
        }
      }
    } catch (e) {
      console.warn('[Lights] Failed to fetch lights:', e);
    }
  }

  function getSelectedIds() {
    return getCurrentlySelectedTargetIds();
  }

  function renderSmartLightsUi() {
    if (!outsideList || !insideList) return;

    const selectedTargetIds = getSelectedIds();
    const outsideLights = discoveredLights.filter(l => l.zone === 'outside');
    const insideLights = discoveredLights.filter(l => l.zone !== 'outside');

    if (outsideCountEl) outsideCountEl.textContent = outsideLights.length;
    if (insideCountEl) insideCountEl.textContent = insideLights.length;
    if (countBadge) {
      countBadge.textContent = `${discoveredLights.length} Lights Discovered (${outsideLights.length} Outside, ${insideLights.length} Inside)`;
    }

    const isLightSelected = (light) => {
      const rawStr = String(light.rawId);
      const idStr = String(light.id);
      if (selectedTargetIds.includes(rawStr) || selectedTargetIds.includes(idStr)) return true;
      if (selectedTargetIds.includes('all')) return true;
      if (selectedTargetIds.includes('outside') && light.zone === 'outside') return true;
      if (selectedTargetIds.includes('inside') && light.zone !== 'outside') return true;
      return false;
    };

    const renderCard = (light) => {
      const selected = isLightSelected(light);
      const nameL = (light.name || '').toLowerCase();
      const roomL = (light.room || '').toLowerCase();
      const icon = light.zone === 'outside'
        ? (nameL.includes('flower') ? '🌺' : (nameL.includes('spotlight') || nameL.includes('lily') || nameL.includes('flood') ? '🔦' : (nameL.includes('wall') ? '🧱' : (nameL.includes('pump') ? '🏊' : '💡'))))
        : (roomL.includes('office') ? '💼' : (roomL.includes('kitchen') ? '🍳' : (roomL.includes('play') ? '🧸' : (roomL.includes('bonus') ? '🎮' : (nameL.includes('clock') ? '🕰️' : (nameL.includes('bed') ? '🛏️' : (nameL.includes('tv') ? '📺' : (nameL.includes('lamp') ? '🛋️' : '💡'))))))));

      const sourceLabel = light.source === 'hue'
        ? 'Philips Hue'
        : (light.source === 'wiz'
          ? 'WiZ UDP'
          : (light.source === 'homebridge_smartthings'
            ? 'Homebridge'
            : 'Homebridge Tuya'));

      return `
        <div class="light-item-card ${selected ? 'selected' : ''}" data-light-id="${light.id}" data-raw-id="${light.rawId}" data-room-id="${light.roomId || ''}" data-zone="${light.zone}">
          <input type="checkbox" class="light-item-checkbox" value="${light.rawId}" ${selected ? 'checked' : ''}>
          <span class="light-item-icon">${icon}</span>
          <div class="light-item-info">
            <span class="light-item-name">${escapeHtml(light.name)}</span>
            <div class="light-item-meta">
              <span class="light-tag-badge ${light.zone}">${escapeHtml(light.zoneDetail || light.room)}</span>
              <span class="light-source-badge">${sourceLabel}</span>
              <span style="color: ${light.reachable !== false ? '#10b981' : '#94a3b8'};">● ${light.reachable !== false ? 'Online' : 'Offline'}</span>
            </div>
          </div>
        </div>
      `;
    };

    outsideList.innerHTML = outsideLights.map(renderCard).join('');
    insideList.innerHTML = insideLights.map(renderCard).join('');

    container.querySelectorAll('.light-item-card').forEach(card => {
      card.addEventListener('click', async (e) => {
        const checkbox = card.querySelector('.light-item-checkbox');
        if (e.target !== checkbox) {
          checkbox.checked = !checkbox.checked;
        }
        card.classList.toggle('selected', checkbox.checked);
        await updateActiveSelectionFromCheckboxes();
      });
    });

    updateSummaryDisplay();
  }

  async function updateActiveSelectionFromCheckboxes() {
    const checked = container.querySelectorAll('.light-item-checkbox:checked');
    const checkedIds = Array.from(checked).map(c => c.value);

    const targetEl = document.getElementById('hue-target-id');
    if (targetEl) targetEl.value = checkedIds.join(', ');

    const typeEl = document.getElementById('hue-target-type');
    if (typeEl) typeEl.value = 'bulb';

    await saveConfig({
      philipsHue: {
        ...state.config.philipsHue,
        targetType: 'bulb',
        targetId: checkedIds.join(', '),
        targetIds: checkedIds
      }
    });

    updateSummaryDisplay();
  }

  function updateSummaryDisplay() {
    const selected = getSelectedIds();
    const hasFlowerbeds = ['13', '14', '15', '16', 'st-37', 'st-38'].some(id => selected.includes(id));
    const hasSpotlights = ['17', '18', '19'].some(id => selected.includes(id));
    const hasFloods = ['ebe02d4359256699411lit', 'eb3c0ea9f97c9e8f917fvw', 'eb59aaa59a1df59f03jgb0', 'eb186ba4579b19aa13j5ft', '42015605483fda47e4a5', '80516024483fda0ee7a1'].some(id => selected.includes(id));
    const hasLivingRoom = ['1', '2', '3', '4', '6', '7', '8', 'cc40854204ec', 'st-45'].some(id => selected.includes(id));
    const hasOffice = ['st-67', 'st-72', 'st-76'].some(id => selected.includes(id));
    const hasBonus = ['st-80', 'st-22', 'st-26', 'st-59', 'st-32'].some(id => selected.includes(id));
    const hasKitchen = ['5', 'st-34'].some(id => selected.includes(id));
    const hasPlay = selected.includes('12');
    const hasLindsayOffice = ['cc408552c6ea', '11'].some(id => selected.includes(id));

    const badges = [];
    if (hasFlowerbeds) badges.push('<span class="badge-zone-pill outside-badge">🌺 Pool Flowerbeds</span>');
    if (hasSpotlights) badges.push('<span class="badge-zone-pill outside-badge">🏡 Front Spotlights</span>');
    if (hasFloods) badges.push('<span class="badge-zone-pill outside-badge">🔦 Yard Floods</span>');
    if (hasLivingRoom) badges.push('<span class="badge-zone-pill inside-badge">🛋️ Living Room</span>');
    if (hasOffice) badges.push('<span class="badge-zone-pill inside-badge">💼 Ben’s Office</span>');
    if (hasBonus) badges.push('<span class="badge-zone-pill inside-badge">🎮 Bonus Room</span>');
    if (hasKitchen) badges.push('<span class="badge-zone-pill inside-badge">🍳 Kitchen</span>');
    if (hasPlay) badges.push('<span class="badge-zone-pill inside-badge">🧸 Playroom</span>');
    if (hasLindsayOffice) badges.push('<span class="badge-zone-pill inside-badge">💻 Lindsay’s Office</span>');

    if (badgesEl) {
      badgesEl.innerHTML = badges.length > 0 ? badges.join('') : '<span style="color: #94a3b8; font-size: 0.72rem;">No lights selected</span>';
    }

    if (summaryTextEl) {
      summaryTextEl.textContent = `${selected.length} Smart Lights Active`;
    }
  }

  window.updateHalloweenSummaryDisplay = updateSummaryDisplay;

  function showExternalDeselectNotification(lightName) {
    let toast = document.getElementById('scene-external-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'scene-external-toast';
      toast.style.cssText = 'position: fixed; bottom: 24px; right: 24px; z-index: 9999; background: rgba(15, 23, 42, 0.94); border: 1px solid rgba(245, 158, 11, 0.6); border-radius: 10px; padding: 10px 16px; font-size: 0.84rem; color: #fef3c7; display: flex; align-items: center; gap: 8px; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.5); backdrop-filter: blur(8px); transition: opacity 0.3s ease, transform 0.3s ease; opacity: 0; transform: translateY(12px); pointer-events: none;';
      document.body.appendChild(toast);
    }
    toast.innerHTML = `<span style="font-size: 1.1rem;">💡</span> <span><strong>${escapeHtml(lightName)}</strong> turned off in Home app — deselected from scene</span>`;
    toast.style.opacity = '1';
    toast.style.transform = 'translateY(0)';
    if (toast._hideTimeout) clearTimeout(toast._hideTimeout);
    toast._hideTimeout = setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(12px)';
    }, 4000);
  }

  // Zone Preset Pills Click
  container.querySelectorAll('[data-zone-preset]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const preset = btn.dataset.zonePreset;
      container.querySelectorAll('[data-zone-preset]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      let targetsToSet = [];
      if (preset === 'all') {
        targetsToSet = discoveredLights.map(l => String(l.rawId));
      } else if (preset === 'outside') {
        targetsToSet = discoveredLights.filter(l => l.zone === 'outside').map(l => String(l.rawId));
      } else if (preset === 'inside') {
        targetsToSet = discoveredLights.filter(l => l.zone !== 'outside').map(l => String(l.rawId));
      } else if (preset === 'pool_flowerbeds') {
        targetsToSet = ['13', '14', '15', '16', 'st-37', 'st-38'];
      } else if (preset === 'front_house') {
        targetsToSet = ['17', '18', '19'];
      } else if (preset === 'bens_office') {
        targetsToSet = ['st-67', 'st-72', 'st-76'];
      } else if (preset === 'bonus_room') {
        targetsToSet = ['st-80', 'st-22', 'st-26', 'st-59', 'st-32'];
      } else if (preset === 'kitchen') {
        targetsToSet = ['5', 'st-34'];
      } else if (preset === 'playroom') {
        targetsToSet = ['12'];
      } else if (preset === 'lindsays_office') {
        targetsToSet = ['cc408552c6ea', '11'];
      }

      const targetEl = document.getElementById('hue-target-id');
      if (targetEl) targetEl.value = targetsToSet.join(', ');

      const typeEl = document.getElementById('hue-target-type');
      if (typeEl) typeEl.value = 'bulb';

      await saveConfig({
        philipsHue: {
          ...state.config.philipsHue,
          targetType: 'bulb',
          targetId: targetsToSet.join(', '),
          targetIds: targetsToSet
        }
      });

      renderSmartLightsUi();
    });
  });

  const btnToggleOutside = document.getElementById('btn-toggle-outside-all');
  if (btnToggleOutside) {
    btnToggleOutside.addEventListener('click', async () => {
      const outsideCheckboxes = outsideList.querySelectorAll('.light-item-checkbox');
      const allChecked = Array.from(outsideCheckboxes).every(cb => cb.checked);
      outsideCheckboxes.forEach(cb => {
        cb.checked = !allChecked;
        cb.closest('.light-item-card')?.classList.toggle('selected', cb.checked);
      });
      await updateActiveSelectionFromCheckboxes();
    });
  }

  const btnToggleInside = document.getElementById('btn-toggle-inside-all');
  if (btnToggleInside) {
    btnToggleInside.addEventListener('click', async () => {
      const insideCheckboxes = insideList.querySelectorAll('.light-item-checkbox');
      const allChecked = Array.from(insideCheckboxes).every(cb => cb.checked);
      insideCheckboxes.forEach(cb => {
        cb.checked = !allChecked;
        cb.closest('.light-item-card')?.classList.toggle('selected', cb.checked);
      });
      await updateActiveSelectionFromCheckboxes();
    });
  }

  if (btnRefresh) {
    btnRefresh.addEventListener('click', async () => {
      btnRefresh.innerHTML = '<span>⏳ Scanning...</span>';
      await loadLightsData();
      btnRefresh.innerHTML = '<span>✅ Scanned!</span>';
      setTimeout(() => { btnRefresh.innerHTML = '<span>🔄 Scan Lights</span>'; }, 2000);
    });
  }

  // Initial load
  await loadLightsData();
}


