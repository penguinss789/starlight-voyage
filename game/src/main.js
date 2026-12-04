// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and mission over.
//
// ?seed=N fixes the star map. ?shot=start|play|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_COLLECT, EVENT_COMPLETE, EVENT_SCAN, EVENT_STRANDED, EVENT_WRECK, resetWorld, scoreBreakdown, stepWorld } from './survey.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { autopilotControl, siteApproachPoint, steerToward } from './autopilot.js';
import { stageShot } from './shots.js';
import { visibleSites } from './starmap.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** How close the ship must get to a clicked waypoint before it is cleared. */
const WAYPOINT_ARRIVE = 42;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

/**
 * Read-only handle for automated play-testing (screenshots, input checks):
 * the screen, the numbers the HUD shows, and the sites on the map.
 */
function exposeGame(getScreen, getMuted, getWaypoint) {
  window.__game = {
    screen: () => getScreen(),
    state: () => ({
      screen: getScreen(),
      fuel: world.state.ship.fuel,
      ore: world.state.ore,
      data: world.state.data,
      relics: world.state.relics,
      score: world.state.score,
      timeLeft: world.state.timeLeft,
      discoveries: world.state.discoveries,
      collected: world.state.collected,
      logLength: world.state.log.length,
      lastLog: world.state.log.length > 0 ? world.state.log[world.state.log.length - 1].text : '',
      overKind: world.state.overKind,
      docked: world.state.docked,
      ship: { x: world.state.ship.x, y: world.state.ship.y },
      scanTarget: world.state.scanTarget ? world.state.scanTarget.name : null,
      muted: getMuted(),
      waypoint: getWaypoint(),
      planets: world.state.map.planets.map((site) => ({ name: site.name, x: site.x, y: site.y, radius: site.radius, scanned: site.scanned, collected: site.collected })),
      wreck: { hidden: world.state.map.wreck.hidden, x: world.state.map.wreck.x, y: world.state.map.wreck.y },
    }),
  };
}

function runShot(name) {
  const scene = stageShot(name, world);
  const view = {
    screen: scene.screen,
    best: scene.best,
    muted: false,
    waypoint: null,
    breakdown: scoreBreakdown(world.state),
  };
  exposeGame(() => scene.screen, () => true, () => null);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, view);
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
  let waypoint = null;
  let wasDocked = false;
  let pendingScan = false;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each find.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    resetWorld(world, createRandom(Math.floor(Math.random() * 4294967296)));
    waypoint = null;
    wasDocked = false;
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Survey the system before the clock runs out.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    if (world.state.overKind === 'complete') audio.play('fanfare');
    else audio.play('stranded');
    announce(`Mission over. Score ${world.state.score}. Best ${best}.`);
  }

  /** Flying orders for this frame: the player's keys, or the waypoint's steering. */
  function flightControl() {
    const keys = input.steering();
    const manual = keys.steer !== 0 || keys.thrust || keys.brake;
    if (manual) waypoint = null;
    if (waypoint) {
      const dx = waypoint.x - world.state.ship.x;
      const dy = waypoint.y - world.state.ship.y;
      if (Math.hypot(dx, dy) < WAYPOINT_ARRIVE) waypoint = null;
      else if (waypoint.site) {
        // A planet waypoint aims at the near edge, not the centre: flying at
        // the centre would orbit the rim without ever collecting the find.
        const aim = siteApproachPoint(world.state.ship, waypoint.site);
        return steerToward(world.state.ship, aim.x, aim.y, 0);
      } else return steerToward(world.state.ship, waypoint.x, waypoint.y, WAYPOINT_ARRIVE);
    }
    return { steer: keys.steer, thrust: keys.thrust, brake: keys.brake, scan: false };
  }

  function inRect(point, rect) {
    return rect && point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
  }

  function handleClicks() {
    for (const point of input.takeClicks()) {
      audio.unlock();
      if (inRect(point, renderer.buttons.sound)) {
        audio.toggleMute();
        continue;
      }
      if (screen === SCREEN_TITLE) {
        startGame();
        continue;
      }
      if (screen === SCREEN_OVER) {
        startGame();
        continue;
      }
      if (inRect(point, renderer.buttons.pause)) {
        screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
        announce(screen === SCREEN_PAUSED ? 'Paused.' : 'Playing.');
        continue;
      }
      if (screen !== SCREEN_PLAY) continue;
      if (inRect(point, renderer.buttons.scan)) {
        pendingScan = true;
        continue;
      }
      let clickedSite = null;
      for (const site of visibleSites(world.state.map)) {
        if (Math.hypot(point.x - site.x, point.y - site.y) <= site.radius + 14) clickedSite = site;
      }
      waypoint = clickedSite ? { x: clickedSite.x, y: clickedSite.y, site: clickedSite } : null;
    }
  }

  /** Presses read once per frame and shared by the handlers and the step. */
  function handlePresses(presses) {
    for (let i = 0; i < presses.mute; i += 1) audio.toggleMute();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (presses.confirm > 0) {
        startGame();
        presses.confirm = 0;
      }
      return;
    }
    for (let i = 0; i < presses.pause; i += 1) {
      screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
      announce(screen === SCREEN_PAUSED ? 'Paused.' : 'Playing.');
    }
  }

  function step(presses) {
    if (screen === SCREEN_TITLE) {
      stepWorld(world, STEP, autopilotControl(world.state), true);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const control = flightControl();
    if (presses.scan > 0 || presses.confirm > 0 || pendingScan) control.scan = true;
    pendingScan = false;
    const events = stepWorld(world, STEP, control, false);
    if (events & EVENT_SCAN) audio.play('scan');
    if (events & EVENT_COLLECT) audio.play('collect');
    if (events & EVENT_WRECK) audio.play('wreck');
    if (world.state.docked && !wasDocked) audio.play('dock');
    wasDocked = world.state.docked;
    if (world.state.ship.fuel <= 30 && !world.state.docked) audio.warn();
    if (events & EVENT_COMPLETE || events & EVENT_STRANDED) endGame();
    else if (events & EVENT_COLLECT) announce(world.state.log[world.state.log.length - 1].text);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const presses = input.takePresses();
    handleClicks();
    handlePresses(presses);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(presses);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, {
      screen,
      best,
      muted: audio.isMuted(),
      waypoint,
      breakdown: scoreBreakdown(world.state),
    });
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // Read-only handle for automated play-testing (screenshots, input checks).
  exposeGame(() => screen, () => audio.isMuted(), () => waypoint);

  announce('Starlight Voyage. Press Enter or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
