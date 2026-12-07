// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world for a fixed stretch, steered by a
// simple autopilot that plays the Foxes the way a decent human would — chase
// the ball, pass under pressure, shoot in range — so every frame is what a
// real match looks like, and the same seed always gives the same frame.

import { GOAL_PAUSE, MATCH_SECONDS, PITCH, STEP, TEAMS } from './config.js';
import { EVENT_FULL_TIME, EVENT_GOAL } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 0;
const PLAY_SECONDS = 34;
const END_LIMIT_SECONDS = 320;
const GOAL_LIMIT_SECONDS = 150;

function autopilotHuman(world, now) {
  const state = world.state;
  const controlled = world.controlledPlayer();
  const human = { move: { x: 0, y: 0, sprint: false }, shoot: false, pass: false, aim: null };
  if (!controlled || state.phase !== 'play') return human;
  const ball = state.ball;
  const attackX = PITCH.x + PITCH.width;
  const goalY = PITCH.y + PITCH.height / 2;

  if (ball.owner === controlled) {
    const goalDist = Math.hypot(attackX - controlled.x, goalY - controlled.y);
    if (goalDist < 240) {
      human.shoot = true;
      human.aim = { x: attackX, y: goalY + (controlled.y < goalY ? 62 : -62) };
      return human;
    }
    // Dribble upfield, steering away from the nearest Shark.
    const sharks = state.players.filter((p) => p.team === 1);
    let nearest = null;
    let nearestD = Infinity;
    for (const shark of sharks) {
      const d = Math.hypot(shark.x - controlled.x, shark.y - controlled.y);
      if (d < nearestD) {
        nearestD = d;
        nearest = shark;
      }
    }
    if (nearest && nearestD < 50) {
      // Very tight pressure outside shooting range: lay it off to a team-mate.
      human.pass = true;
      return human;
    }
    let my = 0;
    if (nearest && nearestD < 90) my = controlled.y < nearest.y ? -0.9 : 0.9;
    if (goalDist < 430) my += Math.max(-0.6, Math.min(0.6, (goalY - controlled.y) / 260));
    human.move = { x: 1, y: Math.max(-1, Math.min(1, my)), sprint: goalDist > 300 };
    return human;
  }

  // Chase the ball (or where it is rolling to).
  const tx = ball.x + ball.vx * 0.2;
  const ty = ball.y + ball.vy * 0.2;
  const dx = tx - controlled.x;
  const dy = ty - controlled.y;
  const length = Math.hypot(dx, dy) || 1;
  const far = length > 170;
  human.move = { x: dx / length, y: dy / length, sprint: far };
  human.shoot = true; // Tackle when close enough (Space doubles as a tackle).
  return human;
}

/** Run the world forward until `stop` says so, at most `limitSeconds`. */
function simulate(world, limitSeconds, stop) {
  const steps = Math.floor(limitSeconds / STEP);
  let now = 0;
  for (let index = 0; index < steps; index += 1) {
    const events = world.step(autopilotHuman(world, now), now);
    now += STEP;
    if (stop && stop(events, world.state)) break;
  }
  return now;
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is
 * start) and return the screen to draw over it and the best result to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    simulate(world, PLAY_SECONDS, null);
    return { screen: SCREEN_PLAY, best: null };
  }
  if (name === 'goal') {
    simulate(world, GOAL_LIMIT_SECONDS, (events) => (events & EVENT_GOAL) !== 0);
    // The world is mid-celebration; the renderer draws the GOAL banner.
    if (world.state.phase !== 'goal') {
      // No goal fell in the window: settle for a live play frame instead.
      return { screen: SCREEN_PLAY, best: null };
    }
    return { screen: SCREEN_PLAY, best: null };
  }
  if (name === 'end') {
    simulate(world, END_LIMIT_SECONDS, (events) => (events & EVENT_FULL_TIME) !== 0);
    return { screen: world.state.phase === 'over' ? SCREEN_OVER : SCREEN_PLAY, best: null };
  }
  void GOAL_PAUSE;
  void START_SECONDS;
  return { screen: SCREEN_TITLE, best: null };
}
