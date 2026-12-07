// The match itself: players, the ball, the clock and every rule. One fixed
// step advances the world; the renderer only paints what is here. The human
// plays for the Ember Foxes and controls whichever Fox is nearest the ball;
// every other player is driven by the same small AI, so a pass, a press and a
// shot all come from the same rules on both sides.

import { BALL, FORMATION, GOAL, GOAL_PAUSE, KEEPER_HOLD, MATCH_SECONDS, PITCH, PLAYER, STEP, TEAMS } from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_FULL_TIME = 2;
export const EVENT_KICK = 4;
export const EVENT_SAVE = 8;
export const EVENT_TACKLE = 16;
export const EVENT_WHISTLE = 32;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

function anchorFor(team, role, index) {
  const key = role === 'defender' ? (index % 2 === 0 ? 'defender' : 'defender2') : role;
  const [fx, fy] = FORMATION[key];
  const x = team.attackDir === 1
    ? PITCH.x + fx * PITCH.width
    : PITCH.x + (1 - fx) * PITCH.width;
  return { x, y: PITCH.y + fy * PITCH.height };
}

function makePlayers(random) {
  const players = [];
  for (const team of TEAMS) {
    team.players.forEach((info, index) => {
      const anchor = anchorFor(team, info.role, index);
      players.push({
        team: team.id,
        name: info.name,
        number: info.number,
        role: info.role,
        x: anchor.x,
        y: anchor.y,
        vx: 0,
        vy: 0,
        faceX: team.attackDir,
        faceY: 0,
        stamina: PLAYER.staminaMax,
        tackleAt: -99,
        tackleImmuneUntil: -99,
        stumbleUntil: -99,
        holdUntil: -99,
        controlled: false,
        homeX: anchor.x,
        homeY: anchor.y,
        seedJitter: random.range(-14, 14),
      });
    });
  }
  return players;
}

