// espnService.js - Live Score Tracker, ESPN/Yahoo Sports Aggregator & Simulation Engine

import { TEAMS } from './config.js';

export class EspnService {
  constructor(lightService) {
    this.lightService = lightService;
    this.onMatchesUpdate = null;
    this.pollingInterval = null;
    this.fastPollingInterval = null;
    this.streamSyncTickInterval = null;
    this.isFastPollingActive = false;

    // Raw real-time ESPN state, time-series history buffer, and delayed celebrations
    this.rawMatches = {};
    this.matchHistory = {};
    this.pendingCelebrations = [];

    // Current match state per team (effective / stream-synced state)
    this.matches = {};
    for (const [key, team] of Object.entries(TEAMS)) {
      const initialMatch = {
        teamId: key,
        teamName: team.name,
        teamShort: team.short,
        sport: team.sport,
        league: team.league,
        ...JSON.parse(JSON.stringify(team.defaultMatch)),
        status: 'SCHEDULED',
        gameState: 'pre',
        statusDetail: 'Loading real schedule...',
        gameDate: null,
        venue: 'TBD',
        broadcast: 'TBD',
        odds: {
          provider: 'DraftKings',
          details: 'TBD',
          spread: null,
          overUnder: null,
          moneyLineHome: null,
          moneyLineAway: null,
          formatted: 'Odds TBD'
        },
        pregameWinProbability: 50.0,
        winProbability: 50.0,
        isLive: false,
        eventId: null,
        hasFetchedRealData: false,
        streamDelaySeconds: this.getStreamDelaySeconds(),
        liveClock: team.defaultMatch?.clock || '',
        source: 'Initializing',
        lastUpdated: new Date().toISOString()
      };
      this.matches[key] = initialMatch;
      this.rawMatches[key] = JSON.parse(JSON.stringify(initialMatch));
      this.matchHistory[key] = [];
    }

    // Start background live polling
    this.startPolling();
  }

