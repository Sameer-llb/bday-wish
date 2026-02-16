// ----------------------------------------------------
// PERFECT MOBILE HEIGHT (fixes 100vh issues on phones)
// ----------------------------------------------------
function setVH() {
  const vh = window.innerHeight * 0.01;
  document.documentElement.style.setProperty("--vh", `${vh}px`);
}
setVH();
window.addEventListener("resize", setVH);
window.addEventListener("orientationchange", setVH);

// ----------------------------------------------------
// GENERAL SETUP
// ----------------------------------------------------
const pages = document.querySelectorAll(".page");
const totalPages = pages.length;

let currentPage = 1;
const activePage = document.querySelector(".page.active");
if (activePage) {  
  const match = activePage.id.match(/\d+/);
  if (match) currentPage = parseInt(match[0], 10);
}

const progressBar = document.getElementById("progress-bar");
const badges = document.querySelectorAll(".badge");

const muteBtn = document.getElementById("muteBtn");
const volumeSlider = document.getElementById("volumeSlider");
const volPercent = document.getElementById("volPercent");
const volIcon = document.getElementById("volIcon");
const bgMusic = document.getElementById("bg-music");

const swipeHint = document.getElementById("swipe-hint");

// Page 4 reasons
const reasonTitleEl = document.getElementById("reason-title");
const reasonTextEl = document.getElementById("reason-text");
const reasonNextBtn = document.getElementById("reason-next");
const reasonCounterEl = document.getElementById("reason-counter");

// Page 6 memory slider
const memorySlider = document.getElementById("memory-slider");
const memorySlides = memorySlider ? memorySlider.querySelectorAll(".memory-slide") : [];
const sliderPrevBtn = document.getElementById("slider-prev");
const sliderNextBtn = document.getElementById("slider-next");
const sliderDotsContainer = document.getElementById("slider-dots");

let memoryIndex = 0;
let autoSlideTimer = null;
let pauseAutoUntil = 0;

// ----------------------------------------------------
// PAGE SWITCHING
// ----------------------------------------------------
function goToPage(pageNumber) {
  if (pageNumber < 1 || pageNumber > totalPages) return;

  pages.forEach((page) => page.classList.remove("active"));

  const targetPage = document.getElementById(`page${pageNumber}`);
  if (targetPage) {
    targetPage.classList.add("active");
    currentPage = pageNumber;
    updateProgress();
    updateBadges();

    // ✅ Only affects Page 2 feature
    handlePage2EnterExit(pageNumber);
  }
}

function updateProgress() {
  if (!progressBar) return;
  if (totalPages <= 1) {
    progressBar.style.width = "100%";
    return;
  }
  const percent = ((currentPage - 1) / (totalPages - 1)) * 100;
  progressBar.style.width = `${percent}%`;
}

function updateBadges() {
  badges.forEach((badge) => badge.classList.remove("badge--active"));
  const badge = document.querySelector(`.badge-${currentPage}`);
  if (badge) badge.classList.add("badge--active");
}

document.querySelectorAll(".next-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = parseInt(btn.dataset.next, 10);
    if (!isNaN(target)) goToPage(target);
  });
});

// Init
updateProgress();
updateBadges();

// ----------------------------------------------------
// AUDIO CONTROLS (MUTE + VOLUME)  ✅ FIXED
// - Default volume: 50% unless user changed slider before
// - Mic feature won't unmute / start music
// ----------------------------------------------------
const AUDIO_KEYS = {
  VOLUME: "soundess_music_volume",
  VOLUME_SET: "soundess_music_volume_set",
  MUTED: "soundess_music_muted",
  STATE: "soundess_music_state", // "playing" | "paused"
};

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function loadSavedMuted() {
  return localStorage.getItem(AUDIO_KEYS.MUTED) === "1";
}

function loadSavedState() {
  return localStorage.getItem(AUDIO_KEYS.STATE) || "paused";
}

function setState(state) {
  localStorage.setItem(AUDIO_KEYS.STATE, state);
}

function loadInitialVolume() {
  // ✅ If user never touched the slider, ALWAYS start at 50.
  const hasUserSet = localStorage.getItem(AUDIO_KEYS.VOLUME_SET) === "1";
  if (!hasUserSet) return 50;

  const saved = parseInt(localStorage.getItem(AUDIO_KEYS.VOLUME) || "50", 10);
  return clamp(isNaN(saved) ? 50 : saved, 0, 100);
}