export function createWorld(random, matchSeconds = MATCH_SECONDS) {
  const state = {
    players: makePlayers(random),
    ball: { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2, vx: 0, vy: 0, z: 0, vz: 0, owner: null, passTo: null },
    score: [0, 0],
    clock: matchSeconds,
    phase: 'title',
    goalTimer: 0,
    lastGoalTeam: -1,
    goalScorer: null,
    stats: { shots: [0, 0], onTarget: [0, 0], saves: [0, 0], tackles: [0, 0], possession: [0, 0] },
    crowd: 0.25,
    time: 0,
    kickoffTeam: 0,
  };

  function resetPositions(kickoffTeam) {
    state.kickoffTeam = kickoffTeam;
    for (const player of state.players) {
      const anchor = { x: player.homeX, y: player.homeY + player.seedJitter };
      player.x = anchor.x;
      player.y = anchor.y;
      player.vx = 0;
      player.vy = 0;
      player.faceX = TEAMS[player.team].attackDir;
      player.faceY = 0;
      player.stumbleUntil = -99;
      player.tackleImmuneUntil = -99;
      player.holdUntil = -99;
    }
    // The kickoff team's forward starts on the ball at the centre spot.
    const taker = state.players.find((p) => p.team === kickoffTeam && p.role === 'forward');
    state.ball.x = PITCH.x + PITCH.width / 2;
    state.ball.y = PITCH.y + PITCH.height / 2;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.z = 0;
    state.ball.vz = 0;
    state.ball.owner = taker;
    state.ball.passTo = null;
    if (taker) {
      taker.x = state.ball.x - TEAMS[kickoffTeam].attackDir * 24;
      taker.y = state.ball.y;
    }
  }

  function goalMouthY() {
    const cy = PITCH.y + PITCH.height / 2;
    return { top: cy - GOAL.mouth / 2, bottom: cy + GOAL.mouth / 2 };
  }

  function nearestToBall(team, role = null) {
    let best = null;
    let bestD = Infinity;
    for (const player of state.players) {
      if (player.team !== team) continue;
      if (role && player.role !== role) continue;
      const d = dist(player.x, player.y, state.ball.x, state.ball.y);
      if (d < bestD) {
        bestD = d;
        best = player;
      }
    }
    return best;
  }

  /** The Fox the human controls: the nearest outfield Fox to the ball. */
  function controlledPlayer() {
    let best = null;
    let bestD = Infinity;
    for (const player of state.players) {
      if (player.team !== 0 || player.role === 'keeper') continue;
      const d = dist(player.x, player.y, state.ball.x, state.ball.y);
      if (d < bestD) {
        bestD = d;
        best = player;
      }
    }
    return best;
  }

  function teamHasBall(team) {
    return state.ball.owner !== null && state.ball.owner.team === team;
  }

  function shootAt(player, tx, ty, power = 1) {
    const dx = tx - state.ball.x;
    const dy = ty - state.ball.y;
    const length = Math.hypot(dx, dy) || 1;
    const spread = (random.next() - 0.5) * BALL.shootSpread * 2;
    const angle = Math.atan2(dy, dx) + (spread / length);
    const speed = BALL.shootSpeed * power;
    state.ball.vx = Math.cos(angle) * speed;
    state.ball.vy = Math.sin(angle) * speed;
    state.ball.vz = 170 + random.next() * 90;
    state.ball.owner = null;
    state.ball.passTo = null;
    state.stats.shots[player.team] += 1;
    const goalX = TEAMS[player.team].attackDir === 1 ? PITCH.x + PITCH.width : PITCH.x;
    const inMouth = state.ball.y > goalMouthY().top - 30 && state.ball.y < goalMouthY().bottom + 30;
    if (Math.abs(tx - goalX) < 120 && inMouth) state.stats.onTarget[player.team] += 1;
    return EVENT_KICK;
  }

  function passTo(player) {
    // Best team-mate: furthest upfield, open, and ahead of the ball.
    let best = null;
    let bestScore = -Infinity;
    for (const mate of state.players) {
      if (mate.team !== player.team || mate === player || mate.role === 'keeper') continue;
      const forward = (mate.x - state.ball.x) * TEAMS[player.team].attackDir;
      const openness = nearestOpponentDistance(mate.x, mate.y);
      const score = forward * 1.4 + openness - dist(mate.x, mate.y, state.ball.x, state.ball.y) * 0.4;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    if (!best) return 0;
    const leadX = best.x + best.vx * 0.25;
    const leadY = best.y + best.vy * 0.25;
    const dx = leadX - state.ball.x;
    const dy = leadY - state.ball.y;
    const length = Math.hypot(dx, dy) || 1;
    state.ball.vx = (dx / length) * BALL.passSpeed;
    state.ball.vy = (dy / length) * BALL.passSpeed;
    state.ball.vz = 60;
    state.ball.owner = null;
    state.ball.passTo = best;
    return EVENT_KICK;
  }

  function nearestOpponentDistance(x, y) {
    let best = Infinity;
    for (const player of state.players) {
      if (player.team === 0) continue;
      best = Math.min(best, dist(player.x, player.y, x, y));
    }
    return best;
  }

  function tryTackle(player, now) {
    const carrier = state.ball.owner;
    if (!carrier || carrier.team === player.team) return 0;
    if (now - player.tackleAt < PLAYER.tackleCooldown) return 0;
    if (now < carrier.tackleImmuneUntil) return 0;
    if (dist(player.x, player.y, carrier.x, carrier.y) > PLAYER.tackleRange + 14) return 0;
    player.tackleAt = now;
    state.stats.tackles[player.team] += 1;
    // A tackle is a gamble, not a guarantee: a mistimed one beats the
    // tackler, so a dribbler can go past a defender and an attack can build.
    if (random.next() > 0.68) {
      player.stumbleUntil = now + 0.5;
      return EVENT_TACKLE;
    }
    // The poke: the ball spills loose forward off the carrier, so a tackled
    // attack can still be recovered by a team-mate making the same run, and
    // the carrier cannot be tackled again for a moment.
    const spill = Math.atan2(carrier.faceY, carrier.faceX) + (random.next() - 0.5) * 1.6;
    state.ball.vx = Math.cos(spill) * 380;
    state.ball.vy = Math.sin(spill) * 380;
    state.ball.owner = null;
    state.ball.passTo = null;
    carrier.stumbleUntil = now + PLAYER.stumble;
    carrier.tackleImmuneUntil = now + 0.7;
    return EVENT_TACKLE;
  }

  function movePlayer(player, mx, my, sprinting, now) {
    if (now < player.stumbleUntil) {
      mx = 0;
      my = 0;
      sprinting = false;
    }
    const hasBall = state.ball.owner === player;
    let top = PLAYER.maxSpeed * (hasBall ? PLAYER.dribbleFactor : 1);
    if (sprinting && player.stamina > 1) {
      top = PLAYER.sprintSpeed * (hasBall ? PLAYER.dribbleFactor : 1);
      player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * STEP);
    } else {
      player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * STEP);
    }
    player.vx += mx * PLAYER.accel * STEP;
    player.vy += my * PLAYER.accel * STEP;
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > top) {
      player.vx = (player.vx / speed) * top;
      player.vy = (player.vy / speed) * top;
    }
    player.x += player.vx * STEP;
    player.y += player.vy * STEP;
    // Soft friction so a released stick stops instead of gliding.
    player.vx *= 0.86;
    player.vy *= 0.86;
    if (mx !== 0 || my !== 0) {
      const length = Math.hypot(mx, my) || 1;
      player.faceX = mx / length;
      player.faceY = my / length;
    }
    player.x = clamp(player.x, PITCH.x + 14, PITCH.x + PITCH.width - 14);
    player.y = clamp(player.y, PITCH.y + 14, PITCH.y + PITCH.height - 14);
  }

  /** Where an AI player wants to be, and how hard it chases the ball. */
  function aiDrive(player, now) {
    const team = TEAMS[player.team];
    const ball = state.ball;
    const myGoalX = team.attackDir === 1 ? PITCH.x : PITCH.x + PITCH.width;
    const attackX = team.attackDir === 1 ? PITCH.x + PITCH.width : PITCH.x;
    const goalY = PITCH.y + PITCH.height / 2;

    if (player.role === 'keeper') {
      // Shuffle along the goal line, tracking the ball; dive when a shot comes in.
      // Anticipation: far from the ball the keeper holds the middle of the
      // mouth (the bisector of ball and goal), and only shadows the ball
      // closely as it nears, so a far-corner shot still has to beat a dive.
      const guardX = myGoalX + (team.attackDir === 1 ? -26 : 26);
      const ballDist = Math.abs(ball.x - myGoalX);
      const shade = Math.max(0.25, Math.min(1, 1 - ballDist / 500));
      const targetY = clamp(goalY + (ball.y - goalY) * shade, goalY - GOAL.mouth / 2 - 40, goalY + GOAL.mouth / 2 + 40);
      const incoming = ball.owner === null && Math.abs(ball.vx) > 240
        && Math.sign(ball.vx) === -team.attackDir
        && Math.abs(ball.x - myGoalX) < 320;
      if (incoming) {
        const t = clamp((myGoalX - ball.x) / (ball.vx || 1), 0, 1);
        const interceptY = ball.y + ball.vy * t;
        return { x: clamp((guardX - player.x) / 30, -1, 1), y: clamp((interceptY - player.y) / 30, -1, 1), sprint: true };
      }
      return { x: clamp((guardX - player.x) / 40, -1, 1), y: clamp((targetY - player.y) / 40, -1, 1), sprint: false };
    }

    const isNearest = nearestToBall(player.team, null) === player && player.role !== 'keeper';
    const weHaveIt = teamHasBall(player.team);
    const ballFree = ball.owner === null;

    if (ball.owner === player) {
      // Dribble upfield, veer away from the nearest opponent, shoot in range.
      const opp = nearestOpponent(player);
      let mx = team.attackDir;
      let my = 0;
      if (opp && dist(player.x, player.y, opp.x, opp.y) < 90) {
        my = player.y < opp.y ? -0.8 : 0.8;
      }
      // Drift toward the goal mouth as the run closes in.
      const goalDist = Math.abs(attackX - player.x);
      if (goalDist < 420) my += clamp((goalY - player.y) / 220, -0.7, 0.7);
      return { x: clamp(mx, -1, 1), y: clamp(my, -1, 1), sprint: goalDist > 260 };
    }

    if ((isNearest && (ballFree || !weHaveIt)) || (ballFree && player.role === 'forward')) {
      // Chase the ball (or its landing spot when it is rolling).
      const tx = ball.x + ball.vx * 0.18;
      const ty = ball.y + ball.vy * 0.18;
      return { x: clamp((tx - player.x) / 50, -1, 1), y: clamp((ty - player.y) / 50, -1, 1), sprint: dist(player.x, player.y, tx, ty) > 160 };
    }

    // Shape: hold the formation anchor, pushed up or down with the ball.
    const push = ((ball.x - (PITCH.x + PITCH.width / 2)) / (PITCH.width / 2)) * team.attackDir * 130;
    const anchor = anchorFor(team, player.role, state.players.indexOf(player));
    const ax = clamp(anchor.x + push * (player.role === 'forward' ? 1 : 0.55), PITCH.x + 20, PITCH.x + PITCH.width - 20);
    const ay = anchor.y + player.seedJitter;
    if (weHaveIt && player.role !== 'defender') {
      // Make a run beyond the ball: push past the carrier toward the far
      // post, so the carrier always has a forward pass and a through-ball
      // can break the line instead of the move dying in midfield.
      const runX = clamp(ball.x + team.attackDir * 210, PITCH.x + 40, PITCH.x + PITCH.width - 40);
      const runY = goalY + (player.seedJitter >= 0 ? 115 : -115);
      return { x: clamp((runX - player.x) / 60, -1, 1), y: clamp((runY - player.y) / 60, -1, 1), sprint: false };
    }
    return { x: clamp((ax - player.x) / 60, -1, 1), y: clamp((ay - player.y) / 60, -1, 1), sprint: false };
  }

  function nearestOpponent(player) {
    let best = null;
    let bestD = Infinity;
    for (const other of state.players) {
      if (other.team === player.team) continue;
      const d = dist(player.x, player.y, other.x, other.y);
      if (d < bestD) {
        bestD = d;
        best = other;
      }
    }
    return best;
  }

  function aiAct(player, now) {
    const ball = state.ball;
    if (ball.owner === player) {
      const attackX = TEAMS[player.team].attackDir === 1 ? PITCH.x + PITCH.width : PITCH.x;
      const goalY = PITCH.y + PITCH.height / 2;
      const goalDist = dist(player.x, player.y, attackX, goalY);
      const keeper = state.players.find((p) => p.team !== player.team && p.role === 'keeper');
      const keeperNear = keeper && dist(keeper.x, keeper.y, attackX, goalY) < 70;
      if (goalDist < 260 && (!keeperNear || goalDist < 200)) {
        // Shoot at the far corner from the keeper.
        const cornerY = goalY + (keeper && keeper.y < goalY ? 62 : -62);
        return shootAt(player, attackX, cornerY, clamp(1.15 - goalDist / 1400, 0.8, 1.1));
      }
      // Pass when a team-mate is clearly better placed and pressure is close.
      const opp = nearestOpponent(player);
      if (opp && dist(player.x, player.y, opp.x, opp.y) < 60 && random.next() < 0.7) {
        return passTo(player);
      }
      return 0;
    }
    return tryTackle(player, now);
  }

  function stepBall(now) {
    const ball = state.ball;
    if (ball.owner) {
      const owner = ball.owner;
      const fx = owner.faceX;
      const fy = owner.faceY;
      ball.x = owner.x + fx * 22;
      ball.y = owner.y + fy * 22;
      ball.vx = owner.vx;
      ball.vy = owner.vy;
      ball.z = 0;
      return 0;
    }
    ball.x += ball.vx * STEP;
    ball.y += ball.vy * STEP;
    ball.z += ball.vz * STEP;
    if (ball.z > 0) ball.vz -= 620 * STEP;
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 60) {
        ball.vz = -ball.vz * 0.45;
      } else ball.vz = 0;
    }
    const drag = Math.max(0, 1 - BALL.friction * STEP);
    ball.vx *= drag;
    ball.vy *= drag;
    if (Math.hypot(ball.vx, ball.vy) < 12) {
      ball.vx = 0;
      ball.vy = 0;
    }

    // A fast shot is parried, not caught: when the ball is flying at a keeper
    // who is close to its path near the goal, the keeper palms it away and it
    // stays in play. Slow balls are still caught and held.
    let events = 0;
    for (const keeper of state.players.filter((p) => p.role === 'keeper')) {
      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed <= BALL.keeperCatchSpeed) continue;
      const myGoalX = TEAMS[keeper.team].attackDir === 1 ? PITCH.x : PITCH.x + PITCH.width;
      const towardGoal = Math.sign(ball.vx) === -TEAMS[keeper.team].attackDir;
      if (!towardGoal || Math.abs(ball.x - myGoalX) > 220) continue;
      if (dist(keeper.x, keeper.y, ball.x, ball.y) > 52) continue;
      state.stats.saves[keeper.team] += 1;
      ball.vx = -ball.vx * 0.35 + (random.next() - 0.5) * 120;
      ball.vy = (random.next() - 0.5) * 420 + (ball.y < PITCH.y + PITCH.height / 2 ? -80 : 80);
      ball.vz = 140;
      ball.passTo = null;
      events |= EVENT_SAVE;
      break;
    }
    if (events & EVENT_SAVE) return events;

    // A loose ball is picked up by the first player close enough; a pass
    // magnetises to its intended receiver so it rarely rolls past them.
    for (const player of state.players) {
      if (player.role === 'keeper' && Math.hypot(ball.vx, ball.vy) > BALL.keeperCatchSpeed) continue;
      const range = ball.passTo === player ? BALL.pickupRange + 16 : BALL.pickupRange;
      if (dist(player.x, player.y, ball.x, ball.y) < range) {
        if (player.role === 'keeper') {
          state.stats.saves[player.team] += 1;
          player.holdUntil = now + KEEPER_HOLD;
          events |= EVENT_SAVE;
        }
        ball.owner = player;
        ball.passTo = null;
        ball.vx = 0;
        ball.vy = 0;
        ball.vz = 0;
        ball.z = 0;
        break;
      }
    }
    if (ball.owner) return events;

    // Walls: the ball bounces everywhere except through an open goal mouth.
    const { top, bottom } = goalMouthY();
    const inMouth = ball.y > top && ball.y < bottom;
    if (ball.x - BALL.radius < PITCH.x) {
      if (inMouth && ball.vx < 0) return goalScored(1);
      ball.x = PITCH.x + BALL.radius;
      ball.vx = Math.abs(ball.vx) * 0.62;
    } else if (ball.x + BALL.radius > PITCH.x + PITCH.width) {
      if (inMouth && ball.vx > 0) return goalScored(0);
      ball.x = PITCH.x + PITCH.width - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * 0.62;
    }
    if (ball.y - BALL.radius < PITCH.y) {
      ball.y = PITCH.y + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.62;
    } else if (ball.y + BALL.radius > PITCH.y + PITCH.height) {
      ball.y = PITCH.y + PITCH.height - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.62;
    }
    return events;
  }

  function goalScored(team) {
    state.score[team] += 1;
    state.lastGoalTeam = team;
    const scorer = state.players.find((p) => p.team === team && p.role !== 'keeper' && dist(p.x, p.y, state.ball.x, state.ball.y) < 420);
    state.goalScorer = scorer ? scorer.name : TEAMS[team].name;
    state.phase = 'goal';
    state.goalTimer = GOAL_PAUSE;
    state.crowd = 1;
    state.ball.vx = 0;
    state.ball.vy = 0;
    return EVENT_GOAL;
  }

  function kickoffAfterGoal() {
    resetPositions(1 - state.lastGoalTeam);
    state.phase = 'play';
  }

  return {
    state,
    reset(matchSecondsOverride) {
      state.score = [0, 0];
      state.clock = matchSecondsOverride ?? matchSeconds;
      state.stats = { shots: [0, 0], onTarget: [0, 0], saves: [0, 0], tackles: [0, 0], possession: [0, 0] };
      state.phase = 'play';
      state.goalTimer = 0;
      state.lastGoalTeam = -1;
      state.goalScorer = null;
      state.crowd = 0.3;
      state.time = 0;
      resetPositions(0);
    },
    controlledPlayer,
    nearestToBall,
    shootAt,
    passTo,
    tryTackle,
    goalMouthY,

    /** Advance one fixed step. `human` is the human's move + intent for this step. */
    step(human, now) {
      let events = 0;
      state.time = now;
      if (state.phase === 'goal') {
        state.goalTimer -= STEP;
        state.crowd = Math.max(0.55, state.crowd - STEP * 0.12);
        if (state.goalTimer <= 0) kickoffAfterGoal();
        return 0;
      }
      if (state.phase !== 'play') return 0;

      state.clock -= STEP;
      // Possession share, for the full-time stats.
      if (state.ball.owner) state.stats.possession[state.ball.owner.team] += STEP;
      else if (state.ball.passTo) state.stats.possession[state.ball.passTo.team] += STEP;

      const controlled = controlledPlayer();
      for (const player of state.players) player.controlled = player === controlled;

      // Human input drives the controlled Fox; the AI drives everyone else.
      for (const player of state.players) {
        if (player === controlled) {
          movePlayer(player, human.move.x, human.move.y, human.move.sprint, now);
        } else {
          const drive = aiDrive(player, now);
          movePlayer(player, drive.x, drive.y, drive.sprint, now);
        }
      }

      // Keeper distribution after a catch.
      for (const keeper of state.players.filter((p) => p.role === 'keeper')) {
        if (state.ball.owner === keeper && now >= keeper.holdUntil && keeper.holdUntil > 0) {
          keeper.holdUntil = -99;
          events |= passTo(keeper);
        }
      }

      // Human intent: shoot / pass / tackle.
      if (controlled) {
        if (human.shoot && state.ball.owner === controlled) {
          const target = human.aim
            ? human.aim
            : { x: TEAMS[0].attackDir === 1 ? PITCH.x + PITCH.width : PITCH.x, y: PITCH.y + PITCH.height / 2 + (random.next() - 0.5) * 120 };
          events |= shootAt(controlled, target.x, target.y, 1);
        } else if (human.pass && state.ball.owner === controlled) {
          events |= passTo(controlled);
        } else if (human.shoot) {
          events |= tryTackle(controlled, now);
        }
      }

      // AI intent (shooting, passing, tackling).
      for (const player of state.players) {
        if (player === controlled) continue;
        events |= aiAct(player, now);
      }

      events |= stepBall(now);

      // The crowd wakes up when the ball is near a goal or a goal just went in.
      const nearGoal = Math.min(
        Math.abs(state.ball.x - PITCH.x),
        Math.abs(state.ball.x - (PITCH.x + PITCH.width)),
      );
      const target = state.phase === 'goal' ? 1 : nearGoal < 260 ? 0.75 : 0.3;
      state.crowd += (target - state.crowd) * STEP * 1.5;

      if (state.clock <= 0) {
        state.clock = 0;
        state.phase = 'over';
        return events | EVENT_FULL_TIME | EVENT_WHISTLE;
      }
      return events;
    },
  };
}
