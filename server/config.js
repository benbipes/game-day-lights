// Configuration for Game Day Lights: Teams, Color Palettes, and Default Settings

export const TEAMS = {
  canes: {
    id: 'canes',
    name: 'Carolina Hurricanes',
    short: 'Canes',
    league: 'NHL',
    sport: 'Hockey',
    location: 'Raleigh, NC',
    espnId: '7',
    sportPath: 'hockey/nhl',
    yahooLeague: 'nhl',
    primaryColor: '#C8102E', // Canes Storm Red
    secondaryColor: '#000000', // Black
    accentColor: '#FFFFFF', // Ice White
    ambientRgb: [200, 16, 46],
    ambientXy: [0.671, 0.297], // Philips Hue CIE 1931 XY
    brightness: 254,
    celebration: {
      style: 'siren_strobe',
      colors: [
        [255, 0, 0],
        [255, 255, 255],
        [200, 16, 46],
        [0, 0, 0],
        [255, 30, 30],
        [255, 255, 255]
      ],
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
    location: 'Raleigh, NC',
    espnId: '152',
    sportPath: 'football/college-football',
    yahooLeague: 'ncaaf',
    primaryColor: '#CC0000', // Wolfpack Red
    secondaryColor: '#FFFFFF', // Clean White
    accentColor: '#000000', // Black
    ambientRgb: [204, 0, 0],
    ambientXy: [0.675, 0.322],
    brightness: 254,
    celebration: {
      style: 'touchdown_burst',
      colors: [
        [204, 0, 0],
        [255, 255, 255],
        [255, 30, 30],
        [255, 255, 255]
      ],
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
    location: 'Minneapolis, MN',
    espnId: '16',
    sportPath: 'football/nfl',
    yahooLeague: 'nfl',
    primaryColor: '#4F2683', // Vikings Royal Purple
    secondaryColor: '#FFC62F', // Vikings Gold
    accentColor: '#FFFFFF', // White
    ambientRgb: [79, 38, 131],
    ambientXy: [0.222, 0.103],
    brightness: 254,
    celebration: {
      style: 'gjallarhorn_strobe',
      colors: [
        [79, 38, 131], // Purple
        [255, 198, 47], // Gold
        [125, 60, 205], // Vivid Purple
        [255, 225, 90]  // Bright Gold
      ],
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
    location: 'Knoxville, TN',
    espnId: '2633',
    sportPath: 'football/college-football',
    yahooLeague: 'ncaaf',
    primaryColor: '#FF8200', // Tennessee Pantone 151 Orange
    secondaryColor: '#FFFFFF', // White
    accentColor: '#58595B', // Smokey Gray
    ambientRgb: [255, 130, 0],
    ambientXy: [0.609, 0.377],
    brightness: 254,
    celebration: {
      style: 'rocky_top_strobe',
      colors: [
        [255, 130, 0],
        [255, 255, 255],
        [255, 100, 0],
        [88, 89, 91]
      ],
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
      lastEvent: 'Upcoming Matchup: Kennesaw State Owls at Tennessee Volunteers - Sat, September 19th at 4:00 PM EDT',
      upcomingGames: [
        { desc: 'Sat, 9/19 · vs KSU (4:00 PM)', opponent: 'KSU', isHome: true, dateStr: 'Sat, 9/19' },
        { desc: 'Sat, 9/26 · vs TEX (3:30 PM)', opponent: 'TEX', isHome: true, dateStr: 'Sat, 9/26' },
        { desc: 'Sat, 10/3 · vs AUB (3:30 PM)', opponent: 'AUB', isHome: true, dateStr: 'Sat, 10/3' }
      ]
    }
  }
};

export const DEFAULT_USER_CONFIG = {
  // Home Assistant configuration
  homeAssistant: {
    enabled: true,
    mode: 'webhook', // 'webhook' or 'service'
    host: 'http://homeassistant.local:8123',
    webhookId: 'game_day_score_celebration',
    accessToken: '', // Long-Lived Access Token for service calls
    entityId: 'light.living_room_lights', // or group
    sendColorRgb: true,
    sendFlash: true
  },
  // Philips Hue direct configuration
  philipsHue: {
    enabled: true,
    bridgeIp: '',
    username: '',
    targetType: 'group', // 'group' or 'light'
    targetId: '1', // legacy single target ID
    targetIds: ['1'], // multi-room target IDs
    useAlertStrobe: false,
    perBulbMultiColor: true, // distribute team colors across individual bulbs in room
    strobeEffect: 'alternating' // 'alternating' | 'scatter' | 'wave' | 'pulse'
  },
  // General options
  general: {
    systemEnabled: true,
    activeTeam: 'canes',
    ambientBrightness: 220,
    celebrationBrightness: 254,
    celebrationDurationSeconds: 20,
    soundEnabled: true,
    soundVolume: 0.8,
    streamDelaySeconds: 0
  }
};

