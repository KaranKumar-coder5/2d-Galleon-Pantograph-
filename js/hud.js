import { formatClock } from './config.js';
import { isMirrorAligned, normalizeAngle } from './mirrors.js';

const SCREENS = ['menu', 'briefing', 'howto', 'pause', 'result'];

export class Hud {
  constructor({ onAction }) {
    this.onAction = onAction || (() => {});
    this.el = {
      hud: document.getElementById('hud'),
      levelName: document.getElementById('hud-level-name'),
      levelTag: document.getElementById('hud-level-tag'),
      targetChips: document.getElementById('target-chips'),
      score: document.getElementById('stat-score'),
      time: document.getElementById('stat-time'),
      timeStat: document.querySelector('.stat-time'),
      pressureVal: document.getElementById('pressure-val'),
      pressureFill: document.getElementById('pressure-fill'),
      pressureBar: document.getElementById('pressure-bar'),
      pressureBlock: document.querySelector('.pressure-block'),
      banner: document.getElementById('banner'),
      toast: document.getElementById('toast'),
      muteBtn: document.querySelector('[data-action="mute"]'),
      screens: {
        menu: document.getElementById('screen-menu'),
        briefing: document.getElementById('screen-briefing'),
        howto: document.getElementById('screen-howto'),
        pause: document.getElementById('screen-pause'),
        result: document.getElementById('screen-result'),
      },
      deckPicker: document.getElementById('deck-picker'),
      menuBest: document.getElementById('menu-best'),
      briefingKicker: document.getElementById('briefing-kicker'),
      briefingTitle: document.getElementById('briefing-title'),
      briefingSub: document.getElementById('briefing-sub'),
      briefingObjective: document.getElementById('briefing-objective'),
      briefingList: document.getElementById('briefing-list'),
      resultKicker: document.getElementById('result-kicker'),
      resultTitle: document.getElementById('result-title'),
      resultSub: document.getElementById('result-sub'),
      resultStats: document.getElementById('result-stats'),
      resultTargets: document.getElementById('result-targets'),
      resultNext: document.getElementById('btn-result-next'),
    };
    this.chipRefs = [];
    this.activeScreen = null;
    this.toastTimer = 0;
    this.bannerTimer = 0;
    this.lastHud = { time: null, score: null, pressure: null };

    document.addEventListener('click', (event) => {
      const actionEl = event.target.closest('[data-action]');
      if (!actionEl) return;
      if (actionEl.disabled) return;
      this.onAction(actionEl.dataset.action, actionEl, event);
    });
  }

  setMuted(muted) {
    if (!this.el.muteBtn) return;
    this.el.muteBtn.classList.toggle('is-muted', muted);
    this.el.muteBtn.setAttribute('aria-label', muted ? 'Unmute audio' : 'Mute audio');
    this.el.muteBtn.setAttribute('title', muted ? 'Unmute audio (M)' : 'Mute audio (M)');
  }

  setHudVisible(visible) {
    this.el.hud.classList.toggle('is-hidden', !visible);
  }

  setLevelInfo(level) {
    this.el.levelName.textContent = level.name;
    this.el.levelTag.textContent = `${level.tag} · ${level.difficulty}`;
    this.buildChips(level.lanes);
    this.lastHud = { time: null, score: null, pressure: null };
  }

  buildChips(lanes) {
    this.el.targetChips.innerHTML = '';
    this.chipRefs = lanes.map((lane) => {
      const root = document.createElement('div');
      root.className = 'target-chip';
      root.style.setProperty('--chip-accent', lane.accent);

      const top = document.createElement('div');
      top.className = 'chip-top';
      const dot = document.createElement('span');
      dot.className = 'chip-dot';
      dot.style.cssText = `width:6px;height:6px;border-radius:50%;background:${lane.accent};box-shadow:0 0 8px ${lane.accent}`;
      const name = document.createElement('span');
      name.className = 'chip-name';
      name.textContent = lane.name;
      const mirror = document.createElement('span');
      mirror.className = 'chip-mirror';
      top.append(dot, name, mirror);

      const bar = document.createElement('div');
      bar.className = 'chip-bar';
      const fill = document.createElement('i');
      bar.append(fill);

      const meta = document.createElement('div');
      meta.className = 'chip-meta';
      const coverage = document.createElement('span');
      const precision = document.createElement('span');
      meta.append(coverage, precision);

      root.append(top, bar, meta);
      this.el.targetChips.append(root);
      return { root, fill, mirror, coverage, precision };
    });
  }

