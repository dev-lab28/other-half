const POSES = [
  { lyric: 'last christmas i gave u my heart', delayMs: 2800 },
  { lyric: 'but the very next day u gave it away', delayMs: 2800 },
  { lyric: 'this year to save me from tears', delayMs: 2800 },
  { lyric: "i'll give it to someone special ★", delayMs: 2800 }
];

const FRAME_HALF_W = 400;
const FRAME_HALF_H = 600;

const state = {
  role: 'A', // 'A' = first person (left half), 'B' = friend (right half)
  sessionId: null,
  partnerFrames: [],
  myFrames: [],
  stream: null,
  demoMode: false
};

// DOM elements
const views = {
  landing: document.getElementById('view-landing'),
  booth: document.getElementById('view-booth'),
  strip: document.getElementById('view-strip')
};

const el = {
  landingDesc: document.getElementById('landing-desc'),
  landingPreviewCard: document.getElementById('landing-preview-card'),
  landingPartnerPreview: document.getElementById('landing-partner-preview'),
  btnStart: document.getElementById('btn-start'),
  btnStartOwnLanding: document.getElementById('btn-start-own-landing'),
  poseCounter: document.getElementById('pose-counter'),
  roleLabel: document.getElementById('role-label'),
  stage: document.getElementById('stage'),
  videoLeft: document.getElementById('video-left'),
  videoRight: document.getElementById('video-right'),
  partnerImg: document.getElementById('partner-img'),
  rightPlaceholder: document.getElementById('right-placeholder'),
  countdown: document.getElementById('countdown'),
  flash: document.getElementById('flash'),
  lyricBar: document.getElementById('lyric-bar'),
  poseGrid: document.getElementById('pose-grid'),
  btnCapture: document.getElementById('btn-capture'),
  btnRetake: document.getElementById('btn-retake'),
  btnSendLink: document.getElementById('btn-send-link'),
  stripCanvas: document.getElementById('strip-canvas'),
  btnShareStrip: document.getElementById('btn-share-strip'),
  btnSaveStrip: document.getElementById('btn-save-strip'),
  btnStartOwn: document.getElementById('btn-start-own'),
  shareModal: document.getElementById('share-modal'),
  shareUrlInput: document.getElementById('share-url-input'),
  btnCopyLink: document.getElementById('btn-copy-link'),
  copyStatus: document.getElementById('copy-status'),
  btnRetrySend: document.getElementById('btn-retry-send'),
  btnCloseModal: document.getElementById('btn-close-modal'),
  demoBanner: document.getElementById('demo-banner'),
  bgAudio: document.getElementById('bg-audio')
};

// Render the 4-pose split preview grid
function renderPoseGrid(container, leftFrames = [], rightFrames = [], activeIndex = -1) {
  container.innerHTML = '';
  for (let i = 0; i < 4; i++) {
    const card = document.createElement('div');
    card.className = 'pose-card' + (i === activeIndex ? ' active-pose' : '');

    const leftHalf = document.createElement('div');
    leftHalf.className = 'pose-card-half';
    if (leftFrames[i]) {
      const img = document.createElement('img');
      img.src = leftFrames[i];
      img.alt = `Pose ${i + 1} left`;
      leftHalf.appendChild(img);
    } else {
      leftHalf.textContent = `pose ${i + 1}`;
    }

    const seam = document.createElement('div');
    seam.className = 'pose-card-seam';

    const rightHalf = document.createElement('div');
    rightHalf.className = 'pose-card-half';
    if (rightFrames[i]) {
      const img = document.createElement('img');
      img.src = rightFrames[i];
      img.alt = `Pose ${i + 1} right`;
      rightHalf.appendChild(img);
    } else {
      rightHalf.textContent = state.role === 'A' ? 'their half' : 'your turn';
    }

    const num = document.createElement('span');
    num.className = 'pose-card-num';
    num.textContent = `${i + 1}/4`;

    card.append(leftHalf, seam, rightHalf, num);
    container.appendChild(card);
  }
  container.classList.remove('hidden');
}

// Initialize app and check for ?id= in URL
async function init() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');

  if (id) {
    state.role = 'B';
    state.sessionId = id;
    const loaded = await loadSession(id);
    if (loaded && loaded.frames?.length === 4) {
      state.partnerFrames = loaded.frames;
      el.landingDesc.textContent =
        'Here are the 4 poses your partner took! Tap Start to finish the other half of each photo.';
      el.landingPreviewCard.classList.add('hidden');
      renderPoseGrid(el.landingPartnerPreview, state.partnerFrames, []);
      el.btnStartOwnLanding.classList.remove('hidden');
    } else {
      alert('This link expired or was created in demo mode on another browser.');
      resetToHome();
      return;
    }
  }
}

