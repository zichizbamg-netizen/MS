import { loadJson } from '../engine/data-loader.js';
import { drawWeapon, getWeaponAttackMotion, preloadWeaponRig } from './weapon-rig.js';

let spritePromise;
let sprite;
let idleSprite;
let rig;

export async function preloadCharacterRig(fighters) {
  const needsSprite = fighters.some(({ id, outfit }) => id === 'zichiz' && outfit === 'normal');
  const needsIronSword = fighters.some(({ id, outfit, weapon }) => id === 'zichiz' && outfit === 'normal' && weapon === 'iron_sword');
  if (needsSprite) {
    if (!spritePromise) {
      spritePromise = loadSprite().catch((error) => {
        spritePromise = null;
        throw error;
      });
    }
    ({ image: sprite, idleImage: idleSprite, config: rig } = await spritePromise);
  }
  if (needsIronSword) await preloadWeaponRig('iron_sword');
}

async function loadSprite() {
  const config = await loadJson('characters/zichiz/rig.json');
  const image = new Image();
  const idleImage = new Image();
  image.src = new URL(`../${config.sprite}`, import.meta.url).href;
  idleImage.src = new URL(`../${config.idle_pose.sprite}`, import.meta.url).href;
  await Promise.all([image.decode(), idleImage.decode()]);
  if (image.naturalWidth !== config.source_size[0] || image.naturalHeight !== config.source_size[1]) {
    throw new Error('Zichiz parts atlas size does not match rig.json.');
  }
  if (idleImage.naturalWidth !== config.idle_pose.source_size[0] || idleImage.naturalHeight !== config.idle_pose.source_size[1]) {
    throw new Error('Zichiz idle pose size does not match rig.json.');
  }
  return { image, idleImage, config };
}

export function drawZichiz(context, fighter) {
  if (!sprite || !rig) throw new Error('Zichiz Normal parts were not preloaded.');
  const weaponId = fighter.weapon.weapon.id;
  if (!fighter.attack && fighter.state === 'neutral' && fighter.grounded && Math.abs(fighter.vx) < 1) {
    drawIdlePose(context, fighter, weaponId);
    return;
  }
  const weaponMotion = weaponId === 'iron_sword'
    ? getWeaponAttackMotion(weaponId, fighter.attack)
    : { angle: 0, lunge: 0, tilt: 0 };
  const pose = getCharacterPose(fighter);

  context.save();
  context.translate(fighter.x + fighter.facing * weaponMotion.lunge + fighter.facing * pose.lunge, fighter.y);
  context.rotate(fighter.facing * (weaponMotion.tilt + pose.torsoTilt));
  context.scale(-fighter.facing * rig.scale, rig.scale);

  const sockets = torsoSockets();
  const rightUpper = drawSegment(context, 'upper_arm_right', sockets.shoulder_right, pose.rightShoulder, 0);
  const rightForearm = drawSegment(context, 'forearm_right', rightUpper.end, pose.rightElbow, rightUpper.offset);
  const leftUpper = drawSegment(context, 'upper_arm_left', sockets.shoulder_left, pose.leftShoulder, 0);
  const leftForearm = drawSegment(context, 'forearm_left', leftUpper.end, pose.leftElbow, leftUpper.offset);
  drawAttachment(context, 'hand_left', leftForearm.end, leftForearm.angle);

  drawTorso(context);
  // The atlas mirrors horizontally when facing right, so choose leg depth by screen side.
  const backLeg = fighter.facing > 0 ? 'right' : 'left';
  const frontLeg = fighter.facing > 0 ? 'left' : 'right';
  drawLeg(context, backLeg, sockets, pose);

  drawAttachment(context, 'head', sockets.neck, pose.head);
  drawLeg(context, frontLeg, sockets, pose);

  const rightHand = rig.parts.hand_right;
  const handAngle = rightForearm.angle;
  if (weaponId === 'iron_sword') {
    const grip = attachmentPoint(rightForearm.end, rightHand, rightHand.weapon_grip, handAngle);
    drawWeapon(context, weaponId, grip.x - rig.origin[0], grip.y - rig.origin[1], weaponMotion.angle + pose.weaponAngle);
  }
  drawAttachment(context, 'hand_right', rightForearm.end, handAngle);
  if (fighter.attack?.type === 'ultimate' && fighter.attack.frame > fighter.attack.data.startup - 5) {
    const freeHand = attachmentPoint(leftForearm.end, rig.parts.hand_left, rig.parts.hand_left.a, leftForearm.angle);
    drawUltimateEffect(context, add(freeHand, { x: -145, y: -30 }), fighter.attack.frame);
  }
  context.restore();
}

function drawIdlePose(context, fighter, weaponId) {
  context.save();
  context.translate(fighter.x, fighter.y);
  context.scale(-fighter.facing * rig.scale, rig.scale);
  context.drawImage(idleSprite, -rig.origin[0], -rig.origin[1]);
  if (weaponId === 'iron_sword') {
    const [gripX, gripY] = rig.idle_pose.weapon_grip;
    drawWeapon(
      context,
      weaponId,
      gripX - rig.origin[0],
      gripY - rig.origin[1],
      rig.idle_pose.weapon_angle
    );
    const sockets = torsoSockets();
    const upperArm = drawSegment(context, 'upper_arm_right', sockets.shoulder_right, 0);
    const forearm = drawSegment(context, 'forearm_right', upperArm.end, 0, upperArm.offset);
    drawAttachment(context, 'hand_right', forearm.end, forearm.angle);
  }
  context.restore();
}

