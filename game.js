const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const scoreCountEl = document.getElementById("score-count");
const packetsCountEl = document.getElementById("packets-count");
const movesCountEl = document.getElementById("moves-count");
const statusTextEl = document.getElementById("status-text");
const overlayEl = document.getElementById("overlay");
const overlayTitleEl = document.getElementById("overlay-title");
const overlayMessageEl = document.getElementById("overlay-message");
const startScreenEl = document.getElementById("start-screen");
const gameScreenEl = document.getElementById("game-screen");
const homeStartBtn = document.getElementById("home-start-btn");
const startBtn = document.getElementById("start-btn");
const resetBtn = document.getElementById("reset-btn");

const TILE_SIZE = 40;

// 1 = Wall, 0 = Path, 2 = Data Packet, 3 = Exit Port, 4 = Player Start, 5 = Firewall Hazard
const BASE_MAZE = [
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1, 4, 0, 2, 1, 0, 0, 0, 2, 0, 1, 2, 0, 0, 1],
  [1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1],
  [1, 2, 0, 0, 0, 0, 0, 2, 1, 0, 0, 0, 1, 2, 1],
  [1, 0, 5, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1],
  [1, 0, 0, 2, 0, 0, 1, 0, 0, 2, 1, 0, 0, 0, 1],
  [1, 1, 1, 1, 1, 0, 1, 1, 5, 0, 1, 1, 1, 0, 1],
  [1, 2, 0, 0, 1, 0, 0, 2, 0, 0, 0, 2, 1, 0, 1],
  [1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1],
  [1, 0, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 3, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
];

let maze = [];
let player = { x: 1, y: 1, dir: 0 }; // dir in radians (0 = right)
let bumpTimer = 0;
let bursts = [];
let collected = 0;
let score = 0;
let totalPackets = 0;
let moves = 0;
let gameState = "ready"; // "ready" | "playing" | "won" | "gameover"

function initGame() {
  maze = BASE_MAZE.map((row) => [...row]);
  collected = 0;
  score = 0;
  totalPackets = 0;
  moves = 0;

  for (let y = 0; y < maze.length; y++) {
    for (let x = 0; x < maze[y].length; x++) {
      if (maze[y][x] === 4) {
        player = { x, y, dir: 0 };
        maze[y][x] = 0;
      } else if (maze[y][x] === 2) {
        totalPackets++;
      }
    }
  }

  updateHud();
  render();
}

function updateHud() {
  scoreCountEl.textContent = score;
  packetsCountEl.textContent = `${collected} / ${totalPackets}`;
  movesCountEl.textContent = moves;

  statusTextEl.className = "hud-value";
  if (gameState === "ready") {
    statusTextEl.textContent = "READY";
    statusTextEl.classList.add("status-ready");
  } else if (gameState === "playing") {
    statusTextEl.textContent = "ACTIVE";
    statusTextEl.classList.add("status-active");
  } else if (gameState === "won") {
    statusTextEl.textContent = "DELIVERED";
    statusTextEl.classList.add("status-won");
  } else {
    statusTextEl.textContent = "GAME OVER";
    statusTextEl.classList.add("status-gameover");
  }
}

function startGame() {
  startScreenEl.classList.add("hidden");
  gameScreenEl.classList.remove("hidden");
  initGame();
  gameState = "playing";
  overlayEl.classList.add("hidden");
  updateHud();
}

function resetGame() {
  gameState = "ready";
  overlayTitleEl.textContent = "PACKET MAZE";
  overlayMessageEl.textContent =
    "Route your data packet through the maze, collect all nodes, and reach the exit port.";
  startBtn.textContent = "START GAME";
  overlayEl.classList.remove("hidden");
  initGame();
}

function movePlayer(dx, dy) {
  if (gameState !== "playing") return;

  const nextX = player.x + dx;
  const nextY = player.y + dy;

  if (
    nextY < 0 ||
    nextY >= maze.length ||
    nextX < 0 ||
    nextX >= maze[0].length ||
    maze[nextY][nextX] === 1
  ) {
    player.dir = Math.atan2(dy, dx);
    bumpTimer = 10;
    return;
  }

  player.x = nextX;
  player.y = nextY;
  player.dir = Math.atan2(dy, dx);
  moves++;

  const cell = maze[nextY][nextX];
  if (cell === 5) {
    gameState = "gameover";
    overlayTitleEl.textContent = "GAME OVER!";
    overlayMessageEl.textContent = `Firewall hazard hit! Final Score: ${score} in ${moves} moves.`;
    startBtn.textContent = "TRY AGAIN";
    overlayEl.classList.remove("hidden");
  } else if (cell === 2) {
    maze[nextY][nextX] = 0;
    collected++;
    score++;
    bursts.push({
      x: nextX * TILE_SIZE + TILE_SIZE / 2,
      y: nextY * TILE_SIZE + TILE_SIZE / 2,
      life: 1,
    });
  } else if (cell === 3 && collected === totalPackets) {
    gameState = "won";
    overlayTitleEl.textContent = "YOU WIN!";
    overlayMessageEl.textContent = `Score: ${score} — All ${totalPackets} data packets collected and delivered in ${moves} moves.`;
    startBtn.textContent = "PLAY AGAIN";
    overlayEl.classList.remove("hidden");
  }

  updateHud();
  render();
}

