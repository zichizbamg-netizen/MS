import { loadJson } from '../engine/data-loader.js';

let spritePromise;
let sprite;
let rig;

export async function preloadCharacterRig(fighters) {
  const needsSprite = fighters.some(({ id, outfit }) => id === 'zichiz' && outfit === 'normal');
  if (!needsSprite) return;
  if (!spritePromise) {
    spritePromise = loadSprite().catch((error) => {
      spritePromise = null;
      throw error;
    });
  }
  ({ image: sprite, config: rig } = await spritePromise);
}

async function loadSprite() {
  const config = await loadJson('characters/zichiz/rig.json');
  const image = new Image();
  image.src = new URL(`../${config.sprite}`, import.meta.url).href;
  await image.decode();
  if (image.naturalWidth !== config.source_size[0] || image.naturalHeight !== config.source_size[1]) {
    throw new Error('Zichiz sprite size does not match rig.json.');
  }
  return { image, config };
}

export function drawZichiz(context, fighter) {
  if (!sprite || !rig) throw new Error('Zichiz Normal sprite was not preloaded.');
  context.save();
  context.translate(fighter.x, fighter.y);
  context.scale(fighter.facing * rig.scale, rig.scale);
  context.drawImage(sprite, -rig.origin[0], -rig.origin[1]);
  context.restore();
}
