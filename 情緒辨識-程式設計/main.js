const gestureLabels = {
  Rock: '石頭',
  Paper: '布',
  Scissors: '剪刀',
  Unknown: '未辨識',
};

const el = {
  startButton: document.getElementById('startButton'),
  playButton: document.getElementById('playButton'),
  resetButton: document.getElementById('resetButton'),
  webcam: document.getElementById('webcam'),
  overlay: document.getElementById('overlay'),
  cameraHint: document.getElementById('cameraHint'),
  currentGesture: document.getElementById('currentGesture'),
  stableGesture: document.getElementById('stableGesture'),
  resultText: document.getElementById('resultText'),
  playerScore: document.getElementById('playerScore'),
  drawScore: document.getElementById('drawScore'),
  computerScore: document.getElementById('computerScore'),
};

const state = {
  camera: null,
  hands: null,
  history: [],
  currentGesture: 'Unknown',
  stableGesture: 'Unknown',
  resultVisibleUntil: 0,
  lastPlayAt: 0,
  score: { player: 0, draw: 0, computer: 0 },
};

function setText(node, value) {
  node.textContent = value;
}

function detectGesture(landmarks, handedness) {
  const fingerChecks = [
    [8, 6],
    [12, 10],
    [16, 14],
    [20, 18],
  ];

  const fingersUp = fingerChecks.map(([tip, pip]) => Number(landmarks[tip].y < landmarks[pip].y));

  const thumbTip = landmarks[4];
  const thumbIp = landmarks[3];
  const isRightHand = handedness === 'Right';
  const thumbUp = isRightHand
    ? Number(thumbTip.x < thumbIp.x)
    : Number(thumbTip.x > thumbIp.x);

  const totalUp = fingersUp.reduce((sum, value) => sum + value, thumbUp);

  if (fingersUp.every((value) => value === 0) && thumbUp === 0) return 'Rock';
  if (fingersUp[0] === 1 && fingersUp[1] === 1 && fingersUp[2] === 0 && fingersUp[3] === 0) return 'Scissors';
  if (totalUp >= 4) return 'Paper';
  return 'Unknown';
}

function getStableGesture(history) {
  const valid = history.filter((item) => item !== 'Unknown');
  if (valid.length < 5) return 'Unknown';

  const counts = valid.reduce((map, item) => {
    map[item] = (map[item] || 0) + 1;
    return map;
  }, {});

  const [gesture, count] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return count >= 4 && count / valid.length >= 0.6 ? gesture : 'Unknown';
}

function checkWinner(player, computer) {
  if (player === computer) return '平手';
  if (
    (player === 'Rock' && computer === 'Scissors') ||
    (player === 'Scissors' && computer === 'Paper') ||
    (player === 'Paper' && computer === 'Rock')
  ) {
    return '你贏了';
  }
  return '電腦贏了';
}

function drawLandmarks(results) {
  const canvas = el.overlay;
  const ctx = canvas.getContext('2d');
  const width = el.webcam.videoWidth || canvas.width;
  const height = el.webcam.videoHeight || canvas.height;

  canvas.width = width;
  canvas.height = height;
  ctx.clearRect(0, 0, width, height);

  if (!results.multiHandLandmarks || !results.multiHandedness) return;

  for (let i = 0; i < results.multiHandLandmarks.length; i += 1) {
    window.drawConnectors(ctx, results.multiHandLandmarks[i], window.HAND_CONNECTIONS, { color: '#7ff1d7', lineWidth: 4 });
    window.drawLandmarks(ctx, results.multiHandLandmarks[i], { color: '#ffcf63', lineWidth: 2, radius: 4 });
  }
}

function updateStatus() {
  setText(el.currentGesture, gestureLabels[state.currentGesture] || '未辨識');
  setText(el.stableGesture, gestureLabels[state.stableGesture] || '未辨識');
  if (Date.now() > state.resultVisibleUntil) {
    setText(el.resultText, '等待開始');
  }
}

function updateScoreboard() {
  setText(el.playerScore, String(state.score.player));
  setText(el.drawScore, String(state.score.draw));
  setText(el.computerScore, String(state.score.computer));
}

function playRound() {
  const now = Date.now();
  if (now - state.lastPlayAt < 800) return;
  state.lastPlayAt = now;

  if (!['Rock', 'Paper', 'Scissors'].includes(state.stableGesture)) {
    setText(el.resultText, '請先做出石頭、布或剪刀');
    state.resultVisibleUntil = now + 1800;
    return;
  }

  const computer = ['Rock', 'Paper', 'Scissors'][Math.floor(Math.random() * 3)];
  const result = checkWinner(state.stableGesture, computer);

  if (result === '你贏了') state.score.player += 1;
  else if (result === '平手') state.score.draw += 1;
  else state.score.computer += 1;

  setText(el.resultText, `你：${gestureLabels[state.stableGesture]} / 電腦：${gestureLabels[computer]} / ${result}`);
  state.resultVisibleUntil = now + 2500;
  updateScoreboard();
}

function resetGame() {
  state.score = { player: 0, draw: 0, computer: 0 };
  state.history = [];
  state.currentGesture = 'Unknown';
  state.stableGesture = 'Unknown';
  state.resultVisibleUntil = 0;
  updateScoreboard();
  updateStatus();
}

async function startCamera() {
  if (state.camera) return;

  if (!window.Camera || !window.Hands) {
    setText(el.cameraHint, 'MediaPipe 載入失敗，請檢查網路連線');
    return;
  }

  el.cameraHint.textContent = '啟動中...';
  el.playButton.disabled = false;

  state.hands = new window.Hands({
    locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
  });

  state.hands.setOptions({
    maxNumHands: 1,
    modelComplexity: 0,
    minDetectionConfidence: 0.65,
    minTrackingConfidence: 0.65,
  });

  state.hands.onResults((results) => {
    drawLandmarks(results);

    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
      const handedness = results.multiHandedness?.[0]?.label || 'Right';
      state.currentGesture = detectGesture(results.multiHandLandmarks[0], handedness);
    } else {
      state.currentGesture = 'Unknown';
    }

    state.history.push(state.currentGesture);
    if (state.history.length > 12) state.history.shift();
    state.stableGesture = getStableGesture(state.history);

    updateStatus();
  });

  state.camera = new window.Camera(el.webcam, {
    onFrame: async () => {
      await state.hands.send({ image: el.webcam });
    },
    width: 1280,
    height: 720,
  });

  try {
    await state.camera.start();
    el.cameraHint.textContent = '攝像頭已啟動';
    el.startButton.disabled = true;
  } catch (error) {
    console.error(error);
    el.cameraHint.textContent = '無法啟動攝像頭，請確認權限';
    state.camera = null;
  }
}

window.addEventListener('resize', () => {
  const canvas = el.overlay;
  canvas.width = el.webcam.videoWidth || canvas.clientWidth;
  canvas.height = el.webcam.videoHeight || canvas.clientHeight;
});

el.startButton.addEventListener('click', startCamera);
el.playButton.addEventListener('click', playRound);
el.resetButton.addEventListener('click', resetGame);

updateScoreboard();
updateStatus();
setText(el.cameraHint, '尚未啟動攝像頭');
