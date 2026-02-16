// ===== Password check (HASH compare) =====
// 1) generate hash once (instructions below) and paste it here:
const HASH_HEX = "bd217a15fd673d3dca1706f640cc0166953766130ddace6c74453c33e9e01023";

const form = document.getElementById("loginForm");
const pw = document.getElementById("password");
const msg = document.getElementById("message");
const togglePw = document.getElementById("togglePw");

// show/hide
togglePw.addEventListener("click", () => {
  const isHidden = pw.type === "password";
  pw.type = isHidden ? "text" : "password";
  togglePw.textContent = isHidden ? "🙈" : "👁";
});

// sha256 helper
async function sha256Hex(text) {
  const data = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hashBuffer)]
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const inputHash = await sha256Hex(pw.value);

 if (inputHash === HASH_HEX) {
  msg.textContent = "Welcome Soundess";
  msg.className = "message good";

  sessionStorage.setItem("auth_ok", "1"); // ✅ ADD THIS LINE

  setTimeout(() => {
    window.location.href = "home.html";
  }, 650);
} else {
  msg.textContent = "You can't enter here, stay away";
  msg.className = "message bad";
  pw.select();
}
});


// ===== Floating hearts =====
const heartsLayer = document.querySelector(".hearts");
const HEARTS = ["❤", "💖", "💗", "💘", "💕"];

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