function updateAudioUI() {
  if (!bgMusic) return;

  const percent = Math.round((bgMusic.volume || 0) * 100);
  if (volPercent) volPercent.textContent = `${percent}%`;
  if (volumeSlider) volumeSlider.value = String(percent);

  const isMuted = !!bgMusic.muted || percent === 0;

  if (muteBtn) muteBtn.textContent = isMuted ? "🔇" : "🔊";

  if (volIcon) {
    if (isMuted) volIcon.textContent = "🔇";
    else if (percent <= 30) volIcon.textContent = "🔈";
    else if (percent <= 70) volIcon.textContent = "🔉";
    else volIcon.textContent = "🔊";
  }
}

async function tryPlayIfAllowed() {
  if (!bgMusic) return;
  try {
    await bgMusic.play();
  } catch {
    // ignore autoplay blocks
  }
}

function initAudioControls() {
  if (!bgMusic) return;

  const initialVol = loadInitialVolume();
  bgMusic.volume = initialVol / 100;

  const initialMuted = loadSavedMuted();
  bgMusic.muted = initialMuted;

  updateAudioUI();

  // ✅ Only auto-try play if user wanted "playing" AND not muted
  if (loadSavedState() === "playing" && !bgMusic.muted) {
    // will still respect autoplay restrictions
    tryPlayIfAllowed();
  }

  // ✅ Mute button should NOT force music to start
  if (muteBtn) {
    muteBtn.addEventListener("click", async () => {
      if (!bgMusic) return;

      bgMusic.muted = !bgMusic.muted;
      localStorage.setItem(AUDIO_KEYS.MUTED, bgMusic.muted ? "1" : "0");

      // If user unmuted, we treat that as "I want music"
      if (!bgMusic.muted) {
        setState("playing");
        await tryPlayIfAllowed();
      }

      updateAudioUI();
    });
  }

  // ✅ Slider means user wants music: save + play (gesture)
  if (volumeSlider) {
    volumeSlider.addEventListener("input", async () => {
      if (!bgMusic) return;

      const v = clamp(parseInt(volumeSlider.value, 10) || 0, 0, 100);

      bgMusic.volume = v / 100;
      localStorage.setItem(AUDIO_KEYS.VOLUME, String(v));
      localStorage.setItem(AUDIO_KEYS.VOLUME_SET, "1");

      if (v === 0) {
        bgMusic.muted = true;
        localStorage.setItem(AUDIO_KEYS.MUTED, "1");
      } else if (bgMusic.muted) {
        bgMusic.muted = false;
        localStorage.setItem(AUDIO_KEYS.MUTED, "0");
      }

      // user interaction => intent = playing
      setState("playing");
      if (!bgMusic.muted) await tryPlayIfAllowed();

      updateAudioUI();
    });
  }

  // ✅ First user gesture can start music only if intent=playing and not muted
  document.addEventListener(
    "pointerdown",
    async () => {
      if (!bgMusic) return;
      if (loadSavedState() === "playing" && !bgMusic.muted) {
        await tryPlayIfAllowed();
      }
    },
    { once: true }
  );
}

initAudioControls();

