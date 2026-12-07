// Bay Cup Strikers — every tuning number, colour and name in one place.
// The pitch is a fixed 1280x800 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 800 };

export const PITCH = { x: 80, y: 130, width: 1120, height: 600 };
export const GOAL = { mouth: 190, depth: 46 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A full match, in seconds, unless ?duration=N says otherwise (playtests use a short one). */
export const MATCH_SECONDS = 120;
/** Seconds the crowd celebrates a goal before the conceding team kicks off. */
export const GOAL_PAUSE = 2.6;
/** Seconds the keeper holds a caught ball before distributing it. */
export const KEEPER_HOLD = 0.9;

export const PLAYER = {
  radius: 15,
  accel: 1500,
  maxSpeed: 265,
  sprintSpeed: 345,
  dribbleFactor: 0.86,
  staminaMax: 100,
  staminaDrain: 34,
  staminaRegen: 20,
  tackleRange: 30,
  tackleCooldown: 1.2,
  stumble: 0.45,
};

export const BALL = {
  radius: 9,
  friction: 0.55,
  pickupRange: 27,
  passSpeed: 540,
  shootSpeed: 760,
  shootSpread: 26,
  keeperCatchSpeed: 520,
};

export const TEAMS = [
  {
    id: 0,
    name: 'Ember Foxes',
    short: 'FOX',
    attackDir: 1,
    colour: '#f97316',
    dark: '#c2410c',
    trim: '#fff7ed',
    players: [
      { name: 'Ash', number: 1, role: 'keeper' },
      { name: 'Flint', number: 2, role: 'defender' },
      { name: 'Cinder', number: 4, role: 'defender' },
      { name: 'Blaze', number: 7, role: 'midfield' },
      { name: 'Rowan', number: 9, role: 'forward' },
    ],
  },
  {
    id: 1,
    name: 'Tide Sharks',
    short: 'SHK',
    attackDir: -1,
    colour: '#0ea5e9',
    dark: '#0369a1',
    trim: '#f0f9ff',
    players: [
      { name: 'Marina', number: 1, role: 'keeper' },
      { name: 'Coral', number: 3, role: 'defender' },
      { name: 'Reef', number: 5, role: 'defender' },
      { name: 'Finn', number: 8, role: 'midfield' },
      { name: 'Tide', number: 10, role: 'forward' },
    ],
  },
];

export const STADIUM = 'Aurora Bay Arena';
export const GAME_TITLE = 'Bay Cup Strikers';

/** Formation anchors, as fractions of the pitch (0..1), from a team's own goal outward. */
export const FORMATION = {
  keeper: [0.04, 0.5],
  defender: [0.24, 0.28],
  defender2: [0.24, 0.72],
  midfield: [0.48, 0.5],
  forward: [0.68, 0.5],
};

export const PALETTE = {
  backdrop: '#0b1220',
  stand: '#16213a',
  standDark: '#101a2e',
  grassA: '#2f9e44',
  grassB: '#2a8f3d',
  line: 'rgba(255,255,255,0.92)',
  goalNet: 'rgba(255,255,255,0.85)',
  panel: '#101828',
  panelEdge: '#2b3a55',
  text: '#f2f5f9',
  muted: '#9aa7bd',
  gold: '#fbbf24',
  ball: '#f8fafc',
  shadow: 'rgba(0,0,0,0.35)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'bay-cup-strikers.best';
