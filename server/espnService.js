// espnService.js - Live Score Tracker, ESPN/Yahoo Sports Aggregator & Simulation Engine

import { TEAMS } from './config.js';

export class EspnService {
  constructor(lightService) {
    this.lightService = lightService;
    this.onMatchesUpdate = null;
    this.pollingInterval = null;

    // Current match state per team
    this.matches = {};
    for (const [key, team] of Object.entries(TEAMS)) {
      this.matches[key] = {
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
        source: 'Initializing',
        lastUpdated: new Date().toISOString()
      };
    }

    // Start background live polling
    this.startPolling();
  }

  getMatch(teamId) {
    return this.matches[teamId] || null;
  }

  getAllMatches() {
    return this.matches;
  }

  // Fetch active and upcoming games across sports for the ESPN live score ticker
  async getTickerGames(forceRefresh = false) {
    const now = Date.now();
    if (!forceRefresh && this.tickerCache && (now - (this.tickerCacheTime || 0) < 15000)) {
      return this.tickerCache;
    }

    const sportFeeds = [
      { key: 'ncaaf', name: 'NCAAF', sport: 'College Football', path: 'football/college-football', params: '?groups=80&limit=100' },
      { key: 'nfl', name: 'NFL', sport: 'Football', path: 'football/nfl', params: '' },
      { key: 'nhl', name: 'NHL', sport: 'Hockey', path: 'hockey/nhl', params: '' },
      { key: 'mlb', name: 'MLB', sport: 'Baseball', path: 'baseball/mlb', params: '' }
    ];

    try {
      const settled = await Promise.allSettled(sportFeeds.map(async feed => {
        const url = `https://site.api.espn.com/apis/site/v2/sports/${feed.path}/scoreboard${feed.params}`;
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
      return allGames;
    } catch (err) {
      return this.tickerCache || [];
    }
  }

  startPolling(intervalMs = 30000) {
    if (this.pollingInterval) clearInterval(this.pollingInterval);
    // Initial fetch immediately
    this.refreshAllGames().catch(() => {});
    this.pollingInterval = setInterval(() => {
      this.refreshAllGames().catch(() => {});
    }, intervalMs);
  }

  stopPolling() {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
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

    const prevMatch = this.matches[teamId];

    try {
      let event = null;
      let comp = null;
      let upcomingEvent = null;
      let lastCompletedEvent = null;

      // 1. Check today's league scoreboard
      if (team.sportPath) {
        try {
          let sbUrl = `https://site.api.espn.com/apis/site/v2/sports/${team.sportPath}/scoreboard`;
          if (team.sportPath.includes('college-football')) {
            sbUrl += '?groups=80&limit=100';
          } else if (team.sportPath.includes('college-basketball')) {
            sbUrl += '?groups=50&limit=100';
          }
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

      // 2. Query team official schedule to find upcoming, live, and recent games
      let schedEvents = [];
      if (team.sportPath && team.espnId) {
        try {
          const schedUrl = `https://site.api.espn.com/apis/site/v2/sports/${team.sportPath}/teams/${team.espnId}/schedule`;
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
          const sumUrl = `https://site.api.espn.com/apis/site/v2/sports/${team.sportPath}/summary?event=${event.id}`;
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
          return team.defaultMatch?.upcomingGames || [];
        })(),
        isLive,
        source: 'ESPN Live Sports',
        lastUpdated: new Date().toISOString()
      };

      // Score Delta Trigger: If game is LIVE and team score increased, fire Hue lights!
      if (prevMatch && prevMatch.isLive && newMatch.isLive) {
        if (newMatch.scoreTeam > prevMatch.scoreTeam) {
          const delta = newMatch.scoreTeam - prevMatch.scoreTeam;
          this.lightService.addLog('Live ESPN', 'LIVE_SCORE_DETECTED', {
            team: team.name,
            delta,
            newScore: `${newMatch.scoreTeam} - ${newMatch.scoreOpponent}`,
            headline: newMatch.lastEvent
          });
          this.lightService.triggerCelebration(teamId, {
            type: delta >= 6 ? 'TOUCHDOWN' : (delta === 3 ? 'FIELD GOAL' : 'GOAL'),
            player: 'Live Play',
            scoreTeam: newMatch.scoreTeam,
            scoreOpponent: newMatch.scoreOpponent,
            summary: newMatch.lastEvent
          });
        }
      }

      this.matches[teamId] = newMatch;
      return newMatch;
    } catch (err) {
      return prevMatch;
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

    const match = this.matches[matchedKey];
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
      this.lightService.triggerCelebration(matchedKey, {
        type: eventType,
        player,
        scoreTeam: match.scoreTeam,
        scoreOpponent: match.scoreOpponent,
        summary: match.lastEvent
      });
    }

    return {
      success: true,
      teamId: matchedKey,
      scoreIncreased,
      match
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
    const match = this.matches[teamId];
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
    const match = this.matches[teamId];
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
    const prev = this.matches[teamId];
    this.matches[teamId] = {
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