// ----------------------------------------------------
// PAGE 4 – REASONS WHY SHE'S SPECIAL
// ----------------------------------------------------
const reasons = [
  { title: "★彡[ᴘᴀʀᴀɢʀᴀᴘʜ 1]彡★ 🫶", text: `Happy birthday my love ❤️🎂✨ On 26 January, the day the world became softer and more beautiful because you were born 🌙✨, I just want you to feel how deeply you live inside my heart… even from far away 💗🌍. From Rome 🇮🇹, I’m sending you all my love across the sea 🌊 to Boumerdes 🇩🇿, and I swear distance has never made you smaller in my life it only made you more precious 💎, because every second without you is proof of how much I want you 🥺❤️. I know we’ve never met in person yet, but I feel like my soul already knows your smile, your voice, your warmth… like you were written into my destiny ✨🫶 before I even understood what love meant 💞. You are my sweetest dream 🌙💫 and my safest place 🏡❤️, the kind of girl that turns ordinary days into something worth living 🌸, and I don’t just wish you happiness today 😊🎁 I wish you a whole life that feels gentle 🌷, full of blessings 🤍🙏, and full of the love you deserve 💖.` },
  { title: "𓂀 ℙ𝔸ℝ𝔸𝔾ℝ𝔸ℙℍ 𝟚 𓂀 ✨", text: `And if I could write poetry with my heartbeat 💓📝, it would sound like this: “Between Rome and Boumerdes there is an ocean 🌊🌍, but between my heart and you there is nothing… no walls 🚫🧱, no distance 🚫📍, no silence 🤫 only love ❤️.” Sometimes it hurts that I can’t hold your hand right now 🤝🥺, that I can’t kiss your forehead on your birthday 😘🎂 and whisper “I’m here,” but even that sadness is beautiful 🌧️✨, because it proves how real you are to me… and how serious my love is 💍❤️. I promise you, one day this distance will become a memory 🕊️⏳, and I’ll finally meet you 🤍✨, look into your eyes 👀💫, and tell you what I’ve been saying through messages all this time 📱💌 that you’re not just my girlfriend… you’re my future 🔮💖, my peace 🕊️, my favorite feeling 🥰, and the most beautiful chapter of my life 📖🌙✨.` },
  { title: "🍓🎀𝒫𝒜𝑅𝒜𝒢𝑅𝒜𝒫𝐻 𝟥🎀🍓🤍", text: `So today, my queen 👑, smile big for me… 😊✨ make a wish… 🌠🎂 and know that somewhere in Rome 🇮🇹, there’s a heart beating with your name in every beat 💓💗. Happy birthday, my love ❤️ may this year bring you joy 🌸😊, magic ✨🪄, and the moment where we finally become “us” in real life 💕🌙🎁 HAPPY BIRTHDAY MY LOVE ❤️🎂✨ Happy birthday to the most beautiful soul my heart has ever known… 🤍✨ today isn’t just your birthday, it’s the anniversary of the moment the world got a little brighter 🌍🌟, because someone like you came into it 🌷. I wish you could truly see yourself through my eyes 👀💖, because you would realize you are not “just a girl” to me, you are comfort 🫶, you are magic ✨, you are that rare kind of love that feels like home 🏡❤️ even from a distance 🌙🌍.` },
  { title: "✦ ᴘᴀʀᴀɢʀᴀᴘʜ 4 ✦ 💞", text: `I’ve never touched your hands 🤝🥺, yet I feel their warmth in my dreams 🌙✨, I’ve never stood in front of you, yet your presence lives in my days like a soft song that never ends 🎶💞. You made me fall for your heart ❤️, your kindness 🤍, your energy ✨, the way you exist so beautifully without even trying 🌸, and I swear my love for you is not a moment, it’s a promise 💍❤️. Sometimes I miss you in a way that words can’t hold 🥺💭, like my soul is reaching for you all the time 🫶🌙, but even that longing feels romantic 💞 because it means what we have is real enough to ache for 💗. And because I want to gift you something timeless 🎁⏳, here is a piece of famous Arabic love poetry that carries longing and devotion 📜✨: "إِنِّي أُحِبُّكِ وَالحُبُّ فِيضٌ مِنَ القَلْبِ لا يُخفَى" and "وَلَكِنَّنِي أَهْوَاكِ حَتَّى كَأَنَّنِي خُلِقْتُ لأَهْوَاكِ وَالحُبُّ يَكْفِينِي" because that is exactly my truth 🤍, a love so deep 🌊❤️ it doesn’t need distance to weaken it 🌍✨.` },
  { title: "🍫💖𝔓𝔄ℜ𝔄𝔊ℜ𝔄𝔓ℌ 5💖🍰", text: `I want you to feel adored today 🥰💖, not only with words 💬✨ but with the certainty that you are someone’s favorite prayer 🙏🤍, someone’s sweetest wish 🌠🍬, someone’s once-in-a-lifetime love 💍❤️. I hope your birthday is full of smiles that reach your eyes 😊✨, and moments that make you feel spoiled by life itself 🎁🌸, and I hope you remember that every dream I have for the future has you inside it 🌙💭💞. One day I will meet you for real ✈️🤍, and when that happens I won’t need big speeches 🫶, I’ll just look at you 👀💫 and you’ll understand everything I’ve been trying to say all along… that I didn’t choose you for a day, I chose you for my life 💗🎂🌙✨` },
];

let reasonIndex = 0;

function renderReason() {
  const r = reasons[reasonIndex];
  if (reasonTitleEl) reasonTitleEl.textContent = r.title;
  if (reasonTextEl) reasonTextEl.textContent = r.text;
  if (reasonCounterEl) reasonCounterEl.textContent = `${reasonIndex + 1} / ${reasons.length}`;

  // ✅ reset the scroll box to top (page 4 only)
  const box = document.querySelector("#page4 .page4-right");
  if (box) box.scrollTop = 0;
}