  updateTargets(states) {
    states.forEach((state, index) => {
      const ref = this.chipRefs[index];
      if (!ref) return;
      const coveragePct = Math.round(state.coverage * 100);
      const precisionPct = Math.round(state.precision * 100);
      const accuracy = Math.round((state.coverage * 0.65 + state.precision * 0.35) * 100);
      ref.fill.style.width = `${Math.max(2, Math.round(state.coverage * 100))}%`;
      if (ref.coverage.textContent !== `COVER ${coveragePct}%`) {
        ref.coverage.innerHTML = `COVER <b>${coveragePct}%</b>`;
      }
      if (ref.precision.textContent !== `PRECISION ${precisionPct}%`) {
        ref.precision.innerHTML = `PRECISION <b>${precisionPct}%</b>`;
      }
      ref.root.classList.toggle('is-complete', Boolean(state.complete));
      const open = isMirrorAligned(state.mirrorAngle);
      ref.root.classList.toggle('is-blocked', !open && !state.complete);
      ref.mirror.classList.toggle('is-open', open);
      const label = state.complete
        ? 'ETCHED'
        : `${normalizeAngle(state.mirrorAngle)}° ${open ? 'OPEN' : 'BLOCKED'}`;
      if (ref.mirror.textContent !== label) ref.mirror.textContent = label;
      ref.root.setAttribute(
        'aria-label',
        `${state.name || 'Target'}: ${state.complete ? 'complete' : `${accuracy}% accuracy`}, mirror ${open ? 'open' : 'blocked'}`,
      );
    });
  }

  update(game) {
    const timeText = formatClock(game.timeLeft);
    if (this.lastHud.time !== timeText) {
      this.el.time.textContent = timeText;
      this.lastHud.time = timeText;
    }
    this.el.timeStat.classList.toggle('is-critical', game.timeLeft <= 15 && game.state === 'playing');

    const scoreText = Math.round(game.displayScore).toLocaleString('en-US');
    if (this.lastHud.score !== scoreText) {
      this.el.score.textContent = scoreText;
      this.lastHud.score = scoreText;
    }

    const pressure = Math.round(game.pressure);
    if (this.lastHud.pressure !== pressure) {
      this.el.pressureFill.style.width = `${pressure}%`;
      this.el.pressureVal.textContent = `${pressure}%`;
      this.el.pressureBar.setAttribute('aria-valuenow', String(pressure));
      this.el.pressureBlock.classList.toggle('is-critical', pressure >= 75);
      this.lastHud.pressure = pressure;
    }
  }

  showScreen(name) {
    SCREENS.forEach((screen) => {
      const el = this.el.screens[screen];
      if (el) el.hidden = screen !== name;
    });
    this.activeScreen = name;
  }

  hideScreens() {
    SCREENS.forEach((screen) => {
      const el = this.el.screens[screen];
      if (el) el.hidden = true;
    });
    this.activeScreen = null;
  }

  showMenu({ levels, unlocked, selectedIndex, best, cleared }) {
    this.el.menuBest.textContent = Math.round(best).toLocaleString('en-US');
    this.buildDeckPicker(levels, unlocked, selectedIndex, cleared);
    this.showScreen('menu');
    this.setHudVisible(false);
  }

  buildDeckPicker(levels, unlocked, selectedIndex, cleared = []) {
    this.el.deckPicker.innerHTML = '';
    levels.forEach((level, index) => {
      const locked = index > unlocked;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'deck-card';
      button.dataset.action = 'select-level';
      button.dataset.level = String(index);
      button.disabled = locked;
      if (index === selectedIndex) button.classList.add('is-selected');

      const idx = document.createElement('span');
      idx.className = 'deck-index';
      idx.textContent = String(index + 1).padStart(2, '0');

      const copy = document.createElement('span');
      copy.className = 'deck-copy';
      const name = document.createElement('b');
      name.textContent = level.name;
      const sub = document.createElement('small');
      sub.textContent = `${level.tag} · ${level.difficulty} · ${level.lanes.length} target${level.lanes.length > 1 ? 's' : ''}`;
      copy.append(name, sub);

      const status = document.createElement('span');
      status.className = 'deck-status';
      status.textContent = locked ? 'SEALED' : cleared[index] ? 'CLEARED' : index === selectedIndex ? 'SELECTED' : 'READY';

      button.append(idx, copy, status);
      this.el.deckPicker.append(button);
    });
  }

