// Everything the eye sees, painted on one canvas: the stands and crowd, the
// striped pitch with its markings, both goals with nets, the two teams, the
// ball with its shadow, the scoreboard and clock, and the title, pause, goal
// and full-time overlays. No images are loaded: every mark is drawn.

import { BALL, GAME_TITLE, GOAL, PALETTE, PITCH, STADIUM, TEAMS, VIEW } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function fmtClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const crowdDots = [];
  for (let i = 0; i < 520; i += 1) {
    crowdDots.push({
      x: 30 + Math.random() * (VIEW.width - 60),
      top: Math.random() < 0.5,
      y: 0,
      hue: Math.random(),
      phase: Math.random() * Math.PI * 2,
    });
    crowdDots[i].y = crowdDots[i].top ? 34 + Math.random() * 44 : VIEW.height - 58 + Math.random() * 40;
  }

  function drawStands(state) {
    ctx.fillStyle = PALETTE.stand;
    ctx.fillRect(0, 0, VIEW.width, PITCH.y - 14);
    ctx.fillRect(0, PITCH.y + PITCH.height + 14, VIEW.width, VIEW.height - PITCH.y - PITCH.height - 14);
    ctx.fillStyle = PALETTE.standDark;
    ctx.fillRect(0, PITCH.y - 14, VIEW.width, 6);
    ctx.fillRect(0, PITCH.y + PITCH.height + 8, VIEW.width, 6);
    // The crowd: rows of dots that jump higher the louder the match gets.
    const excitement = state.crowd;
    for (const dot of crowdDots) {
      const jump = excitement > 0.55 ? Math.abs(Math.sin(state.time * 9 + dot.phase)) * 10 * excitement : 0;
      ctx.fillStyle = dot.hue < 0.33 ? '#f97316' : dot.hue < 0.66 ? '#0ea5e9' : '#e2e8f0';
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y - jump, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`★ ${STADIUM}`, 24, 24);
    ctx.textAlign = 'right';
    ctx.fillText('Bay Cup · Matchday', VIEW.width - 24, 24);
    ctx.textAlign = 'center';
  }

  function drawPitch() {
    // Mowing stripes.
    const stripes = 10;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.x + (i * PITCH.width) / stripes, PITCH.y, PITCH.width / stripes + 1, PITCH.height);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle + spot.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes and corner arcs, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(x0, PITCH.y + PITCH.height / 2 - 150, 150 * dir, 300);
      ctx.strokeRect(x0, PITCH.y + PITCH.height / 2 - 82, 62 * dir, 164);
      ctx.beginPath();
      ctx.arc(x0 + 108 * dir, PITCH.y + PITCH.height / 2, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x0 + 108 * dir, PITCH.y + PITCH.height / 2, 92, side === 0 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, side === 0 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
      ctx.stroke();
      for (const cy of [PITCH.y, PITCH.y + PITCH.height]) {
        ctx.beginPath();
        ctx.arc(side === 0 ? PITCH.x : PITCH.x + PITCH.width, cy, 18, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
        ctx.stroke();
      }
    }
  }

  function drawGoals() {
    const cy = PITCH.y + PITCH.height / 2;
    const top = cy - GOAL.mouth / 2;
    for (const side of [0, 1]) {
      const outer = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
      const inner = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      // Net: a pale mesh fading into the stand.
      ctx.fillStyle = 'rgba(226,232,240,0.10)';
      ctx.fillRect(Math.min(outer, inner), top, GOAL.depth, GOAL.mouth);
      ctx.strokeStyle = PALETTE.goalNet;
      ctx.lineWidth = 1;
      for (let i = 1; i < 6; i += 1) {
        ctx.beginPath();
        ctx.moveTo(Math.min(outer, inner) + (GOAL.depth * i) / 6, top);
        ctx.lineTo(Math.min(outer, inner) + (GOAL.depth * i) / 6, top + GOAL.mouth);
        ctx.stroke();
      }
      for (let i = 1; i < 8; i += 1) {
        ctx.beginPath();
        ctx.moveTo(Math.min(outer, inner), top + (GOAL.mouth * i) / 8);
        ctx.lineTo(Math.max(outer, inner), top + (GOAL.mouth * i) / 8);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(inner, top);
      ctx.lineTo(outer, top);
      ctx.lineTo(outer, top + GOAL.mouth);
      ctx.lineTo(inner, top + GOAL.mouth);
      ctx.stroke();
    }
  }

  function drawPlayer(player, state) {
    const team = TEAMS[player.team];
    const controlled = player.controlled && state.phase === 'play';
    // Shadow.
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(player.x + 3, player.y + 12, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Selection ring + arrow for the player the human controls.
    if (controlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 22 + Math.sin(state.time * 6) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(player.x, player.y - 34);
      ctx.lineTo(player.x - 7, player.y - 44);
      ctx.lineTo(player.x + 7, player.y - 44);
      ctx.closePath();
      ctx.fill();
    }
    // Kit: a circle with a darker ring, number on top.
    ctx.fillStyle = team.colour;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.dark;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Facing tick, so a dribble reads as a direction.
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(player.x + player.faceX * 13, player.y + player.faceY * 13);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), player.x, player.y + 0.5);
    ctx.textBaseline = 'alphabetic';
    // Name tag under the controlled player.
    if (controlled) {
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(11,18,32,0.75)';
      const label = player.name;
      const w = ctx.measureText(label).width + 12;
      roundRect(ctx, player.x - w / 2, player.y + 20, w, 18, 9);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, player.x, player.y + 33);
    }
    // Stamina ring for a tired sprinter.
    if (player.stamina < 45) {
      ctx.strokeStyle = player.stamina < 20 ? '#ef4444' : PALETTE.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 19, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * player.stamina) / 100);
      ctx.stroke();
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    const lift = ball.z * 0.45;
    const scale = 1 + ball.z * 0.004;
    // Shadow stays on the grass; the ball rises above it on a shot.
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(ball.x + 2, ball.y + 7, 9 * scale, 3.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - lift, BALL.radius * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - lift, 2.6 * scale, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2 + state.time * 2;
      ctx.beginPath();
      ctx.arc(ball.x + Math.cos(a) * 5.6 * scale, ball.y - lift + Math.sin(a) * 5.6 * scale, 1.4 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawScoreboard(state) {
    const cx = VIEW.width / 2;
    const top = 66;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, cx - 330, top, 660, 52, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textBaseline = 'middle';
    // Home team.
    ctx.fillStyle = TEAMS[0].colour;
    roundRect(ctx, cx - 318, top + 10, 150, 32, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(TEAMS[0].name, cx - 306, top + 27);
    // Away team.
    ctx.fillStyle = TEAMS[1].colour;
    roundRect(ctx, cx + 168, top + 10, 150, 32, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(TEAMS[1].name, cx + 306, top + 27);
    // Score + clock in the middle.
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${state.score[0]}  –  ${state.score[1]}`, cx, top + 22);
    ctx.fillStyle = state.clock <= 15 && state.phase === 'play' ? '#f87171' : PALETTE.gold;
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(fmtClock(state.clock), cx, top + 42);
    ctx.textBaseline = 'alphabetic';
    // Stamina bar for the controlled player.
    const controlled = state.players.find((p) => p.controlled);
    if (controlled && state.phase === 'play') {
      ctx.textAlign = 'left';
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.fillText('SPRINT', 24, VIEW.height - 26);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      roundRect(ctx, 84, VIEW.height - 36, 150, 10, 5);
      ctx.fill();
      ctx.fillStyle = controlled.stamina < 20 ? '#ef4444' : PALETTE.gold;
      roundRect(ctx, 84, VIEW.height - 36, Math.max(10, 150 * (controlled.stamina / 100)), 10, 5);
      ctx.fill();
      ctx.textAlign = 'right';
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('WASD move · Space shoot/tackle · X pass · Shift sprint · P pause', VIEW.width - 24, VIEW.height - 26);
    }
  }

  function drawGoalBanner(state) {
    const team = TEAMS[state.lastGoalTeam];
    ctx.fillStyle = 'rgba(11,18,32,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = team.colour;
    ctx.font = '900 84px system-ui, sans-serif';
    ctx.fillText('GOAL!', VIEW.width / 2, VIEW.height / 2 - 20);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 30px system-ui, sans-serif';
    ctx.fillText(`${state.goalScorer} scores for ${team.name}`, VIEW.width / 2, VIEW.height / 2 + 34);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '700 26px system-ui, sans-serif';
    ctx.fillText(`${TEAMS[0].short} ${state.score[0]} – ${state.score[1]} ${TEAMS[1].short}`, VIEW.width / 2, VIEW.height / 2 + 76);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(11,18,32,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillText('AURORA BAY ARENA  ·  BAY CUP', VIEW.width / 2, 168);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '900 76px system-ui, sans-serif';
    ctx.fillText(GAME_TITLE, VIEW.width / 2, 252);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '400 22px system-ui, sans-serif';
    ctx.fillText('Two minutes. One ball. Beat the Sharks.', VIEW.width / 2, 296);
    // The fixture card.
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, VIEW.width / 2 - 300, 330, 600, 96, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.fillStyle = TEAMS[0].colour;
    ctx.textAlign = 'right';
    ctx.fillText(TEAMS[0].name, VIEW.width / 2 - 40, 372);
    ctx.fillStyle = TEAMS[1].colour;
    ctx.textAlign = 'left';
    ctx.fillText(TEAMS[1].name, VIEW.width / 2 + 40, 372);
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'center';
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.fillText('VS', VIEW.width / 2, 372);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '400 16px system-ui, sans-serif';
    ctx.fillText('You play the Ember Foxes — the ringed player is yours', VIEW.width / 2, 404);
    // Controls.
    ctx.fillStyle = PALETTE.text;
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText('WASD / arrows — move     Space — shoot or tackle     X — pass', VIEW.width / 2, 478);
    ctx.fillText('Shift — sprint (stamina)     Click the pitch — aim a shot     P — pause', VIEW.width / 2, 508);
    if (best && best.score > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = '600 17px system-ui, sans-serif';
      ctx.fillText(`Best result: Foxes ${best.score} – ${best.conceded} Sharks`, VIEW.width / 2, 548);
    }
    // Start button.
    const pulse = 1 + Math.sin(state.time * 4) * 0.04;
    ctx.save();
    ctx.translate(VIEW.width / 2, 620);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = PALETTE.gold;
    roundRect(ctx, -150, -30, 300, 60, 30);
    ctx.fill();
    ctx.fillStyle = '#1c1917';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('KICK OFF  ▶', 0, 1);
    ctx.restore();
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '400 15px system-ui, sans-serif';
    ctx.fillText('Press Enter or click Kick Off', VIEW.width / 2, 690);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(11,18,32,0.66)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = '900 56px system-ui, sans-serif';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 8);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '400 20px system-ui, sans-serif';
    ctx.fillText('Press P or Space to keep playing', VIEW.width / 2, VIEW.height / 2 + 36);
  }

  function drawFullTime(state, best) {
    ctx.fillStyle = 'rgba(11,18,32,0.78)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    const won = state.score[0] > state.score[1];
    const drawn = state.score[0] === state.score[1];
    ctx.fillStyle = won ? PALETTE.gold : PALETTE.text;
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.fillText(drawn ? 'FULL TIME — DRAW' : won ? 'FULL TIME — FOXES WIN!' : 'FULL TIME — SHARKS WIN', VIEW.width / 2, 210);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '800 54px system-ui, sans-serif';
    ctx.fillText(`${TEAMS[0].name}  ${state.score[0]} – ${state.score[1]}  ${TEAMS[1].name}`, VIEW.width / 2, 292);
    // Match stats.
    const rows = [
      ['Shots', state.stats.shots[0], state.stats.shots[1]],
      ['On target', state.stats.onTarget[0], state.stats.onTarget[1]],
      ['Saves', state.stats.saves[0], state.stats.saves[1]],
      ['Tackles', state.stats.tackles[0], state.stats.tackles[1]],
    ];
    ctx.font = '600 20px system-ui, sans-serif';
    let y = 360;
    for (const [label, home, away] of rows) {
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(label, VIEW.width / 2, y);
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'right';
      ctx.fillText(String(home), VIEW.width / 2 - 110, y);
      ctx.textAlign = 'left';
      ctx.fillText(String(away), VIEW.width / 2 + 110, y);
      ctx.textAlign = 'center';
      y += 34;
    }
    const totalPoss = state.stats.possession[0] + state.stats.possession[1];
    const homeShare = totalPoss > 0 ? Math.round((state.stats.possession[0] / totalPoss) * 100) : 50;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText(`Possession  ${homeShare}% – ${100 - homeShare}%`, VIEW.width / 2, y + 8);
    if (best && best.score >= state.score[0]) {
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText(`Best result: Foxes ${best.score} – ${best.conceded} Sharks`, VIEW.width / 2, y + 44);
    }
    ctx.fillStyle = PALETTE.gold;
    roundRect(ctx, VIEW.width / 2 - 170, 600, 340, 56, 28);
    ctx.fill();
    ctx.fillStyle = '#1c1917';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('PLAY AGAIN  (R)', VIEW.width / 2, 629);
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '400 15px system-ui, sans-serif';
    ctx.fillText('Press R or click Play Again', VIEW.width / 2, 692);
  }

  return {
    draw(state, screen, best) {
      ctx.clearRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = PALETTE.backdrop;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      drawStands(state);
      drawPitch();
      drawGoals();
      for (const player of state.players) drawPlayer(player, state);
      drawBall(state);
      drawScoreboard(state);
      if (screen === SCREEN_TITLE) drawTitle(state, best);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_OVER) drawFullTime(state, best);
      else if (state.phase === 'goal') drawGoalBanner(state);
    },
  };
}
