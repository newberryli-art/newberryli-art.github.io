/* Lily's ocean extras: fish, a pause button, and a secret reef treasure.
   This file adds to the existing page without replacing her HTML or artwork. */
(() => {
  'use strict';

  const scenes = [...document.querySelectorAll('.hero, [data-ocean-scene]')];
  if (!scenes.length) return;

  const keys = {
    motion: 'lily-ocean:motion:v1',
    treasure: 'lily-ocean:treasure-found:v1'
  };
  // Storage is optional. Everything still works if a browser blocks it.
  function remember(key, value) {
    try {
      if (value === undefined) return localStorage.getItem(key);
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch (_) { /* A private browser may not allow localStorage. */ }
    return null;
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reducedMotion.matches || remember(keys.motion) === 'paused';
  const motionButtons = [];

  function setMotion(nextPaused, saveChoice = false) {
    paused = nextPaused;
    document.documentElement.classList.toggle('ocean-motion-paused', paused);
    document.documentElement.classList.toggle('ocean-motion-enabled', !paused);
    motionButtons.forEach(button => {
      button.textContent = paused ? 'Resume animation' : 'Pause animation';
      button.setAttribute('aria-label', paused ? 'Resume animated fish' : 'Pause animated fish');
    });
    if (saveChoice) remember(keys.motion, paused ? 'paused' : 'running');
  }

  function fishSvg(color) {
    // Small square shapes stay crisp when the browser enlarges them.
    return `<svg viewBox="0 0 32 18" shape-rendering="crispEdges" aria-hidden="true" focusable="false">
      <path fill="#123b4f" d="M0 3h4v3h5V4h3V2h12v2h4v3h3v6h-3v3H12v-2H9v-2H4v3H0z"/>
      <path fill="${color}" d="M2 6h2v2h7V6h3V4h9v2h4v3h2v3h-2v2H14v-2h-3v-2H4v2H2z"/>
      <path fill="#fff0bd" d="M15 4h3v10h-3zM21 6h2v6h-2z"/>
      <path fill="#e27f63" d="M11 12h5v2h5v2h-7v-2h-3z"/>
      <path fill="#163147" d="M25 7h2v2h-2z"/>
      <path fill="#f7ffed" d="M25 7h1v1h-1z"/>
    </svg>`;
  }

  function addFish(scene) {
    const layer = document.createElement('div');
    layer.className = 'ocean-life';
    layer.setAttribute('aria-hidden', 'true');
    const fish = [
      {depth: 17, width: 72, duration: 36, delay: -16, color: '#f5ba66'},
      {depth: 38, width: 54, duration: 31, delay: -24, color: '#76d5ac', left: true},
      {depth: 58, width: 62, duration: 43, delay: -29, color: '#f5ba66'},
      {depth: 27, width: 38, duration: 28, delay: -7, color: '#74ccd4', left: true},
      {depth: 70, width: 44, duration: 38, delay: -11, color: '#ef967e'}
    ];
    fish.forEach(spec => {
      const swimmer = document.createElement('span');
      swimmer.className = 'ocean-swimmer' + (spec.left ? ' ocean-swimmer--left' : '');
      swimmer.style.cssText = `--fish-depth:${spec.depth}%;--fish-width:${spec.width}px;--fish-duration:${spec.duration}s;--fish-delay:${spec.delay}s;`;
      swimmer.innerHTML = fishSvg(spec.color);
      layer.append(swimmer);
    });
    scene.prepend(layer);
    return layer;
  }

  function openChestSvg() {
    return `<svg class="ocean-reward-art" viewBox="0 0 80 64" shape-rendering="crispEdges" aria-hidden="true" focusable="false">
      <path fill="#143248" d="M15 24V12h4V8h40v4h4v12h-4v3h7v28h-4v4H18v-4h-4V27h7v-3z"/>
      <path fill="#f3bd6b" d="M19 12h40v12H19zM18 31h44v24H18z"/>
      <path fill="#a46d49" d="M23 15h10v6H23zM37 15h18v6H37zM22 38h13v13H22zM45 38h13v13H45z"/>
      <path fill="#ffe8a9" d="M22 28h36v7H22zM35 38h10v13H35z"/>
      <path fill="#352e3a" d="M38 41h4v5h-4z"/>
      <path fill="#6fbcb1" d="M32 22V12h4V8h8v4h4v10h-4v4h-8v-4z"/>
      <path fill="#dcfff3" d="M36 12h8v10h-8z"/>
      <path fill="#ffffff" d="M36 12h4v4h-4z"/>
      <path fill="#ffd68b" d="M7 17h3v3h3v3h-3v3H7v-3H4v-3h3zM68 7h3v3h3v3h-3v3h-3v-3h-3v-3h3z"/>
    </svg>`;
  }

  // Map the painted chest in ocean.svg to its position in a responsive background.
  function positionTreasure(scene, button) {
    const css = getComputedStyle(scene);
    const width = scene.clientWidth;
    const height = scene.clientHeight;
    const original = {width: 384, height: 216};
    const size = css.backgroundSize.split(',')[0].trim();
    let imageWidth, imageHeight;
    function length(value, available) {
      return value.endsWith('%') ? parseFloat(value) * available / 100 : parseFloat(value);
    }
    if (size === 'cover' || size === 'contain') {
      const scale = Math[size === 'cover' ? 'max' : 'min'](width / original.width, height / original.height);
      imageWidth = original.width * scale;
      imageHeight = original.height * scale;
    } else {
      const parts = size.split(/\s+/);
      const x = parts[0] || 'auto';
      const y = parts[1] || 'auto';
      imageWidth = x === 'auto' ? NaN : length(x, width);
      imageHeight = y === 'auto' ? NaN : length(y, height);
      if (!Number.isFinite(imageWidth) && !Number.isFinite(imageHeight)) {
        imageWidth = original.width;
        imageHeight = original.height;
      } else if (!Number.isFinite(imageWidth)) imageWidth = imageHeight * original.width / original.height;
      else if (!Number.isFinite(imageHeight)) imageHeight = imageWidth * original.height / original.width;
    }
    function offset(value, freeSpace) {
      if (value === 'left' || value === 'top') return 0;
      if (value === 'right' || value === 'bottom') return freeSpace;
      if (value === 'center') return freeSpace / 2;
      return value.endsWith('%') ? parseFloat(value) * freeSpace / 100 : parseFloat(value) || 0;
    }
    const originX = offset(css.backgroundPositionX.split(',')[0].trim(), width - imageWidth);
    const originY = offset(css.backgroundPositionY.split(',')[0].trim(), height - imageHeight);
    const scaleX = imageWidth / original.width;
    const scaleY = imageHeight / original.height;
    const targetWidth = Math.min(width - 8, Math.max(44, 40 * scaleX));
    const targetHeight = Math.min(height - 8, Math.max(44, 26 * scaleY));
    const centerX = originX + 296 * scaleX;
    const centerY = originY + 188 * scaleY;
    // Keep the tap target inside the screen even when the artwork is cropped.
    button.style.width = `${targetWidth}px`;
    button.style.height = `${targetHeight}px`;
    button.style.left = `${Math.max(4, Math.min(width - targetWidth - 4, centerX - targetWidth / 2))}px`;
    button.style.top = `${Math.max(4, Math.min(height - targetHeight - 4, centerY - targetHeight / 2))}px`;
  }

  function addTreasure(scene, index) {
    let found = remember(keys.treasure) === 'yes';
    const button = document.createElement('button');
    button.className = 'ocean-treasure-trigger';
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-controls', `ocean-treasure-dialog-${index}`);

    const dialog = document.createElement('dialog');
    dialog.className = 'ocean-treasure-dialog';
    dialog.id = `ocean-treasure-dialog-${index}`;
    dialog.setAttribute('aria-labelledby', `ocean-treasure-title-${index}`);
    dialog.setAttribute('aria-describedby', `ocean-treasure-message-${index}`);
    dialog.innerHTML = `
      <button type="button" class="ocean-dialog-close" aria-label="Close treasure">Close</button>
      ${openChestSvg()}
      <p class="ocean-reward-label">SECRET DISCOVERED</p>
      <h2 id="ocean-treasure-title-${index}">TREASURE FOUND!</h2>
      <p id="ocean-treasure-message-${index}">You discovered Lily’s secret reef treasure.</p>
      <p class="ocean-reward-badge">PEARL COLLECTOR</p>
      <p class="ocean-reward-copy">A little curiosity goes a long way under the sea.</p>
      <div class="ocean-dialog-actions">
        <button type="button" class="ocean-keep-exploring">Keep exploring</button>
        <button type="button" class="ocean-hide-treasure">Hide it again</button>
      </div>`;
    document.body.append(dialog);
    scene.append(button);

    function showFoundState() {
      button.classList.toggle('is-found', found);
      button.setAttribute('aria-label', found ? 'Open your discovered treasure chest' : 'Open the hidden treasure chest');
      button.title = found ? 'Your secret reef treasure' : 'Something glints in the reef…';
    }
    function closeDialog() {
      if (typeof dialog.close === 'function') dialog.close();
      else {
        dialog.removeAttribute('open');
        button.focus({preventScroll: true});
      }
    }
    button.addEventListener('click', () => {
      found = true;
      remember(keys.treasure, 'yes');
      showFoundState();
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else {
        dialog.setAttribute('open', '');
        dialog.setAttribute('aria-modal', 'true');
      }
      dialog.querySelector('.ocean-keep-exploring').focus();
    });
    dialog.querySelector('.ocean-dialog-close').addEventListener('click', closeDialog);
    dialog.querySelector('.ocean-keep-exploring').addEventListener('click', closeDialog);
    dialog.querySelector('.ocean-hide-treasure').addEventListener('click', () => {
      found = false;
      remember(keys.treasure, null);
      showFoundState();
      closeDialog();
    });
    dialog.addEventListener('close', () => button.focus({preventScroll: true}));
    dialog.addEventListener('click', event => {
      const box = dialog.getBoundingClientRect();
      if (event.target === dialog && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)) closeDialog();
    });
    dialog.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeDialog();
      }
      // Keep keyboard focus within the treasure panel, including older browsers.
      if (event.key === 'Tab') {
        const choices = [...dialog.querySelectorAll('button')];
        const first = choices[0];
        const last = choices[choices.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });
    showFoundState();
    return button;
  }

  scenes.forEach((scene, index) => {
    if (scene.dataset.oceanEnhanced) return;
    scene.dataset.oceanEnhanced = 'true';
    scene.classList.add('ocean-scene-enhanced');
    const layer = addFish(scene);
    const hunt = scene.matches('.hero, [data-treasure-hunt]');
    const chest = hunt ? addTreasure(scene, index) : null;

    const controls = document.createElement('div');
    controls.className = 'ocean-controls';
    if (hunt) {
      const hint = document.createElement('p');
      hint.textContent = 'Look closely. The reef has a secret.';
      controls.append(hint);
    }
    const pause = document.createElement('button');
    pause.type = 'button';
    pause.className = 'ocean-motion-toggle';
    pause.addEventListener('click', () => setMotion(!paused, true));
    controls.append(pause);
    motionButtons.push(pause);
    const slot = document.querySelector('[data-ocean-controls]');
    if (slot) slot.append(controls);
    else scene.insertAdjacentElement('afterend', controls);

    function resize() {
      layer.style.setProperty('--ocean-travel', `${scene.clientWidth + 220}px`);
      if (chest) positionTreasure(scene, chest);
    }
    resize();
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(scene);
    else window.addEventListener('resize', resize, {passive: true});
  });

  setMotion(paused);
  function respectMotionChange(event) {
    if (event.matches) setMotion(true);
    else if (remember(keys.motion) !== 'paused') setMotion(false);
  }
  if (typeof reducedMotion.addEventListener === 'function') reducedMotion.addEventListener('change', respectMotionChange);
  else reducedMotion.addListener(respectMotionChange);
})();
