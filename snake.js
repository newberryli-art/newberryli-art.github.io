/* REEF EEL â€” Lily's JavaScript Snake project.
   The numbered comments follow the eight classroom steps. */

// Step 1: Set up the 400 Ã— 400 canvas where the game is drawn.
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
canvas.width = 400;
canvas.height = 400;
ctx.imageSmoothingEnabled = false;

// Step 2: Variables describe the grid, timing, controls, and current game state.
const gridSize = 20;
const startingSpeed = 200;
const minGameSpeed = 100;
const speedStep = 10;
let gameSpeed = startingSpeed; // Delay in milliseconds: a smaller number is faster.
const scoreDisplay = document.getElementById('score');
const pearlCount = document.getElementById('pearl-count');
const gameStatus = document.getElementById('gameStatus');
const startButton = document.getElementById('startButton');
const resetButton = document.getElementById('resetButton');
const startMessage = document.getElementById('start-message');
const pauseMessage = document.getElementById('pause-message');
const gameOverMessage = document.getElementById('game-over-message');
const resultTitle = document.getElementById('result-title');
const resultMessage = document.getElementById('result-message');
const finalScore = document.getElementById('final-score');
const playAgainButton = document.getElementById('play-again-btn');

let snake = [];
let food = null;
let dx = gridSize;
let dy = 0;
let score = 0;
let changingDirection = false;
let gameLoop = null;
let gameState = 'ready';

// Step 3: Initialize the actors: the three-part snake, its pearl (food), and the score.
function initializeGame(startImmediately = false) {
  stopGameLoop();
  snake = [
    {x: 160, y: 200},
    {x: 140, y: 200},
    {x: 120, y: 200}
  ];
  dx = gridSize;
  dy = 0;
  score = 0;
  gameSpeed = startingSpeed;
  changingDirection = false;
  gameState = 'ready';
  createFood();
  updateMessages();
  draw();
  gameStatus.textContent = 'Ready. Select Start, then use the arrow keys or W A S D.';
  if (startImmediately) startGame();
}

// Step 2: Keep one interval running by clearing the old interval before starting another.
function stopGameLoop() {
  if (gameLoop !== null) {
    clearInterval(gameLoop);
    gameLoop = null;
  }
}

// setInterval keeps its original delay, so replace it when the speed changes.
function restartGameLoop() {
  stopGameLoop();
  gameLoop = setInterval(main, gameSpeed);
}

function startGame() {
  if (gameState !== 'ready' && gameState !== 'paused') return;
  gameState = 'playing';
  updateMessages();
  gameStatus.textContent = 'Playing. Guide your eel to the pearls and avoid the walls and its own body.';
  restartGameLoop();
  canvas.focus({preventScroll: true});
}

function pauseGame(message = 'Paused. Press Esc or P, or select Resume, to continue.') {
  if (gameState !== 'playing') return;
  stopGameLoop();
  gameState = 'paused';
  updateMessages();
  gameStatus.textContent = message;
}

function updateMessages() {
  const ended = gameState === 'gameover' || gameState === 'won';
  startMessage.hidden = gameState !== 'ready';
  pauseMessage.hidden = gameState !== 'paused';
  gameOverMessage.hidden = !ended;
  startButton.hidden = ended;
  startButton.textContent = gameState === 'playing' ? 'Pause' : gameState === 'paused' ? 'Resume' : 'Start';
}

// Step 2: The interval calls main(), which updates the game and then draws it.
function main() {
  if (gameState !== 'playing') return;
  update();
  draw();
}

// Step 6: Move the snake and grow it when its new head reaches the food.
function update() {
  if (gameState !== 'playing') return;
  const newHead = {x: snake[0].x + dx, y: snake[0].y + dy};
  const ateFood = food !== null && newHead.x === food.x && newHead.y === food.y;

  // Check the next square before moving, so a crash never draws outside the court.
  if (didGameEnd(newHead, ateFood)) {
    finishGame(false);
    return;
  }

  // Add a new head with unshift(). Remove the tail with pop() unless a pearl was eaten.
  snake.unshift(newHead);
  if (ateFood) {
    // Step 6: Eating adds 10 points and keeps the tail, growing the snake by one segment.
    score += 10;
    const previousSpeed = gameSpeed;
    gameSpeed = Math.max(minGameSpeed, gameSpeed - speedStep);
    createFood();
    if (food === null) {
      changingDirection = false;
      finishGame(true);
      return;
    }
    if (gameSpeed !== previousSpeed) restartGameLoop();
    gameStatus.textContent = `Pearl collected! Score: ${score}.`;
  } else {
    snake.pop();
  }
  changingDirection = false; // The next tick can accept one new turn.
}