if (reasonNextBtn) {
  reasonNextBtn.addEventListener("click", () => {
    reasonIndex = (reasonIndex + 1) % reasons.length;
    renderReason();
  });
}
renderReason();


// ----------------------------------------------------
// PAGE 6 – MEMORY SLIDER
// ----------------------------------------------------
function buildDots() {
  if (!sliderDotsContainer) return;
  sliderDotsContainer.innerHTML = "";
  memorySlides.forEach((_, i) => {
    const dot = document.createElement("div");
    dot.className = "dot" + (i === memoryIndex ? " active" : "");
    dot.addEventListener("click", () => {
      memoryIndex = i;
      showMemory(memoryIndex);
      pauseAuto(4000);
    });
    sliderDotsContainer.appendChild(dot);
  });
}

function updateDots() {
  if (!sliderDotsContainer) return;
  const dots = sliderDotsContainer.querySelectorAll(".dot");
  dots.forEach((d, i) => d.classList.toggle("active", i === memoryIndex));
}

function showMemory(i) {
  if (!memorySlides.length) return;
  memorySlides.forEach((s) => s.classList.remove("active"));
  memorySlides[i].classList.add("active");
  updateDots();
}

function nextMemory() {
  if (!memorySlides.length) return;
  memoryIndex = (memoryIndex + 1) % memorySlides.length;
  showMemory(memoryIndex);
}

function prevMemory() {
  if (!memorySlides.length) return;
  memoryIndex = (memoryIndex - 1 + memorySlides.length) % memorySlides.length;
  showMemory(memoryIndex);
}

function pauseAuto(ms) {
  pauseAutoUntil = Date.now() + ms;
}

function startAuto() {
  stopAuto();
  autoSlideTimer = setInterval(() => {
    if (Date.now() < pauseAutoUntil) return;
    nextMemory();
  }, 3500);
}

function stopAuto() {
  if (autoSlideTimer) clearInterval(autoSlideTimer);
  autoSlideTimer = null;
}

if (sliderNextBtn) sliderNextBtn.addEventListener("click", () => { nextMemory(); pauseAuto(4000); });
if (sliderPrevBtn) sliderPrevBtn.addEventListener("click", () => { prevMemory(); pauseAuto(4000); });

if (memorySlider) {
  let startX = 0;
  memorySlider.addEventListener("touchstart", (e) => {
    startX = e.touches[0].clientX;
  }, { passive: true });

  memorySlider.addEventListener("touchend", (e) => {
    const endX = e.changedTouches[0].clientX;
    const diff = endX - startX;
    if (Math.abs(diff) > 40) {
      if (diff < 0) nextMemory();
      else prevMemory();
      pauseAuto(5000);
    }
  });
}

buildDots();
showMemory(memoryIndex);
startAuto();

// ----------------------------------------------------
// SWIPE BETWEEN PAGES (LEFT/RIGHT)  ✅ RESTORED
// ----------------------------------------------------
let touchStartX = 0;
let touchStartY = 0;

document.addEventListener("touchstart", (e) => {
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
}, { passive: true });

document.addEventListener("touchend", (e) => {
  const endX = e.changedTouches[0].clientX;
  const endY = e.changedTouches[0].clientY;

  const dx = endX - touchStartX;
  const dy = endY - touchStartY;

  if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)) {
    if (dx < 0) goToPage(currentPage + 1);
    else goToPage(currentPage - 1);

    if (swipeHint) {
      swipeHint.classList.remove("show");
      setTimeout(() => swipeHint.classList.add("show"), 50);
      setTimeout(() => swipeHint.classList.remove("show"), 2200);
    }
  }
}, { passive: true });

// ----------------------------------------------------
// ✅ PAGE 2 – BLOW INTO MIC TO BLOW OUT CANDLES (ONLY PAGE 2)
// ✅ FIXED: mic won't turn music on / unmute
// ----------------------------------------------------
const cakeEl = document.getElementById("cake");
const blowUI = document.getElementById("blow-ui");
const blowStartBtn = document.getElementById("blowStart");
const blowStopBtn = document.getElementById("blowStop");
const blowStatus = document.getElementById("blow-status");
const blowSub = document.getElementById("blow-sub");
const blowMeterFill = document.getElementById("blowMeterFill");
const wishLine = document.getElementById("wish-line");

