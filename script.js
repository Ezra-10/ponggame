// Konfigurasi Firebase sesuai database yang kamu miliki
const firebaseConfig = {
  apiKey: "AIzaSyB6vr8tPA-N8uVKSi7qTJfsMWTwtjfZp6I",
  authDomain: "dost-9aed5.firebaseapp.com",
  databaseURL: "https://dost-9aed5-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "dost-9aed5"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.database();

const canvas = document.getElementById("pongCanvas");
const ctx = canvas.getContext("2d");

// Identitas unik user untuk menentukan Player 1 atau 2
let userId = localStorage.getItem("pongUserId");
if(!userId){
  userId = "user-" + Math.random().toString(36).substr(2,9);
  localStorage.setItem("pongUserId", userId);
}

let playerRole = null;
let gameState = { p1Y: 160, p2Y: 160, ballX: 400, ballY: 200 };
let ballSpeedX = 5;
let ballSpeedY = 5;

// Fungsi Menentukan Player (Mirip assignPlayer di repo)
function assignPlayer() {
  db.ref("pong/players").transaction(data => {
    if(!data) data = {};
    if(data.p1 === userId) { playerRole = 1; return data; }
    if(data.p2 === userId) { playerRole = 2; return data; }

    if(!data.p1) { data.p1 = userId; playerRole = 1; }
    else if(!data.p2) { data.p2 = userId; playerRole = 2; }
    else { playerRole = 0; } // Penonton
    return data;
  }, () => {
    document.getElementById("roleText").innerText = 
      playerRole ? "Kamu sebagai Player " + playerRole : "Kamu sebagai Penonton";
  });
}

// Kontrol Input (W/S atau Panah)
window.addEventListener("keydown", e => {
  if(!playerRole) return;
  let currentY = playerRole === 1 ? gameState.p1Y : gameState.p2Y;
  if(e.key === "w" || e.key === "ArrowUp") currentY -= 25;
  if(e.key === "s" || e.key === "ArrowDown") currentY += 25;

  currentY = Math.max(0, Math.min(canvas.height - 80, currentY));
  db.ref(`pong/game/p${playerRole}Y`).set(currentY);
});

// Listener Realtime (Mirip db.ref("game").on("value") di repo)
db.ref("pong/game").on("value", snapshot => {
  const data = snapshot.val();
  if(!data) return;
  gameState = data;
  
  document.getElementById("p1Score").innerText = data.p1Score;
  document.getElementById("p2Score").innerText = data.p2Score;
  document.getElementById("status").innerText = "Game Sedang Berjalan";
  render();
});

// Logika Bola Otomatis (Hanya dijalankan oleh Player 1 sebagai Host)
function moveBall() {
  if(playerRole !== 1) return;

  let nextX = gameState.ballX + ballSpeedX;
  let nextY = gameState.ballY + ballSpeedY;

  // Pantulan tembok atas/bawah
  if(nextY <= 0 || nextY >= canvas.height) ballSpeedY *= -1;

  // Deteksi Tabrakan Paddle 1
  if(nextX <= 25 && nextY > gameState.p1Y && nextY < gameState.p1Y + 80) ballSpeedX *= -1.1;
  // Deteksi Tabrakan Paddle 2
  if(nextX >= canvas.width - 25 && nextY > gameState.p2Y && nextY < gameState.p2Y + 80) ballSpeedX *= -1.1;

  // Skor
  if(nextX <= 0) { resetBall('p2Score'); return; }
  if(nextX >= canvas.width) { resetBall('p1Score'); return; }

  db.ref("pong/game").update({ ballX: nextX, ballY: nextY });
}

function resetBall(winner) {
  db.ref("pong/game").transaction(data => {
    if(data) {
      data[winner]++;
      data.ballX = 400;
      data.ballY = 200;
    }
    return data;
  });
  ballSpeedX = 5 * (winner === 'p1Score' ? 1 : -1);
}

// Game Loop 60 FPS
setInterval(() => {
  if(playerRole === 1) moveBall();
}, 1000/60);

function render() {
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Paddle P1 (Biru) & P2 (Merah)
  ctx.fillStyle = "#1e90ff";
  ctx.fillRect(15, gameState.p1Y, 10, 80);
  ctx.fillStyle = "#ff4d4d";
  ctx.fillRect(canvas.width - 25, gameState.p2Y, 10, 80);

  // Bola
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(gameState.ballX, gameState.ballY, 8, 0, Math.PI*2);
  ctx.fill();
}

function resetGame() {
  db.ref("pong").remove();
  db.ref("pong/game").set({
    p1Y: 160, p2Y: 160, ballX: 400, ballY: 200, p1Score: 0, p2Score: 0
  });
  location.reload();
}

assignPlayer();