import { CANVAS } from './config.js';
import { drawEnvironmentBack, drawFloodlightGlow } from './environment.js';
import { drawPitch, drawGoalsOverlay } from './pitch.js';
import { drawEntities } from './entities.js';
import { drawCrowdBack, drawCrowdFront, drawParticlesAndCommentary } from './crowd.js';
import { drawHud } from './hud.js';

export function renderFrame(ctx, state) {
  ctx.save();
  ctx.clearRect(0, 0, CANVAS.width, CANVAS.height);

  // 1. Night sky, urban village apartments, laundry lines, night-market stalls, cage & floodlight towers
  drawEnvironmentBack(ctx, state);

  // 2. Spectators along upper bleacher rail
  drawCrowdBack(ctx, state);

  // 3. Striped synthetic turf, glowing markings, perimeter boards, and goal interiors/nets
  drawPitch(ctx, state);

  // 4. Pass trajectory guides, sprint afterimages, 10 players, 3D rising ball & comet trails
  drawEntities(ctx, state);

  // 5. Elevated 3D goal crossbars, top stanchions, and roof netting over entities inside goal mouth
  drawGoalsOverlay(ctx, state);

  // 6. Volumetric golden floodlight cones, star-burst lamp halos, and atmospheric light dust
  drawFloodlightGlow(ctx, state);

  // 7. Foreground cheering spectators along lower cage rail
  drawCrowdFront(ctx, state);

  // 8. Tackle/shot sparks, goal confetti, and live commentary ribbon
  drawParticlesAndCommentary(ctx, state);

  // 9. Broadcast scoreboard, match clock, bottom tactical bar, and non-obstructive phase overlays
  drawHud(ctx, state);

  ctx.restore();
}