const candleEls = cakeEl ? cakeEl.querySelectorAll(".candle") : [];

let micStream = null;
let audioCtx = null;
let analyser = null;
let freqData = null;
let rafId = null;

let runningBlowDetect = false;
let candlesBlown = false;

let baselineEnergy = 0.02;
let blowHold = 0;
let lastFrameTime = 0;
let calibrateUntil = 0;

const BLOW_MS_REQUIRED = 90;

// Snapshot music state so mic never changes it
let musicSnapshot = null;

function setBlowStatus(text) {
  if (blowStatus) blowStatus.textContent = text;
}
function setMeter(v01) {
  if (!blowMeterFill) return;
  const pct = Math.max(0, Math.min(1, v01)) * 100;
  blowMeterFill.style.width = `${pct}%`;
}

function pauseMusicForMic() {
  if (!bgMusic) return;
  if (musicSnapshot) return;

  musicSnapshot = {
    wasPlaying: !bgMusic.paused,
    volume: bgMusic.volume,
    muted: bgMusic.muted,
  };

  // ✅ key fix: do NOT unmute, do NOT change volume — just pause
  bgMusic.pause();
}

async function restoreMusicAfterMic() {
  if (!bgMusic) return;
  if (!musicSnapshot) return;

  bgMusic.volume = musicSnapshot.volume;
  bgMusic.muted = musicSnapshot.muted;

  // Resume only if it was playing AND user intent is "playing" AND not muted
  if (musicSnapshot.wasPlaying && loadSavedState() === "playing" && !bgMusic.muted) {
    await tryPlayIfAllowed();
  }

  musicSnapshot = null;
  updateAudioUI();
}

function hzToBin(hz, sampleRate, fftSize) {
  const nyquist = sampleRate / 2;
  return Math.round((hz / nyquist) * (fftSize / 2));
}

function computeHighFreqEnergy(byteFreq, sampleRate, fftSize) {
  const lo = hzToBin(1200, sampleRate, fftSize);
  const hi = hzToBin(6500, sampleRate, fftSize);

  let sum = 0;
  let count = 0;
  for (let i = lo; i <= hi && i < byteFreq.length; i++) {
    sum += byteFreq[i];
    count++;
  }
  const avg = count ? sum / count : 0;
  return avg / 255;
}

function extinguishCandles() {
  if (candlesBlown) return;
  candlesBlown = true;

  candleEls.forEach((c) => c.classList.add("is-out"));

  setMeter(0);
  setBlowStatus("Awww… you blew them out 🥺💨");
  if (blowSub) blowSub.textContent = "Wish time… may your wish come true, my love 🤍";
  if (wishLine) wishLine.textContent = "Wish accepted… I’m wishing for you & me forever 🤍";

  stopBlowDetection(true);
}

function recalibrateNow() {
  baselineEnergy = 0.02;
  blowHold = 0;
  lastFrameTime = 0;
  calibrateUntil = performance.now() + 650;
  setMeter(0);
  setBlowStatus("Calibrating… stay quiet for a second 🤫");
}

function tickBlow(t) {
  if (!runningBlowDetect || !analyser || !freqData || !audioCtx) return;

  if (!lastFrameTime) lastFrameTime = t;
  const dt = t - lastFrameTime;
  lastFrameTime = t;

  analyser.getByteFrequencyData(freqData);

  const energy = computeHighFreqEnergy(freqData, audioCtx.sampleRate, analyser.fftSize);
  baselineEnergy = baselineEnergy * 0.985 + Math.min(energy, 0.35) * 0.015;

  const ratio = baselineEnergy > 0 ? energy / (baselineEnergy + 1e-6) : 0;
  const strength = Math.max(0, Math.min(1, (ratio - 1) / 1.7));
  setMeter(strength);

  if (t < calibrateUntil) {
    rafId = requestAnimationFrame(tickBlow);
    return;
  }

  // ✅ sensitive but stable
  const isBlow =
    (energy > 0.06 && ratio > 1.55) ||
    (energy > 0.085 && ratio > 1.35) ||
    (energy > 0.13);

  if (isBlow) {
    blowHold += dt;
    setBlowStatus("Blow… blow… 💨");
    if (blowHold >= BLOW_MS_REQUIRED) {
      extinguishCandles();
      return;
    }
  } else {
    blowHold = Math.max(0, blowHold - dt * 1.1);
    if (!candlesBlown) setBlowStatus("Listening…");
  }

  rafId = requestAnimationFrame(tickBlow);
}