function showView(name) {
  Object.values(views).forEach((v) => v.classList.remove('active'));
  views[name].classList.add('active');
}

async function startCamera() {
  if (state.stream) return;
  try {
    state.stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } },
      audio: false
    });
  } catch (err) {
    alert('Camera access is required to take photos.');
    throw err;
  }

  if (state.role === 'A') {
    el.videoLeft.srcObject = state.stream;
    el.videoLeft.classList.remove('hidden');
    el.partnerImg.classList.add('hidden');
    el.videoRight.classList.add('hidden');
    el.rightPlaceholder.classList.remove('hidden');
    el.roleLabel.textContent = 'your half (left)';
  } else {
    el.videoLeft.classList.add('hidden');
    el.partnerImg.src = state.partnerFrames[0];
    el.partnerImg.classList.remove('hidden');
    el.rightPlaceholder.classList.add('hidden');
    el.videoRight.srcObject = state.stream;
    el.videoRight.classList.remove('hidden');
    el.roleLabel.textContent = 'your half (right)';
    // Show partner's 4 poses right below the booth before starting
    renderPoseGrid(el.poseGrid, state.partnerFrames, [], 0);
  }
}

function stopCamera() {
  if (state.stream) {
    state.stream.getTracks().forEach((t) => t.stop());
    state.stream = null;
  }
}

function playBeep(freq = 660, duration = 0.08) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch (_) {}
}

function startMusic() {
  el.bgAudio.currentTime = 0;
  el.bgAudio.play().catch(() => {});
}

