import { loadJson } from '../engine/data-loader.js';
import { FightingEngine } from '../engine/engine.js';
import { loadBattleBackground, renderBattle, renderHud } from './renderer.js';
import { preloadCharacterRig } from './character-rig.js';
import { SaveManager } from '../save/save-manager.js';

const selectScreen = document.querySelector('#select-screen');
const battleScreen = document.querySelector('#battle-screen');
const pauseScreen = document.querySelector('#pause-screen');
const restScreen = document.querySelector('#rest-screen');
const status = document.querySelector('#status');
const saves = new SaveManager();
let catalog; let season; let roster; let outfits; let interfaceConfig; let practiceConfig;
let engine; let screen = 'home'; let missionIndex = 0;
let battleMode = 'story';
let selectedFighter = 'zichiz'; let selectedWeapon = ''; let selectedOutfit = 'normal';
let unlockedOutfits = new Set(); let lastWon = false;
let selectionIndex = 0;

const currentMission = () => season.missions[Math.min(missionIndex, season.missions.length - 1)];
const outfitKey = (fighter, outfit) => `${fighter}:${outfit}`;
const isUnlocked = (fighter, outfit) => outfits[fighter]?.[outfit]?.unlock === 'default' || unlockedOutfits.has(outfitKey(fighter, outfit));
const availableOutfits = (fighter) => Object.entries(outfits[fighter] ?? {}).filter(([id]) => isUnlocked(fighter, id));
const availableWeapons = (fighter) => (roster[fighter]?.fighter.available_weapons ?? []).filter((id) => catalog.weapons[id]);
const t = (key, fallback) => interfaceConfig.navigation[key] ?? fallback;

function selectionControls() {
  if (screen === 'home') return [...selectScreen.querySelectorAll('.home-actions button:not(:disabled)')];
  if (screen === 'mode') return [...selectScreen.querySelectorAll('.mode-actions button:not(:disabled)')];
  if (screen === 'story') return [...selectScreen.querySelectorAll('button:not(:disabled)')];
  if (screen === 'character') return [...selectScreen.querySelectorAll('button:not(:disabled), select:not(:disabled)')];
  if (screen === 'pause') return [...pauseScreen.querySelectorAll('button:not(:disabled)')];
  if (screen === 'rest') return [...restScreen.querySelectorAll('button:not(:disabled)')];
  return [];
}

