import { drawPixelFxFrame } from '../sprites/pixelfxPlayer';
import { getPokemonSpriteSheet } from '../sprites/spriteRenderer';
import {
  BeamStruggleState,
  DetonationMark,
  DomainExpansionState,
  DramaticFinishState,
  GravityWellEntity,
  JudgementCutState,
  PinballBlitzState,
  RagingDemonState,
  SuperCutInState,
  TimeStopState,
  TripleFinishState,
} from './superMechanics';
import { Fighter } from './types';

/**
 * #5 Domain Expansion world-space arena overwrite (drawn right over the stadium floor).
 */
export function drawDomainWorldOverlay(
  ctx: CanvasRenderingContext2D,
  domain: DomainExpansionState,
  cx: number,
  cy: number,
  arenaRadius: number,
  animTime: number,
): void {
  const expandT = Math.min(1, domain.elapsed / 0.55);
  const fadeOut = domain.elapsed > domain.duration - 0.8 ? Math.max(0, (domain.duration - domain.elapsed) / 0.8) : 1;
  const r = arenaRadius * expandT;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  // Moody elemental domain tint
  ctx.fillStyle = domain.color;
  ctx.globalAlpha = 0.22 * fadeOut;
  ctx.fillRect(cx - arenaRadius, cy - arenaRadius, arenaRadius * 2, arenaRadius * 2);

  // Rotating arcane/elemental domain geometry lines
  ctx.translate(cx, cy);
  ctx.rotate(animTime * 0.28);
  ctx.strokeStyle = domain.accentColor;
  ctx.lineWidth = 2.5;
  ctx.globalAlpha = 0.34 * fadeOut;
  ctx.beginPath();
  ctx.arc(0, 0, arenaRadius * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  // 8-point elemental star inside the Domain
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * 2 * i) / 8;
    ctx.moveTo(Math.cos(a) * arenaRadius * 0.25, Math.sin(a) * arenaRadius * 0.25);
    ctx.lineTo(Math.cos(a) * arenaRadius * 0.92, Math.sin(a) * arenaRadius * 0.92);
  }
  ctx.stroke();
  ctx.restore();

  // Expanding rim shockwave
  ctx.save();
  ctx.strokeStyle = domain.accentColor;
  ctx.lineWidth = 6 * (1 - expandT * 0.6);
  ctx.globalAlpha = 0.8 * fadeOut;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/**
 * #7 Gravity Well / Singularity Vortex (world space).
 */
