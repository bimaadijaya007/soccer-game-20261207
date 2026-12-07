// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and full time.
//
// ?seed=N fixes the match. ?duration=N plays a match of N seconds.
// ?shot=start|play|goal|end (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady for a
// screenshot.
import { BEST_KEY, MATCH_SECONDS, PITCH, STEP, VIEW } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_FULL_TIME, EVENT_GOAL, EVENT_KICK, EVENT_SAVE, EVENT_TACKLE, EVENT_WHISTLE } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_PASS, ACTION_RESTART, ACTION_SHOOT, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const durationParam = Number.parseInt(params.get('duration') ?? '', 10);
const matchSeconds = Number.isInteger(durationParam) && durationParam > 0 ? durationParam : MATCH_SECONDS;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed), matchSeconds);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(BEST_KEY) ?? 'null');
    if (parsed && Number.isInteger(parsed.score) && Number.isInteger(parsed.conceded)) return parsed;
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
  return null;
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(value));
  } catch {
    // Best result is forgotten when storage is off.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let now = 0;
  let pendingShoot = false;
  let pendingPass = false;
  let pendingAim = null;
  let lastPointerMove = -99;
  let lastPointer = { x: 0, y: 0 };

  // Screen readers (and anyone watching the page's text) hear the screen changes and each goal.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    pendingShoot = false;
    pendingPass = false;
    pendingAim = null;
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.whistle(1);
    announce('Kick off! You play the Ember Foxes, attacking right.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const [foxes, sharks] = world.state.score;
    if (!best || foxes > best.score || (foxes === best.score && sharks < best.conceded)) {
      best = { score: foxes, conceded: sharks };
      saveBest(best);
    }
    const result = foxes > sharks ? 'Foxes win' : foxes === sharks ? 'a draw' : 'Sharks win';
    announce(`Full time. Foxes ${foxes}, Sharks ${sharks}. ${result}. Press R to play again.`);
  }

  function handleEvents(events) {
    if (events & EVENT_GOAL) {
      audio.goalCheer();
      announce(`Goal! ${world.state.goalScorer} scores for ${world.state.lastGoalTeam === 0 ? 'the Foxes' : 'the Sharks'}. ${world.state.score[0]}-${world.state.score[1]}.`);
    }
    if (events & EVENT_KICK) audio.kick(1);
    if (events & EVENT_SAVE) audio.save();
    if (events & EVENT_TACKLE) audio.kick(0.5);
    if (events & EVENT_WHISTLE) audio.whistle(3);
    if (events & EVENT_FULL_TIME) endGame();
  }

  /** The mouse aim for a shot: the pointer, when it recently moved over the pitch. */
  function mouseAim() {
    const pointer = input.pointer();
    if (pointer.x !== lastPointer.x || pointer.y !== lastPointer.y) {
      lastPointer = pointer;
      lastPointerMove = now;
    }
    if (now - lastPointerMove > 3) return null;
    if (pointer.x < PITCH.x || pointer.x > PITCH.x + PITCH.width) return null;
    if (pointer.y < PITCH.y || pointer.y > PITCH.y + PITCH.height) return null;
    return pointer;
  }

  function clickHits(button) {
    const pointer = input.pointer();
    return pointer.x >= button.x - button.w / 2 && pointer.x <= button.x + button.w / 2
      && pointer.y >= button.y - button.h / 2 && pointer.y <= button.y + button.h / 2;
  }

  const KICK_OFF_BUTTON = { x: VIEW.width / 2, y: 620, w: 300, h: 60 };
  const AGAIN_BUTTON = { x: VIEW.width / 2, y: 628, w: 340, h: 56 };

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM || (click && clickHits(KICK_OFF_BUTTON))) {
        audio.click();
        startGame();
      }
      return;
    }
    if (screen === SCREEN_OVER) {
      if ((actions & (ACTION_CONFIRM | ACTION_RESTART)) || (click && clickHits(AGAIN_BUTTON))) {
        audio.click();
        startGame();
      }
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    // SCREEN_PLAY.
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & ACTION_SHOOT) pendingShoot = true;
    if (actions & ACTION_PASS) pendingPass = true;
    if (click) {
      // A click on the pitch aims a shot there; a click elsewhere is ignored.
      if (click.x >= PITCH.x && click.x <= PITCH.x + PITCH.width && click.y >= PITCH.y && click.y <= PITCH.y + PITCH.height) {
        pendingAim = click;
        pendingShoot = true;
      }
    }
  }

  function step() {
    const move = input.move();
    const human = {
      move,
      shoot: pendingShoot,
      pass: pendingPass,
      aim: pendingAim ?? mouseAim(),
    };
    pendingShoot = false;
    pendingPass = false;
    pendingAim = null;
    handleEvents(world.step(human, now));
    now += STEP;
  }

  function frame(frameNow) {
    requestAnimationFrame(frame);
    accumulator += Math.min((frameNow - last) / 1000, MAX_FRAME);
    last = frameNow;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the Sharks score unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // The playtest's handle: read the match, drive it, and check it ended.
  window.__game = {
    world,
    get screen() {
      return screen;
    },
    start: startGame,
    input,
    audio,
  };

  announce('Bay Cup Strikers. Press Enter or click Kick Off to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