  // Parse game clock string (e.g. "4:31", "04:31", "45.2", "431") into total seconds remaining
  parseClockToSeconds(clockStr) {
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
        const mins = Math.floor(num / 100);
        const secs = num % 100;
        return mins * 60 + secs;
      }
      return num;
    }

    return null;
  }

  formatSecondsToClock(sec, maxSeconds = 1200) {
    if (sec === null || sec === undefined || isNaN(sec)) return '0:00';
    const clamped = Math.max(0, Math.min(maxSeconds, Math.round(sec)));
    const mins = Math.floor(clamped / 60);
    const rem = clamped % 60;
    return `${mins}:${String(rem).padStart(2, '0')}`;
  }

  getMaxPeriodSeconds(teamId, match = null) {
    const team = TEAMS[teamId];
    const sportStr = `${team?.sport || ''} ${team?.league || ''} ${match?.sport || ''} ${match?.league || ''} ${teamId}`.toLowerCase();
    if (sportStr.includes('hockey') || sportStr.includes('nhl') || teamId === 'canes') return 20 * 60;
    if (sportStr.includes('basketball') || sportStr.includes('nba')) return 12 * 60;
    return 15 * 60;
  }

  getStreamDelaySeconds() {
    const raw = this.lightService?.config?.general?.streamDelaySeconds;
    if (typeof raw === 'number' && !isNaN(raw)) {
      return Math.max(0, Math.min(600, Math.round(raw)));
    }
    return 0;
  }

  setStreamDelaySeconds(delaySec) {
    const clamped = Math.max(0, Math.min(600, Math.round(Number(delaySec) || 0)));
    if (this.lightService?.config?.general) {
      this.lightService.config.general.streamDelaySeconds = clamped;
    }
    this.reschedulePendingCelebrations(clamped);
    for (const teamId of Object.keys(this.matches)) {
      this.matches[teamId] = this.getEffectiveMatch(teamId);
    }
    if (this.onMatchesUpdate) {
      this.onMatchesUpdate(this.matches);
    }
    return clamped;
  }

  // Sync stream delay by entering the game clock currently shown on user's TV/stream (e.g. "4:31" while ESPN shows "3:35")
  syncByTvClock(teamId, tvClockStr) {
    const activeId = teamId || this.lightService?.currentTeamId || 'canes';
    const tvSec = this.parseClockToSeconds(tvClockStr);
    if (tvSec === null) {
      return {
        success: false,
        error: 'Invalid clock format. Enter time remaining as MM:SS (e.g. 4:31).'
      };
    }

    const rawMatch = this.rawMatches[activeId] || this.matches[activeId];
    const maxPeriodSec = this.getMaxPeriodSeconds(activeId, rawMatch);
    let liveSec = this.parseClockToSeconds(rawMatch?.clock);

    if (liveSec === null) {
      const detailLower = String(rawMatch?.statusDetail || rawMatch?.clock || '').toLowerCase();
      if (detailLower.includes('end') || detailLower.includes('int') || detailLower.includes('halftime') || detailLower.includes('final')) {
        liveSec = 0;
      }
    }

    let delaySec = 0;
    if (liveSec !== null) {
      if (tvSec >= liveSec) {
        delaySec = tvSec - liveSec;
      } else {
        const elapsedInNewPeriod = Math.max(0, maxPeriodSec - liveSec);
        if (tvSec <= 180 && elapsedInNewPeriod <= 180) {
          delaySec = tvSec + elapsedInNewPeriod;
        } else {
          delaySec = 0;
        }
      }
    }

    delaySec = Math.max(0, Math.min(600, Math.round(delaySec)));

    if (rawMatch) {
      const now = Date.now();
      this.matchHistory[activeId] = [{
        timestamp: now,
        clockSeconds: liveSec,
        period: rawMatch.period,
        scoreTeam: rawMatch.scoreTeam,
        scoreOpponent: rawMatch.scoreOpponent,
        match: JSON.parse(JSON.stringify(rawMatch))
      }];
    }

    const appliedDelay = this.setStreamDelaySeconds(delaySec);
    const effectiveMatch = this.getMatch(activeId);

    this.lightService?.addLog('Stream Sync', 'STREAM_CLOCK_SYNCED', {
      team: rawMatch?.teamName || activeId,
      tvClock: this.formatSecondsToClock(tvSec, maxPeriodSec),
      liveEspnClock: rawMatch?.clock || 'N/A',
      calculatedDelaySeconds: appliedDelay
    });

    return {
      success: true,
      teamId: activeId,
      tvClock: this.formatSecondsToClock(tvSec, maxPeriodSec),
      liveClock: rawMatch?.clock || '',
      streamDelaySeconds: appliedDelay,
      match: effectiveMatch
    };
  }

  recordMatchSnapshot(teamId, rawMatch) {
    if (!rawMatch) return;
    if (!this.matchHistory[teamId]) {
      this.matchHistory[teamId] = [];
    }
    const now = Date.now();
    const clockSeconds = this.parseClockToSeconds(rawMatch.clock);
    const history = this.matchHistory[teamId];

    history.push({
      timestamp: now,
      clockSeconds,
      period: rawMatch.period,
      scoreTeam: rawMatch.scoreTeam,
      scoreOpponent: rawMatch.scoreOpponent,
      match: JSON.parse(JSON.stringify(rawMatch))
    });

    // Keep last 15 minutes of snapshots
    const cutoff = now - 15 * 60 * 1000;
    while (history.length > 1 && history[0].timestamp < cutoff) {
      history.shift();
    }
  }

  getEffectiveMatch(teamId) {
    const rawMatch = this.rawMatches[teamId] || this.matches[teamId];
    if (!rawMatch) return null;

    const delaySec = this.getStreamDelaySeconds();
    const isLive = rawMatch.isLive || rawMatch.gameState === 'in' || rawMatch.status === 'LIVE';
    if (delaySec <= 0 || !isLive) {
      return {
        ...rawMatch,
        streamDelaySeconds: delaySec,
        liveClock: rawMatch.clock
      };
    }

    const now = Date.now();
    const targetTime = now - delaySec * 1000;
    const history = this.matchHistory[teamId] || [];
    const maxPeriodSec = this.getMaxPeriodSeconds(teamId, rawMatch);

    if (history.length === 0) {
      const rawSec = this.parseClockToSeconds(rawMatch.clock);
      const shiftedClock = rawSec !== null
        ? this.formatSecondsToClock(rawSec + delaySec, maxPeriodSec)
        : rawMatch.clock;
      const statusDetail = (rawMatch.statusDetail && rawMatch.clock && rawMatch.statusDetail.includes(rawMatch.clock))
        ? rawMatch.statusDetail.replace(rawMatch.clock, shiftedClock)
        : rawMatch.statusDetail;
      return {
        ...rawMatch,
        clock: shiftedClock,
        statusDetail,
        streamDelaySeconds: delaySec,
        liveClock: rawMatch.clock
      };
    }

    // Case 1: targetTime is earlier than our oldest recorded snapshot (initial countdown after user sets delay)
    if (targetTime <= history[0].timestamp) {
      const oldest = history[0];
      const baseMatch = oldest.match;
      const unbufferedSec = Math.max(0, (oldest.timestamp - targetTime) / 1000);
      const baseSec = oldest.clockSeconds !== null ? oldest.clockSeconds : this.parseClockToSeconds(baseMatch.clock);
      const shiftedClock = baseSec !== null
        ? this.formatSecondsToClock(baseSec + unbufferedSec, maxPeriodSec)
        : baseMatch.clock;
      const statusDetail = (baseMatch.statusDetail && baseMatch.clock && baseMatch.statusDetail.includes(baseMatch.clock))
        ? baseMatch.statusDetail.replace(baseMatch.clock, shiftedClock)
        : baseMatch.statusDetail;
      return {
        ...baseMatch,
        clock: shiftedClock,
        statusDetail,
        streamDelaySeconds: delaySec,
        liveClock: rawMatch.clock
      };
    }

    // Case 2: targetTime falls within our recorded snapshot history
    let snapA = history[0];
    let snapB = history[history.length - 1];
    for (let i = 0; i < history.length; i++) {
      if (history[i].timestamp <= targetTime) {
        snapA = history[i];
      }
      if (history[i].timestamp >= targetTime) {
        snapB = history[i];
        break;
      }
    }

    const baseMatch = snapA.match;
    let displayedClock = baseMatch.clock;

    if (
      snapB &&
      snapB !== snapA &&
      snapA.period === snapB.period &&
      snapA.clockSeconds !== null &&
      snapB.clockSeconds !== null &&
      snapA.clockSeconds >= snapB.clockSeconds
    ) {
      const spanMs = snapB.timestamp - snapA.timestamp;
      const frac = spanMs > 0 ? Math.min(1, Math.max(0, (targetTime - snapA.timestamp) / spanMs)) : 0;
      const interpSec = Math.round(snapA.clockSeconds - frac * (snapA.clockSeconds - snapB.clockSeconds));
      displayedClock = this.formatSecondsToClock(interpSec, maxPeriodSec);
    }

    const statusDetail = (baseMatch.statusDetail && baseMatch.clock && baseMatch.statusDetail.includes(baseMatch.clock))
      ? baseMatch.statusDetail.replace(baseMatch.clock, displayedClock)
      : baseMatch.statusDetail;

    return {
      ...baseMatch,
      clock: displayedClock,
      statusDetail,
      streamDelaySeconds: delaySec,
      liveClock: rawMatch.clock
    };
  }

  queueOrTriggerCelebration(teamId, scoreEvent, sourceLabel = 'Live ESPN') {
    if (this.lightService && !this.lightService.isAppRunning()) {
      return;
    }
    if (this.lightService?.currentTeamId && this.lightService.currentTeamId !== teamId) {
      return;
    }
    const team = TEAMS[teamId];
    const delaySec = this.getStreamDelaySeconds();

    if (delaySec <= 0) {
      this.lightService.addLog(sourceLabel, 'LIVE_SCORE_DETECTED', {
        team: team?.name || teamId,
        delta: scoreEvent.delta,
        newScore: `${scoreEvent.scoreTeam} - ${scoreEvent.scoreOpponent}`,
        headline: scoreEvent.summary
      });
      this.lightService.triggerCelebration(teamId, scoreEvent);
      return;
    }

    const now = Date.now();
    const item = {
      id: `${teamId}_${now}_${Math.random().toString(36).slice(2, 6)}`,
      teamId,
      scoreEvent,
      sourceLabel,
      detectedAt: now,
      timer: null,
      fireFn: null
    };

    const fireFn = () => {
      this.pendingCelebrations = this.pendingCelebrations.filter(p => p.id !== item.id);
      this.matches[teamId] = this.getEffectiveMatch(teamId);
      if (this.onMatchesUpdate) {
        this.onMatchesUpdate(this.matches);
      }
      this.lightService.addLog(sourceLabel, 'LIVE_SCORE_DETECTED', {
        team: team?.name || teamId,
        delta: scoreEvent.delta,
        newScore: `${scoreEvent.scoreTeam} - ${scoreEvent.scoreOpponent}`,
        headline: scoreEvent.summary,
        streamSyncDelaySeconds: this.getStreamDelaySeconds()
      });
      this.lightService.triggerCelebration(teamId, scoreEvent);
    };

    item.fireFn = fireFn;
    item.timer = setTimeout(fireFn, delaySec * 1000);
    this.pendingCelebrations.push(item);
  }

  reschedulePendingCelebrations(newDelaySec) {
    const now = Date.now();
    const remaining = [];
    for (const item of this.pendingCelebrations) {
      if (item.timer) clearTimeout(item.timer);
      const fireAt = item.detectedAt + newDelaySec * 1000;
      const waitMs = fireAt - now;
      if (waitMs <= 0) {
        try { item.fireFn(); } catch (e) {}
      } else {
        item.timer = setTimeout(item.fireFn, waitMs);
        remaining.push(item);
      }
    }
    this.pendingCelebrations = remaining;
  }

  cancelInvalidatedCelebrations(teamId, revertedScoreTeam) {
    const remaining = [];
    for (const item of this.pendingCelebrations) {
      if (item.teamId === teamId && item.scoreEvent?.scoreTeam > revertedScoreTeam) {
        if (item.timer) clearTimeout(item.timer);
      } else {
        remaining.push(item);
      }
    }
    this.pendingCelebrations = remaining;
  }

  processLiveMatchUpdate(teamId, newMatch, sourceLabel = 'Live ESPN') {
    const team = TEAMS[teamId];
    const prevRaw = this.rawMatches[teamId] || this.matches[teamId];

    if (prevRaw && prevRaw.hasFetchedRealData && newMatch.isLive) {
      if (typeof prevRaw.scoreTeam === 'number' && newMatch.scoreTeam > prevRaw.scoreTeam) {
        const delta = newMatch.scoreTeam - prevRaw.scoreTeam;
        const sportStr = `${team?.sport || ''} ${team?.league || ''} ${newMatch?.sport || ''} ${newMatch?.league || ''} ${teamId}`.toLowerCase();
        const isHockey = sportStr.includes('hockey') || sportStr.includes('nhl') || teamId === 'canes';
        const isFootball = sportStr.includes('football') || sportStr.includes('ncaaf') || sportStr.includes('nfl');

        let scoreType = 'SCORE';
        if (isHockey) {
          scoreType = 'GOAL';
        } else if (isFootball) {
          scoreType = delta >= 6 ? 'TOUCHDOWN' : (delta === 3 ? 'FIELD GOAL' : (delta === 2 ? 'SAFETY' : (delta === 1 ? 'EXTRA POINT' : 'TOUCHDOWN')));
        } else {
          scoreType = delta >= 6 ? 'TOUCHDOWN' : (delta === 3 ? 'FIELD GOAL' : 'GOAL');
        }

        const scoreEvent = {
          type: scoreType,
          player: newMatch.lastEvent?.includes('by') ? newMatch.lastEvent.split('by')[1].trim() : 'Live Play',
          scoreTeam: newMatch.scoreTeam,
          scoreOpponent: newMatch.scoreOpponent,
          summary: newMatch.lastEvent,
          delta
        };

        const isChosenTeam = !this.lightService?.currentTeamId || this.lightService.currentTeamId === teamId;
        const isAppRunning = !this.lightService || this.lightService.isAppRunning();

        if (isAppRunning && isChosenTeam) {
          this.queueOrTriggerCelebration(teamId, scoreEvent, sourceLabel);
        } else {
          this.lightService?.addLog(sourceLabel, 'LIVE_SCORE_DETECTED_MUTED', {
            team: team?.name || teamId,
            delta: scoreEvent.delta,
            newScore: `${scoreEvent.scoreTeam} - ${scoreEvent.scoreOpponent}`,
            headline: scoreEvent.summary,
            reason: !isAppRunning
              ? 'App is not running (web app closed or no team chosen)'
              : `Team is not the active chosen team (${this.lightService?.currentTeamId})`
          });
        }
      } else if (typeof prevRaw.scoreTeam === 'number' && newMatch.scoreTeam < prevRaw.scoreTeam) {
        this.cancelInvalidatedCelebrations(teamId, newMatch.scoreTeam);
      }
    }

    this.rawMatches[teamId] = newMatch;
    this.recordMatchSnapshot(teamId, newMatch);
    const effective = this.getEffectiveMatch(teamId);
    this.matches[teamId] = effective;
    return effective;
  }

  tickStreamSync() {
    const delaySec = this.getStreamDelaySeconds();
    if (delaySec <= 0) return;

    let changed = false;
    for (const teamId of Object.keys(this.rawMatches)) {
      const raw = this.rawMatches[teamId];
      if (!raw || (!raw.isLive && raw.gameState !== 'in')) continue;
      const prevEff = this.matches[teamId];
      const nextEff = this.getEffectiveMatch(teamId);
      if (
        !prevEff ||
        prevEff.clock !== nextEff.clock ||
        prevEff.period !== nextEff.period ||
        prevEff.scoreTeam !== nextEff.scoreTeam ||
        prevEff.scoreOpponent !== nextEff.scoreOpponent ||
        prevEff.lastEvent !== nextEff.lastEvent
      ) {
        this.matches[teamId] = nextEff;
        changed = true;
      }
    }

    if (changed && this.onMatchesUpdate) {
      this.onMatchesUpdate(this.matches);
    }
  }

  getMatch(teamId) {
    if (this.rawMatches[teamId]) {
      this.matches[teamId] = this.getEffectiveMatch(teamId);
    }
    return this.matches[teamId] || null;
  }

  getAllMatches() {
    for (const teamId of Object.keys(this.rawMatches)) {
      this.matches[teamId] = this.getEffectiveMatch(teamId);
    }
    return this.matches;
  }

  // Apply active stream sync state to ticker games so the top ticker never spoils a delayed stream
  applyStreamSyncToTickerGames(games) {
    if (!Array.isArray(games)) return [];
    const delaySec = this.getStreamDelaySeconds();
    if (delaySec <= 0) return games;

    const syncedByEventId = {};
    for (const [teamId, match] of Object.entries(this.matches)) {
      if (match && match.eventId && (match.isLive || match.gameState === 'in')) {
        syncedByEventId[String(match.eventId)] = { teamId, match: this.getEffectiveMatch(teamId) };
      }
    }

    return games.map(g => {
      const entry = syncedByEventId[String(g.id)];
      if (!entry) return g;
      const m = entry.match;
      const isHome = m.homeAway === 'home';
      return {
        ...g,
        clock: m.clock || g.clock,
        statusDetail: m.statusDetail || g.statusDetail,
        homeTeam: {
          ...g.homeTeam,
          score: isHome ? m.scoreTeam : m.scoreOpponent
        },
        awayTeam: {
          ...g.awayTeam,
          score: isHome ? m.scoreOpponent : m.scoreTeam
        }
      };
    });
  }

  // Fetch active and upcoming games across sports for the ESPN live score ticker
  async getTickerGames(forceRefresh = false) {
    const now = Date.now();
    if (!forceRefresh && this.tickerCache && (now - (this.tickerCacheTime || 0) < 15000)) {
      return this.applyStreamSyncToTickerGames(this.tickerCache);
    }

    const sportFeeds = [
      { key: 'ncaaf', name: 'NCAAF', sport: 'College Football', path: 'football/college-football', params: '?groups=80&limit=100' },
      { key: 'nfl', name: 'NFL', sport: 'Football', path: 'football/nfl', params: '' },
      { key: 'nhl', name: 'NHL', sport: 'Hockey', path: 'hockey/nhl', params: '' },
      { key: 'mlb', name: 'MLB', sport: 'Baseball', path: 'baseball/mlb', params: '' }
    ];

    try {
      const settled = await Promise.allSettled(sportFeeds.map(async feed => {
        const sep = feed.params.includes('?') ? '&' : '?';
        const url = `https://site.api.espn.com/apis/site/v2/sports/${feed.path}/scoreboard${feed.params}${sep}_t=${now}`;
        const res = await fetch(url, { signal: AbortSignal.timeout(3500) });
        if (!res.ok) return [];
        const data = await res.json();
        return (data.events || []).map(ev => {
          const comp = ev.competitions?.[0] || {};
          const home = comp.competitors?.find(c => c.homeAway === 'home') || comp.competitors?.[0];
          const away = comp.competitors?.find(c => c.homeAway === 'away') || comp.competitors?.[1];
          const state = comp.status?.type?.state || 'pre';
          const isLive = state === 'in';
          const isFinal = state === 'post';

          const formatColor = (raw, fallback) => {
            if (!raw) return fallback;
            const clean = String(raw).trim().replace(/^#/, '');
            return `#${clean.toUpperCase()}`;
          };

          const homeColor = formatColor(home?.team?.color, '#CC0000');
          const homeAltColor = formatColor(home?.team?.alternateColor, '#FFFFFF');
          const awayColor = formatColor(away?.team?.color, '#CEB888');
          const awayAltColor = formatColor(away?.team?.alternateColor, '#2C2A29');

          const detail = comp.status?.type?.detail || comp.status?.type?.description || (isLive ? 'LIVE' : (isFinal ? 'FINAL' : 'UPCOMING'));

          return {
            id: String(ev.id),
            name: ev.name || `${away?.team?.displayName || 'Away'} at ${home?.team?.displayName || 'Home'}`,
            shortName: ev.shortName || `${away?.team?.abbreviation || 'AWY'} @ ${home?.team?.abbreviation || 'HOM'}`,
            date: ev.date || null,
            sportPath: feed.path,
            sport: feed.sport,
            league: feed.name,
            status: isLive ? 'LIVE' : (isFinal ? 'FINAL' : 'UPCOMING'),
            gameState: state,
            statusDetail: detail,
            clock: comp.status?.displayClock || '',
            period: comp.status?.period ? (feed.key === 'nhl' ? `P${comp.status.period}` : `Q${comp.status.period}`) : '',
            venue: comp.venue?.fullName || '',
            broadcast: comp.broadcasts?.[0]?.media?.shortName || comp.broadcasts?.[0]?.names?.[0] || '',
            homeTeam: {
              id: String(home?.team?.id || ''),
              name: home?.team?.displayName || 'Home',
              short: home?.team?.shortDisplayName || home?.team?.name || 'Home',
              abbreviation: home?.team?.abbreviation || 'HOM',
              score: home?.score !== undefined ? (parseInt(home.score, 10) || 0) : 0,
              color: homeColor,
              alternateColor: homeAltColor,
              logo: home?.team?.logo || ''
            },
            awayTeam: {
              id: String(away?.team?.id || ''),
              name: away?.team?.displayName || 'Away',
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

      const allGames = settled.flatMap(s => s.status === 'fulfilled' ? s.value : []);

      // Sort priority: LIVE games first, then UPCOMING today, then FINAL
      allGames.sort((a, b) => {
        const priority = { LIVE: 0, UPCOMING: 1, FINAL: 2 };
        const pA = priority[a.status] ?? 3;
        const pB = priority[b.status] ?? 3;
        if (pA !== pB) return pA - pB;
        if (a.date && b.date) return new Date(a.date) - new Date(b.date);
        return 0;
      });

      this.tickerCache = allGames;
      this.tickerCacheTime = now;
      return this.applyStreamSyncToTickerGames(allGames);
    } catch (err) {
      return this.applyStreamSyncToTickerGames(this.tickerCache || []);
    }
  }

  startPolling(intervalMs = 30000, fastIntervalMs = 3500) {
    this.stopPolling();
    this.normalIntervalMs = intervalMs;
    this.fastIntervalMs = fastIntervalMs;

    // Initial fetch immediately
    this.refreshAllGames().catch(() => {});

    // Standard background poller across all configured teams (default 30s)
    this.pollingInterval = setInterval(() => {
      this.refreshAllGames().catch(() => {});
    }, this.normalIntervalMs);

    // Adaptive High-Frequency Live Poller (every 3.5s) for live in-progress games
    this.fastPollingInterval = setInterval(() => {
      this.fastPollLiveGames().catch(() => {});
    }, this.fastIntervalMs);

    // 1-second Stream Sync ticker to advance delayed clocks & score states smoothly
    this.streamSyncTickInterval = setInterval(() => {
      this.tickStreamSync();
    }, 1000);
  }

  stopPolling() {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }
    if (this.fastPollingInterval) {
      clearInterval(this.fastPollingInterval);
      this.fastPollingInterval = null;
    }
    if (this.streamSyncTickInterval) {
      clearInterval(this.streamSyncTickInterval);
      this.streamSyncTickInterval = null;
    }
    this.cancelAllPendingCelebrations();
  }

  cancelAllPendingCelebrations() {
    for (const item of this.pendingCelebrations) {
      if (item.timer) clearTimeout(item.timer);
    }
    this.pendingCelebrations = [];
  }

  // Adaptive High-Frequency poller: when any game is LIVE, poll every 3.5s
  async fastPollLiveGames() {
    if (this.isFastPollingActive) return;

    // Only fast-poll live games if the app is currently running with an open web app and chosen team
    if (this.lightService && !this.lightService.isAppRunning()) {
      return;
    }

    const activeTeamId = this.lightService?.currentTeamId;
    if (!activeTeamId) return;

    const targetTeamIds = new Set();
    const activeMatch = this.rawMatches[activeTeamId] || this.matches[activeTeamId];
    if (activeMatch?.isLive || activeMatch?.gameState === 'in') {
      targetTeamIds.add(activeTeamId);
    }

    if (targetTeamIds.size === 0) {
      return; // No live games currently in progress for chosen team
    }

    this.isFastPollingActive = true;
    try {
      const promises = Array.from(targetTeamIds).map(tId => this.fetchLiveGameFast(tId));
      await Promise.allSettled(promises);
      if (this.onMatchesUpdate) {
        this.onMatchesUpdate(this.matches);
      }
    } finally {
      this.isFastPollingActive = false;
    }
  }

  // Fast single-game poller (~120ms round-trip, direct summary, bypasses CDN)
  async fetchLiveGameFast(teamId) {
    const team = TEAMS[teamId];
    if (!team) return null;
    const prevMatch = this.rawMatches[teamId] || this.matches[teamId];
    if (!prevMatch) return null;

    const eventId = prevMatch.eventId;
    if (!eventId || !team.sportPath) {
      return this.fetchTeamGame(teamId);
    }

    try {
      const now = Date.now();
      const sumUrl = `https://site.api.espn.com/apis/site/v2/sports/${team.sportPath}/summary?event=${eventId}&_t=${now}`;
      const sumRes = await fetch(sumUrl, { signal: AbortSignal.timeout(3000) });
      if (!sumRes.ok) {
        return this.getMatch(teamId);
      }
      const summaryData = await sumRes.json();
      const comp = summaryData?.header?.competitions?.[0];
      if (!comp) return this.getMatch(teamId);

      const state = comp.status?.type?.state || 'in';
      const isLive = state === 'in';
      const isFinal = state === 'post';

      const teamComp = comp.competitors?.find(c =>
        String(c.team?.id) === String(team.espnId) ||
        (c.team?.displayName && c.team.displayName.toLowerCase().includes(team.short.toLowerCase()))
      ) || comp.competitors?.[0];
      const oppComp = comp.competitors?.find(c => c !== teamComp) || comp.competitors?.[1];

      let rawScoreTeam = teamComp?.score !== undefined ? parseInt(teamComp.score, 10) : prevMatch.scoreTeam;
      let rawScoreOpp = oppComp?.score !== undefined ? parseInt(oppComp.score, 10) : prevMatch.scoreOpponent;

      let detail = comp.status?.type?.detail || comp.status?.type?.description || prevMatch.statusDetail;
      let clock = comp.status?.displayClock || prevMatch.clock;
      let period = prevMatch.period;
      if (isLive) {
        period = comp.status?.period ? (team.sport.includes('Football') ? `Q${comp.status.period}` : `Period ${comp.status.period}`) : 'Live';
      } else if (isFinal) {
        period = 'Final';
        clock = 'Final';
      }

      let lastEventText = prevMatch.lastEvent;
      const scoringPlays = summaryData?.scoringPlays;
      if (Array.isArray(scoringPlays) && scoringPlays.length > 0) {
        const lastPlay = scoringPlays[scoringPlays.length - 1];
        if (lastPlay?.text) {
          lastEventText = lastPlay.text;
        }
      } else if (summaryData?.drives?.current?.plays?.length) {
        const latestDrivePlay = summaryData.drives.current.plays.slice(-1)[0]?.text;
        if (latestDrivePlay) lastEventText = latestDrivePlay;
      }

      let winProbability = prevMatch.winProbability;
      const predictor = summaryData.predictor;
      const winProbArray = summaryData.winprobability;
      if (winProbArray && winProbArray.length > 0) {
        const latest = winProbArray[winProbArray.length - 1];
        if (teamComp?.homeAway === 'home' && latest.homeWinPercentage !== undefined) {
          winProbability = parseFloat((latest.homeWinPercentage * 100).toFixed(1));
        } else if (teamComp?.homeAway === 'away' && latest.homeWinPercentage !== undefined) {
          winProbability = parseFloat(((1 - latest.homeWinPercentage) * 100).toFixed(1));
        }
      } else if (predictor?.homeTeam?.gameProjection !== undefined) {
        const proj = predictor.homeTeam.gameProjection;
        winProbability = teamComp?.homeAway === 'home' ? parseFloat(proj.toFixed(1)) : parseFloat((100 - proj).toFixed(1));
      } else {
        winProbability = this.calculateLiveWinProbability({
          scoreTeam: rawScoreTeam,
          scoreOpponent: rawScoreOpp,
          sport: team.sport,
          period,
          pregameWinProbability: prevMatch.pregameWinProbability || 50.0,
          gameState: state
        });
      }

      const statusType = isLive ? 'LIVE' : (isFinal ? 'FINAL' : prevMatch.status);

      const newMatch = {
        ...prevMatch,
        eventId: String(eventId),
        hasFetchedRealData: true,
        status: statusType,
        gameState: state,
        statusDetail: detail,
        period,
        clock,
        scoreTeam: rawScoreTeam ?? 0,
        scoreOpponent: rawScoreOpp ?? 0,
        winProbability,
        lastEvent: lastEventText,
        isLive,
        lastUpdated: new Date().toISOString()
      };

      return this.processLiveMatchUpdate(teamId, newMatch, 'Live ESPN Fast Poll');
    } catch (err) {
      return this.getMatch(teamId);
    }
  }

  // Refresh all teams from live ESPN APIs
  async refreshAllGames() {
    const promises = Object.keys(TEAMS).map(teamId => this.fetchTeamGame(teamId));
    await Promise.allSettled(promises);
    if (this.onMatchesUpdate) {
      this.onMatchesUpdate(this.matches);
    }
    return this.matches;
  }

  // Fetch real game data for a single team from ESPN / Yahoo
  async fetchTeamGame(teamId) {
    const team = TEAMS[teamId];
    if (!team) return null;

    const prevMatch = this.rawMatches[teamId] || this.matches[teamId];

    try {
      let event = null;
      let comp = null;
      let upcomingEvent = null;
      let lastCompletedEvent = null;

      // 1. Check today's league scoreboard
      if (team.sportPath) {
        try {
          const now = Date.now();
          let sbUrl = `https://site.api.espn.com/apis/site/v2/sports/${team.sportPath}/scoreboard`;
          if (team.sportPath.includes('college-football')) {
            sbUrl += '?groups=80&limit=100';
          } else if (team.sportPath.includes('college-basketball')) {
            sbUrl += '?groups=50&limit=100';
          }
          const sep = sbUrl.includes('?') ? '&' : '?';
          sbUrl += `${sep}_t=${now}`;
          const sbRes = await fetch(sbUrl, { signal: AbortSignal.timeout(4500) });
          if (sbRes.ok) {
            const sbData = await sbRes.json();
            event = (sbData.events || []).find(e => {
              const comps = e.competitions?.[0]?.competitors || [];
              return comps.some(c =>
                String(c.team?.id) === String(team.espnId) ||
                (c.team?.displayName && c.team.displayName.toLowerCase().includes(team.short.toLowerCase()))
              );
            });
          }
        } catch (err) {
          // Scoreboard fetch error, fallback to schedule
        }
      }

      // Check if scoreboard already found an active in-progress game
      const scoreboardIsLive = event?.competitions?.[0]?.status?.type?.state === 'in';

      // 2. Query team official schedule only if not already active LIVE
      let schedEvents = [];
      if (!scoreboardIsLive && team.sportPath && team.espnId) {
        try {
          const schedUrl = `https://site.api.espn.com/apis/site/v2/sports/${team.sportPath}/teams/${team.espnId}/schedule?_t=${Date.now()}`;
          const schedRes = await fetch(schedUrl, { signal: AbortSignal.timeout(4500) });
          if (schedRes.ok) {
            const schedData = await schedRes.json();
            schedEvents = schedData.events || [];
            const events = schedEvents;

            // Find in-progress game (state is 'in')
            const liveEvent = events.find(e => e.competitions?.[0]?.status?.type?.state === 'in');

            // Find next upcoming game (state is 'pre')
            upcomingEvent = events.find(e => {
              const s = e.competitions?.[0]?.status?.type?.state;
              return s === 'pre';
            });

            // Find most recent completed game (state is 'post')
            const completed = events.filter(e => e.competitions?.[0]?.status?.type?.state === 'post');
            if (completed.length > 0) {
              lastCompletedEvent = completed[completed.length - 1];
            }

            // Selection Priority:
            // 1. Any LIVE in-progress game (state === 'in') from scoreboard OR schedule!
            // 2. If no live game, check for scheduled game today / upcoming game ('pre')
            // 3. Fall back to most recent completed game ('post')
            const scoreboardState = event?.competitions?.[0]?.status?.type?.state;
            if (scoreboardState === 'in') {
              // Scoreboard has an active live game
            } else if (liveEvent) {
              // Schedule has a live in-progress game!
              event = liveEvent;
            } else if (scoreboardState === 'pre') {
              // Scoreboard has upcoming game today
            } else if (upcomingEvent) {
              // Next upcoming game from schedule
              event = upcomingEvent;
            } else if (scoreboardState === 'post') {
              // Completed game from scoreboard today
            } else if (lastCompletedEvent) {
              // Last completed game from schedule
              event = lastCompletedEvent;
            }
          }
        } catch (schedErr) {
          // Team schedule fetch failed
        }
      }

      if (!event) {
        return prevMatch;
      }

      comp = event.competitions?.[0] || {};
      const state = comp.status?.type?.state || 'pre';
      const isLive = state === 'in';

      const teamComp = comp.competitors?.find(c =>
        String(c.team?.id) === String(team.espnId) ||
        (c.team?.displayName && c.team.displayName.toLowerCase().includes(team.short.toLowerCase()))
      ) || comp.competitors?.[0];
      const oppComp = comp.competitors?.find(c => c !== teamComp) || comp.competitors?.[1];

      const homeAway = teamComp?.homeAway || 'home';
      const statusType = isLive ? 'LIVE' : (state === 'post' ? 'FINAL' : 'SCHEDULED');

      let rawScoreTeam = teamComp?.score?.value ?? (teamComp?.score?.displayValue ? parseInt(teamComp.score.displayValue, 10) : (teamComp?.score !== undefined ? parseInt(teamComp.score, 10) : null));
      let rawScoreOpp = oppComp?.score?.value ?? (oppComp?.score?.displayValue ? parseInt(oppComp.score.displayValue, 10) : (oppComp?.score !== undefined ? parseInt(oppComp.score, 10) : null));

      const venueName = comp.venue?.fullName || 'TBD Stadium';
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
      } else if (state === 'post') {
        period = 'Final';
        clock = 'Final';
      } else {
        period = 'Upcoming';
        clock = detail;
      }

      // 3. Query ESPN game summary to obtain live betting lines and matchup predictor / win probability
      let summaryData = null;
      if (team.sportPath && event.id) {
        try {
          const sumUrl = `https://site.api.espn.com/apis/site/v2/sports/${team.sportPath}/summary?event=${event.id}&_t=${Date.now()}`;
          const sumRes = await fetch(sumUrl, { signal: AbortSignal.timeout(3500) });
          if (sumRes.ok) {
            summaryData = await sumRes.json();
          }
        } catch (sumErr) {
          // Fallback to competition data
        }
      }

      // If summary header competition is available, use its latest score and status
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

      // Friendly last event / ticker text
      let lastEventText = '';
      if (isLive) {
        const latestDrivePlay = summaryData?.drives?.current?.plays?.slice(-1)[0]?.text;
        const lastScoringPlay = summaryData?.scoringPlays?.slice(-1)[0]?.text;
        const compPlay = comp.situation?.lastPlay?.text;
        const playText = latestDrivePlay || compPlay || lastScoringPlay;
        lastEventText = playText
          ? `LIVE: ${playText}`
          : `LIVE: ${team.short} ${rawScoreTeam ?? 0} - ${rawScoreOpp ?? 0} ${oppComp?.team?.abbreviation || 'OPP'}`;
      } else if (state === 'post') {
        lastEventText = `FINAL: ${teamComp?.team?.shortDisplayName || team.short} ${rawScoreTeam ?? 0}, ${oppComp?.team?.shortDisplayName || 'OPP'} ${rawScoreOpp ?? 0}`;
      } else {
        lastEventText = `Upcoming Matchup: ${event.name} • ${detail}`;
      }

      // Parse Betting Odds (DraftKings / ESPN BET)
      const pick = summaryData?.pickcenter?.[0] || comp.odds?.[0];
      const oddsDetails = pick?.details || 'Even';
      const overUnder = pick?.overUnder !== undefined ? pick.overUnder : null;
      const spreadVal = pick?.spread !== undefined ? pick.spread : null;
      const providerName = pick?.provider?.name || 'DraftKings';
      const mlHome = pick?.homeTeamOdds?.moneyLine || null;
      const mlAway = pick?.awayTeamOdds?.moneyLine || null;

      // Extract Win Probability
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
        // Approximate from spread if predictor not present
        const isFavored = (homeAway === 'home' && spreadVal < 0) || (homeAway === 'away' && spreadVal > 0);
        const absSpread = Math.abs(spreadVal);
        const calcP = 1.0 / (1.0 + Math.pow(10, (isFavored ? -absSpread : absSpread) / 14));
        pregameWinProbability = Math.round(calcP * 1000) / 10;
      }

      // Current Win Probability
      let winProbability = pregameWinProbability;
      if (state === 'post') {
        winProbability = (rawScoreTeam > rawScoreOpp) ? 100.0 : ((rawScoreTeam < rawScoreOpp) ? 0.0 : 50.0);
      } else if (isLive) {
        if (summaryData?.winprobability && summaryData.winprobability.length > 0) {
          const lastWp = summaryData.winprobability[summaryData.winprobability.length - 1];
          const homeWp = lastWp.homeWinPercentage;
          if (typeof homeWp === 'number') {
            winProbability = homeAway === 'home' ? Math.round(homeWp * 1000) / 10 : Math.round((1 - homeWp) * 1000) / 10;
          }
        } else {
          winProbability = this.calculateLiveWinProbability({
            scoreTeam: rawScoreTeam,
            scoreOpponent: rawScoreOpp,
            sport: team.sport,
            period,
            pregameWinProbability,
            gameState: state
          });
        }
      }

      const newMatch = {
        eventId: event.id ? String(event.id) : (prevMatch?.eventId || null),
        hasFetchedRealData: true,
        teamId,
        teamName: team.name,
        teamShort: team.short,
        sport: team.sport,
        league: team.league,
        status: statusType,
        gameState: state,
        statusDetail: detail,
        period,
        clock,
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
        upcomingGames: (() => {
          if (schedEvents && schedEvents.length > 0) {
            const now = new Date();
            const futureEvents = schedEvents.filter(e => {
              const compState = e.competitions?.[0]?.status?.type?.state;
              if (compState === 'in') return false; // Show active live game on main score card
              if (compState === 'pre') {
                const gameDate = new Date(e.date);
                return isNaN(gameDate.getTime()) || gameDate.getTime() >= (now.getTime() - 4 * 3600 * 1000);
              }
              return false;
            });
            if (futureEvents.length > 0) {
              return futureEvents.slice(0, 3).map(ev => {
                const c = ev.competitions?.[0] || {};
                const tComp = c.competitors?.find(cp => String(cp.team?.id) === String(team.espnId));
                const oComp = c.competitors?.find(cp => cp !== tComp) || c.competitors?.[1];
                const isHome = tComp?.homeAway === 'home';
                const opp = oComp?.team?.abbreviation || oComp?.team?.shortDisplayName || 'OPP';
                let dateStr = '';
                let timeStr = '';
                try {
                  const d = new Date(ev.date);
                  dateStr = d.toLocaleDateString(undefined, { weekday: 'short', month: 'numeric', day: 'numeric' });
                  timeStr = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
                } catch (e) {
                  dateStr = ev.date || '';
                }
                return {
                  desc: `${dateStr} · ${isHome ? 'vs' : 'at'} ${opp} (${timeStr})`,
                  opponent: opp,
                  isHome,
                  dateStr
                };
              });
            }
          }
          return prevMatch?.upcomingGames || team.defaultMatch?.upcomingGames || [];
        })(),
        isLive,
        source: 'ESPN Live Sports',
        lastUpdated: new Date().toISOString()
      };

      return this.processLiveMatchUpdate(teamId, newMatch, 'Live ESPN');
    } catch (err) {
      return this.getMatch(teamId);
    }
  }

  // Parse generic inbound webhook payload
  handleGenericScoreWebhook(payload) {
    const rawTeam = (payload.team || payload.teamId || payload.team_id || '').toLowerCase();
    let matchedKey = null;

    if (rawTeam.includes('cane') || rawTeam.includes('carolina') || rawTeam.includes('hurricanes')) {
      matchedKey = 'canes';
    } else if (rawTeam.includes('wolfpack') || rawTeam.includes('nc state') || rawTeam.includes('ncsu')) {
      matchedKey = 'wolfpack';
    } else if (rawTeam.includes('viking') || rawTeam.includes('minnesota') || rawTeam.includes('min')) {
      matchedKey = 'vikings';
    } else if (rawTeam.includes('vols') || rawTeam.includes('tennessee') || rawTeam.includes('volunteer') || rawTeam.includes('ut')) {
      matchedKey = 'vols';
    }

    if (!matchedKey) {
      matchedKey = this.lightService.currentTeamId;
    }

    const match = this.rawMatches[matchedKey] || this.matches[matchedKey];
    const prevScore = match.scoreTeam;
    const eventType = payload.event || payload.type || 'SCORE';
    const player = payload.player || payload.scorer || 'Team Play';

    // Handle point delta or absolute score
    if (typeof payload.scoreTeam === 'number') {
      match.scoreTeam = payload.scoreTeam;
    } else if (typeof payload.points === 'number') {
      match.scoreTeam += payload.points;
    } else {
      const isFootball = matchedKey === 'vikings' || matchedKey === 'wolfpack' || matchedKey === 'vols';
      const inc = isFootball ? (eventType.toLowerCase().includes('field') ? 3 : 6) : 1;
      match.scoreTeam += inc;
    }

    if (typeof payload.scoreOpponent === 'number') {
      match.scoreOpponent = payload.scoreOpponent;
    }

    match.status = 'LIVE';
    match.gameState = 'in';
    match.isLive = true;
    match.lastEvent = `${eventType.toUpperCase()}: ${player}`;
    match.winProbability = this.calculateLiveWinProbability(match);
    match.lastUpdated = new Date().toISOString();

    this.rawMatches[matchedKey] = match;
    this.recordMatchSnapshot(matchedKey, match);

    const scoreIncreased = match.scoreTeam > prevScore;

    this.lightService.addLog('Webhook', 'INBOUND_WEBHOOK_RECEIVED', {
      matchedTeam: matchedKey,
      eventType,
      player,
      score: `${match.scoreTeam} - ${match.scoreOpponent}`,
      winProbability: `${match.winProbability}%`,
      triggeredCelebration: scoreIncreased
    });

    if (scoreIncreased) {
      const delaySec = payload.respectStreamDelay ? this.getStreamDelaySeconds() : 0;
      if (delaySec > 0) {
        this.queueOrTriggerCelebration(matchedKey, {
          type: eventType,
          player,
          scoreTeam: match.scoreTeam,
          scoreOpponent: match.scoreOpponent,
          summary: match.lastEvent,
          delta: match.scoreTeam - prevScore
        }, 'Webhook');
      } else {
        this.matches[matchedKey] = match;
        this.lightService.triggerCelebration(matchedKey, {
          type: eventType,
          player,
          scoreTeam: match.scoreTeam,
          scoreOpponent: match.scoreOpponent,
          summary: match.lastEvent
        });
      }
    } else {
      this.matches[matchedKey] = match;
    }

    return {
      success: true,
      teamId: matchedKey,
      scoreIncreased,
      match: this.matches[matchedKey]
    };
  }

  // Parse ESPN webhook format
  handleEspnWebhook(payload) {
    const play = payload.play || payload.lastPlay || {};
    const text = play.text || payload.description || payload.headline || 'Score update';
    const rawTeam = (payload.team || payload.competitor || '').toLowerCase();

    return this.handleGenericScoreWebhook({
      team: rawTeam,
      event: payload.scoringPlay ? 'GOAL / TOUCHDOWN' : 'PLAY',
      player: text,
      scoreTeam: payload.homeScore ?? payload.teamScore,
      scoreOpponent: payload.awayScore ?? payload.opponentScore
    });
  }

  // Manual simulator controls
  simulateScore(teamId, options = {}) {
    const match = this.rawMatches[teamId] || this.matches[teamId];
    if (!match) return null;

    const team = TEAMS[teamId];
    const sportStr = `${team?.sport || ''} ${team?.league || ''} ${match.sport || ''} ${match.league || ''} ${teamId}`.toLowerCase();
    const isFootball = sportStr.includes('football') || sportStr.includes('ncaaf') || sportStr.includes('nfl') || teamId === 'vikings' || teamId === 'wolfpack' || teamId === 'vols';
    const isHockey = sportStr.includes('hockey') || sportStr.includes('nhl') || teamId === 'canes';
    const points = options.points || (isFootball ? 6 : 1);
    const eventName = options.event || (isFootball ? 'TOUCHDOWN' : (isHockey ? 'GOAL' : 'SCORE'));
    const player = options.player || this.getRandomPlayer(teamId);

    match.scoreTeam = (match.scoreTeam || 0) + points;
    match.status = 'LIVE';
    match.gameState = 'in';
    match.isLive = true;
    match.lastEvent = `${eventName}: ${player} (+${points} pts)`;
    match.winProbability = this.calculateLiveWinProbability(match);
    match.lastUpdated = new Date().toISOString();

    this.rawMatches[teamId] = match;
    this.matches[teamId] = match;
    this.matchHistory[teamId] = [{
      timestamp: Date.now(),
      clockSeconds: this.parseClockToSeconds(match.clock),
      period: match.period,
      scoreTeam: match.scoreTeam,
      scoreOpponent: match.scoreOpponent,
      match: JSON.parse(JSON.stringify(match))
    }];

    this.lightService.addLog('Simulator', 'SIMULATED_SCORE', {
      team: match.teamName,
      event: eventName,
      player,
      newScore: `${match.scoreTeam} - ${match.scoreOpponent}`,
      winProbability: `${match.winProbability}%`
    });

    this.lightService.triggerCelebration(teamId, {
      type: eventName,
      player,
      scoreTeam: match.scoreTeam,
      scoreOpponent: match.scoreOpponent,
      summary: match.lastEvent
    });

    return match;
  }

  simulateOpponentScore(teamId) {
    const match = this.rawMatches[teamId] || this.matches[teamId];
    if (!match) return null;

    const team = TEAMS[teamId];
    const sportStr = `${team?.sport || ''} ${team?.league || ''} ${match.sport || ''} ${match.league || ''} ${teamId}`.toLowerCase();
    const isFootball = sportStr.includes('football') || sportStr.includes('ncaaf') || sportStr.includes('nfl') || teamId === 'vikings' || teamId === 'wolfpack' || teamId === 'vols';
    const points = isFootball ? 3 : 1;
    match.scoreOpponent = (match.scoreOpponent || 0) + points;
    match.status = 'LIVE';
    match.gameState = 'in';
    match.isLive = true;
    match.lastEvent = `OPPONENT SCORE (+${points} pts)`;
    match.winProbability = this.calculateLiveWinProbability(match);
    match.lastUpdated = new Date().toISOString();

    this.rawMatches[teamId] = match;
    this.matches[teamId] = match;
    this.matchHistory[teamId] = [{
      timestamp: Date.now(),
      clockSeconds: this.parseClockToSeconds(match.clock),
      period: match.period,
      scoreTeam: match.scoreTeam,
      scoreOpponent: match.scoreOpponent,
      match: JSON.parse(JSON.stringify(match))
    }];

    this.lightService.addLog('Simulator', 'OPPONENT_SCORE', {
      team: match.teamName,
      opponent: match.opponent,
      newScore: `${match.scoreTeam} - ${match.scoreOpponent}`,
      winProbability: `${match.winProbability}%`
    });

    this.lightService.notifyStateChange({ opponentScored: true, match });
    return match;
  }

  resetMatch(teamId) {
    const team = TEAMS[teamId];
    if (!team) return null;
    const prev = this.rawMatches[teamId] || this.matches[teamId];
    const resetObj = {
      teamId,
      teamName: team.name,
      teamShort: team.short,
      sport: team.sport,
      league: team.league,
      ...JSON.parse(JSON.stringify(team.defaultMatch)),
      status: prev?.status || 'SCHEDULED',
      gameState: prev?.gameState || 'pre',
      gameDate: prev?.gameDate || null,
      opponent: prev?.opponent || team.defaultMatch.opponent,
      opponentShort: prev?.opponentShort || team.defaultMatch.opponentShort,
      venue: prev?.venue || 'TBD',
      broadcast: prev?.broadcast || 'TBD',
      odds: prev?.odds || { provider: 'DraftKings', details: 'Even', spread: 0, overUnder: null },
      pregameWinProbability: prev?.pregameWinProbability || 50.0,
      winProbability: prev?.pregameWinProbability || 50.0,
      isLive: false,
      lastUpdated: new Date().toISOString()
    };
    this.matches[teamId] = resetObj;
    this.rawMatches[teamId] = JSON.parse(JSON.stringify(resetObj));
    this.matchHistory[teamId] = [];
    // Trigger real refresh
    this.fetchTeamGame(teamId).catch(() => {});
    this.lightService.setAmbientLighting(teamId);
    return this.matches[teamId];
  }

  // Dynamic Live Win Probability Calculator
  calculateLiveWinProbability(match) {
    if (!match) return 50.0;
    if (match.gameState === 'post' || match.status === 'FINAL') {
      if (match.scoreTeam > match.scoreOpponent) return 100.0;
      if (match.scoreTeam < match.scoreOpponent) return 0.0;
      return 50.0;
    }

    const scoreDiff = (match.scoreTeam || 0) - (match.scoreOpponent || 0);
    const sport = (match.sport || '').toLowerCase();
    const isFootball = sport.includes('football');
    const isSoccer = sport.includes('soccer') || sport.includes('epl');
    const isHockey = sport.includes('hockey');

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

  getRandomPlayer(teamId) {
    const players = {
      canes: ['Sebastian Aho', 'Martin Necas', 'Seth Jarvis', 'Teuvo Teravainen', 'Brent Burns'],
      wolfpack: ['KC Concepcion', 'Grayson McCall', 'Jordan Waters', 'Dacari Collins'],
      vikings: ['Justin Jefferson', 'Jordan Addison', 'Aaron Jones', 'T.J. Hockenson'],
      vols: ['Nico Iamaleava', 'Squirrel White', 'Dylan Sampson', 'Dont\'e Thornton Jr.', 'Bru McCoy']
    };
    const list = players[teamId] || ['Key Player'];
    return list[Math.floor(Math.random() * list.length)];
  }
}
