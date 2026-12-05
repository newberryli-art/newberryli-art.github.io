/* Classic Pong beeps for Lily's ocean arcade.
   The browser generates these short tones; no audio downloads are needed. */
(() => {
  'use strict';

  const tones = {
    paddle: { frequency: 660, duration: 0.055, volume: 0.045 },
    wall: { frequency: 440, duration: 0.045, volume: 0.035 },
    score: { frequency: 220, duration: 0.16, volume: 0.045 }
  };
  const activeTones = new Set();
  const lastPlayed = { paddle: -1, wall: -1, score: -1 };
  let context = null;
  let enabled = false;
  let unlocking = null;
  let soundButton = null;
  let soundStatus = null;

  function updateControls(message) {
    if (soundButton) {
      soundButton.textContent = enabled ? 'Sound: on' : 'Sound: off';
      soundButton.setAttribute('aria-pressed', String(enabled));
      soundButton.setAttribute('aria-label', enabled ? 'Turn Pong sounds off' : 'Turn Pong sounds on');
    }
    if (soundStatus) {
      soundStatus.textContent = message || (enabled
        ? 'Classic Pong beeps are on.'
        : 'Classic Pong beeps are off. Turn them on when you’re ready.');
    }
  }

  function stopAll() {
    activeTones.forEach(tone => {
      try {
        tone.gain.gain.cancelScheduledValues(context.currentTime);
        tone.gain.gain.setValueAtTime(0, context.currentTime);
        tone.oscillator.stop();
      } catch (_) { /* A short tone may already have ended. */ }
      tone.oscillator.disconnect();
      tone.gain.disconnect();
    });
    activeTones.clear();
  }

  function audioUnavailable() {
    enabled = false;
    stopAll();
    updateControls('Sound could not start. Select Sound to try again; you can still play.');
    return false;
  }

  // Run from a click/tap on Sound, Start or Resume. Browsers require a gesture.
  function unlock() {
    if (!enabled) return Promise.resolve(false);
    if (unlocking) return unlocking;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return Promise.resolve(audioUnavailable());
      if (!context || context.state === 'closed') {
        context = new AudioContext();
        Object.keys(lastPlayed).forEach(kind => { lastPlayed[kind] = -1; });
      }
      const resume = context.state === 'running' ? Promise.resolve() : context.resume();
      unlocking = Promise.resolve(resume).then(() => {
        unlocking = null;
        if (context.state !== 'running') return audioUnavailable();
        updateControls();
        return enabled;
      }).catch(() => {
        unlocking = null;
        return audioUnavailable();
      });
      return unlocking;
    } catch (_) {
      return Promise.resolve(audioUnavailable());
    }
  }

  function play(kind) {
    const tone = tones[kind];
    if (!enabled || document.hidden || !tone || !context || context.state !== 'running') return false;
    const now = context.currentTime;
    if (now - lastPlayed[kind] < 0.03) return false;
    lastPlayed[kind] = now;
    try {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const active = { oscillator, gain };
      oscillator.type = 'square';
      oscillator.frequency.setValueAtTime(tone.frequency, now);

      // A quiet, very short envelope gives the arcade beep a clean ending.
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(tone.volume, now + 0.003);
      gain.gain.setValueAtTime(tone.volume, now + tone.duration - 0.012);
      gain.gain.linearRampToValueAtTime(0, now + tone.duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      activeTones.add(active);
      oscillator.onended = () => {
        oscillator.disconnect();
        gain.disconnect();
        activeTones.delete(active);
      };
      oscillator.start(now);
      oscillator.stop(now + tone.duration + 0.005);
      return true;
    } catch (_) {
      return audioUnavailable();
    }
  }

  function toggle() {
    enabled = !enabled;
    if (enabled) {
      updateControls('Starting classic Pong sounds…');
      unlock();
    } else {
      stopAll();
      updateControls();
    }
    return enabled;
  }

  function prepare() {
    soundButton = document.getElementById('soundButton');
    soundStatus = document.getElementById('soundStatus');
    soundButton?.addEventListener('click', toggle);
    updateControls();
  }

  // Keep the same interface used by pong.js. Sound starts off on each visit.
  window.OceanAudio = Object.freeze({ unlock, play, toggle });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopAll(); });
  window.addEventListener('blur', stopAll);
  window.addEventListener('pagehide', stopAll);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', prepare, { once: true });
  else prepare();
})();