function handleSelectionNavigation(event) {
  const controls = selectionControls();
  if (!controls.length) return;
  const activeControl = document.activeElement;
  const activeIndex = controls.indexOf(activeControl);
  const selectedIndex = activeIndex < 0 ? selectionIndex : activeIndex;
  const backwards = ['KeyW', 'KeyA', 'ArrowUp', 'ArrowLeft'].includes(event.code);
  const forwards = ['KeyS', 'KeyD', 'ArrowDown', 'ArrowRight'].includes(event.code);

  if (activeControl instanceof HTMLSelectElement && ['KeyW', 'ArrowUp', 'KeyS', 'ArrowDown'].includes(event.code)) {
    event.preventDefault();
    const direction = ['KeyW', 'ArrowUp'].includes(event.code) ? -1 : 1;
    const optionCount = activeControl.options.length;
    if (optionCount > 1) {
      activeControl.selectedIndex = (activeControl.selectedIndex + direction + optionCount) % optionCount;
      activeControl.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return;
  }

  if (backwards || forwards) {
    event.preventDefault();
    selectionIndex = (selectedIndex + (backwards ? -1 : 1) + controls.length) % controls.length;
    controls[selectionIndex].focus();
  } else if (event.code === 'Enter' && activeIndex >= 0) {
    event.preventDefault();
  } else if ((event.code === 'KeyF' || event.key.toLowerCase() === 'f') && !event.repeat) {
    event.preventDefault();
    const control = controls[selectedIndex];
    if (control instanceof HTMLSelectElement && typeof control.showPicker === 'function') control.showPicker();
    else control?.click();
  }
}

window.addEventListener('keydown', handleSelectionNavigation);
window.addEventListener('keydown', handlePauseKeydown);
pauseScreen.querySelector('#pause-resume').addEventListener('click', resumeBattle);
pauseScreen.querySelector('#pause-restart').addEventListener('click', restartBattle);
pauseScreen.querySelector('#pause-menu').addEventListener('click', returnToMainMenu);

function renderHome() {
  screen = 'home';
  selectScreen.innerHTML = `<section class="hub-screen home-screen"><div class="hub-copy"><p class="eyebrow">${interfaceConfig.app.subtitle}</p><h1 class="hub-title">${interfaceConfig.app.title}<span>EL SELLO FINAL</span></h1><p class="hub-description">Una campaña de nueve misiones. Elige combatiente, apariencia y arma antes de cada batalla.</p><div class="home-actions hub-actions"><button id="home-play" class="primary hub-option">Jugar</button></div><small class="home-key-hint">WASD mover · F seleccionar</small></div><aside class="home-panel"><span class="panel-kicker">TEMPORADA 01</span><strong>EL CAOS<br>Y EL SELLO FINAL</strong><small>9 misiones · Combate local contra CPU</small></aside></section>`;
  document.querySelector('#home-play').addEventListener('click', renderModeSelect);
  selectionIndex = 0;
  document.querySelector('#home-play').focus();
}

function renderModeSelect() {
  screen = 'mode';
  const save = saves.load();
  const continueButton = save
    ? `<button id="mode-continue" class="secondary hub-option">${t('continue', 'Continuar partida')} · capítulo ${Math.min((save.missionIndex ?? 0) + 1, season.missions.length)}</button>`
    : '';
  selectScreen.innerHTML = `<section class="hub-screen"><nav class="screen-nav"><button id="mode-back">${t('home', 'Menú principal')}</button><span>ELIGE TU MODO</span></nav><div class="hub-panel"><p class="eyebrow">MYSTERY SOULS</p><h1 class="screen-title">Selecciona modo</h1><div class="mode-actions hub-actions"><button id="mode-story" class="primary hub-option">Historia</button>${continueButton}<button id="mode-practice" class="secondary hub-option">Modo de prueba</button></div><small class="home-key-hint">WASD mover · F seleccionar</small></div></section>`;
  document.querySelector('#mode-back').addEventListener('click', renderHome);
  document.querySelector('#mode-story').addEventListener('click', renderStorySelect);
  document.querySelector('#mode-practice').addEventListener('click', startPractice);
  document.querySelector('#mode-continue')?.addEventListener('click', continueSave);
  selectionIndex = 0;
  document.querySelector('#mode-story').focus();
}

function renderStorySelect() {
  screen = 'story';
  const save = saves.load();
  const furthestAvailable = Math.max(missionIndex, save?.missionIndex ?? 0);
  const chapters = season.missions.map((item, index) => {
    const available = index <= furthestAvailable;
    const state = index < furthestAvailable ? 'Disponible' : index === furthestAvailable ? 'Actual' : 'Bloqueado';
    return `<button class="chapter-card hub-option ${index === missionIndex ? 'selected' : ''}" data-chapter="${index}" ${available ? '' : 'disabled'}><span>CAPÍTULO ${String(index + 1).padStart(2, '0')}</span><strong>${item.title}</strong><small>${state}</small></button>`;
  }).join('');
  selectScreen.innerHTML = `<section class="hub-screen"><nav class="screen-nav"><button id="story-back">Modos</button><span>HISTORIA · TEMPORADA 1</span></nav><div class="story-layout"><header class="story-heading"><p class="eyebrow">TEMPORADA 01</p><h1 class="screen-title">El caos y el sello final</h1><p>Selecciona un capítulo para preparar el combate.</p></header><div class="chapter-list">${chapters}</div><small class="selection-key-hint">WASD mover · F seleccionar</small></div></section>`;
  document.querySelector('#story-back').addEventListener('click', renderModeSelect);
  selectScreen.querySelectorAll('[data-chapter]').forEach((button) => button.addEventListener('click', () => {
    missionIndex = Number(button.dataset.chapter);
    selectedFighter = currentMission().playable[0];
    selectedWeapon = '';
    selectedOutfit = 'normal';
    renderMission();
  }));
  selectionIndex = 0;
  selectScreen.querySelector(`[data-chapter="${missionIndex}"]:not(:disabled)`)?.focus();
}

function focusRestPrimaryAction() {
  const controls = [...restScreen.querySelectorAll('button:not(:disabled)')];
  const primary = restScreen.querySelector('#continue-story, #retry-practice') || controls[0];
  selectionIndex = Math.max(0, controls.indexOf(primary));
  primary?.focus();
}

function continueSave() {
  const save = saves.load();
  if (!save) return renderMission();
  missionIndex = Math.max(0, Math.min(save.missionIndex ?? 0, season.missions.length - 1));
  selectedFighter = save.selectedFighter ?? 'zichiz';
  selectedWeapon = save.selectedWeapon ?? '';
  selectedOutfit = save.selectedOutfit ?? 'normal';
  unlockedOutfits = new Set(save.unlockedOutfits ?? []);
  renderMission();
}

function renderMission() {
  const previousFocus = selectScreen.contains(document.activeElement)
    ? {
        id: document.activeElement.id,
        fighter: document.activeElement.dataset.fighter
      }
    : null;
  screen = 'character';
  const mission = currentMission();
  const playable = mission.playable;
  if (!playable.includes(selectedFighter)) selectedFighter = playable[0];
  const requiredOutfit = mission.required_player_outfit;
  const outfitsForFighter = availableOutfits(selectedFighter);
  selectedOutfit = requiredOutfit ?? (outfitsForFighter.some(([id]) => id === selectedOutfit) ? selectedOutfit : outfitsForFighter[0]?.[0] ?? 'normal');
  const weaponsForFighter = availableWeapons(selectedFighter);
  if (!weaponsForFighter.includes(selectedWeapon)) selectedWeapon = roster[selectedFighter].fighter.default_weapon;
  const lockedRequired = requiredOutfit && !isUnlocked(selectedFighter, requiredOutfit);
  const outfitField = requiredOutfit
    ? `<p class="loadout-label">Apariencia de misión: <strong>${outfits[selectedFighter]?.[requiredOutfit]?.name ?? requiredOutfit}</strong>${lockedRequired ? ' · BLOQUEADA' : ''}</p>`
    : `<label class="loadout-label">Apariencia<select id="outfit-choice">${outfitsForFighter.map(([id, value]) => `<option value="${id}" ${id === selectedOutfit ? 'selected' : ''}>${value.name}</option>`).join('')}</select></label>`;
  selectScreen.innerHTML = `<nav class="screen-nav"><button id="character-back">Capítulos</button><span>HISTORIA · TEMPORADA 1 · CAPÍTULO ${missionIndex + 1}</span></nav>
    <p class="selection-key-hint">WASD mover · F seleccionar · W/S cambiar apariencia o arma</p>
    <div class="character-select-layout"><section class="selection-info"><p class="eyebrow">ELIGE COMBATIENTE</p><h1 class="screen-title">${mission.title}</h1><p>${mission.objective}</p>
      <div class="roster character-column">${playable.map((id) => `<button class="fighter-card ${id === selectedFighter ? 'selected' : ''}" data-fighter="${id}" aria-pressed="${id === selectedFighter}"><span class="portrait">${roster[id].fighter.name.charAt(0)}</span><strong>${roster[id].fighter.name}</strong><small>${roster[id].fighter.title}</small></button>`).join('')}</div>
      <div class="loadout-column">${outfitField}<label class="loadout-label">Arma para la misión<select id="weapon-choice">${weaponsForFighter.map((id) => `<option value="${id}" ${id === selectedWeapon ? 'selected' : ''}>${catalog.weapon_names[id] ?? id}</option>`).join('')}</select></label>
      <button id="begin-mission" class="primary hub-option" ${lockedRequired ? 'disabled' : ''}>Comenzar misión</button></div></section>
      <aside class="selection-preview"><div class="versus-preview"><div><small>JUGADOR</small><strong style="color:${outfits[selectedFighter]?.[selectedOutfit]?.color ?? '#f4c84a'}">${roster[selectedFighter].fighter.name}</strong><span>${outfits[selectedFighter]?.[selectedOutfit]?.name ?? selectedOutfit}</span></div><b>VS</b><div><small>RIVAL CPU</small><strong>${mission.opponent_name}</strong><span>${mission.opponent_outfit ? outfits[mission.opponent]?.[mission.opponent_outfit]?.name ?? mission.opponent_outfit : 'Combate de historia'}</span></div></div><div class="progress-track">${season.missions.map((_, index) => `<i class="${index < missionIndex ? 'done' : index === missionIndex ? 'current' : ''}" aria-label="Capítulo ${index + 1}"></i>`).join('')}</div></aside></div>`;
  document.querySelector('#character-back').addEventListener('click', renderStorySelect);
  selectScreen.querySelectorAll('[data-fighter]').forEach((button) => button.addEventListener('click', () => { selectedFighter = button.dataset.fighter; selectedWeapon = ''; selectedOutfit = 'normal'; renderMission(); }));
  selectScreen.querySelector('#outfit-choice')?.addEventListener('change', (event) => { selectedOutfit = event.target.value; renderMission(); });
  selectScreen.querySelector('#weapon-choice').addEventListener('change', (event) => { selectedWeapon = event.target.value; });
  selectScreen.querySelector('#begin-mission').addEventListener('click', startMission);
  const controls = [...selectScreen.querySelectorAll('button:not(:disabled), select:not(:disabled)')];
  const restoredFocus = previousFocus?.id && controls.find((control) => control.id === previousFocus.id)
    || previousFocus?.fighter && controls.find((control) => control.dataset.fighter === previousFocus.fighter);
  const initialFocus = selectScreen.querySelector('.fighter-card.selected:not(:disabled)')
    || selectScreen.querySelector('#outfit-choice')
    || selectScreen.querySelector('#weapon-choice')
    || selectScreen.querySelector('#begin-mission')
    || selectScreen.querySelector('#home-button');
  const focusTarget = restoredFocus || initialFocus;
  selectionIndex = Math.max(0, controls.indexOf(focusTarget));
  focusTarget?.focus();
}

async function startMission() {
  const mission = currentMission();
  if (!mission.playable.includes(selectedFighter)) return setStatus('Combatiente no permitido para esta misión.');
  if (mission.required_player_outfit && !isUnlocked(selectedFighter, mission.required_player_outfit)) return setStatus('Completa Alma dual para desbloquear Zichiz Maligno.');
  screen = 'loading';
  battleMode = 'story';
  try {
    setStatus(interfaceConfig.loading_text);
    await preloadCharacterRig([
      { id: selectedFighter, outfit: selectedOutfit, weapon: selectedWeapon },
      { id: mission.opponent, outfit: mission.opponent_outfit ?? 'normal', weapon: roster[mission.opponent].fighter.default_weapon }
    ]);
    await launchBattle({
      characterIds: [selectedFighter, mission.opponent],
      weaponIds: [selectedWeapon, roster[mission.opponent].fighter.default_weapon],
      outfitIds: [selectedOutfit, mission.opponent_outfit ?? 'normal'],
      onResult: showRest,
      cpuOpponent: true,
      label: `MISIÓN ${missionIndex + 1} · ${mission.title}`
    });
  } catch (error) {
    engine?.stop(); battleScreen.hidden = true; selectScreen.hidden = false;
    screen = 'character';
    selectScreen.querySelector('#begin-mission')?.focus();
    setStatus(`No se pudo iniciar la misión: ${error.message}`);
  }
}

async function startPractice() {
  screen = 'loading';
  battleMode = 'practice';
  const { player, opponent } = practiceConfig;
  try {
    setStatus(interfaceConfig.loading_text);
    await preloadCharacterRig([
      { id: player.character, outfit: player.outfit, weapon: player.weapon },
      { id: opponent.character, outfit: opponent.outfit, weapon: opponent.weapon }
    ]);
    const background = await loadBattleBackground(practiceConfig.background);
    await launchBattle({
      characterIds: [player.character, opponent.character],
      weaponIds: [player.weapon, opponent.weapon],
      outfitIds: [player.outfit, opponent.outfit],
      onResult: showPracticeRest,
      cpuOpponent: practiceConfig.cpu_opponent,
      scene: { image: background, floorY: practiceConfig.background_floor_y },
      label: practiceConfig.label
    });
  } catch (error) {
    engine?.stop(); battleScreen.hidden = true; selectScreen.hidden = false;
    screen = 'home';
    selectionIndex = 0;
    selectScreen.querySelector('.home-actions button:not(:disabled)')?.focus();
    setStatus(`No se pudo iniciar el modo de prueba: ${error.message}`);
  }
}

async function launchBattle({ characterIds, weaponIds, outfitIds, onResult, cpuOpponent, label, scene = null }) {
  screen = 'battle';
  pauseScreen.hidden = true;
  selectScreen.hidden = true; battleScreen.hidden = false; restScreen.hidden = true;
  engine = new FightingEngine(document.querySelector('#battle-canvas'), (canvas, fighters, camera, config) => {
    renderBattle(canvas, fighters, camera, config, scene);
    renderHud(document.querySelector('#p1-hud'), fighters[0]); renderHud(document.querySelector('#p2-hud'), fighters[1]);
  }, onResult, { cpuOpponent });
  await engine.initialize(characterIds, weaponIds, outfitIds);
  document.querySelector('#round-label').textContent = label;
  setStatus(''); engine.start();
}

function handlePauseKeydown(event) {
  if (event.code !== 'Escape' || event.repeat) return;
  if (screen === 'battle') {
    event.preventDefault();
    pauseBattle();
  } else if (screen === 'pause') {
    event.preventDefault();
    resumeBattle();
  }
}

function pauseBattle() {
  if (!engine?.running) return;
  engine.stop();
  screen = 'pause';
  pauseScreen.hidden = false;
  selectionIndex = 0;
  pauseScreen.querySelector('#pause-resume').focus();
}

function resumeBattle() {
  if (screen !== 'pause') return;
  pauseScreen.hidden = true;
  screen = 'battle';
  engine.start();
}

function restartBattle() {
  if (screen !== 'pause') return;
  pauseScreen.hidden = true;
  if (battleMode === 'practice') startPractice();
  else startMission();
}

function returnToMainMenu() {
  if (screen !== 'pause') return;
  engine?.stop();
  pauseScreen.hidden = true;
  battleScreen.hidden = true;
  selectScreen.hidden = false;
  setStatus('');
  renderHome();
}

function showPracticeRest(result) {
  screen = 'rest';
  battleScreen.hidden = true; restScreen.hidden = false;
  const victory = result.winner === 'p1';
  restScreen.innerHTML = `<section class="rest-card"><p class="eyebrow">MODO DE PRUEBA</p><h1>${victory ? 'Prueba completada' : 'Fin de la prueba'}</h1><p>${victory ? 'Zichiz ganó el combate de laboratorio.' : 'Puedes volver a probar el combate cuando quieras.'} El progreso de la campaña no se modifica.</p><div class="rest-actions"><button id="retry-practice" class="primary">Reintentar prueba</button><button id="practice-menu" class="secondary">Salir al menú principal</button></div><small class="rest-key-hint">WASD mover · F seleccionar</small></section>`;
  document.querySelector('#retry-practice').addEventListener('click', startPractice);
  document.querySelector('#practice-menu').addEventListener('click', () => { restScreen.hidden = true; selectScreen.hidden = false; renderHome(); });
  focusRestPrimaryAction();
}

function showRest(result) {
  screen = 'rest';
  lastWon = result.winner === 'p1';
  const completed = currentMission();
  if (lastWon) {
    for (const entry of completed.unlock_on_victory ?? []) unlockedOutfits.add(entry);
    missionIndex = Math.min(missionIndex + 1, season.missions.length);
    try { saves.save(progress()); } catch { /* Saving is also available from the rest menu. */ }
  }
  const finished = missionIndex >= season.missions.length;
  const next = finished ? null : season.missions[missionIndex];
  battleScreen.hidden = true; restScreen.hidden = false;
  restScreen.innerHTML = `<section class="rest-card"><p class="eyebrow">${lastWon ? 'VICTORIA' : 'DERROTA'}</p><h1>${finished ? 'Temporada completada' : lastWon ? 'Zona de descanso' : 'Reintentar misión'}</h1><p>${finished ? 'Has completado las nueve misiones de la Temporada 1.' : lastWon ? `Siguiente: ${next.title}` : 'La misión sigue disponible. Ajusta tu equipo e inténtalo de nuevo.'}</p>
    ${lastWon && completed.unlock_on_victory?.length ? '<p class="unlock-notice">¡Outfit desbloqueado: Zichiz Maligno!</p>' : ''}
    <div class="rest-actions">${!finished ? `<button id="continue-story" class="primary">${lastWon ? 'Seguir la historia' : 'Reintentar'}</button>` : ''}<button id="save-game" class="secondary">Guardar partida</button><button id="main-menu" class="secondary">Salir al menú principal</button></div><small class="rest-key-hint">WASD mover · F seleccionar</small><p id="save-status" role="status"></p></section>`;
  document.querySelector('#continue-story')?.addEventListener('click', () => {
    if (lastWon && missionIndex < season.missions.length) {
      const nextMission = currentMission();
      if (!nextMission.playable.includes(selectedFighter)) selectedFighter = nextMission.playable[0];
      selectedWeapon = ''; selectedOutfit = nextMission.required_player_outfit ?? 'normal';
    }
    restScreen.hidden = true; selectScreen.hidden = false; renderMission();
  });
  document.querySelector('#save-game').addEventListener('click', () => {
    try { saves.save(progress()); document.querySelector('#save-status').textContent = interfaceConfig.save_success_text; }
    catch { document.querySelector('#save-status').textContent = interfaceConfig.save_error_text; }
  });
  document.querySelector('#main-menu').addEventListener('click', () => { restScreen.hidden = true; selectScreen.hidden = false; renderHome(); });
  focusRestPrimaryAction();
}

function progress() {
  return { missionIndex: Math.min(missionIndex, season.missions.length - 1), selectedFighter, selectedWeapon, selectedOutfit, unlockedOutfits: [...unlockedOutfits] };
}

function setStatus(message) { status.textContent = message; }

async function boot() {
  catalog = await loadJson('data/catalog.json');
  [season, roster, outfits, interfaceConfig, practiceConfig] = await Promise.all([
    loadJson(catalog.story_season_1), loadJson(catalog.story_roster),
    loadJson(catalog.story_outfits), loadJson(catalog.interface_config ?? 'data/interface.json'),
    loadJson(catalog.practice_mode)
  ]);
  const save = saves.load();
  if (save) {
    unlockedOutfits = new Set(save.unlockedOutfits ?? []);
    missionIndex = Math.max(0, Math.min(save.missionIndex ?? 0, season.missions.length - 1));
  }
  renderHome();
}

document.querySelector('#return-select').addEventListener('click', () => { engine?.stop(); battleScreen.hidden = true; selectScreen.hidden = false; renderHome(); });
boot().catch((error) => { setStatus(`Error al iniciar: ${error.message}`); });