function stopMusic() {
  el.bgAudio.pause();
  el.bgAudio.currentTime = 0;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function triggerFlash() {
  el.flash.classList.add('active');
  setTimeout(() => el.flash.classList.remove('active'), 80);
}

function captureHalfFrame(videoEl) {
  const canvas = document.createElement('canvas');
  canvas.width = FRAME_HALF_W;
  canvas.height = FRAME_HALF_H;
  const ctx = canvas.getContext('2d');

  const vw = videoEl.videoWidth;
  const vh = videoEl.videoHeight;
  const targetRatio = FRAME_HALF_W / FRAME_HALF_H;
  const videoRatio = vw / vh;

  let sx = 0, sy = 0, sw = vw, sh = vh;
  if (videoRatio > targetRatio) {
    sw = vh * targetRatio;
    sx = (vw - sw) / 2;
  } else {
    sh = vw / targetRatio;
    sy = (vh - sh) / 2;
  }

  ctx.translate(FRAME_HALF_W, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(videoEl, sx, sy, sw, sh, 0, 0, FRAME_HALF_W, FRAME_HALF_H);

  return canvas.toDataURL('image/jpeg', 0.82);
}

async function runCaptureSequence() {
  state.myFrames = [];
  el.stage.classList.remove('hidden');
  el.btnCapture.classList.add('hidden');
  el.btnRetake.classList.add('hidden');
  el.btnSendLink.classList.add('hidden');

  const activeVideo = state.role === 'A' ? el.videoLeft : el.videoRight;
  startMusic();

  for (let i = 0; i < POSES.length; i++) {
    el.poseCounter.textContent = `${i + 1}/4`;
    el.lyricBar.textContent = POSES[i].lyric;

    if (state.role === 'A') {
      renderPoseGrid(el.poseGrid, state.myFrames, [], i);
    } else {
      el.partnerImg.src = state.partnerFrames[i];
      renderPoseGrid(el.poseGrid, state.partnerFrames, state.myFrames, i);
    }

    const stepMs = Math.floor(POSES[i].delayMs / 3);
    for (let count = 3; count >= 1; count--) {
      el.countdown.textContent = count;
      el.countdown.classList.remove('hidden');
      playBeep(count === 1 ? 880 : 520);
      await sleep(stepMs);
    }

    el.countdown.classList.add('hidden');
    triggerFlash();
    playBeep(1040, 0.12);
    state.myFrames.push(captureHalfFrame(activeVideo));

    // Immediately show the photo that was just clicked
    if (state.role === 'A') {
      renderPoseGrid(el.poseGrid, state.myFrames, [], i);
    } else {
      renderPoseGrid(el.poseGrid, state.partnerFrames, state.myFrames, i);
    }

    await sleep(350);
  }

  stopMusic();

  if (state.role === 'A') {
    // Hide live camera so you can clearly review all 4 of your poses
    el.stage.classList.add('hidden');
    renderPoseGrid(el.poseGrid, state.myFrames, []);
    el.lyricBar.textContent = 'review your 4 poses ★';
    el.btnSendLink.classList.remove('hidden');
    el.btnRetake.classList.remove('hidden');
  } else {
    stopCamera();
    await renderPhotoStrip();
    showView('strip');
  }
}

async function saveSession(frames) {
  try {
    const res = await fetch('/api/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ frames })
    });
    if (!res.ok) throw new Error('API unavailable');
    const data = await res.json();
    return data.id;
  } catch (_) {
    state.demoMode = true;
    el.demoBanner.classList.remove('hidden');
    const id = Math.random().toString(36).slice(2, 10);
    localStorage.setItem(`otherhalf_${id}`, JSON.stringify({ frames }));
    return id;
  }
}

async function loadSession(id) {
  try {
    const res = await fetch(`/api/session?id=${encodeURIComponent(id)}`);
    if (res.ok) return await res.json();
  } catch (_) {}

  const local = localStorage.getItem(`otherhalf_${id}`);
  if (local) {
    state.demoMode = true;
    el.demoBanner.classList.remove('hidden');
    return JSON.parse(local);
  }
  return null;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function renderPhotoStrip() {
  const pad = 28;
  const gap = 16;
  const headerH = 74;
  const footerH = 64;
  const frameW = FRAME_HALF_W * 2;
  const frameH = FRAME_HALF_H;

  const totalW = frameW + pad * 2;
  const totalH = headerH + frameH * 4 + gap * 3 + footerH;

  const canvas = el.stripCanvas;
  canvas.width = totalW;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#faf7f2';
  ctx.fillRect(0, 0, totalW, totalH);

  ctx.fillStyle = '#1a1816';
  ctx.font = 'italic 38px "Instrument Serif", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('other half', totalW / 2, 48);

  for (let i = 0; i < 4; i++) {
    const y = headerH + i * (frameH + gap);
    const leftImg = await loadImage(state.partnerFrames[i]);
    const rightImg = await loadImage(state.myFrames[i]);

    ctx.drawImage(leftImg, pad, y, FRAME_HALF_W, frameH);
    ctx.drawImage(rightImg, pad + FRAME_HALF_W, y, FRAME_HALF_W, frameH);

    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillRect(pad + FRAME_HALF_W - 1, y, 2, frameH);
  }

  const dateStr = new Date().toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
  ctx.fillStyle = '#767067';
  ctx.font = '500 18px Inter, sans-serif';
  ctx.fillText(`★ 4 poses · 1 song · 2 cities  ·  ${dateStr}`, totalW / 2, totalH - 24);
}

function resetToHome() {
  stopCamera();
  stopMusic();
  window.location.href = window.location.pathname;
}

// Event Listeners
el.btnStart.addEventListener('click', async () => {
  await startCamera();
  showView('booth');
});

el.btnCapture.addEventListener('click', runCaptureSequence);

el.btnRetake.addEventListener('click', () => {
  el.stage.classList.remove('hidden');
  el.poseGrid.classList.add('hidden');
  el.poseGrid.innerHTML = '';
  el.btnSendLink.classList.add('hidden');
  el.btnRetake.classList.add('hidden');
  el.btnCapture.classList.remove('hidden');
  el.lyricBar.textContent = 'ready to try again';
  el.poseCounter.textContent = '1/4';
});

el.btnSendLink.addEventListener('click', async () => {
  el.btnSendLink.disabled = true;
  el.btnSendLink.textContent = 'Creating link…';
  try {
    const id = await saveSession(state.myFrames);
    const shareUrl = `${window.location.origin}${window.location.pathname}?id=${id}`;
    el.shareUrlInput.value = shareUrl;
    el.copyStatus.textContent = '';
    el.shareModal.classList.remove('hidden');
  } finally {
    el.btnSendLink.disabled = false;
    el.btnSendLink.textContent = 'Send the link';
  }
});

el.btnCopyLink.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(el.shareUrlInput.value);
    el.copyStatus.textContent = 'Link copied! Send it to your friend.';
  } catch (_) {
    el.shareUrlInput.select();
    el.copyStatus.textContent = 'Select and copy the link above.';
  }
});

el.btnCloseModal.addEventListener('click', () => {
  el.shareModal.classList.add('hidden');
});

el.btnSaveStrip.addEventListener('click', () => {
  const link = document.createElement('a');
  link.download = 'other-half-strip.png';
  link.href = el.stripCanvas.toDataURL('image/png');
  link.click();
});

el.btnShareStrip.addEventListener('click', async () => {
  el.stripCanvas.toBlob(async (blob) => {
    const file = new File([blob], 'other-half-strip.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ title: 'other half ★', files: [file] });
    } else {
      el.btnSaveStrip.click();
    }
  });
});

el.btnStartOwn.addEventListener('click', resetToHome);
el.btnStartOwnLanding.addEventListener('click', resetToHome);

init();