function drawLeg(context, side, sockets, pose) {
  const prefix = side === 'left' ? 'left' : 'right';
  const thigh = drawSegment(context, `thigh_${side}`, sockets[`hip_${side}`], pose[`${prefix}Thigh`], 0);
  drawSegment(context, `lower_leg_${side}`, thigh.end, pose[`${prefix}Knee`], thigh.offset);
}

function getCharacterPose(fighter) {
  const idle = rig.poses.idle;
  if (fighter.attack) {
    const animation = rig.animations[fighter.attack.type];
    if (animation) {
      const { startup, active, recovery } = fighter.attack.data;
      const frame = fighter.attack.frame;
      const phase = frame <= startup
        ? ['startup', startup ? frame / startup : 1]
        : frame <= startup + active
          ? ['active', (frame - startup) / Math.max(active, 1)]
          : ['recovery', Math.min(1, (frame - startup - active) / Math.max(recovery, 1))];
      return { ...idle, ...interpolateKeyframes(animation[phase[0]], phase[1]) };
    }
  }
  if (fighter.state === 'guarding') return rig.poses.guard;
  if (fighter.state === 'hitstun') return rig.poses.hit;
  if (fighter.grounded && Math.abs(fighter.vx) > 1) {
    const gait = Math.sin(performance.now() / 90);
    return { ...rig.poses.walk, leftThigh: gait * 0.24, rightThigh: -gait * 0.24, leftKnee: Math.max(0, gait) * 0.2, rightKnee: Math.max(0, -gait) * 0.2 };
  }
  return idle;
}

function interpolateKeyframes(keyframes, progress) {
  const nextIndex = keyframes.findIndex((keyframe) => keyframe.at >= progress);
  if (nextIndex < 0) return keyframes[keyframes.length - 1].pose;
  if (nextIndex === 0) return keyframes[0].pose;
  const before = keyframes[nextIndex - 1];
  const after = keyframes[nextIndex];
  const t = (progress - before.at) / (after.at - before.at);
  const pose = {};
  for (const key of new Set([...Object.keys(before.pose), ...Object.keys(after.pose)])) {
    pose[key] = (before.pose[key] ?? 0) + ((after.pose[key] ?? 0) - (before.pose[key] ?? 0)) * t;
  }
  return pose;
}

function drawUltimateEffect(context, point, frame) {
  const pulse = 0.94 + Math.sin(frame * 0.45) * 0.06;
  context.save();
  context.globalCompositeOperation = 'lighter';
  context.globalAlpha = 0.38;
  context.fillStyle = '#57ffd0';
  context.beginPath();
  context.arc(point.x - rig.origin[0], point.y - rig.origin[1], 158 * pulse, 0, Math.PI * 2);
  context.fill();
  context.globalAlpha = 0.86;
  context.fillStyle = '#842bea';
  context.beginPath();
  context.arc(point.x - rig.origin[0], point.y - rig.origin[1], 70 * pulse, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = '#c99bff';
  context.lineWidth = 12;
  context.stroke();
  context.restore();
}

function drawTorso(context) {
  const { rect, pivot, anchor, scale } = rig.torso;
  context.save();
  context.translate(anchor[0] - rig.origin[0], anchor[1] - rig.origin[1]);
  context.scale(scale[0], scale[1]);
  context.drawImage(sprite, ...rect, -pivot[0], -pivot[1], rect[2], rect[3]);
  context.restore();
}

function torsoSockets() {
  const { anchor, pivot, scale, sockets } = rig.torso;
  return Object.fromEntries(Object.entries(sockets).map(([name, point]) => [
    name,
    {
      x: anchor[0] + (point[0] - pivot[0]) * scale[0],
      y: anchor[1] + (point[1] - pivot[1]) * scale[1]
    }
  ]));
}

function drawSegment(context, name, start, rotationOffset, parentOffset = 0) {
  const part = rig.parts[name];
  const sourceVector = subtract(part.b, part.a);
  const restVector = subtract(part.rest_b, part.rest_a);
  const scale = length(restVector) / length(sourceVector);
  const offset = rotationOffset + parentOffset;
  const angle = Math.atan2(restVector.y, restVector.x) - Math.atan2(sourceVector.y, sourceVector.x) + offset;
  drawPart(context, part, start, angle, scale, scale);
  return {
    angle,
    offset,
    end: add(start, rotate({ x: sourceVector.x * scale, y: sourceVector.y * scale }, angle))
  };
}

function drawAttachment(context, name, anchor, angle) {
  const part = rig.parts[name];
  const scale = part.scale ?? [1, 1];
  drawPart(context, part, anchor, angle, scale[0], scale[1]);
}

function drawPart(context, part, anchor, angle, scaleX, scaleY) {
  const [x, y, width, height] = part.rect;
  context.save();
  context.translate(anchor.x - rig.origin[0], anchor.y - rig.origin[1]);
  context.rotate(angle);
  context.scale(scaleX, scaleY);
  context.drawImage(sprite, x, y, width, height, -part.a[0], -part.a[1], width, height);
  context.restore();
}

function attachmentPoint(anchor, part, point, angle) {
  const scale = part.scale ?? [1, 1];
  const offset = rotate({ x: (point[0] - part.a[0]) * scale[0], y: (point[1] - part.a[1]) * scale[1] }, angle);
  return add(anchor, offset);
}

function subtract(a, b) { return { x: a[0] - b[0], y: a[1] - b[1] }; }
function add(a, b) { return { x: a.x + b.x, y: a.y + b.y }; }
function length(vector) { return Math.hypot(vector.x, vector.y); }
function rotate(vector, angle) {
  const cosine = Math.cos(angle), sine = Math.sin(angle);
  return { x: vector.x * cosine - vector.y * sine, y: vector.x * sine + vector.y * cosine };
}
