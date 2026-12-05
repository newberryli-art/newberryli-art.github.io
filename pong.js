/* PEARL PONG — Lily's first JavaScript game.
   The numbered comments follow the nine steps in the class assignment. */
(() => {
  'use strict';

  // Step 1: The HTML canvas is an 800 × 600 game world.
  const SETTINGS = Object.freeze({
    width: 800,
    height: 600,
    paddleWidth: 15,
    paddleHeight: 100,
    ballSize: 15,
    playerSpeed: 300,
    aiSpeed: 240,
    ballSpeed: 425,
    ballSpeedIncrease: 12,
    maxBallSpeed: 700,
    winScore: 10,
    maxBounceAngle: Math.PI / 3, // 60 degrees: the ball always travels away.
    serveDelay: 0.7,
    maxFrameTime: 0.05,
    physicsStep: 1 / 240
  });

  function clamp(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, value));
  }

  // Step 3: Game objects (factories). Coordinates describe each top-left corner.
  function createPlayerPaddle() {
    return {
      x: 10, y: SETTINGS.height / 2 - SETTINGS.paddleHeight / 2,
      width: SETTINGS.paddleWidth, height: SETTINGS.paddleHeight, dy: 0
    };
  }

  function createAiPaddle() {
    return {
      x: SETTINGS.width - SETTINGS.paddleWidth - 10,
      y: SETTINGS.height / 2 - SETTINGS.paddleHeight / 2,
      width: SETTINGS.paddleWidth, height: SETTINGS.paddleHeight, dy: 0
    };
  }

  function createBall(direction = 1, random = Math.random) {
    const angle = (random() >= 0.5 ? 1 : -1) * Math.PI / 6;
    return {
      x: (SETTINGS.width - SETTINGS.ballSize) / 2,
      y: (SETTINGS.height - SETTINGS.ballSize) / 2,
      width: SETTINGS.ballSize, height: SETTINGS.ballSize,
      dx: (direction < 0 ? -1 : 1) * SETTINGS.ballSpeed * Math.cos(angle),
      dy: SETTINGS.ballSpeed * Math.sin(angle)
    };
  }

  function createGame(options = {}) {
    const random = options.random || Math.random;
    return {
      playerPaddle: createPlayerPaddle(),
      aiPaddle: createAiPaddle(),
      ball: createBall(1, random),
      playerScore: 0,
      aiScore: 0,
      mode: 'ready',
      winner: null,
      serveRemaining: 0,
      lastScorer: null,
      random
    };
  }

  // Start and Resume keep one game loop. Play again creates a completely fresh match.
  function startGame(state) {
    const next = state.mode === 'finished' ? createGame({random: state.random}) : state;
    if (next.mode === 'ready') next.serveRemaining = SETTINGS.serveDelay;
    next.mode = 'playing';
    return next;
  }

  // Step 6: Player movement is limited to 300 pixels per second and the court.
  function movePlayerPaddle(state, input, seconds) {
    const paddle = state.playerPaddle;
    let movement = clamp(input.axis || 0, -1, 1) * SETTINGS.playerSpeed * seconds;
    if (!input.axis && Number.isFinite(input.targetY)) {
      const distance = input.targetY - (paddle.y + paddle.height / 2);
      movement = clamp(distance, -SETTINGS.playerSpeed * seconds, SETTINGS.playerSpeed * seconds);
    }
    const previousY = paddle.y;
    paddle.y = clamp(paddle.y + movement, 0, SETTINGS.height - paddle.height);
    paddle.dy = (paddle.y - previousY) / seconds;
  }

  // Step 7: The AI follows the ball, but its slower speed makes it beatable.
  function moveAiPaddle(state, seconds) {
    const paddle = state.aiPaddle;
    const distance = state.ball.y + state.ball.height / 2 - (paddle.y + paddle.height / 2);
    const previousY = paddle.y;
    if (Math.abs(distance) > 10) {
      const movement = Math.sign(distance) * Math.min(Math.abs(distance) - 10, SETTINGS.aiSpeed * seconds);
      paddle.y = clamp(paddle.y + movement, 0, SETTINGS.height - paddle.height);
    }
    paddle.dy = (paddle.y - previousY) / seconds;
  }

  // Step 8: AABB checks whether two rectangular objects overlap.
  function isColliding(first, second) {
    return first.x < second.x + second.width &&
      first.x + first.width > second.x &&
      first.y < second.y + second.height &&
      first.y + first.height > second.y;
  }

  // Chosen challenges: edge hits make a sharper angle, and each paddle hit speeds up the rally.
  // Use the current velocity to add 12 pixels per second, up to a playable limit.
  function bounceFromPaddle(ball, paddle, direction) {
    const ballCenter = ball.y + ball.height / 2;
    const paddleCenter = paddle.y + paddle.height / 2;
    const impact = clamp((ballCenter - paddleCenter) / (paddle.height / 2), -1, 1);
    const angle = impact * SETTINGS.maxBounceAngle;
    const speed = Math.min(Math.hypot(ball.dx, ball.dy) + SETTINGS.ballSpeedIncrease, SETTINGS.maxBallSpeed);
    // cos²(angle) + sin²(angle) = 1, so the angle cannot add any extra speed.
    ball.dx = (direction < 0 ? -1 : 1) * speed * Math.cos(angle);
    ball.dy = speed * Math.sin(angle);
    // Put the ball outside the paddle so one hit cannot bounce repeatedly.
    ball.x = direction > 0 ? paddle.x + paddle.width : paddle.x - ball.width;
    return impact;
  }

  // Step 9: A centered new serve reverses direction and starts again at the original speed.
  function resetBall(state) {
    state.ball = createBall(state.ball.dx > 0 ? -1 : 1, state.random);
    state.serveRemaining = SETTINGS.serveDelay;
  }

  // Steps 4 and 5: Move the ball, then reflect it off the top and bottom walls.
  function moveBall(state, seconds, events) {
    const ball = state.ball;
    ball.x += ball.dx * seconds;
    ball.y += ball.dy * seconds;
    if (ball.y < 0 && ball.dy < 0) {
      ball.y = -ball.y;
      ball.dy = -ball.dy;
      events.push({type: 'wall'});
    } else if (ball.y + ball.height > SETTINGS.height && ball.dy > 0) {
      ball.y = 2 * (SETTINGS.height - ball.height) - ball.y;
      ball.dy = -ball.dy;
      events.push({type: 'wall'});
    }

    // Step 8: A paddle only reflects a ball moving toward it.
    if (ball.dx < 0 && isColliding(ball, state.playerPaddle)) {
      const impact = bounceFromPaddle(ball, state.playerPaddle, 1);
      events.push({type: 'paddle', side: 'player', impact});
    } else if (ball.dx > 0 && isColliding(ball, state.aiPaddle)) {
      const impact = bounceFromPaddle(ball, state.aiPaddle, -1);
      events.push({type: 'paddle', side: 'ai', impact});
    }

    // Step 9: Missing the left or right edge gives the opponent one point.
    if (ball.x < 0 || ball.x + ball.width > SETTINGS.width) {
      const scorer = ball.x < 0 ? 'ai' : 'player';
      if (scorer === 'player') state.playerScore += 1;
      else state.aiScore += 1;
      state.lastScorer = scorer;
      events.push({type: 'score', scorer, playerScore: state.playerScore, aiScore: state.aiScore});
      if (state.playerScore >= SETTINGS.winScore || state.aiScore >= SETTINGS.winScore) {
        state.mode = 'finished';
        state.winner = scorer;
        state.serveRemaining = 0;
      } else {
        resetBall(state);
      }
    }
  }

  // Step 2: Update uses elapsed seconds so fast monitors do not speed up the game.
  function updateGame(state, input = {}, elapsed = 0) {
    const events = [];
    if (state.mode !== 'playing' || !Number.isFinite(elapsed) || elapsed <= 0) return events;
    const frameTime = Math.min(elapsed, SETTINGS.maxFrameTime);
    const steps = Math.ceil(frameTime / SETTINGS.physicsStep);
    const seconds = frameTime / steps;
    // Small physics steps keep the 15-pixel ball from skipping through a paddle.
    for (let step = 0; step < steps; step += 1) {
      movePlayerPaddle(state, input, seconds);
      moveAiPaddle(state, seconds);
      if (state.serveRemaining > 0) {
        state.serveRemaining = Math.max(0, state.serveRemaining - seconds);
      } else {
        moveBall(state, seconds, events);
        // A winning point ends this frame immediately: no extra movement or points.
        if (state.mode === 'finished') break;
      }
    }
    return events;
  }

  // Node can import the same physics for tests; the browser needs no library.
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Object.freeze({
      SETTINGS, createPlayerPaddle, createAiPaddle, createBall, createGame, startGame,
      isColliding, bounceFromPaddle, resetBall, updateGame
    });
  }
  if (typeof document === 'undefined') return;

  // Step 1 / Game setup: use the canvas and controls supplied by pong.html.
  const canvas = document.getElementById('gameCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.width = SETTINGS.width;
  canvas.height = SETTINGS.height;
  ctx.imageSmoothingEnabled = false;
  if (!canvas.hasAttribute('tabindex')) canvas.tabIndex = 0;
  const startButton = document.getElementById('startButton');
  const resetButton = document.getElementById('resetButton');
  const scorePlayer = document.getElementById('scorePlayer');
  const scoreAi = document.getElementById('scoreAi');
  const gameStatus = document.getElementById('gameStatus');
  let game = createGame();
  let previousTime = null;
  const keys = new Set();
  let pointerId = null;
  let pointerTarget = null;

  function announce(message) {
    if (gameStatus) gameStatus.textContent = message;
  }
  function refreshControls() {
    if (scorePlayer) scorePlayer.textContent = String(game.playerScore);
    if (scoreAi) scoreAi.textContent = String(game.aiScore);
    if (startButton) {
      const label = game.mode === 'finished' ? 'Play again' : game.mode === 'playing' ? 'Pause' : game.mode === 'paused' ? 'Resume' : 'Start';
      startButton.textContent = label;
      startButton.setAttribute('aria-label', label === 'Play again' ? label : `${label} Pong`);
    }
  }
  function clearInput() {
    keys.clear();
    pointerId = null;
    pointerTarget = null;
  }
  function sound(type) {
    try { window.OceanAudio?.play?.(type); } catch (_) { /* Sound is optional. */ }
  }
  function unlockSound() {
    try {
      const result = window.OceanAudio?.unlock?.();
      if (result && typeof result.catch === 'function') result.catch(() => {});
    } catch (_) { /* The game also works in browsers without Web Audio. */ }
  }
  function pause(message = 'Paused. Select Resume to continue.') {
    clearInput();
    if (game.mode !== 'playing') return;
    game.mode = 'paused';
    previousTime = null;
    refreshControls();
    announce(message);
  }
  function togglePlay() {
    if (game.mode === 'playing') {
      pause();
      return;
    }
    unlockSound(); // An explicit Start/Resume gesture is needed for browser audio.
    clearInput();
    game = startGame(game);
    previousTime = null;
    refreshControls();
    announce('Playing. First to 10 points wins. Move the left paddle with the up and down arrow keys.');
    canvas.focus({preventScroll: true});
  }
  startButton?.addEventListener('click', togglePlay);
  resetButton?.addEventListener('click', () => {
    clearInput();
    game = createGame();
    previousTime = null;
    refreshControls();
    announce('New game. Both scores are zero. Select Start when you are ready.');
    startButton?.focus({preventScroll: true});
  });

  // Step 6: Listen for BOTH keydown and keyup, so holding a key moves smoothly.
  function keyDirection(key) {
    if (key === 'ArrowUp' || key.toLowerCase() === 'w') return -1;
    if (key === 'ArrowDown' || key.toLowerCase() === 's') return 1;
    return 0;
  }
  function isTyping(target) {
    return target instanceof HTMLElement &&
      (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
  }
  document.addEventListener('keydown', event => {
    if (isTyping(event.target)) return;
    const direction = keyDirection(event.key);
    const active = game.mode === 'playing' || document.activeElement === canvas;
    if (direction && active) {
      event.preventDefault();
      keys.add(event.key.toLowerCase());
    } else if (event.key === 'Escape' && game.mode === 'playing') {
      pause();
    } else if (event.key === ' ' && document.activeElement === canvas && !event.repeat) {
      event.preventDefault();
      togglePlay();
    }
  });
  document.addEventListener('keyup', event => {
    if (!keyDirection(event.key)) return;
    keys.delete(event.key.toLowerCase());
    if (!isTyping(event.target) && (game.mode === 'playing' || document.activeElement === canvas)) event.preventDefault();
  });

  // Drag with the mouse to guide the paddle toward the cursor.
  function updatePointer(event) {
    const bounds = canvas.getBoundingClientRect();
    pointerTarget = clamp((event.clientY - bounds.top) * SETTINGS.height / bounds.height, 0, SETTINGS.height);
  }
  canvas.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0 || game.mode !== 'playing') return;
    event.preventDefault();
    pointerId = event.pointerId;
    updatePointer(event);
    canvas.setPointerCapture?.(event.pointerId);
    canvas.focus({preventScroll: true});
  });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId === pointerId) updatePointer(event);
  });
  function releaseCanvas(event) {
    if (event.pointerId === pointerId) {
      pointerId = null;
      pointerTarget = null;
    }
  }
  canvas.addEventListener('pointerup', releaseCanvas);
  canvas.addEventListener('pointercancel', releaseCanvas);
  canvas.addEventListener('lostpointercapture', releaseCanvas);
  window.addEventListener('blur', () => pause('Paused while you were away. Select Resume to continue.'));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause('Paused while the tab was hidden. Select Resume to continue.');
  });

  // Step 3: Draw the underwater court and its square, pixel-style actors.
  function drawCourt() {
    ctx.fillStyle = '#0a263b';
    ctx.fillRect(0, 0, SETTINGS.width, SETTINGS.height);
    ctx.fillStyle = '#0c2b40';
    ctx.fillRect(0, 200, SETTINGS.width, 200);
    ctx.fillStyle = '#0b293d';
    ctx.fillRect(0, 400, SETTINGS.width, 200);
    ctx.fillStyle = '#3f9eaa';
    ctx.fillRect(0, 0, SETTINGS.width, 2);
    ctx.fillRect(0, SETTINGS.height - 2, SETTINGS.width, 2);

    // Static reef details stay faint and away from the main play area.
    ctx.fillStyle = '#153e4c';
    [55, 88, 709, 744].forEach((x, index) => {
      const height = index % 2 ? 24 : 38;
      ctx.fillRect(x, 598 - height, 4, height);
      ctx.fillRect(x - 8, 580 - height / 2, 12, 4);
      ctx.fillRect(x - 8, 574 - height / 2, 4, 8);
      ctx.fillRect(x + 4, 586 - height / 2, 8, 4);
      ctx.fillRect(x + 8, 578 - height / 2, 4, 10);
    });
    ctx.fillStyle = '#1a4251';
    [[96,145],[678,171],[133,480],[642,443],[310,142],[508,515]].forEach(([x,y]) => ctx.fillRect(x,y,3,3));
  }

  // Step 9: Both scores and a dashed center line are drawn inside the canvas.
  function drawScore() {
    ctx.strokeStyle = '#285a67';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 12]);
    ctx.beginPath();
    ctx.moveTo(SETTINGS.width / 2, 0);
    ctx.lineTo(SETTINGS.width / 2, SETTINGS.height);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = 'bold 18px "Courier New", monospace';
    ctx.fillStyle = '#a4efe0';
    ctx.fillText('YOU', SETTINGS.width / 4, 34);
    ctx.fillStyle = '#ffd68b';
    ctx.fillText('REEF AI', 3 * SETTINGS.width / 4, 34);
    ctx.font = 'bold 48px "Courier New", monospace';
    ctx.fillStyle = '#e6f7f3';
    ctx.fillText(game.playerScore, SETTINGS.width / 4, 87);
    ctx.fillText(game.aiScore, 3 * SETTINGS.width / 4, 87);
  }
  function drawPaddle(paddle, color, highlight) {
    const y = Math.round(paddle.y);
    ctx.fillStyle = color;
    ctx.fillRect(paddle.x, y, paddle.width, paddle.height);
    ctx.fillStyle = highlight;
    ctx.fillRect(paddle.x + 3, y + 3, 3, paddle.height - 6);
  }
  function drawBannerPanel(x, y, width, height, accent = '#3f9eaa') {
    ctx.fillStyle = '#0a263bf2';
    ctx.fillRect(x, y, width, height);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, width, height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
  }
  function draw() {
    drawCourt();
    drawScore();
    drawPaddle(game.playerPaddle, '#7bcdb8', '#dcfff3');
    drawPaddle(game.aiPaddle, '#e4b36d', '#ffe7ac');
    const x = Math.round(game.ball.x), y = Math.round(game.ball.y);
    ctx.fillStyle = '#78b9b4';
    ctx.fillRect(x, y, game.ball.width, game.ball.height);
    ctx.fillStyle = '#e6fff1';
    ctx.fillRect(x + 2, y + 2, game.ball.width - 4, game.ball.height - 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 3, y + 3, 4, 4);
    if (game.mode === 'ready') {
      drawBannerPanel(58, 124, 684, 355);
      ctx.font = 'bold 34px "Courier New", monospace';
      ctx.fillStyle = '#ffd68b';
      ctx.fillText('READY TO DIVE?', 400, 175);
      ctx.font = '22px "Courier New", monospace';
      ctx.fillStyle = '#e6f7f3';
      ctx.fillText('First to 10 points wins.', 400, 214);
      ctx.fillStyle = '#285a67';
      ctx.fillRect(100, 235, 600, 2);
      ctx.fillStyle = '#e6f7f3';
      ctx.fillText('↑ / ↓ or W / S: move your paddle', 400, 274);
      ctx.fillText('Mouse: drag on the court', 400, 311);
      ctx.fillText('Pause: Esc or the Pause button', 400, 348);
      ctx.font = 'bold 24px "Courier New", monospace';
      ctx.fillStyle = '#ffd68b';
      ctx.fillText('Select Start to serve.', 400, 418);
      ctx.font = '16px "Courier New", monospace';
      ctx.fillStyle = '#a4efe0';
      ctx.fillText('YOU control the left paddle.', 400, 451);
    } else if (game.mode === 'finished') {
      drawBannerPanel(100, 175, 600, 270, game.winner === 'player' ? '#ffd68b' : '#3f9eaa');
      ctx.font = 'bold 46px "Courier New", monospace';
      ctx.fillStyle = '#ffd68b';
      ctx.fillText(game.winner === 'player' ? 'You Win' : 'You Lose', 400, 242);
      ctx.font = 'bold 27px "Courier New", monospace';
      ctx.fillStyle = '#e6f7f3';
      ctx.fillText(`YOU ${game.playerScore}   :   REEF AI ${game.aiScore}`, 400, 303);
      ctx.font = '20px "Courier New", monospace';
      ctx.fillStyle = '#a4efe0';
      ctx.fillText('Select Play again for a new match.', 400, 366);
      ctx.font = '16px "Courier New", monospace';
      ctx.fillText('Or press Space while the court is focused.', 400, 405);
    } else if (game.mode === 'paused') {
      drawBannerPanel(170, 205, 460, 185);
      ctx.font = 'bold 31px "Courier New", monospace';
      ctx.fillStyle = '#ffd68b';
      ctx.fillText('DIVE PAUSED', 400, 264);
      ctx.font = '19px "Courier New", monospace';
      ctx.fillStyle = '#e6f7f3';
      ctx.fillText('Select Resume to keep playing.', 400, 306);
      ctx.fillStyle = '#a4efe0';
      ctx.font = '16px "Courier New", monospace';
      ctx.fillText('YOU control the left paddle.', 400, 347);
    } else if (game.serveRemaining > 0) {
      ctx.fillStyle = '#0a263b';
      ctx.fillRect(290, 227, 220, 36);
      ctx.font = 'bold 18px "Courier New", monospace';
      ctx.fillStyle = '#ffd68b';
      const label = game.lastScorer === 'player' ? 'YOUR POINT!' : game.lastScorer === 'ai' ? 'AI POINT' : 'DIVE IN!';
      ctx.fillText(label, 400, 251);
    }
  }

  // Step 2: One main game loop updates, draws, and requests the next frame.
  function gameLoop(timestamp) {
    const elapsed = previousTime === null ? 0 : (timestamp - previousTime) / 1000;
    previousTime = timestamp;
    const up = keys.has('arrowup') || keys.has('w');
    const down = keys.has('arrowdown') || keys.has('s');
    const input = {axis: Number(down) - Number(up), targetY: pointerTarget};
    const events = updateGame(game, input, elapsed);
    events.forEach(event => {
      sound(event.type);
      if (event.type === 'score') {
        if (game.mode === 'finished') clearInput();
        refreshControls();
        if (game.mode === 'finished') {
          const outcome = game.winner === 'player' ? 'You Win' : 'You Lose';
          announce(`${outcome}. Final score: you ${game.playerScore}, AI ${game.aiScore}. Select Play again for a new match.`);
        } else {
          const who = event.scorer === 'player' ? 'You scored.' : 'The AI scored.';
          announce(`${who} Score: you ${event.playerScore}, AI ${event.aiScore}.`);
        }
      }
    });
    draw();
    requestAnimationFrame(gameLoop);
  }
  refreshControls();
  announce('Ready. First to 10 points wins. Select Start, then use the up and down arrow keys to move.');
  requestAnimationFrame(gameLoop);
})();
