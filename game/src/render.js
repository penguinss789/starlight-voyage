// Every pixel the game shows: the starfield, the planets and the station,
// the ship, the HUD (fuel, resources, score, clock, discovery log), the
// on-screen buttons, and the title / paused / end screens. Drawing only —
// the rules live in survey.js and the input in input.js.

import { COLLECT_RANGE, FIELD, FONT, PALETTE, SCAN, SHIP, STATION } from './config.js';
import { collectableSite, scannableSite } from './survey.js';
import { shipSpeed } from './ship.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const LOG_SHOWN = 5;
/** End-screen log lines: the FLY AGAIN button must still fit under them. */
const END_LOG_SHOWN = 13;

function clock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  const ctx = canvas.getContext('2d');

  /** The on-screen buttons' hit rectangles, refreshed every draw. */
  const buttons = {
    start: null,
    again: null,
    scan: null,
    pause: null,
    sound: null,
  };

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function text(str, x, y, size, colour, align = 'left', weight = '400') {
    ctx.fillStyle = colour;
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(str, x, y);
  }

  function drawBackground(state) {
    const gradient = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.backdropTop);
    gradient.addColorStop(1, PALETTE.backdropBottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const nebula of state.map.nebulae) {
      const colour = nebula.hue === 0 ? PALETTE.nebulaA : nebula.hue === 1 ? PALETTE.nebulaB : PALETTE.nebulaC;
      const glow = ctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.radius);
      glow.addColorStop(0, colour);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(nebula.x - nebula.radius, nebula.y - nebula.radius, nebula.radius * 2, nebula.radius * 2);
    }
    for (const star of state.map.stars) {
      const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(state.elapsed * star.speed + star.phase));
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = '#dfe6ff';
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawStation(state) {
    const station = state.map.station;
    ctx.save();
    ctx.strokeStyle = 'rgba(143, 208, 255, 0.25)';
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(station.x, station.y, STATION.dockRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.translate(station.x, station.y);
    ctx.strokeStyle = PALETTE.station;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      const px = Math.cos(a) * station.radius;
      const py = Math.sin(a) * station.radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = 'rgba(143, 208, 255, 0.25)';
    ctx.beginPath();
    ctx.arc(0, 0, station.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    text(station.name, station.x, station.y - station.radius - 12, 13, PALETTE.station, 'center', '600');
    if (state.docked) text('DOCKED — REFUELLING', station.x, station.y + station.radius + 26, 12, PALETTE.fuel, 'center', '600');
  }

  function drawPlanet(state, site) {
    const near = scannableSite(state) === site;
    if (near) {
      ctx.save();
      ctx.strokeStyle = PALETTE.scanRing;
      ctx.setLineDash([4, 6]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(site.x, site.y, site.radius + SCAN.range, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    const glow = ctx.createRadialGradient(
      site.x - site.radius * 0.35, site.y - site.radius * 0.35, site.radius * 0.1,
      site.x, site.y, site.radius,
    );
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(0.25, site.colour);
    glow.addColorStop(1, '#0a0d18');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(site.x, site.y, site.radius, 0, Math.PI * 2);
    ctx.fill();
    if (site.ringed) {
      ctx.save();
      ctx.strokeStyle = 'rgba(238, 241, 245, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(site.x, site.y, site.radius * 1.7, site.radius * 0.45, -0.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    text(site.name, site.x, site.y - site.radius - 10, 13, PALETTE.text, 'center', '600');
    if (site.collected) {
      text('✓ SURVEYED', site.x, site.y + site.radius + 20, 12, PALETTE.fuel, 'center', '600');
    } else if (site.scanned) {
      text(`◆ ${site.find.label.toUpperCase()} — FLY CLOSER`, site.x, site.y + site.radius + 20, 12, PALETTE.ore, 'center', '600');
    } else {
      text('? UNSCANNED', site.x, site.y + site.radius + 20, 12, PALETTE.muted, 'center', '600');
    }
  }

  function drawShip(state) {
    const ship = state.ship;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flicker = 14 + 6 * Math.sin(state.elapsed * 31);
      ctx.fillStyle = PALETTE.flame;
      ctx.beginPath();
      ctx.moveTo(-SHIP.radius * 0.8, 5);
      ctx.lineTo(-SHIP.radius - flicker, 0);
      ctx.lineTo(-SHIP.radius * 0.8, -5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(SHIP.radius + 4, 0);
    ctx.lineTo(-SHIP.radius * 0.8, 9);
    ctx.lineTo(-SHIP.radius * 0.4, 0);
    ctx.lineTo(-SHIP.radius * 0.8, -9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7fd4ff';
    ctx.beginPath();
    ctx.arc(4, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (state.scanTarget) {
      const percent = Math.floor(state.scanProgress * 100);
      ctx.save();
      ctx.strokeStyle = PALETTE.scanRing;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ship.x, ship.y, SHIP.radius + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * state.scanProgress);
      ctx.stroke();
      ctx.restore();
      text(`SCANNING ${state.scanTarget.name}… ${percent}%`, ship.x, ship.y - SHIP.radius - 18, 13, PALETTE.scanRing, 'center', '600');
    }
  }

  function drawWaypoint(state, waypoint) {
    if (!waypoint) return;
    ctx.save();
    ctx.strokeStyle = PALETTE.waypoint;
    ctx.setLineDash([5, 7]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(state.ship.x, state.ship.y);
    ctx.lineTo(waypoint.x, waypoint.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(waypoint.x, waypoint.y, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(waypoint.x - 14, waypoint.y);
    ctx.lineTo(waypoint.x + 14, waypoint.y);
    ctx.moveTo(waypoint.x, waypoint.y - 14);
    ctx.lineTo(waypoint.x, waypoint.y + 14);
    ctx.stroke();
    ctx.restore();
  }

  function drawTopBar(state, view) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, 48);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, 48, FIELD.width, 1);
    const fuelLow = state.ship.fuel <= 30;
    const fuelColour = fuelLow ? PALETTE.fuelLow : PALETTE.fuel;
    text('FUEL', 18, 30, 13, PALETTE.muted, 'left', '600');
    ctx.fillStyle = '#1a2238';
    roundRect(62, 18, 150, 14, 7);
    ctx.fill();
    ctx.fillStyle = fuelColour;
    roundRect(62, 18, Math.max(0, 150 * (state.ship.fuel / 100)), 14, 7);
    ctx.fill();
    text(`${Math.floor(state.ship.fuel)}`, 220, 30, 14, fuelColour, 'left', '700');
    text(`ORE ${state.ore}`, 292, 30, 14, PALETTE.ore, 'left', '700');
    text(`DATA ${state.data}`, 392, 30, 14, PALETTE.data, 'left', '700');
    text(`RELICS ${state.relics}`, 502, 30, 14, PALETTE.relic, 'left', '700');
    text(`SCORE ${state.score}`, 640, 30, 15, PALETTE.score, 'left', '700');
    const timeColour = state.timeLeft <= 30 ? PALETTE.fuelLow : PALETTE.text;
    text(`TIME ${clock(state.timeLeft)}`, 800, 30, 15, timeColour, 'left', '700');
    if (fuelLow && !state.docked) text('LOW FUEL — RETURN TO HELIOS GATE', 930, 30, 12, PALETTE.fuelLow, 'left', '700');

    buttons.pause = { x: 1168, y: 8, w: 44, h: 32 };
    ctx.fillStyle = '#1a2238';
    roundRect(1168, 8, 44, 32, 6);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    text('II', 1190, 30, 14, PALETTE.text, 'center', '700');
    buttons.sound = { x: 1220, y: 8, w: 44, h: 32 };
    ctx.fillStyle = '#1a2238';
    roundRect(1220, 8, 44, 32, 6);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    text(view.muted ? '✕' : '♪', 1242, 30, 15, PALETTE.text, 'center', '700');
  }

  function drawLog(state) {
    const shown = state.log.slice(-LOG_SHOWN);
    const height = 30 + shown.length * 21;
    const y0 = FIELD.height - 16 - height;
    ctx.fillStyle = PALETTE.panel;
    roundRect(16, y0, 470, height, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    text('DISCOVERY LOG', 30, y0 + 21, 12, PALETTE.muted, 'left', '700');
    shown.forEach((entry, i) => {
      text(`${entry.at}  ${entry.text}`, 30, y0 + 21 + (i + 1) * 21, 13, i === shown.length - 1 ? PALETTE.text : PALETTE.dim, 'left');
    });
  }

  function drawScanButton(state) {
    const target = scannableSite(state);
    const ready = target !== null && !state.scanTarget;
    buttons.scan = { x: FIELD.width - 190, y: FIELD.height - 76, w: 174, h: 56 };
    ctx.fillStyle = ready ? '#173a5e' : '#1a2238';
    roundRect(buttons.scan.x, buttons.scan.y, 174, 56, 8);
    ctx.fill();
    ctx.strokeStyle = ready ? PALETTE.scanRing : PALETTE.panelEdge;
    ctx.lineWidth = ready ? 2 : 1;
    ctx.stroke();
    text(ready ? `SCAN ${target.name}` : state.scanTarget ? 'SCANNING…' : 'SCAN  [E]', FIELD.width - 103, FIELD.height - 42, 14, ready ? PALETTE.scanRing : PALETTE.muted, 'center', '700');
    if (ready) text('found within range', FIELD.width - 103, FIELD.height - 24, 11, PALETTE.muted, 'center');
    else if (!state.scanTarget) {
      const next = collectableSite(state);
      // Right-aligned to the canvas edge: the line is wider than the button.
      text(next ? `fly to ${next.name} to collect` : 'fly near a planet to scan', FIELD.width - 16, FIELD.height - 24, 11, PALETTE.muted, 'right');
    }
  }

  function drawSpeed(state) {
    const speed = Math.round(shipSpeed(state.ship));
    const target = scannableSite(state) || collectableSite(state);
    const hint = state.docked
      ? 'Docked — refuelling'
      : target
        ? (target.scanned ? `Collect at ${target.name} — fly closer` : `Scan ${target.name} — press E or SCAN`)
        : 'Fly to a planet — click one to set a waypoint';
    // Centred in the gap between the log panel and the SCAN button, so the
    // line never runs under either of them.
    text(`${speed} m/s  ·  ${hint}`, 788, FIELD.height - 24, 13, PALETTE.muted, 'center');
  }

  function drawTitle(state, view) {
    ctx.fillStyle = 'rgba(5, 8, 20, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('STARLIGHT VOYAGE', FIELD.width / 2, 128, 54, PALETTE.bright, 'center', '800');
    text('Pilot the survey ship SS Wayfarer across a seeded system — scan the planets,', FIELD.width / 2, 164, 17, PALETTE.muted, 'center');
    text('bring their finds home, and beat the survey clock.', FIELD.width / 2, 188, 17, PALETTE.muted, 'center');
    const panelX = FIELD.width / 2 - 330;
    ctx.fillStyle = PALETTE.panel;
    roundRect(panelX, 220, 660, 300, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    text('HOW TO PLAY', FIELD.width / 2, 252, 16, PALETTE.score, 'center', '700');
    const lines = [
      ['FLY', '← → turn · ↑ thrust · ↓ brake · click a planet to set a waypoint'],
      ['SCAN', 'Fly within a planet’s ring, press E or SCAN — the scan answers in a second'],
      ['COLLECT', 'Fly a scanned planet close and its find comes aboard'],
      ['FUEL', 'Thrust burns fuel · dock at HELIOS GATE to refuel · out of fuel, stranded'],
      ['CLOCK', '180 seconds — when it ends, leftover fuel and a full survey pay extra'],
      ['THE WRECK', 'Three discoveries triangulate a distress signal — a lost ship, worth 100'],
    ];
    lines.forEach(([head, body], i) => {
      const y = 286 + i * 34;
      text(head, panelX + 28, y, 14, PALETTE.data, 'left', '700');
      text(body, panelX + 128, y, 14, PALETTE.text, 'left');
    });
    buttons.start = { x: FIELD.width / 2 - 150, y: 552, w: 300, h: 52 };
    ctx.fillStyle = '#1d4e79';
    roundRect(buttons.start.x, buttons.start.y, 300, 52, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.scanRing;
    ctx.lineWidth = 2;
    ctx.stroke();
    text('LAUNCH  —  ENTER / CLICK', FIELD.width / 2, 586, 17, PALETTE.bright, 'center', '700');
    if (view.best > 0) text(`BEST SCORE ${view.best}`, FIELD.width / 2, 640, 14, PALETTE.score, 'center', '700');
    text('Sound: M or the ♪ button · Pause: ESC or P', FIELD.width / 2, 668, 12, PALETTE.dim, 'center');
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(5, 8, 20, 0.66)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('PAUSED', FIELD.width / 2, 340, 44, PALETTE.bright, 'center', '800');
    text('ESC or P to resume · the survey clock is stopped', FIELD.width / 2, 380, 16, PALETTE.muted, 'center');
  }

  function drawOver(state, view) {
    ctx.fillStyle = 'rgba(5, 8, 20, 0.78)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const complete = state.overKind === 'complete';
    text(complete ? 'MISSION COMPLETE' : 'STRANDED', FIELD.width / 2, 96, 44, complete ? PALETTE.fuel : PALETTE.fuelLow, 'center', '800');
    text(
      complete ? 'The survey window closed — the Wayfarer comes home.' : 'Out of fuel, far from Helios Gate — the run ends here.',
      FIELD.width / 2, 128, 16, PALETTE.muted, 'center',
    );
    const breakdown = view.breakdown;
    const panelX = FIELD.width / 2 - 300;
    ctx.fillStyle = PALETTE.panel;
    roundRect(panelX, 156, 600, 150, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    text(`SURVEY POINTS    ${breakdown.survey}`, FIELD.width / 2, 196, 17, PALETTE.text, 'center', '600');
    text(`FUEL BONUS  (+1 per 2 fuel left)    ${breakdown.fuel}`, FIELD.width / 2, 226, 17, PALETTE.text, 'center', '600');
    text(`FULL SURVEY BONUS    ${breakdown.fullSurvey}`, FIELD.width / 2, 256, 17, PALETTE.text, 'center', '600');
    text(`SCORE    ${breakdown.total}      ·      BEST ${Math.max(view.best, breakdown.total)}`, FIELD.width / 2, 292, 19, PALETTE.score, 'center', '700');
    text(
      `Sites surveyed ${state.collected} of ${state.map.planets.length + (state.map.wreck.hidden ? 0 : 1)}  ·  ORE ${state.ore}  ·  DATA ${state.data}  ·  RELICS ${state.relics}`,
      FIELD.width / 2, 336, 14, PALETTE.muted, 'center',
    );
    const shown = state.log.slice(-END_LOG_SHOWN);
    const logHeight = 30 + shown.length * 19;
    const logY = 360;
    ctx.fillStyle = PALETTE.panel;
    roundRect(panelX - 60, logY, 720, logHeight, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    text(`DISCOVERY LOG  (${state.log.length} entries)`, FIELD.width / 2, logY + 22, 13, PALETTE.muted, 'center', '700');
    shown.forEach((entry, i) => {
      text(`${entry.at}  ${entry.text}`, FIELD.width / 2, logY + 22 + (i + 1) * 19, 13, PALETTE.text, 'center');
    });
    buttons.again = { x: FIELD.width / 2 - 150, y: logY + logHeight + 18, w: 300, h: 48 };
    ctx.fillStyle = '#1d4e79';
    roundRect(buttons.again.x, buttons.again.y, 300, 48, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.scanRing;
    ctx.lineWidth = 2;
    ctx.stroke();
    text('FLY AGAIN  —  ENTER / CLICK', FIELD.width / 2, buttons.again.y + 31, 16, PALETTE.bright, 'center', '700');
  }

  return {
    buttons,
    /** Paint one frame. `view` carries the screen, the best score, mute state and the waypoint. */
    draw(state, view) {
      buttons.start = null;
      buttons.again = null;
      buttons.scan = null;
      drawBackground(state);
      drawStation(state);
      for (const site of state.map.planets) drawPlanet(state, site);
      if (!state.map.wreck.hidden) drawPlanet(state, state.map.wreck);
      drawWaypoint(state, view.waypoint);
      drawShip(state);
      if (view.screen === SCREEN_TITLE) {
        drawTitle(state, view);
        return;
      }
      drawTopBar(state, view);
      // The end screen carries the full log itself, so the HUD log stays
      // hidden under its overlay instead of showing through at the edge.
      if (view.screen !== SCREEN_OVER) drawLog(state);
      if (view.screen === SCREEN_PLAY) {
        drawScanButton(state);
        drawSpeed(state);
      } else if (view.screen === SCREEN_PAUSED) {
        drawScanButton(state);
        drawSpeed(state);
        drawPaused();
      } else if (view.screen === SCREEN_OVER) {
        drawOver(state, view);
      }
    },
  };
}