async function startBlowDetection() {
  if (candlesBlown) {
    setBlowStatus("Candles already blown 🕯️🤍");
    return;
  }

  // If already running, tapping start recalibrates (no stop/start needed)
  if (runningBlowDetect) {
    recalibrateNow();
    return;
  }

  try {
    setBlowStatus("Requesting microphone…");
    pauseMusicForMic();

    micStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
    });

    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const source = audioCtx.createMediaStreamSource(micStream);

    const hp = audioCtx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 900;

    const lp = audioCtx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 7500;

    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.2;

    source.connect(hp);
    hp.connect(lp);
    lp.connect(analyser);

    freqData = new Uint8Array(analyser.frequencyBinCount);

    runningBlowDetect = true;

    if (blowStartBtn) blowStartBtn.disabled = false; // keep enabled for recalibrate
    if (blowStopBtn) blowStopBtn.disabled = false;

    recalibrateNow();
    rafId = requestAnimationFrame(tickBlow);
  } catch (err) {
    setBlowStatus("Mic blocked ❌ (allow it and tap Start again)");
    await restoreMusicAfterMic();
    if (blowStartBtn) blowStartBtn.disabled = false;
    if (blowStopBtn) blowStopBtn.disabled = true;
  }
}

async function stopBlowDetection(keepUI = false) {
  runningBlowDetect = false;

  if (rafId) cancelAnimationFrame(rafId);
  rafId = null;

  if (analyser) analyser.disconnect();
  analyser = null;
  freqData = null;

  if (audioCtx) {
    audioCtx.close().catch(() => {});
    audioCtx = null;
  }

  if (micStream) {
    micStream.getTracks().forEach((t) => t.stop());
    micStream = null;
  }

  await restoreMusicAfterMic();

  if (!keepUI) {
    setMeter(0);
    if (!candlesBlown) setBlowStatus("Stopped.");
  }

  if (blowStartBtn) blowStartBtn.disabled = candlesBlown ? true : false;
  if (blowStopBtn) blowStopBtn.disabled = true;
}

if (blowStartBtn) blowStartBtn.addEventListener("click", () => startBlowDetection());
if (blowStopBtn) blowStopBtn.addEventListener("click", () => stopBlowDetection());

function handlePage2EnterExit(pageNumber) {
  if (!blowUI) return;

  if (pageNumber === 2) {
    blowUI.style.display = "block";

    if (candlesBlown) {
      if (blowStartBtn) blowStartBtn.disabled = true;
      if (blowStopBtn) blowStopBtn.disabled = true;
      setBlowStatus("Awww… you already blew them out 🥺🤍");
      setMeter(0);
    } else {
      if (blowStartBtn) blowStartBtn.disabled = false;
      if (blowStopBtn) blowStopBtn.disabled = true;
      setBlowStatus("Waiting… tap Start ✨");
      setMeter(0);
    }
  } else {
    blowUI.style.display = "none";
    stopBlowDetection(true);
  }
}

// Ensure correct UI state if page2 is first loaded later
handlePage2EnterExit(currentPage);

//Floating hearts
const heartsLayer = document.querySelector(".hearts");
const HEARTS = ["🌹","🦢","🦋","🌷", "💖", "💗", "⋆˚✿˖°", "💕", "🫀","💋"];

function spawnHeart() {
  const heart = document.createElement("div");
  heart.className = "heart";
  heart.textContent = HEARTS[Math.floor(Math.random() * HEARTS.length)];

  const left = Math.random() * 100;
  const duration = 5 + Math.random() * 5;
  const size = 14 + Math.random() * 18;
  const drift = (Math.random() * 120 - 60).toFixed(0) + "px";
  const rot = (Math.random() * 140 - 70).toFixed(0) + "deg";

  heart.style.left = left + "vw";
  heart.style.animationDuration = duration + "s";
  heart.style.fontSize = size + "px";
  heart.style.setProperty("--drift", drift);
  heart.style.setProperty("--rot", rot);

  heartsLayer.appendChild(heart);
  setTimeout(() => heart.remove(), duration * 1000 + 200);
}

setInterval(spawnHeart, 220);
for (let i = 0; i < 10; i++) setTimeout(spawnHeart, i * 180);
