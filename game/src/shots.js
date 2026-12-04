// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed stretch, steered by the
// autopilot, so the frame is what a real run looks like and the same seed
// always gives the same frame.

import { MISSION_SECONDS, STEP } from './config.js';
import { autopilotControl } from './autopilot.js';
import { EVENT_COMPLETE, EVENT_STRANDED, resetWorld, stepWorld } from './survey.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 45;

/** Run the world forward `seconds` of autopilot play; stop early if it ends. */
function playForward(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const events = stepWorld(world, STEP, autopilotControl(world.state), false);
    if (events & (EVENT_COMPLETE | EVENT_STRANDED)) return true;
  }
  return world.state.over;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 * The best shown is the run's own score, so a shot never depends on the
 * browser's stored best and stays byte-identical anywhere.
 */
export function stageShot(name, world) {
  resetWorld(world, world.random);
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      stepWorld(world, STEP, autopilotControl(world.state), true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    playForward(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  playForward(world, MISSION_SECONDS + 5);
  return { screen: SCREEN_OVER, best: world.state.score };
}