  selectDeck(index) {
    [...this.el.deckPicker.children].forEach((card, cardIndex) => {
      card.classList.toggle('is-selected', cardIndex === index);
      if (!card.disabled && cardIndex !== index && card.querySelector('.deck-status')?.textContent === 'SELECTED') {
        card.querySelector('.deck-status').textContent = 'READY';
      }
    });
    const selected = this.el.deckPicker.children[index];
    const status = selected?.querySelector('.deck-status');
    if (status && status.textContent !== 'CLEARED') status.textContent = 'SELECTED';
  }

  showBriefing(level, { isRetry = false } = {}) {
    this.el.briefingKicker.textContent = `${level.tag} · ${level.difficulty}`;
    this.el.briefingTitle.textContent = level.name;
    this.el.briefingSub.textContent = level.subtitle;
    this.el.briefingObjective.textContent = level.objective;
    this.el.briefingList.innerHTML = '';
    for (const line of level.intro) {
      const li = document.createElement('li');
      li.textContent = line;
      this.el.briefingList.append(li);
    }
    const begin = this.el.screens.briefing.querySelector('[data-action="begin"]');
    if (begin) begin.textContent = isRetry ? 'Try again' : 'Begin descent';
    this.showScreen('briefing');
    this.setHudVisible(false);
  }

  showHowTo() {
    this.showScreen('howto');
    this.setHudVisible(false);
  }

  showPause() {
    this.showScreen('pause');
  }

  showResult(data) {
    const {
      won,
      level,
      reason,
      totalScore,
      best,
      timeLeft,
      pressure,
      hits,
      targets,
      hasNext,
      isLast,
    } = data;
    this.el.resultKicker.textContent = won
      ? `${level.tag} · ${isLast ? 'VOYAGE COMPLETE' : 'ENGRAVING COMPLETE'}`
      : `${level.tag} · HOLD LOST`;
    this.el.resultTitle.textContent = won ? (isLast ? 'The hold is yours' : 'Engraved') : reason.title;
    this.el.resultSub.textContent = won
      ? isLast
        ? 'Both plates are cut, the tide is held, and the pantograph falls still. The galleon keeps its secrets one more night.'
        : 'The plate holds. Below deck, another lane waits for its mirror.'
      : reason.copy;

    const stats = [
      { label: 'SCORE', value: Math.round(totalScore).toLocaleString('en-US'), gold: true },
      { label: 'BEST', value: Math.round(best).toLocaleString('en-US') },
      { label: 'TIDE LEFT', value: formatClock(timeLeft) },
      { label: 'PRESSURE', value: `${Math.round(pressure)}%`, bad: pressure >= 85 },
      { label: 'IRON HITS', value: String(hits), bad: hits > 0 },
    ];
    this.el.resultStats.innerHTML = '';
    for (const stat of stats) {
      const item = document.createElement('div');
      item.className = `result-stat${stat.gold ? ' is-gold' : ''}${stat.bad ? ' is-bad' : ''}`;
      const label = document.createElement('span');
      label.textContent = stat.label;
      const value = document.createElement('strong');
      value.textContent = stat.value;
      item.append(label, value);
      this.el.resultStats.append(item);
    }

    this.el.resultTargets.innerHTML = '';
    if (targets && targets.length) {
      for (const target of targets) {
        const chip = document.createElement('span');
        chip.innerHTML = `<b>${target.shortName}</b> ${Math.round(target.coverage * 100)}% cover · ${Math.round(target.precision * 100)}% precise · ${target.grade}`;
        this.el.resultTargets.append(chip);
      }
    }

    if (this.el.resultNext) {
      this.el.resultNext.hidden = !won;
      this.el.resultNext.textContent = hasNext ? 'Next deck' : 'Return to the surface';
      this.el.resultNext.dataset.action = hasNext ? 'next' : 'menu';
    }
    this.showScreen('result');
  }

  showToast(message, { warn = false, duration = 3.4 } = {}) {
    const toast = this.el.toast;
    toast.textContent = message;
    toast.classList.toggle('is-warn', warn);
    toast.classList.add('is-visible');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => toast.classList.remove('is-visible'), duration * 1000);
  }

  hideToast() {
    clearTimeout(this.toastTimer);
    this.el.toast.classList.remove('is-visible');
  }

  showBanner(text, { danger = false, duration = 2.4 } = {}) {
    const banner = this.el.banner;
    banner.textContent = text;
    banner.classList.toggle('is-danger', danger);
    banner.classList.add('is-visible');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => banner.classList.remove('is-visible'), duration * 1000);
  }

  hideBanner() {
    clearTimeout(this.bannerTimer);
    this.el.banner.classList.remove('is-visible');
  }
}
