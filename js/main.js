import { state, initState } from './state.js';
import { api } from './api.js';
import { persist, restore, wipe } from './storage.js';
import { buildBoard, fitBoard, pulse } from './board.js';
import { bindClueBar, renderClueBar, renderClueList, typewriter } from './clues.js';
import { buildTray } from './tray.js';
import { buildKeyboard, bindPhysicalKeyboard } from './input.js';
import * as game from './game.js';
import { openAnagram, anagramType, anagramBackspace } from './anagram.js';
import { renderFinale } from './finale.js';
import { startWind, gust } from './mechanics/wind.js';
import { openModal, toast } from './ui.js';
import { unlockAudio, isMuted, setMuted } from './fx/audio.js';
import { confetti } from './fx/confetti.js';

function showScreen(name) {
  state.screen = name;
  for (const s of ['game', 'anagram', 'finale']) document.getElementById(`screen-${s}`).hidden = s !== name;
  if (name === 'game') { fitBoard(); game.refresh({ scroll: true }); renderClueBar(true); renderClueList(true); }
  if (name === 'anagram') openAnagram();
  if (name === 'finale') { renderFinale(); confetti(80); }
  window.scrollTo(0, 0);
}

async function onAllSolved() {
  if (state.screen !== 'game') return;
  await openModal({
    title: '✨ ¡Crucigrama completado!',
    html: '<p>Las 11 <b class="gold-text">letras doradas</b> esconden una última palabra. Ordénalas y despega.</p>',
    actions: [{ label: 'Vamos allá 🪂', value: true, primary: true }],
    dismissible: false,
  });
  showScreen('anagram');
}

function goAnagram() {
  if (state.words.every(w => w.validated)) showScreen('anagram');
}

function bindTopbar() {
  const sound = document.getElementById('btn-sound');
  const paintSound = () => { sound.textContent = isMuted() ? '🔇' : '🔊'; sound.setAttribute('aria-pressed', String(!isMuted())); };
  paintSound();
  sound.addEventListener('click', () => { setMuted(!isMuted()); paintSound(); });

  document.getElementById('btn-zoom').addEventListener('click', () => {
    state.zoom = state.zoom === 'fit' ? 'width' : 'fit';
    fitBoard();
    game.refresh({ scroll: true });
  });

  document.getElementById('btn-reset').addEventListener('click', async () => {
    const ok = await openModal({
      title: '↺ ¿Empezar de cero?',
      html: '<p>Se borrará todo el progreso de este dispositivo.</p>',
      actions: [{ label: 'Cancelar', value: false, ghost: true }, { label: 'Sí, borrar', value: true, primary: true }],
    });
    if (ok) { wipe(); location.reload(); }
  });

  document.getElementById('btn-back-board').addEventListener('click', () => showScreen('game'));
  document.getElementById('btn-anagram-back').addEventListener('click', () => showScreen('game'));
}

async function main() {
  let puzzle;
  try {
    const res = await fetch('data/puzzle.json', { cache: 'no-cache' });
    puzzle = await res.json();
  } catch (e) {
    document.body.innerHTML = '<p style="padding:2rem;color:#fff">No se pudo cargar el crucigrama. Ábrelo desde un servidor (GitHub Pages o <code>npx serve</code>).</p>';
    throw e;
  }
  initState(puzzle);
  restore();
  state.zoom = matchMedia('(min-width: 900px)').matches ? 'fit' : 'width';
  if (!state.stats.startedAt) state.stats.startedAt = Date.now();

  Object.assign(api, {
    refresh: game.refresh,
    persist,
    selectWord: game.selectWord,
    tapCell: game.tapCell,
    typeLetter: game.typeLetter,
    placeLetter: game.placeLetter,
    backspace: game.backspace,
    moveArrow: game.moveArrow,
    toggleDirection: game.toggleDirection,
    cycleWord: game.cycleWord,
    onAllSolved,
    goAnagram,
    showScreen,
    anagramType,
    anagramBackspace,
    toast,
    pulse,
    typewriter,
  });

  buildBoard();
  buildTray();
  buildKeyboard();
  bindPhysicalKeyboard();
  bindClueBar();
  bindTopbar();

  // Desbloqueo de audio en el primer gesto (requisito de iOS)
  document.addEventListener('pointerdown', unlockAudio, { passive: true });

  new ResizeObserver(() => { if (state.screen === 'game') { fitBoard(); game.refresh({ scroll: true }); renderClueList(true); } })
    .observe(document.getElementById('board-wrap'));

  const firstWord = state.active.wordId && state.wordById.get(state.active.wordId);
  if (!firstWord) state.active = { wordId: (state.words.find(w => !w.validated) || state.words[0]).id, index: 0 };

  if (state.flags.anagramSolved) showScreen('finale');
  else if (state.words.every(w => w.validated)) showScreen('anagram');
  else showScreen('game');

  startWind();
  persist();

  if (!state.flags.introSeen && state.screen === 'game') {
    await openModal({
      title: puzzle.intro.title,
      html: puzzle.intro.html,
      className: 'intro-modal',
      actions: [{ label: '¡A volar! 🪂', value: true, primary: true }],
      dismissible: false,
    });
    state.flags.introSeen = true;
    persist();
  }
  // Foco inicial (después de la intro para que el acertijo no se solape)
  const w = state.wordById.get(state.active.wordId);
  state.active.wordId = null;
  game.selectWord(w.id, null);

  if (new URLSearchParams(location.search).has('debug')) {
    window.__parasailing = { state, gust, select: game.selectWord, solve: game.debugSolve, solveAll: () => state.words.forEach(x => game.debugSolve(x.id)), showScreen };
  }
}

main();