// Step 7: Keyboard directions. changingDirection allows only one valid turn per move.
function isEditableTarget(target) {
  return Boolean(target && (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName || '')));
}

function changeDirection(event) {
  if (event.ctrlKey || event.metaKey || event.altKey || isEditableTarget(event.target)) return;
  const directions = {
    arrowup: {x: 0, y: -gridSize}, w: {x: 0, y: -gridSize},
    arrowdown: {x: 0, y: gridSize}, s: {x: 0, y: gridSize},
    arrowleft: {x: -gridSize, y: 0}, a: {x: -gridSize, y: 0},
    arrowright: {x: gridSize, y: 0}, d: {x: gridSize, y: 0}
  };
  const next = directions[event.key.toLowerCase()];
  if (!next) return;
  if (gameState === 'playing' || document.activeElement === canvas) event.preventDefault();
  if (gameState !== 'playing' || changingDirection || event.repeat) return;
  if (next.x === dx && next.y === dy) return; // Keeping the same direction is not a turn.
  if (next.x === -dx && next.y === -dy) return; // Never reverse into the next segment.
  dx = next.x;
  dy = next.y;
  changingDirection = true;
}

// Step 5: Place food by choosing uniformly from empty squares, with no retry loop.
function randomPosition() {
  const emptySquares = [];
  for (let y = 0; y < canvas.height; y += gridSize) {
    for (let x = 0; x < canvas.width; x += gridSize) {
      const occupied = snake.some(part => part.x === x && part.y === y);
      if (!occupied) emptySquares.push({x, y});
    }
  }
  if (emptySquares.length === 0) return null;
  return emptySquares[Math.floor(Math.random() * emptySquares.length)];
}

function createFood() {
  food = randomPosition();
  return food;
}

// Step 8: Touching a wall or an occupied body square ends the game.
function didGameEnd(nextHead, eating = false) {
  const head = nextHead || {x: snake[0].x + dx, y: snake[0].y + dy};
  if (head.x < 0 || head.x >= canvas.width || head.y < 0 || head.y >= canvas.height) return true;
  // On a normal move the tail leaves its square, so that square is safe to enter.
  const bodyToCheck = eating ? snake : snake.slice(0, -1);
  return bodyToCheck.some(part => part.x === head.x && part.y === head.y);
}

function finishGame(won) {
  stopGameLoop();
  gameState = won ? 'won' : 'gameover';
  changingDirection = false;
  resultTitle.textContent = won ? 'You Win!' : 'Game Over!';
  resultMessage.textContent = won ? 'You filled the entire reef. Every pearl is yours!' :
    'Your eel reached a wall or its own body. Ready for another dive?';
  finalScore.textContent = `Final score: ${score}`;
  drawScore();
  updateMessages();
  gameStatus.textContent = `${won ? 'You win!' : 'Game over.'} Final score: ${score}. Select Play again for a new game.`;
  playAgainButton.focus({preventScroll: true});
}

