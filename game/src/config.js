// Harbor City Kickoff: every tunable number for the match lives here.
// One file, one job: tuning. The rules live in world.js, the drawing in render.js.
export const CONFIG = {
  // Logical pitch size in world units (the canvas scales it to fit the window).
  pitch: { width: 1180, height: 700, margin: 50 },
  goal: { width: 26, mouth: 190 }, // goal depth and mouth height
  match: {
    durationSeconds: 180, // 3:00 on the clock
    firstToGoals: 3, // or first to 3 goals ends the match, whichever comes first
    kickoffPause: 1.2, // seconds the whistle holds before play resumes
    celebrateSeconds: 2.6, // goal celebration before the next kickoff
  },
  ball: { radius: 11, friction: 0.985, maxSpeed: 980, restSpeed: 8 },
  player: {
    radius: 17,
    walkSpeed: 265,
    sprintSpeed: 380,
    accel: 2400,
    friction: 0.86,
    staminaMax: 100,
    staminaDrain: 26, // per second while sprinting
    staminaRegen: 13, // per second while not sprinting
    tackleCooldown: 0.7,
    kickCooldown: 0.35,
  },
  pass: { speed: 620, lead: 0.45 },
  shoot: { minSpeed: 520, maxSpeed: 950, holdMax: 0.6 },
  teams: {
    home: {
      name: 'Azure Harbor',
      short: 'AZH',
      color: '#2f7de1',
      dark: '#174a8f',
      trim: '#ffffff',
      kit: 'blue',
    },
    away: {
      name: 'Coral Rovers',
      short: 'COR',
      color: '#e4572e',
      dark: '#8f2f14',
      trim: '#ffe9a8',
      kit: 'orange',
    },
  },
  // 5-a-side formations: [x, y] fractions of the pitch, attacking right for home.
  formation: [
    { role: 'GK', x: 0.045, y: 0.5 },
    { role: 'DF', x: 0.26, y: 0.24 },
    { role: 'DF', x: 0.26, y: 0.76 },
    { role: 'MF', x: 0.46, y: 0.38 },
    { role: 'FW', x: 0.62, y: 0.62 },
  ],
  // Crowd stands drawn around the pitch.
  crowd: { rows: 5, perRow: 64, excitement: 1 },
};