export function drawGravityWells(
  ctx: CanvasRenderingContext2D,
  wells: GravityWellEntity[],
  animTime: number,
): void {
  for (const w of wells) {
    const fade = w.elapsed > w.duration - 0.35 ? Math.max(0, (w.duration - w.elapsed) / 0.35) : 1;
    ctx.save();
    ctx.globalAlpha = 0.85 * fade;
    // Swirling pull rings
    ctx.strokeStyle = w.color;
    ctx.lineWidth = 2.2;
    for (let ring = 0; ring < 3; ring++) {
      const phase = ((animTime * 1.4 + ring * 0.33) % 1);
      const rad = w.radius * (1 - phase * 0.78);
      ctx.globalAlpha = (1 - phase) * 0.55 * fade;
      ctx.beginPath();
      ctx.arc(w.x, w.y, rad, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    drawPixelFxFrame(ctx, 'black-hole', w.x, w.y, w.elapsed, {
      scale: 1.55,
      loop: true,
      speedMult: 0.9,
      alpha: fade,
      additive: true,
    });
  }
}

/**
 * #8 Judgement Cut Spatial Slash Grid (world space).
 */
export function drawJudgementCuts(ctx: CanvasRenderingContext2D, cuts: JudgementCutState[]): void {
  for (const cut of cuts) {
    const isShatter = cut.elapsed >= cut.telegraphSec;
    const progress = isShatter
      ? Math.min(1, (cut.elapsed - cut.telegraphSec) / Math.max(0.1, cut.duration - cut.telegraphSec))
      : Math.min(1, cut.elapsed / Math.max(0.1, cut.telegraphSec));

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const line of cut.lines) {
      if (!isShatter) {
        // Razor-thin glowing telegraph hairline
        ctx.strokeStyle = cut.color;
        ctx.lineWidth = 1.6 + progress * 1.8;
        ctx.globalAlpha = 0.45 + progress * 0.45;
        ctx.beginPath();
        ctx.moveTo(line.x1, line.y1);
        ctx.lineTo(line.x2, line.y2);
        ctx.stroke();
      } else {
        // Blinding white-hot dimensional shatter!
        const alpha = Math.max(0, 1 - progress);
        ctx.strokeStyle = cut.color;
        ctx.lineWidth = 12 * (1 - progress * 0.5);
        ctx.globalAlpha = alpha * 0.75;
        ctx.beginPath();
        ctx.moveTo(line.x1, line.y1);
        ctx.lineTo(line.x2, line.y2);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4.5 * (1 - progress * 0.4);
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.moveTo(line.x1, line.y1);
        ctx.lineTo(line.x2, line.y2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

/**
 * #10 Growing Spirit Bomb Sky-Orb above charging fighter (world space).
 */
export function drawSpiritBombChargeOrb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  chargeRatio: number,
  color: string,
  coreColor: string,
  animTime: number,
): void {
  const rad = 14 + chargeRatio * 56;
  const orbY = y - 62 - chargeRatio * 34;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Outer glowing shell
  const grad = ctx.createRadialGradient(x, orbY, rad * 0.15, x, orbY, rad * 1.45);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.35, coreColor);
  grad.addColorStop(0.7, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, orbY, rad * 1.45, 0, Math.PI * 2);
  ctx.fill();

  // Pulsing energy arcs feeding into the sky-orb
  ctx.strokeStyle = coreColor;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.75;
  for (let i = 0; i < 4; i++) {
    const a = animTime * 4.5 + (Math.PI * 2 * i) / 4;
    ctx.beginPath();
    ctx.arc(x, orbY, rad * (0.85 + Math.sin(animTime * 9 + i) * 0.12), a, a + 1.1);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * #12 Pinball Blitz neon laser-cage ribbon trail (world space).
 */
export function drawPinballBlitzTrail(ctx: CanvasRenderingContext2D, blitz: PinballBlitzState): void {
  if (blitz.trail.length < 2) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.strokeStyle = blitz.color;
  ctx.lineWidth = 14;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.moveTo(blitz.trail[0].x, blitz.trail[0].y);
  for (let i = 1; i < blitz.trail.length; i++) {
    ctx.lineTo(blitz.trail[i].x, blitz.trail[i].y);
  }
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4.5;
  ctx.globalAlpha = 0.9;
  ctx.stroke();
  ctx.restore();
}

/**
 * #15 Orbiting Detonation Marks around marked fighter (world space).
 */
export function drawDetonationMarks(
  ctx: CanvasRenderingContext2D,
  marks: DetonationMark[],
  player: Fighter,
  enemy: Fighter,
  animTime: number,
): void {
  for (const m of marks) {
    const target = m.targetSide === 'player' ? player : enemy;
    const urgency = 1 - Math.max(0, m.timer / m.maxTimer);
    const angle = animTime * (3.5 + urgency * 7) + m.orbitOffset;
    const rx = 28 - urgency * 8;
    const mx = target.x + Math.cos(angle) * rx;
    const my = target.y - 16 + Math.sin(angle) * (rx * 0.55);

    drawPixelFxFrame(ctx, 'rune-circle', mx, my, animTime, {
      scale: 0.48 + urgency * 0.25,
      loop: true,
      speedMult: 1.0 + urgency,
      additive: true,
    });
  }
}

/**
 * #18 3v3 Triple Finish synchronized mega-beam (world space).
 */
export function drawTripleFinishWorld(
  ctx: CanvasRenderingContext2D,
  tf: TripleFinishState,
  animTime: number,
): void {
  // Draw flanking teammate sprites
  for (const ally of tf.allies) {
    const img = getPokemonSpriteSheet(ally.speciesId);
    if (img) {
      ctx.save();
      ctx.globalAlpha = 0.92;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, 64, 64, ally.x - 28, ally.y - 52, 56, 56);
      ctx.restore();
    }
    if (!tf.fired) {
      drawPixelFxFrame(ctx, 'charge-up', ally.x, ally.y - 8, tf.elapsed, {
        scale: 0.9,
        loop: true,
        additive: true,
      });
    }
  }

  if (!tf.fired || tf.allies.length === 0) return;

  const fireElapsed = Math.max(0, tf.elapsed - 0.55);
  const grow = Math.min(1, fireElapsed / 0.35);
  const len = 540 * grow;
  const cx = tf.allies[0].x;
  const cy = tf.allies[0].y;
  const angle = Math.atan2(tf.dirY, tf.dirX);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // Individual converging beams from each ally into the merged braided rainbow super-beam!
  for (let i = 0; i < tf.allies.length; i++) {
    const a = tf.allies[i];
    ctx.strokeStyle = a.color;
    ctx.lineWidth = 18;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y - 10);
    ctx.lineTo(cx + Math.cos(angle) * 55, cy + Math.sin(angle) * 55);
    ctx.lineTo(cx + Math.cos(angle) * len, cy + Math.sin(angle) * len);
    ctx.stroke();
  }

  // Blinding braided core
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 0.92;
  const wave = Math.sin(animTime * 40) * 4;
  ctx.fillRect(0, -14 - wave * 0.5, len, 28 + wave);

  // Huge tip wavefront
  ctx.beginPath();
  ctx.arc(len, 0, 32 + Math.sin(animTime * 35) * 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * #2 Interactive Beam Struggle clash sphere & lightning arcs (world space).
 */
export function drawBeamStruggleWorld(
  ctx: CanvasRenderingContext2D,
  bs: BeamStruggleState,
  animTime: number,
): void {
  const pulse = 32 + Math.sin(animTime * 42) * 8;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const grad = ctx.createRadialGradient(bs.clashX, bs.clashY, 6, bs.clashX, bs.clashY, pulse * 2.1);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.35, '#fde047');
  grad.addColorStop(0.65, bs.balance >= 0 ? bs.playerColor : bs.enemyColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(bs.clashX, bs.clashY, pulse * 2.1, 0, Math.PI * 2);
  ctx.fill();

  // Crackling lightning arcs radiating from clash sphere
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 2.6;
  for (let i = 0; i < 6; i++) {
    const a = animTime * 12 + (Math.PI * 2 * i) / 6;
    const r1 = pulse * 0.6;
    const r2 = pulse * (1.4 + Math.sin(animTime * 30 + i * 2) * 0.45);
    ctx.beginPath();
    ctx.moveTo(bs.clashX + Math.cos(a) * r1, bs.clashY + Math.sin(a) * r1);
    ctx.lineTo(bs.clashX + Math.cos(a + 0.18) * ((r1 + r2) * 0.5), bs.clashY + Math.sin(a + 0.18) * ((r1 + r2) * 0.5));
    ctx.lineTo(bs.clashX + Math.cos(a) * r2, bs.clashY + Math.sin(a) * r2);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Screen-space cinematic overlays:
 * - #6 Time Stop stasis tint
 * - #3 Raging Demon pitch-black flash
 * - #1 Super Flash Anime Cut-In
 * - #2 Beam Struggle Tug-of-War meter
 * - #4 Dramatic Finish manga banner
 * - #5 Domain active top pill
 */
export function drawSuperScreenOverlays(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  state: {
    cutIn: SuperCutInState | null;
    beamStruggle: BeamStruggleState | null;
    ragingDemon: RagingDemonState | null;
    timeStop: TimeStopState | null;
    dramaticFinish: DramaticFinishState | null;
    domain: DomainExpansionState | null;
    animTime: number;
  },
): void {
  // #6 Time Stop eerie desaturated/cyan screen wash
  if (state.timeStop) {
    const ts = state.timeStop;
    const expand = Math.min(1, ts.elapsed / 0.28);
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 56, 0.36)';
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 8 * (1 - expand * 0.7);
    ctx.globalAlpha = Math.max(0, 1 - expand);
    ctx.beginPath();
    ctx.arc(viewW * 0.5, viewH * 0.5, Math.hypot(viewW, viewH) * 0.65 * expand, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = 0.92;
    ctx.font = '900 18px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`TIME STOP • ${(ts.duration - ts.elapsed).toFixed(1)}s`, viewW * 0.5, 118);
    ctx.restore();
  }

  // #3 Raging Demon "Lights Out" blackout + rapid comic slash flashes!
  if (state.ragingDemon && state.ragingDemon.phase === 'blackout') {
    const rd = state.ragingDemon;
    ctx.save();
    ctx.fillStyle = '#020207';
    ctx.fillRect(0, 0, viewW, viewH);

    // Rapid white/crimson comic impact slashes across the center
    const cx = viewW * 0.5;
    const cy = viewH * 0.48;
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const seed = Math.floor(state.animTime * 28) + i * 17;
      const a = ((seed * 1.618) % 1) * Math.PI * 2;
      const len = 110 + ((seed * 37) % 120);
      ctx.strokeStyle = i % 2 === 0 ? '#ffffff' : rd.color;
      ctx.lineWidth = i % 2 === 0 ? 5 : 9;
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(a) * len, cy - Math.sin(a) * len);
      ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
      ctx.stroke();
    }

    // Glowing ominous eyes in the darkness
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.ellipse(cx - 28, cy - 64, 14, 5, 0.25, 0, Math.PI * 2);
    ctx.ellipse(cx + 28, cy - 64, 14, 5, -0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '900 34px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('LIGHTS OUT!!', cx, cy + 120);
    ctx.restore();
  }

  // #1 Super Flash Freeze + Anime Cut-In Banner!
  if (state.cutIn) {
    const ci = state.cutIn;
    const t = Math.min(1, ci.elapsed / ci.duration);
    const slideIn = Math.min(1, ci.elapsed / 0.12);
    const fadeOut = t > 0.78 ? Math.max(0, (1 - t) / 0.22) : 1;

    ctx.save();
    ctx.fillStyle = `rgba(2, 6, 23, ${0.65 * fadeOut})`;
    ctx.fillRect(0, 0, viewW, viewH);

    const bandH = Math.min(132, viewH * 0.24);
    const bandY = viewH * 0.36;
    const offsetX = (1 - slideIn) * (ci.side === 'player' ? -viewW : viewW);

    ctx.translate(offsetX, 0);
    ctx.globalAlpha = fadeOut;

    // Diagonal anime speedline strip
    ctx.fillStyle = ci.color;
    ctx.beginPath();
    ctx.moveTo(0, bandY - 12);
    ctx.lineTo(viewW, bandY - 28);
    ctx.lineTo(viewW, bandY + bandH - 12);
    ctx.lineTo(0, bandY + bandH + 6);
    ctx.closePath();
    ctx.fill();

    // Inner dark contrast band
    ctx.fillStyle = 'rgba(2, 6, 23, 0.86)';
    ctx.beginPath();
    ctx.moveTo(0, bandY);
    ctx.lineTo(viewW, bandY - 16);
    ctx.lineTo(viewW, bandY + bandH - 24);
    ctx.lineTo(0, bandY + bandH - 6);
    ctx.closePath();
    ctx.fill();

    // White speedlines
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const ly = bandY + 12 + (i * (bandH - 24)) / 10;
      ctx.beginPath();
      ctx.moveTo(0, ly);
      ctx.lineTo(viewW, ly - 14);
      ctx.stroke();
    }

    // Zoomed Pokémon sprite inside the cut-in
    const img = getPokemonSpriteSheet(ci.speciesId);
    if (img) {
      const spriteSize = bandH * 1.12;
      const sx = ci.side === 'player' ? viewW * 0.16 : viewW * 0.84 - spriteSize;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, 64, 64, sx, bandY - 14, spriteSize, spriteSize);
    }

    // Bold anime move callout
    ctx.textAlign = 'center';
    ctx.font = '900 14px "Space Grotesk", system-ui, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText(ci.speciesName.toUpperCase(), viewW * 0.5, bandY + bandH * 0.34);

    ctx.font = '900 32px "Space Grotesk", system-ui, sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#020617';
    const title = `${ci.moveName.toUpperCase()}!!`;
    ctx.strokeText(title, viewW * 0.5, bandY + bandH * 0.72);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(title, viewW * 0.5, bandY + bandH * 0.72);
    ctx.restore();
  }

  // #2 Interactive Beam Struggle Tug-of-War HUD bar
  if (state.beamStruggle) {
    const bs = state.beamStruggle;
    const barW = Math.min(340, viewW * 0.72);
    const barH = 18;
    const bx = (viewW - barW) * 0.5;
    const by = viewH * 0.22;
    const splitPct = Math.max(0.05, Math.min(0.95, 0.5 + bs.balance * 0.5));

    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
    ctx.fillRect(bx - 4, by - 4, barW + 8, barH + 8);
    ctx.fillStyle = bs.playerColor;
    ctx.fillRect(bx, by, barW * splitPct, barH);
    ctx.fillStyle = bs.enemyColor;
    ctx.fillRect(bx + barW * splitPct, by, barW * (1 - splitPct), barH);

    // Clash divider glow
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx + barW * splitPct - 3, by - 5, 6, barH + 10);

    ctx.font = '900 16px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#020617';
    const prompt = 'BEAM STRUGGLE! MASH [H] / [J]!';
    ctx.strokeText(prompt, viewW * 0.5, by - 12);
    ctx.fillStyle = '#fde047';
    ctx.fillText(prompt, viewW * 0.5, by - 12);
    ctx.restore();
  }

  // #4 Dramatic Finish KO Banner
  if (state.dramaticFinish) {
    const df = state.dramaticFinish;
    const alpha = Math.min(1, df.elapsed / 0.18);
    ctx.save();
    ctx.globalAlpha = alpha;
    // High-contrast radial manga lines from screen edges
    ctx.strokeStyle = df.color;
    ctx.lineWidth = 3;
    const cx = viewW * 0.5;
    const cy = viewH * 0.5;
    for (let i = 0; i < 24; i++) {
      const a = (Math.PI * 2 * i) / 24 + state.animTime * 0.6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * Math.min(viewW, viewH) * 0.34, cy + Math.sin(a) * Math.min(viewW, viewH) * 0.34);
      ctx.lineTo(cx + Math.cos(a) * Math.max(viewW, viewH), cy + Math.sin(a) * Math.max(viewW, viewH));
      ctx.stroke();
    }

    ctx.font = '900 42px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#020617';
    ctx.strokeText('DRAMATIC FINISH!!', cx, viewH * 0.28);
    ctx.fillStyle = '#fde047';
    ctx.fillText('DRAMATIC FINISH!!', cx, viewH * 0.28);

    ctx.font = '800 16px "Space Grotesk", system-ui, sans-serif';
    ctx.strokeText(df.moveName.toUpperCase(), cx, viewH * 0.28 + 28);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(df.moveName.toUpperCase(), cx, viewH * 0.28 + 28);
    ctx.restore();
  }

  // #5 Active Domain Expansion banner pill
  if (state.domain && !state.cutIn && !state.dramaticFinish) {
    const d = state.domain;
    const rem = Math.max(0, d.duration - d.elapsed);
    ctx.save();
    ctx.font = '800 12px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    const text = `DOMAIN: ${d.name} (${rem.toFixed(1)}s)`;
    const tw = ctx.measureText(text).width + 24;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
    ctx.fillRect(viewW * 0.5 - tw * 0.5, 92, tw, 22);
    ctx.strokeStyle = d.accentColor;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(viewW * 0.5 - tw * 0.5, 92, tw, 22);
    ctx.fillStyle = d.accentColor;
    ctx.fillText(text, viewW * 0.5, 107);
    ctx.restore();
  }
}
