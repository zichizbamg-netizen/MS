import { loadJson } from '../engine/data-loader.js';

const rigs = new Map();
const rigPromises = new Map();

export async function preloadWeaponRig(id) {
  if (!rigPromises.has(id)) {
    const promise = loadRig(id).catch((error) => {
      rigPromises.delete(id);
      throw error;
    });
    rigPromises.set(id, promise);
  }
  rigs.set(id, await rigPromises.get(id));
}

async function loadRig(id) {
  const config = await loadJson(`weapons/${id}/rig.json`);
  const image = new Image();
  image.src = new URL(`../${config.sprite}`, import.meta.url).href;
  await image.decode();
  if (image.naturalWidth !== config.source_size[0] || image.naturalHeight !== config.source_size[1]) {
    throw new Error(`${id} sprite size does not match rig.json.`);
  }
  return { image, config };
}

export function drawWeapon(context, id, handX, handY, angle = 0) {
  const rig = rigs.get(id);
  if (!rig) throw new Error(`Weapon sprite was not preloaded: ${id}`);
  const [gripX, gripY] = rig.config.grip;
  context.save();
  context.translate(handX, handY);
  context.rotate(angle);
  if (rig.config.mirror_x) {
    context.scale(-1, 1);
  }
  context.translate(-handX, -handY);
  context.drawImage(rig.image, handX - gripX, handY - gripY);
  context.restore();
}

export function getWeaponAttackMotion(id, attack) {
  const rig = rigs.get(id);
  if (!rig) throw new Error(`Weapon sprite was not preloaded: ${id}`);
  if (!attack) return { angle: 0, lunge: 0, tilt: 0, shoulder: 0, elbow: 0 };
  const config = rig.config.swing.attacks?.[attack.type] ?? rig.config.swing;
  const { startup, active, recovery } = attack.data;
  const frame = attack.frame;
  if (frame <= startup) {
    const progress = startup ? frame / startup : 1;
    return {
      angle: config.windup_angle * progress,
      lunge: config.windup_lunge * progress,
      tilt: config.body_tilt * progress,
      shoulder: config.shoulder_angle * progress,
      elbow: config.elbow_angle * progress
    };
  }
  if (frame <= startup + active) {
    const progress = (frame - startup) / Math.max(active, 1);
    return {
      angle: config.windup_angle + (config.followthrough_angle - config.windup_angle) * progress,
      lunge: config.windup_lunge + (config.attack_lunge - config.windup_lunge) * progress,
      tilt: config.body_tilt,
      shoulder: config.shoulder_angle + (config.attack_shoulder_angle - config.shoulder_angle) * progress,
      elbow: config.elbow_angle + (config.attack_elbow_angle - config.elbow_angle) * progress
    };
  }
  const progress = Math.min(1, (frame - startup - active) / Math.max(recovery, 1));
  return {
    angle: config.followthrough_angle * (1 - progress),
    lunge: config.attack_lunge * (1 - progress),
    tilt: config.body_tilt * (1 - progress),
    shoulder: config.attack_shoulder_angle * (1 - progress),
    elbow: config.attack_elbow_angle * (1 - progress)
  };
}