// Step 4: Drawing functions display the eel, pearl, court, and score.
function drawSnakePart(part, index) {
  const ahead = index === 0 ? {x: part.x + dx, y: part.y + dy} : snake[index - 1];
  const directionX = ahead.x - part.x;
  const directionY = ahead.y - part.y;

  // Draw simple blocks facing the next segment. Every block stays in this 20px cell.
  function block(x, y, width, height, color) {
    let left = x, top = y, w = width, h = height;
    if (directionX < 0) {
      left = gridSize - x - width;
    } else if (directionY > 0) {
      left = gridSize - y - height;
      top = x;
      w = height;
      h = width;
    } else if (directionY < 0) {
      left = y;
      top = gridSize - x - width;
      w = height;
      h = width;
    }
    ctx.fillStyle = color;
    ctx.fillRect(part.x + left, part.y + top, w, h);
  }

  // A blunt moray-like snout, a visible eye and a mouth turn with the eel's head.
  if (index === 0) {
    block(0, 0, 8, 20, '#4ba78c');
    block(8, 1, 6, 18, '#4ba78c');
    block(14, 3, 4, 14, '#4ba78c');
    block(18, 5, 2, 10, '#4ba78c');
    block(0, 17, 13, 3, '#2c7869');
    block(0, 0, 8, 2, '#d4d29a');
    block(2, 3, 8, 3, '#a2e0bf');
    block(12, 4, 4, 4, '#fff1ce');
    block(14, 5, 2, 2, '#071e2f');
    block(13, 11, 7, 2, '#123e43');
    block(14, 13, 5, 2, '#a2e0bf');
  } else if (index === snake.length - 1) {
    // Five stepped blocks taper the tail, without changing its grid-square collision.
    for (let step = 0; step < 5; step += 1) {
      const height = 4 + step * 4;
      const top = (gridSize - height) / 2;
      block(step * 4, top, 4, height, '#419a82');
      block(step * 4, top, 4, 1, '#b7cf96');
    }
  } else {
    block(0, 0, 20, 20, '#419a82');
    block(0, 17, 20, 3, '#2c7869');
    block(0, 0, 20, 2, '#b7cf96');
    block(1, 2, 18, 2, '#80c5a4');
    block(5, 8, 2, 2, '#70b998');
    block(12, 12, 2, 2, '#70b998');
  }
}

function drawSnake() {
  snake.forEach(drawSnakePart);
}

function drawFood() {
  if (food === null) return;
  ctx.fillStyle = '#e4b467';
  ctx.fillRect(food.x + 6, food.y + 2, 8, 16);
  ctx.fillRect(food.x + 3, food.y + 5, 14, 10);
  ctx.fillStyle = '#fff1cd';
  ctx.fillRect(food.x + 6, food.y + 4, 8, 12);
  ctx.fillRect(food.x + 5, food.y + 6, 10, 8);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(food.x + 7, food.y + 5, 4, 4);
  ctx.fillStyle = '#f1ce83';
  ctx.fillRect(food.x + 11, food.y + 11, 3, 4);
}

function drawScore() {
  scoreDisplay.textContent = `Score: ${score}`;
  pearlCount.textContent = String(score / 10);
}

function draw() {
  ctx.fillStyle = '#071e2f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#102d3e';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let position = gridSize; position < canvas.width; position += gridSize) {
    ctx.moveTo(position + 0.5, 0);
    ctx.lineTo(position + 0.5, canvas.height);
    ctx.moveTo(0, position + 0.5);
    ctx.lineTo(canvas.width, position + 0.5);
  }
  ctx.stroke();
  drawFood();
  drawSnake();
  drawScore();
}

startButton.addEventListener('click', () => {
  if (gameState === 'playing') pauseGame();
  else startGame();
});
resetButton.addEventListener('click', () => {
  initializeGame();
  startButton.focus({preventScroll: true});
});
playAgainButton.addEventListener('click', () => initializeGame(true));

document.addEventListener('keydown', event => {
  if (event.ctrlKey || event.metaKey || event.altKey || isEditableTarget(event.target)) return;
  const key = event.key.toLowerCase();
  if ((key === 'escape' || key === 'p') && (gameState === 'playing' || gameState === 'paused')) {
    event.preventDefault();
    if (event.repeat) return;
    if (gameState === 'playing') pauseGame();
    else startGame();
    return;
  }
  if (event.key === ' ' && document.activeElement === canvas &&
      (gameState === 'ready' || gameState === 'playing' || gameState === 'paused')) {
    event.preventDefault();
    if (event.repeat) return;
    if (gameState === 'playing') pauseGame();
    else startGame();
    return;
  }
  changeDirection(event);
});

window.addEventListener('blur', () => pauseGame('Paused while you were away. Select Resume when you are ready.'));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseGame('Paused while the tab was hidden. Select Resume when you are ready.');
});

initializeGame();