function render(time = 0) {
  const pulse = 0.5 + 0.5 * Math.sin(time * 0.006);

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Draw subtle background grid
  ctx.strokeStyle = "rgba(0, 240, 255, 0.06)";
  ctx.lineWidth = 1;
  for (let y = 0; y <= maze.length; y++) {
    ctx.beginPath();
    ctx.moveTo(0, y * TILE_SIZE);
    ctx.lineTo(canvas.width, y * TILE_SIZE);
    ctx.stroke();
  }
  for (let x = 0; x <= maze[0].length; x++) {
    ctx.beginPath();
    ctx.moveTo(x * TILE_SIZE, 0);
    ctx.lineTo(x * TILE_SIZE, canvas.height);
    ctx.stroke();
  }

  // Draw maze tiles
  for (let y = 0; y < maze.length; y++) {
    for (let x = 0; x < maze[y].length; x++) {
      const tile = maze[y][x];
      const px = x * TILE_SIZE;
      const py = y * TILE_SIZE;

      if (tile === 1) {
        // Raised cyber wall block
        ctx.fillStyle = "#10213f";
        ctx.fillRect(px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2);
        ctx.strokeStyle = "#295296";
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        ctx.fillStyle = "rgba(0, 240, 255, 0.08)";
        ctx.fillRect(px + 6, py + 6, TILE_SIZE - 12, TILE_SIZE - 12);
      } else {
        // Recessed walkable path tile
        ctx.fillStyle = "#040914";
        ctx.fillRect(px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2);
        ctx.fillStyle = "rgba(0, 240, 255, 0.14)";
        ctx.fillRect(px + TILE_SIZE / 2 - 1, py + TILE_SIZE / 2 - 1, 2, 2);
      }

      if (tile === 2) {
        const cx = px + TILE_SIZE / 2;
        const cy = py + TILE_SIZE / 2;
        const s = 6 + pulse * 1.8;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.shadowColor = "#00ff9d";
        ctx.shadowBlur = 12;
        ctx.fillStyle = "#00ff9d";
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s, 0);
        ctx.lineTo(0, s);
        ctx.lineTo(-s, 0);
        ctx.closePath();
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.fillStyle = "#e2fff4";
        ctx.fillRect(-1.5, -1.5, 3, 3);
        ctx.restore();
      } else if (tile === 3) {
        const unlocked = collected === totalPackets;
        const color = unlocked ? "#ff2e97" : "#4b5b7a";

        ctx.save();
        if (unlocked) {
          ctx.shadowColor = "#ff2e97";
          ctx.shadowBlur = 16;
        }
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(px + 7, py + 7, TILE_SIZE - 14, TILE_SIZE - 14);
        ctx.fillStyle = unlocked ? "rgba(255, 46, 151, 0.25)" : "rgba(75, 91, 122, 0.15)";
        ctx.fillRect(px + 7, py + 7, TILE_SIZE - 14, TILE_SIZE - 14);
        ctx.restore();
      } else if (tile === 5) {
        const cx = px + TILE_SIZE / 2;
        const cy = py + TILE_SIZE / 2;
        const r = 8 + pulse * 1.6;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.shadowColor = "#ff4d4d";
        ctx.shadowBlur = 14;
        ctx.strokeStyle = "#ff4d4d";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-r, -r);
        ctx.lineTo(r, r);
        ctx.moveTo(r, -r);
        ctx.lineTo(-r, r);
        ctx.stroke();

        ctx.fillStyle = "rgba(255, 77, 77, 0.25)";
        ctx.beginPath();
        ctx.arc(0, 0, r + 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // Draw packet collection burst effects
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i];
    const radius = 8 + (1 - b.life) * 20;
    ctx.save();
    ctx.strokeStyle = `rgba(0, 255, 157, ${b.life})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(b.x, b.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    b.life -= 0.06;
    if (b.life <= 0) bursts.splice(i, 1);
  }

  // Draw player icon (glowing directional data packet)
  const pcx = player.x * TILE_SIZE + TILE_SIZE / 2;
  const pcy = player.y * TILE_SIZE + TILE_SIZE / 2;

  ctx.save();
  ctx.translate(pcx, pcy);

  // Subtle outer pulse ring (flashes magenta when blocked by a wall)
  if (bumpTimer > 0) bumpTimer--;
  const isBumped = bumpTimer > 0;
  ctx.strokeStyle = isBumped
    ? "rgba(255, 46, 151, 0.9)"
    : `rgba(0, 240, 255, ${0.25 + pulse * 0.35})`;
  ctx.lineWidth = isBumped ? 2.5 : 2;
  ctx.beginPath();
  ctx.arc(0, 0, 14 + pulse * 2, 0, Math.PI * 2);
  ctx.stroke();

  // Rotate body to face movement direction
  ctx.rotate(player.dir);

  ctx.shadowColor = "#00f0ff";
  ctx.shadowBlur = 16;
  ctx.fillStyle = "#00f0ff";
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-9, -9);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-9, 9);
  ctx.closePath();
  ctx.fill();

  // Inner bright core
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#e2f1ff";
  ctx.beginPath();
  ctx.arc(-1, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function animate(time) {
  render(time);
  requestAnimationFrame(animate);
}

window.addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
    e.preventDefault();
  }

  if (key === "arrowup" || key === "w") movePlayer(0, -1);
  else if (key === "arrowdown" || key === "s") movePlayer(0, 1);
  else if (key === "arrowleft" || key === "a") movePlayer(-1, 0);
  else if (key === "arrowright" || key === "d") movePlayer(1, 0);
});

homeStartBtn.addEventListener("click", startGame);
startBtn.addEventListener("click", startGame);
resetBtn.addEventListener("click", resetGame);

initGame();
requestAnimationFrame(animate);
