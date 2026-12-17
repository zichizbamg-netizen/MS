import { clamp } from '../engine/math.js';
import { drawZichiz } from './character-rig.js';

const backgrounds = new Map();

export async function loadBattleBackground(path) {
  if (!backgrounds.has(path)) {
    const imagePromise = new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(`No se pudo cargar el fondo: ${path}`));
      image.src = new URL(`../${path}`, import.meta.url).href;
    }).catch((error) => {
      backgrounds.delete(path);
      throw error;
    });
    backgrounds.set(path, imagePromise);
  }
  return backgrounds.get(path);
}

export function renderBattle(canvas, fighters, camera, config, scene = null) {
  const context = canvas.getContext('2d');
  const scale = window.devicePixelRatio || 1;
  const width = canvas.clientWidth; const height = canvas.clientHeight;
  if (canvas.width !== width * scale || canvas.height !== height * scale) { canvas.width = width * scale; canvas.height = height * scale; }
  context.setTransform(scale, 0, 0, scale, 0, 0);
  let floorRatio = 0.9;
  if (scene) {
    const fitScale = Math.max(width / scene.image.naturalWidth, height / scene.image.naturalHeight);
    const sourceWidth = width / fitScale; const sourceHeight = height / fitScale;
    const sourceX = (scene.image.naturalWidth - sourceWidth) / 2;
    const sourceY = scene.image.naturalHeight - sourceHeight;
    context.drawImage(scene.image, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, width, height);
    floorRatio = clamp((scene.floorY - sourceY) / sourceHeight, 0, 1);
  } else {
    context.fillStyle = config.stage.background_color; context.fillRect(0, 0, width, height);
  }
  context.save(); context.translate(width / 2, height * floorRatio); context.scale(camera.zoom, camera.zoom); context.translate(-camera.x, -config.stage.floor_y);
  if (!scene) { context.fillStyle = '#30364a'; context.fillRect(0, config.stage.floor_y, config.stage.width, 500); }
  fighters.forEach((fighter) => {
    if (fighter.id === 'zichiz' && fighter.outfit?.id === 'normal') drawZichiz(context, fighter);
    else {
      context.fillStyle = fighter.outfit?.color ?? '#f1c84b';
      context.fillRect(fighter.x - 24, fighter.y - 138, 48, 138);
    }
    context.fillStyle = '#fff'; context.font = 'bold 18px system-ui'; context.textAlign = 'center';
    context.fillText(fighter.outfit?.name ? `${fighter.name} · ${fighter.outfit.name}` : fighter.name, fighter.x, fighter.y - 145 * fighter.collisionScale);
    if (fighter.attack) {
      const box = fighter.collisionVolumes().attack;
      if (box) { context.globalAlpha = 0.35; context.fillStyle = '#ff4259'; context.fillRect(box.x, box.y, box.width, box.height); context.globalAlpha = 1; }
    }
  });
  context.restore();
}

export function renderHud(target, fighter) {
  const health = clamp(fighter.health / fighter.data.stats.health, 0, 1) * 100;
  const ki = clamp(fighter.ki / fighter.data.stats.ki, 0, 1) * 100;
  target.innerHTML = `<strong>${fighter.name}</strong><div class="meter"><i style="width:${health}%"></i></div><div class="ki-meter"><i style="width:${ki}%"></i></div><small>${fighter.outfit?.name ?? ''} · ${fighter.weapon.weapon.name} · ${fighter.weapon.weapon.combat_style}</small>`;
}
