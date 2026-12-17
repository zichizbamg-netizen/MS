import { loadJson } from '../engine/data-loader.js';

let rigPromise;
let rig;
const outfitSprites = new Map();

export async function preloadCharacterRig(characterIds) {
  if (!characterIds.includes('zichiz')) return;
  if (!rigPromise) {
    rigPromise = loadRig().catch((error) => {
      rigPromise = null;
      throw error;
    });
  }
  rig = await rigPromise;
}

async function loadRig() {
  const config = await loadJson('characters/zichiz/rig.json');
  const sheet = new Image();
  sheet.src = new URL(`../${config.sheet}`, import.meta.url).href;
  await sheet.decode();

  const parts = Object.fromEntries(Object.entries(config.parts).map(([name, [x, y, width, height]]) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(sheet, x, y, width, height, 0, 0, width, height);
    const pixels = context.getImageData(0, 0, width, height);
    for (let index = 0; index < pixels.data.length; index += 4) {
      if (pixels.data[index] > 245 && pixels.data[index + 1] > 245 && pixels.data[index + 2] > 245) {
        pixels.data[index + 3] = 0;
      }
    }
    context.putImageData(pixels, 0, 0);
    return [name, canvas];
  }));
  return { config, parts };
}

function getOutfitParts(outfit) {
  const color = outfit?.id === 'normal' ? null : outfit?.color;
  if (!color) return rig.parts;
  if (outfitSprites.has(color)) return outfitSprites.get(color);

  const tinted = { ...rig.parts };
  for (const name of ['torso', 'upper_arm', 'forearm']) {
    const source = rig.parts[name];
    const canvas = document.createElement('canvas');
    canvas.width = source.width;
    canvas.height = source.height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(source, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    const tint = parseColor(color);
    for (let index = 0; index < pixels.data.length; index += 4) {
      const red = pixels.data[index];
      const green = pixels.data[index + 1];
      const blue = pixels.data[index + 2];
      const alpha = pixels.data[index + 3];
      if (alpha === 0 || red > 85 || green > 155 || blue < red * 1.2 || (red + green + blue) / 3 < 45) continue;
      const shade = Math.min(1.25, Math.max(0.55, (red + green + blue) / 270));
      pixels.data[index] = tint[0] * shade;
      pixels.data[index + 1] = tint[1] * shade;
      pixels.data[index + 2] = tint[2] * shade;
    }
    context.putImageData(pixels, 0, 0);
    tinted[name] = canvas;
  }
  outfitSprites.set(color, tinted);
  return tinted;
}

function parseColor(color) {
  const match = /^#([\da-f]{6})$/i.exec(color);
  if (!match) throw new Error(`Invalid outfit color: ${color}`);
  const value = Number.parseInt(match[1], 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
}

function drawCentered(context, image, x, y, width, height, angle = 0, mirror = false) {
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  context.scale(mirror ? -1 : 1, 1);
  context.drawImage(image, -width / 2, -height / 2, width, height);
  context.restore();
}

function drawLimb(context, image, x, y, width, height, angle, mirror = false) {
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  context.scale(mirror ? -1 : 1, 1);
  context.drawImage(image, -width / 2, 0, width, height);
  context.restore();
  return { x: x + (mirror ? -1 : 1) * Math.sin(angle) * height, y: y + Math.cos(angle) * height };
}

export function drawZichiz(context, fighter) {
  if (!rig) throw new Error('Zichiz rig was not preloaded.');
  const { body } = rig.config;
  const parts = getOutfitParts(fighter.outfit);
  const scale = body.scale;
  const time = performance.now() / 1000;
  const moving = Math.abs(fighter.vx) > 0;
  const phase = time * 9;
  const walk = moving ? Math.sin(phase) * 0.34 : Math.sin(time * 2.4) * 0.025;
  const airborne = fighter.state === 'airborne';
  const guarding = fighter.state === 'guarding';
  const attacking = fighter.state === 'attacking' || fighter.state === 'ultimate';
  const attackPhase = fighter.attack?.frame ?? 0;
  const frontAttack = attacking ? (attackPhase < 5 ? 0.35 : 1.05) : 0;
  const backAttack = fighter.state === 'ultimate' ? 0.65 : 0;

  context.save();
  context.translate(fighter.x, fighter.y);
  context.scale(fighter.facing * scale, scale);

  const [rearHip, frontHip] = body.hips;
  const rearLegAngle = airborne ? 0.22 : walk;
  const frontLegAngle = airborne ? 0.3 : walk;
  const rearKnee = drawLimb(context, parts.thigh, ...rearHip, ...body.thigh_size, rearLegAngle, true);
  drawLimb(context, parts.shin, rearKnee.x, rearKnee.y, ...body.shin_size, rearLegAngle * -0.18, true);
  const frontKnee = drawLimb(context, parts.thigh, ...frontHip, ...body.thigh_size, frontLegAngle);
  drawLimb(context, parts.shin, frontKnee.x, frontKnee.y, ...body.shin_size, frontLegAngle * -0.18);

  const [rearShoulder, frontShoulder] = body.shoulders;
  const rearArmAngle = guarding ? 2.65 : airborne ? 2.3 : 0.1 - walk * 0.35 + backAttack;
  const rearElbow = drawLimb(context, parts.upper_arm, ...rearShoulder, ...body.upper_arm_size, rearArmAngle, true);
  const rearForearmAngle = guarding ? 2.8 : airborne ? 2.5 : rearArmAngle * 0.35;
  const rearWrist = drawLimb(context, parts.forearm, rearElbow.x, rearElbow.y, ...body.forearm_size, rearForearmAngle, true);
  drawLimb(context, parts.hand, rearWrist.x, rearWrist.y, ...body.hand_size, rearForearmAngle, true);

  drawCentered(context, parts.torso, ...body.torso.center, ...body.torso.size);

  const frontArmAngle = guarding ? 2.65 : airborne ? 2.3 : 0.1 + walk * 0.35 + frontAttack;
  const frontElbow = drawLimb(context, parts.upper_arm, ...frontShoulder, ...body.upper_arm_size, frontArmAngle);
  const frontForearmAngle = guarding ? 2.8 : airborne ? 2.5 : attacking ? 0.35 : frontArmAngle * 0.35;
  const frontWrist = drawLimb(context, parts.forearm, frontElbow.x, frontElbow.y, ...body.forearm_size, frontForearmAngle);
  drawLimb(context, parts.hand, frontWrist.x, frontWrist.y, ...body.hand_size, frontForearmAngle);

  drawCentered(context, parts.head, ...body.head.center, ...body.head.size, Math.sin(time * 2.4) * 0.018);
  context.restore();
}
