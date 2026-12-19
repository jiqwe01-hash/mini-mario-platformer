const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const loginOverlay = document.getElementById("loginOverlay");
const loginForm = document.getElementById("loginForm");
const playerNameInput = document.getElementById("playerNameInput");
const startBtn = document.getElementById("startBtn");
const profileStatus = document.getElementById("profileStatus");
const savedProfilesWrap = document.getElementById("savedProfilesWrap");
const profileChips = document.getElementById("profileChips");
const activePlayerLabel = document.getElementById("activePlayerLabel");
const switchPlayerBtn = document.getElementById("switchPlayerBtn");

const previewCanvas = document.getElementById("previewCanvas");
const previewCtx = previewCanvas ? previewCanvas.getContext("2d") : null;
const prevCharBtn = document.getElementById("prevCharBtn");
const nextCharBtn = document.getElementById("nextCharBtn");
const previewBadge = document.getElementById("previewBadge");
const previewName = document.getElementById("previewName");
const previewChar = document.getElementById("previewChar");
const previewPoints = document.getElementById("previewPoints");
const previewLevel = document.getElementById("previewLevel");
const previewChars = document.getElementById("previewChars");

const confirmOverlay = document.getElementById("confirmOverlay");
const confirmMessage = document.getElementById("confirmMessage");
const cancelDeleteBtn = document.getElementById("cancelDeleteBtn");
const confirmDeleteBtn = document.getElementById("confirmDeleteBtn");
let pendingDeleteName = "";

const STORAGE_KEY = "mario_profiles_v1";
const COIN_POINTS = 5;
const COIN_RADIUS = 15;

const keys = {};
let isMuted = false;
let isShopOpen = false;
let shopTab = "characters"; // "characters" | "items"
let isLoggedIn = false;
let currentPlayerName = "";

function loadProfilesMap() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : {};
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
        return {};
    }
}

function saveProfilesMap(map) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    } catch {
        // Abaikan jika storage penuh
    }
}

function normalizeName(raw) {
    return String(raw || "").trim().replace(/\s+/g, " ");
}

let previewState = {
    name: "Pemain Baru",
    charId: "classic",
    profileData: null
};

function updatePreviewCard(name, profileData) {
    const cleanName = name || "Pemain Baru";
    const charId = profileData?.selectedCharId || "classic";
    const ch = characters.find(c => c.id === charId) || characters[0];
    const ownedCount = Array.isArray(profileData?.ownedCharacters) && profileData.ownedCharacters.length
        ? profileData.ownedCharacters.length
        : 1;

    previewState = { name: cleanName, charId: ch.id, profileData };

    previewName.textContent = cleanName;
    previewChar.textContent = `${ch.name} • ${ch.price === 0 ? "Gratis" : ch.price + " pts"}`;
    previewPoints.textContent = String(profileData?.points ?? 0);
    previewLevel.textContent = String(profileData?.level ?? 1);
    previewChars.textContent = `${ownedCount}/${characters.length}`;
    previewBadge.textContent = profileData ? "TERSIMPAN" : "BARU";
    previewBadge.style.color = profileData ? "#4ade80" : "#facc15";
}

function cyclePreviewCharacter(delta) {
    const idx = characters.findIndex(c => c.id === previewState.charId);
    const nextIdx = (idx + delta + characters.length) % characters.length;
    const ch = characters[nextIdx];
    previewState.charId = ch.id;
    previewChar.textContent = `${ch.name} • ${ch.price === 0 ? "Gratis" : ch.price + " pts"}`;
}

if (prevCharBtn) prevCharBtn.addEventListener("click", () => cyclePreviewCharacter(-1));
if (nextCharBtn) nextCharBtn.addEventListener("click", () => cyclePreviewCharacter(1));

function closeDeleteModal() {
    pendingDeleteName = "";
    if (confirmOverlay) confirmOverlay.classList.remove("open");
}

function executeDeleteProfile(name) {
    const map = loadProfilesMap();
    if (!(name in map)) return;

    delete map[name];
    saveProfilesMap(map);

    if (currentPlayerName.toLowerCase() === name.toLowerCase()) {
        currentPlayerName = "";
        activePlayerLabel.textContent = "-";
    }
    if (normalizeName(playerNameInput.value).toLowerCase() === name.toLowerCase()) {
        playerNameInput.value = "";
    }

    renderSavedProfiles();
    updateProfilePreview();
}

function deleteProfile(name) {
    const map = loadProfilesMap();
    if (!(name in map)) return;

    pendingDeleteName = name;
    confirmMessage.textContent = `Hapus profil "${name}" beserta poin dan karakternya?`;
    confirmOverlay.classList.add("open");
}

if (cancelDeleteBtn) cancelDeleteBtn.addEventListener("click", closeDeleteModal);
if (confirmDeleteBtn) {
    confirmDeleteBtn.addEventListener("click", () => {
        const target = pendingDeleteName;
        closeDeleteModal();
        if (target) executeDeleteProfile(target);
    });
}
if (confirmOverlay) {
    confirmOverlay.addEventListener("click", (e) => {
        if (e.target === confirmOverlay) closeDeleteModal();
    });
}

function renderSavedProfiles(highlightName = "") {
    const map = loadProfilesMap();
    const names = Object.keys(map);
    profileChips.innerHTML = "";

    if (names.length === 0) {
        savedProfilesWrap.style.display = "none";
        return;
    }

    savedProfilesWrap.style.display = "block";
    names.forEach((name) => {
        const data = map[name] || {};

        const wrap = document.createElement("div");
        wrap.className = "profile-chip-wrap";

        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "profile-chip";
        chip.textContent = `${name} • ${data.points ?? 0} pts • Babak ${data.level ?? 1}`;
        chip.addEventListener("click", () => {
            playerNameInput.value = name;
            updateProfilePreview();
            loginAsPlayer(name);
        });

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "profile-delete-btn";
        delBtn.title = `Hapus profil ${name}`;
        delBtn.setAttribute("aria-label", `Hapus profil ${name}`);
        delBtn.textContent = "×";
        delBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            deleteProfile(name);
        });

        wrap.appendChild(chip);
        wrap.appendChild(delBtn);
        profileChips.appendChild(wrap);
    });

    if (highlightName) {
        playerNameInput.value = highlightName;
    }
}

function updateProfilePreview() {
    const name = normalizeName(playerNameInput.value);
    if (!name) {
        profileStatus.textContent = "";
        updatePreviewCard("", null);
        return;
    }
    const map = loadProfilesMap();
    const foundKey = Object.keys(map).find((k) => k.toLowerCase() === name.toLowerCase());

    if (foundKey) {
        const p = map[foundKey] || {};
        profileStatus.textContent = `Profil ditemukan: ${foundKey} (Poin: ${p.points ?? 0}, Babak: ${p.level ?? 1}, Karakter: ${p.ownedCharacters?.length || 1}/${characters.length})`;
        profileStatus.style.color = "#4ade80";
        updatePreviewCard(foundKey, p);
    } else {
        profileStatus.textContent = `Profil baru "${name}" — mulai dari 0 poin & Babak 1.`;
        profileStatus.style.color = "#facc15";
        updatePreviewCard(name, null);
    }
}

playerNameInput.addEventListener("input", updateProfilePreview);

window.addEventListener("keydown", (e) => {
    if (confirmOverlay && confirmOverlay.classList.contains("open")) {
        if (e.code === "Escape") closeDeleteModal();
        return;
    }
    if (!isLoggedIn) return;
    unlockAudio();
    if (e.code === "KeyM") toggleMute();
    if (e.code === "KeyT" && !gameOver) isShopOpen = !isShopOpen;
    if (isShopOpen && (e.code === "Tab" || e.code === "KeyQ")) {
        e.preventDefault();
        shopTab = shopTab === "characters" ? "items" : "characters";
    }

    if (isShopOpen && ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8"].includes(e.code)) {
        const idx = Number(e.code.replace("Digit", "")) - 1;
        if (shopTab === "characters") {
            selectOrBuyCharacter(idx);
        } else {
            toggleOrBuyShopItem(idx);
        }
    }

    if (!isShopOpen && !gameOver && (e.code === "KeyF" || e.code === "Enter")) {
        shootWeapon();
    }

    keys[e.code] = true;
});
window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
});

// Web Audio API
let audioCtx = null;
let masterGain = null;
let bgmTimer = null;
let bgmStep = 0;

function unlockAudio() {
    try {
        if (!audioCtx) {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (AudioContextClass) {
                audioCtx = new AudioContextClass();
                masterGain = audioCtx.createGain();
                masterGain.gain.value = isMuted ? 0 : 1;
                masterGain.connect(audioCtx.destination);
            }
        }
        if (audioCtx && audioCtx.state === "suspended") {
            audioCtx.resume().catch(() => {});
        }
        if (audioCtx && isLoggedIn && !gameOver && !bgmTimer) {
            startBGM();
        }
    } catch {
        // Abaikan jika audio diblokir
    }
}

function toggleMute() {
    isMuted = !isMuted;
    if (masterGain && audioCtx) {
        masterGain.gain.setTargetAtTime(isMuted ? 0 : 1, audioCtx.currentTime, 0.02);
    }
}

function playBeep({ freq = 440, endFreq = null, duration = 0.1, type = "square", volume = 0.08, delay = 0, isBGM = false }) {
    if (!audioCtx || !masterGain) return;
    if (!isBGM && isMuted) return;

    const now = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(masterGain);

    osc.start(now);
    osc.stop(now + duration + 0.02);
}

const dayMelody = [
    392.00, 0, 523.25, 0, 659.25, 0, 587.33, 523.25,
    392.00, 0, 440.00, 0, 493.88, 0, 523.25, 0
];

const nightMelody = [
    220.00, 261.63, 293.66, 261.63, 220.00, 0, 196.00, 220.00,
    246.94, 293.66, 329.63, 293.66, 220.00, 0, 164.81, 0
];

function startBGM() {
    if (bgmTimer) return;
    const tempoMs = 190;
    bgmTimer = setInterval(() => {
        if (!audioCtx || !isLoggedIn || gameOver || isShopOpen || audioCtx.state !== "running") return;

        const lvlData = getLevelData(currentLevel);
        const isNight = lvlData.isNight;
        const melody = isNight ? nightMelody : dayMelody;
        const note = melody[bgmStep % melody.length];

        if (note > 0) {
            playBeep({
                freq: note,
                duration: 0.14,
                type: isNight ? "sawtooth" : "triangle",
                volume: isNight ? 0.02 : 0.028,
                isBGM: true
            });
        }

        if (bgmStep % 2 === 0) {
            playBeep({
                freq: isNight ? 110 : 130.81,
                duration: 0.16,
                type: "sine",
                volume: 0.03,
                isBGM: true
            });
        }

        bgmStep++;
    }, tempoMs);
}

function stopBGM() {
    if (bgmTimer) {
        clearInterval(bgmTimer);
        bgmTimer = null;
    }
}

function playJumpSound() {
    playBeep({ freq: 280, endFreq: 560, duration: 0.12, type: "square", volume: 0.06 });
}
function playCoinSound() {
    playBeep({ freq: 987.77, duration: 0.07, type: "triangle", volume: 0.09, delay: 0 });
    playBeep({ freq: 1318.51, duration: 0.14, type: "triangle", volume: 0.09, delay: 0.065 });
}
function playStompSound() {
    playBeep({ freq: 420, endFreq: 140, duration: 0.11, type: "square", volume: 0.07 });
}
function playShootSound(isPlasma = false) {
    playBeep({
        freq: isPlasma ? 880 : 620,
        endFreq: isPlasma ? 160 : 210,
        duration: isPlasma ? 0.14 : 0.08,
        type: isPlasma ? "sawtooth" : "square",
        volume: 0.065
    });
}
function playGameOverSound() {
    playBeep({ freq: 320, endFreq: 95, duration: 0.35, type: "sawtooth", volume: 0.08 });
}
function playWinLevelSound() {
    playBeep({ freq: 523.25, duration: 0.09, type: "triangle", volume: 0.08, delay: 0 });
    playBeep({ freq: 659.25, duration: 0.09, type: "triangle", volume: 0.08, delay: 0.09 });
    playBeep({ freq: 783.99, duration: 0.18, type: "triangle", volume: 0.08, delay: 0.18 });
}
function playBuySound() {
    playBeep({ freq: 659.25, duration: 0.07, type: "square", volume: 0.06, delay: 0 });
    playBeep({ freq: 880.00, duration: 0.07, type: "square", volume: 0.06, delay: 0.07 });
    playBeep({ freq: 1046.5, duration: 0.15, type: "square", volume: 0.06, delay: 0.14 });
}

// ==========================================
// 8 KARAKTER
// ==========================================
const characters = [
    {
        id: "classic", name: "Merah (Klasik)", price: 0,
        hatColor: "#d82800", shirtColor: "#d82800", overallColor: "#2038ec",
        speed: 4.0, jumpPower: -11.0, maxJumps: 1, magnet: false,
        skin: "none", weapon: null, cooldown: 0,
        desc: "Standar | 1x Lompat"
    },
    {
        id: "agile", name: "Hijau (Lincah)", price: 250,
        hatColor: "#00a800", shirtColor: "#3cb800", overallColor: "#005800",
        speed: 4.8, jumpPower: -11.6, maxJumps: 1, magnet: false,
        skin: "scarf", weapon: null, cooldown: 0,
        desc: "Skin Syal | Lari Cepat + Lompat Tinggi"
    },
    {
        id: "jumper", name: "Biru (Pelompat)", price: 600,
        hatColor: "#0078f8", shirtColor: "#3cbcFC", overallColor: "#0f2454",
        speed: 5.1, jumpPower: -12.6, maxJumps: 1, magnet: false,
        skin: "visor", weapon: null, cooldown: 0,
        desc: "Skin Kacamata | Lompatan Super Tinggi"
    },
    {
        id: "ninja", name: "Ungu (Ninja)", price: 1100,
        hatColor: "#940084", shirtColor: "#b800b8", overallColor: "#2b0d38",
        speed: 5.7, jumpPower: -12.8, maxJumps: 2, magnet: false,
        skin: "headband", weapon: null, cooldown: 0,
        desc: "Skin Ikat Kepala | Double Jump (2x Lompat)"
    },
    {
        id: "gunner", name: "Oranye (Penembak)", price: 1800,
        hatColor: "#ea580c", shirtColor: "#fb923c", overallColor: "#431407",
        speed: 5.8, jumpPower: -12.8, maxJumps: 2, magnet: false,
        skin: "pistol", weapon: "pistol", cooldown: 22,
        desc: "Skin Pistol [F] | 2x Lompat + Tembak"
    },
    {
        id: "cyber", name: "Cyan (Siber)", price: 2700,
        hatColor: "#0891b2", shirtColor: "#22d3ee", overallColor: "#164e63",
        speed: 6.2, jumpPower: -13.1, maxJumps: 2, magnet: false,
        skin: "blaster", weapon: "blaster", cooldown: 13,
        desc: "Skin Blaster [F] | Tembak Cepat + 2x Lompat"
    },
    {
        id: "knight", name: "Hitam (Kesatria)", price: 3800,
        hatColor: "#1e293b", shirtColor: "#475569", overallColor: "#090d16",
        speed: 6.4, jumpPower: -13.4, maxJumps: 2, magnet: true,
        skin: "laser_sword", weapon: "laser", cooldown: 11,
        desc: "Skin Laser + Pedang [F] | Magnet Koin"
    },
    {
        id: "legend", name: "Emas (Legenda)", price: 5200,
        hatColor: "#fcb000", shirtColor: "#f8d800", overallColor: "#884e00",
        speed: 6.9, jumpPower: -13.8, maxJumps: 3, magnet: true,
        skin: "crown_cannon", weapon: "plasma", cooldown: 9,
        desc: "Skin Mahkota + Meriam [F] | 3x Lompat + Magnet"
    }
];

// ==========================================
// ITEM MEWAH & PET (Harga Poin Tinggi)
// ==========================================
const shopItems = [
    {
        id: "royal_crown",
        name: "Mahkota Raja Emas",
        price: 3500,
        color: "#facc15",
        desc: "Mahkota di kepala + Bonus +2 Poin setiap ambil koin"
    },
    {
        id: "angel_wings",
        name: "Sayap Malaikat",
        price: 5500,
        color: "#e0f2fe",
        desc: "Sayap berkilau di punggung + Tambah +1 Ekstra Lompatan"
    },
    {
        id: "thunder_aura",
        name: "Aura Perisai Petir",
        price: 7500,
        color: "#38bdf8",
        desc: "Cincin petir + Menahan 1x tabrakan musuh/api tiap babak"
    },
    {
        id: "dragon_pet",
        name: "Pet Naga Api Mini",
        price: 10000,
        color: "#fb923c",
        desc: "Pet naga terbang mengikuti & otomatis menembak musuh"
    }
];

let ownedCharacters = ["classic"];
let selectedCharId = "classic";
let ownedItems = [];
let equippedItems = [];
let shieldHitsLeft = 0;
let petState = { x: 40, y: 230, shootTimer: 0 };

let points = 0;
let levelStartPoints = 0;
let shootCooldownTimer = 0;
let bullets = [];

function hasEquippedItem(itemId) {
    return equippedItems.includes(itemId);
}

// Efek visual
let shakeTimer = 0;
let shakeIntensity = 0;
let floatingTexts = [];
let muzzleFlashes = [];

// Mode bawah air (Babak 50–99)
let isUnderwaterLevel = false;
let underwaterObstacles = [];
let waterBubbles = Array.from({ length: 24 }, (_, i) => ({
    x: (i * 37) % 800,
    y: (i * 29) % 400,
    r: 2 + (i % 4),
    speed: 0.6 + (i % 3) * 0.35
}));

// Mode dunia lava (Babak 100+)
let isLavaLevel = false;
let lavaMonsters = [];
let lavaFireballs = [];
let lavaEmbers = Array.from({ length: 28 }, (_, i) => ({
    x: (i * 31) % 800,
    y: (i * 23) % 400,
    r: 2 + (i % 3),
    vy: -(0.7 + (i % 4) * 0.35),
    vx: ((i % 3) - 1) * 0.35
}));

function triggerShake(intensity = 4, duration = 8) {
    shakeIntensity = Math.max(shakeIntensity, intensity);
    shakeTimer = Math.max(shakeTimer, duration);
}

function spawnFloatingText(x, y, text, color = "#fde047") {
    floatingTexts.push({
        x, y, text, color,
        vy: -1.35,
        life: 38,
        maxLife: 38
    });
}

function updateEffects() {
    if (shakeTimer > 0) {
        shakeTimer--;
        if (shakeTimer === 0) shakeIntensity = 0;
    }

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        ft.y += ft.vy;
        ft.life--;
        if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    for (let i = muzzleFlashes.length - 1; i >= 0; i--) {
        muzzleFlashes[i].life--;
        if (muzzleFlashes[i].life <= 0) muzzleFlashes.splice(i, 1);
    }
}

function drawMuzzleFlashes() {
    muzzleFlashes.forEach((mf) => {
        ctx.save();
        ctx.globalAlpha = mf.life / mf.maxLife;
        ctx.fillStyle = mf.color;
        const size = mf.size * (0.7 + 0.5 * (mf.life / mf.maxLife));
        ctx.fillRect(Math.round(mf.x - size / 2), Math.round(mf.y - size / 2), Math.round(size), Math.round(size));
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(Math.round(mf.x - size / 4), Math.round(mf.y - size / 4), Math.round(size / 2), Math.round(size / 2));
        ctx.restore();
    });
}

function drawFloatingTexts() {
    ctx.save();
    ctx.font = "bold 14px monospace";
    ctx.textAlign = "center";
    floatingTexts.forEach((ft) => {
        const alpha = Math.max(0, ft.life / ft.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = "#000000";
        ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
    });
    ctx.restore();
}

// Helper 2.5D
function drawRoundRect(targetCtx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    targetCtx.beginPath();
    targetCtx.moveTo(x + radius, y);
    targetCtx.arcTo(x + w, y, x + w, y + h, radius);
    targetCtx.arcTo(x + w, y + h, x, y + h, radius);
    targetCtx.arcTo(x, y + h, x, y, radius);
    targetCtx.arcTo(x, y, x + w, y, radius);
    targetCtx.closePath();
}

function shadeHex(hex, percent) {
    const clean = hex.replace("#", "");
    const num = parseInt(clean.length === 3 ? clean.split("").map(c => c + c).join("") : clean, 16);
    const amt = Math.round(2.55 * percent);
    const r = Math.min(255, Math.max(0, (num >> 16) + amt));
    const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00ff) + amt));
    const b = Math.min(255, Math.max(0, (num & 0x0000ff) + amt));
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

function drawGroundShadow(entity, platforms) {
    let nearestY = null;
    platforms.forEach((p) => {
        const withinX = entity.x + entity.width > p.x && entity.x < p.x + p.width;
        if (withinX && p.y >= entity.y + entity.height - 4) {
            if (nearestY === null || p.y < nearestY) nearestY = p.y;
        }
    });
    if (nearestY === null) return;

    const dist = Math.max(0, nearestY - (entity.y + entity.height));
    const scale = Math.max(0.25, 1 - dist / 180);
    ctx.save();
    ctx.fillStyle = `rgba(0, 0, 0, ${0.35 * scale})`;
    ctx.beginPath();
    ctx.ellipse(
        entity.x + entity.width / 2,
        nearestY + 2,
        (entity.width * 0.55) * scale,
        5 * scale,
        0, 0, Math.PI * 2
    );
    ctx.fill();
    ctx.restore();
}

function renderCharacterSprite(targetCtx, ch, options = {}) {
    const {
        cx = 0,
        bottomY = 0,
        dir = 1,
        scaleX = 1,
        scaleY = 1,
        bob = 0,
        swing = 4,
        speedRatio = 0,
        wavePhase = frameCount * 0.25,
        showItems = true
    } = options;

    const hatDark = shadeHex(ch.hatColor, -28);
    const hatLight = shadeHex(ch.hatColor, 28);
    const suitDark = shadeHex(ch.overallColor, -25);
    const suitLight = shadeHex(ch.overallColor, 22);

    targetCtx.save();
    targetCtx.translate(cx, bottomY);
    targetCtx.scale(scaleX * dir, scaleY);

    if (showItems && hasEquippedItem("angel_wings")) {
        const flap = Math.sin(wavePhase * 1.4) * 5;
        targetCtx.fillStyle = "#f8fafc";
        targetCtx.strokeStyle = "#38bdf8";
        targetCtx.lineWidth = 2;
        targetCtx.beginPath();
        targetCtx.moveTo(-8, -24 + bob);
        targetCtx.quadraticCurveTo(-34, -44 + flap, -26, -14 + flap);
        targetCtx.quadraticCurveTo(-18, -12, -8, -16 + bob);
        targetCtx.closePath();
        targetCtx.fill();
        targetCtx.stroke();
    }

    if (ch.skin === "scarf" || ch.skin === "headband" || ch.skin === "crown_cannon") {
        const wave = Math.sin(wavePhase) * 4;
        const capeGrad = targetCtx.createLinearGradient(-12, -26, -32, -8);
        capeGrad.addColorStop(0, ch.shirtColor);
        capeGrad.addColorStop(1, hatDark);
        targetCtx.fillStyle = capeGrad;
        targetCtx.beginPath();
        targetCtx.moveTo(-6, -27 + bob);
        targetCtx.lineTo(-28 - speedRatio * 8, -18 + wave);
        targetCtx.lineTo(-22 - speedRatio * 6, -6 + wave);
        targetCtx.lineTo(-6, -12 + bob);
        targetCtx.closePath();
        targetCtx.fill();
        targetCtx.strokeStyle = "#090d16";
        targetCtx.lineWidth = 2;
        targetCtx.stroke();
    }

    const drawLeg = (offsetX, isFront) => {
        targetCtx.fillStyle = isFront ? "#7c2d12" : "#451a03";
        drawRoundRect(targetCtx, offsetX, -10 + (isFront ? -swing * 0.35 : swing * 0.35), 10, 10, 3);
        targetCtx.fill();
        targetCtx.strokeStyle = "#090d16";
        targetCtx.lineWidth = 2;
        targetCtx.stroke();
    };
    drawLeg(-11 - swing * 0.4, false);
    drawLeg(1 + swing * 0.4, true);

    const bodyGrad = targetCtx.createLinearGradient(-13, -27, 13, -27);
    bodyGrad.addColorStop(0, suitDark);
    bodyGrad.addColorStop(0.55, ch.overallColor);
    bodyGrad.addColorStop(1, suitLight);
    targetCtx.fillStyle = bodyGrad;
    drawRoundRect(targetCtx, -12, -26 + bob, 24, 17, 5);
    targetCtx.fill();
    targetCtx.strokeStyle = "#090d16";
    targetCtx.lineWidth = 2;
    targetCtx.stroke();

    targetCtx.fillStyle = ch.shirtColor;
    drawRoundRect(targetCtx, -14, -27 + bob, 28, 8, 4);
    targetCtx.fill();
    targetCtx.stroke();

    targetCtx.fillStyle = "#fca044";
    drawRoundRect(targetCtx, -11, -39 + bob, 22, 14, 5);
    targetCtx.fill();
    targetCtx.fillStyle = "rgba(124, 45, 18, 0.28)";
    targetCtx.fillRect(-10, -29 + bob, 20, 4);
    targetCtx.strokeStyle = "#090d16";
    targetCtx.stroke();

    targetCtx.fillStyle = "#090d16";
    targetCtx.fillRect(3, -35 + bob, 4, 6);
    targetCtx.fillStyle = "#ffffff";
    targetCtx.fillRect(4, -35 + bob, 2, 2);

    const hatGrad = targetCtx.createLinearGradient(-13, -47, 15, -47);
    hatGrad.addColorStop(0, hatDark);
    hatGrad.addColorStop(0.6, ch.hatColor);
    hatGrad.addColorStop(1, hatLight);
    targetCtx.fillStyle = hatGrad;
    drawRoundRect(targetCtx, -12, -46 + bob, 24, 10, 5);
    targetCtx.fill();
    targetCtx.fillRect(2, -40 + bob, 16, 4);
    targetCtx.strokeStyle = "#090d16";
    targetCtx.stroke();

    targetCtx.strokeStyle = "rgba(255, 255, 255, 0.38)";
    targetCtx.lineWidth = 1.5;
    targetCtx.beginPath();
    targetCtx.moveTo(-9, -44 + bob);
    targetCtx.lineTo(9, -44 + bob);
    targetCtx.stroke();

    if (ch.skin === "crown_cannon" || (showItems && hasEquippedItem("royal_crown"))) {
        targetCtx.fillStyle = "#facc15";
        targetCtx.beginPath();
        targetCtx.moveTo(-9, -46 + bob);
        targetCtx.lineTo(-6, -56 + bob);
        targetCtx.lineTo(0, -49 + bob);
        targetCtx.lineTo(6, -57 + bob);
        targetCtx.lineTo(10, -46 + bob);
        targetCtx.closePath();
        targetCtx.fill();
        targetCtx.strokeStyle = "#090d16";
        targetCtx.lineWidth = 2;
        targetCtx.stroke();

        targetCtx.fillStyle = "#ef4444";
        targetCtx.fillRect(-1, -51 + bob, 3, 3);
    }

    if (ch.skin === "visor") {
        targetCtx.fillStyle = "#38bdf8";
        drawRoundRect(targetCtx, 2, -36 + bob, 12, 5, 2);
        targetCtx.fill();
    }

    if (ch.weapon) {
        targetCtx.fillStyle = ch.weapon === "plasma" ? "#f59e0b" : "#334155";
        drawRoundRect(targetCtx, 8, -24 + bob, 17, 7, 2);
        targetCtx.fill();
        targetCtx.strokeStyle = "#090d16";
        targetCtx.lineWidth = 2;
        targetCtx.stroke();
        targetCtx.fillStyle = ch.weapon === "plasma" ? "#fef08a" : "#22d3ee";
        targetCtx.fillRect(21, -22 + bob, 5, 3);
    }

    targetCtx.restore();
}

function drawDimensionCharacter(ch, p) {
    drawGroundShadow(p, activePlatforms);

    const dir = p.facing || 1;
    const speedRatio = Math.min(1, Math.abs(p.vx) / Math.max(1, p.speed));
    const bob = p.grounded ? Math.sin(p.walkFrame * 1.4) * 2.2 * speedRatio : 0;
    const swing = p.grounded ? Math.sin(p.walkFrame) * 6 * speedRatio : 4;

    let scaleX = 1;
    let scaleY = 1;
    if (!p.grounded) {
        scaleY = p.vy < 0 ? 1.12 : 0.92;
        scaleX = p.vy < 0 ? 0.9 : 1.08;
    }

    if (hasEquippedItem("thunder_aura") && shieldHitsLeft > 0) {
        ctx.save();
        ctx.strokeStyle = frameCount % 10 < 5 ? "#38bdf8" : "#fef08a";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p.x + p.width / 2, p.y + p.height / 2, 27 + Math.sin(frameCount * 0.2) * 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }

    renderCharacterSprite(ctx, ch, {
        cx: p.x + p.width / 2,
        bottomY: p.y + p.height,
        dir,
        scaleX,
        scaleY,
        bob,
        swing,
        speedRatio,
        wavePhase: frameCount * (isUnderwaterLevel ? 0.14 : 0.25),
        showItems: true
    });
}

function drawDragonPet() {
    if (!hasEquippedItem("dragon_pet")) return;
    const x = Math.round(petState.x);
    const y = Math.round(petState.y);
    const flap = Math.sin(frameCount * 0.35) * 6;

    ctx.save();
    ctx.strokeStyle = "#090d16";
    ctx.lineWidth = 2;

    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.moveTo(x + 10, y + 10);
    ctx.lineTo(x + 2, y - 4 + flap);
    ctx.lineTo(x + 16, y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f97316";
    drawRoundRect(ctx, x + 4, y + 6, 20, 14, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ea580c";
    drawRoundRect(ctx, x + 16, y + 2, 12, 11, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fef08a";
    ctx.fillRect(x + 23, y + 5, 3, 3);
    ctx.restore();
}

function drawPreviewCharacter() {
    if (!previewCtx || !previewCanvas) return;
    const w = previewCanvas.width;
    const h = previewCanvas.height;
    const groundY = 92;

    const ch = characters.find(c => c.id === previewState.charId) || characters[0];
    const bob = Math.sin(frameCount * 0.08) * 1.6;

    const skyGrad = previewCtx.createLinearGradient(0, 0, 0, groundY);
    skyGrad.addColorStop(0, "#60a5fa");
    skyGrad.addColorStop(1, "#2563eb");
    previewCtx.fillStyle = skyGrad;
    previewCtx.fillRect(0, 0, w, groundY);

    previewCtx.fillStyle = "#16a34a";
    previewCtx.fillRect(0, groundY, w, h - groundY);
    previewCtx.fillStyle = "#14532d";
    previewCtx.fillRect(0, groundY, w, 4);

    previewCtx.fillStyle = "rgba(0, 0, 0, 0.35)";
    previewCtx.beginPath();
    previewCtx.ellipse(w / 2, groundY + 2, 22, 5, 0, 0, Math.PI * 2);
    previewCtx.fill();

    renderCharacterSprite(previewCtx, ch, {
        cx: w / 2 + 4,
        bottomY: groundY,
        dir: 1,
        scaleX: 1.05,
        scaleY: 1.05,
        bob,
        swing: 2,
        speedRatio: 0.2,
        wavePhase: frameCount * 0.16,
        showItems: false
    });
}

function saveProgress() {
    if (!currentPlayerName) return;
    const map = loadProfilesMap();
    map[currentPlayerName] = {
        points,
        level: currentLevel,
        ownedCharacters,
        selectedCharId,
        ownedItems,
        equippedItems,
        updatedAt: Date.now()
    };
    saveProfilesMap(map);
}

function getActiveCharacter() {
    return characters.find(c => c.id === selectedCharId) || characters[0];
}

function selectOrBuyCharacter(idx) {
    const ch = characters[idx];
    if (!ch) return;

    if (ownedCharacters.includes(ch.id)) {
        selectedCharId = ch.id;
        applyCharacterStats();
        saveProgress();
        playJumpSound();
    } else if (points >= ch.price) {
        points -= ch.price;
        levelStartPoints = points;
        ownedCharacters.push(ch.id);
        selectedCharId = ch.id;
        applyCharacterStats();
        saveProgress();
        playBuySound();
    } else {
        spawnFloatingText(400, 96 + idx * 36, "POIN KURANG", "#f87171");
        triggerShake(2.5, 5);
    }
}

function toggleOrBuyShopItem(idx) {
    const item = shopItems[idx];
    if (!item) return;

    if (ownedItems.includes(item.id)) {
        if (equippedItems.includes(item.id)) {
            equippedItems = equippedItems.filter(id => id !== item.id);
        } else {
            equippedItems.push(item.id);
        }
        applyCharacterStats();
        if (item.id === "thunder_aura" && hasEquippedItem("thunder_aura")) {
            shieldHitsLeft = 1;
        }
        saveProgress();
        playJumpSound();
    } else if (points >= item.price) {
        points -= item.price;
        levelStartPoints = points;
        ownedItems.push(item.id);
        equippedItems.push(item.id);
        applyCharacterStats();
        if (item.id === "thunder_aura") shieldHitsLeft = 1;
        saveProgress();
        playBuySound();
    } else {
        spawnFloatingText(400, 110 + idx * 54, "POIN KURANG", "#f87171");
        triggerShake(2.5, 5);
    }
}

function shootWeapon() {
    const ch = getActiveCharacter();
    if (!ch.weapon || shootCooldownTimer > 0) return;

    shootCooldownTimer = ch.cooldown;
    const dir = player.facing;
    const startX = dir === 1 ? player.x + player.width + 6 : player.x - 16;
    const startY = player.y + 19;

    const specs = {
        pistol: { speed: 9.5, w: 10, h: 5, color: "#facc15", pierce: false },
        blaster: { speed: 11.5, w: 14, h: 5, color: "#22d3ee", pierce: false },
        laser: { speed: 13.5, w: 18, h: 6, color: "#f43f5e", pierce: false },
        plasma: { speed: 14.5, w: 22, h: 12, color: "#fde047", pierce: true }
    }[ch.weapon];

    bullets.push({
        x: startX, y: startY,
        vx: specs.speed * dir,
        width: specs.w, height: specs.h,
        color: specs.color, pierce: specs.pierce, life: 65
    });

    muzzleFlashes.push({
        x: startX + (dir === 1 ? 2 : specs.w - 2),
        y: startY + specs.h / 2,
        size: ch.weapon === "plasma" ? 22 : 14,
        color: specs.color,
        life: 5, maxLife: 5
    });
    if (ch.weapon === "plasma") triggerShake(3, 6);

    playShootSound(ch.weapon === "plasma" || ch.weapon === "laser");
}

const player = {
    x: 50, y: 250, width: 30, height: 40,
    vx: 0, vy: 0, speed: 4, jumpPower: -11, gravity: 0.5,
    grounded: false, jumpsLeft: 1, jumpPressed: false,
    facing: 1, walkFrame: 0
};

function getEffectiveMaxJumps() {
    const ch = getActiveCharacter();
    return ch.maxJumps + (hasEquippedItem("angel_wings") ? 1 : 0);
}

function applyCharacterStats() {
    const ch = getActiveCharacter();
    player.speed = ch.speed;
    player.jumpPower = ch.jumpPower;
    player.jumpsLeft = getEffectiveMaxJumps();
}

let currentLevel = 1;
let gameOver = false;
let frameCount = 0;
let particles = [];
let finishFlag = { x: 720, y: 184, width: 30, height: 96, baseY: 280 };
let pipes = [];

const clouds = [
    { x: 90, y: 54, size: 1 },
    { x: 340, y: 84, size: 0.85 },
    { x: 600, y: 48, size: 1.15 }
];

const stars = Array.from({ length: 40 }, () => ({
    x: Math.floor(Math.random() * 800),
    y: Math.floor(Math.random() * 210),
    r: Math.random() > 0.5 ? 3 : 2
}));

const baseLevels = {
    1: {
        sky: "#6888fc", hill: "#00a800", hillDot: "#005800", isNight: false,
        platforms: [
            { x: 0, y: 350, width: 800, height: 50, type: "ground" },
            { x: 240, y: 256, width: 128, height: 32, type: "brick" },
            { x: 450, y: 184, width: 160, height: 32, type: "brick" },
            { x: 640, y: 280, width: 140, height: 32, type: "brick" }
        ],
        coins: [
            { x: 290, y: 215, radius: COIN_RADIUS, collected: false },
            { x: 500, y: 140, radius: COIN_RADIUS, collected: false },
            { x: 700, y: 235, radius: COIN_RADIUS, collected: false },
            { x: 400, y: 320, radius: COIN_RADIUS, collected: false }
        ],
        enemies: [{ x: 300, y: 320, width: 32, height: 30, vx: 1.5, minX: 220, maxX: 520, type: "koopa" }]
    },
    2: {
        sky: "#5c94fc", hill: "#00a800", hillDot: "#005800", isNight: false,
        platforms: [
            { x: 0, y: 350, width: 250, height: 50, type: "ground" },
            { x: 350, y: 350, width: 450, height: 50, type: "ground" },
            { x: 200, y: 260, width: 112, height: 32, type: "brick" },
            { x: 380, y: 190, width: 112, height: 32, type: "brick" },
            { x: 580, y: 124, width: 150, height: 32, type: "brick" }
        ],
        coins: [
            { x: 240, y: 220, radius: COIN_RADIUS, collected: false },
            { x: 430, y: 150, radius: COIN_RADIUS, collected: false },
            { x: 640, y: 80, radius: COIN_RADIUS, collected: false },
            { x: 500, y: 320, radius: COIN_RADIUS, collected: false }
        ],
        enemies: [
            { x: 100, y: 320, width: 32, height: 30, vx: 2, minX: 0, maxX: 220, type: "koopa" },
            { x: 450, y: 320, width: 32, height: 30, vx: -2, minX: 380, maxX: 700, type: "goomba" }
        ]
    },
    3: {
        sky: "#e07038", hill: "#7e5109", hillDot: "#4a2e04", isNight: false,
        platforms: [
            { x: 0, y: 350, width: 170, height: 50, type: "ground" },
            { x: 220, y: 300, width: 128, height: 32, type: "brick" },
            { x: 170, y: 245, width: 112, height: 32, type: "brick" },
            { x: 410, y: 230, width: 144, height: 32, type: "brick" },
            { x: 610, y: 176, width: 170, height: 32, type: "brick" },
            { x: 180, y: 160, width: 112, height: 32, type: "brick" }
        ],
        coins: [
            { x: 235, y: 120, radius: COIN_RADIUS, collected: false },
            { x: 285, y: 260, radius: COIN_RADIUS, collected: false },
            { x: 480, y: 190, radius: COIN_RADIUS, collected: false },
            { x: 690, y: 135, radius: COIN_RADIUS, collected: false }
        ],
        enemies: [
            { x: 40, y: 320, width: 32, height: 30, vx: 1.8, minX: 0, maxX: 140, type: "koopa" },
            { x: 240, y: 270, width: 32, height: 30, vx: 1.8, minX: 220, maxX: 320, type: "goomba" },
            { x: 430, y: 200, width: 32, height: 30, vx: -2, minX: 410, maxX: 520, type: "koopa" }
        ]
    },
    4: {
        sky: "#141e30", hill: "#1f3a2e", hillDot: "#0e1d17", isNight: true,
        platforms: [
            { x: 0, y: 350, width: 180, height: 50, type: "ground" },
            { x: 250, y: 280, width: 112, height: 26, type: "moving", vx: 2, minX: 200, maxX: 420 },
            { x: 480, y: 200, width: 112, height: 26, type: "moving", vy: 1.5, minY: 140, maxY: 320 },
            { x: 660, y: 180, width: 140, height: 50, type: "ground" }
        ],
        coins: [
            { x: 305, y: 190, radius: COIN_RADIUS, collected: false },
            { x: 535, y: 110, radius: COIN_RADIUS, collected: false },
            { x: 700, y: 140, radius: COIN_RADIUS, collected: false },
            { x: 750, y: 140, radius: COIN_RADIUS, collected: false }
        ],
        enemies: [{ x: 670, y: 150, width: 32, height: 30, vx: 2, minX: 660, maxX: 770, type: "goomba" }]
    },
    5: {
        sky: "#24070c", hill: "#4a131c", hillDot: "#24070c", isNight: true,
        platforms: [
            { x: 0, y: 350, width: 130, height: 50, type: "ground" },
            { x: 180, y: 310, width: 96, height: 26, type: "moving", vx: 2.5, minX: 140, maxX: 320 },
            { x: 380, y: 250, width: 128, height: 32, type: "brick" },
            { x: 540, y: 220, width: 96, height: 26, type: "moving", vy: 2, minY: 120, maxY: 320 },
            { x: 670, y: 144, width: 125, height: 32, type: "brick" },
            { x: 350, y: 120, width: 112, height: 32, type: "brick" }
        ],
        coins: [
            { x: 250, y: 250, radius: COIN_RADIUS, collected: false },
            { x: 400, y: 80, radius: COIN_RADIUS, collected: false },
            { x: 440, y: 210, radius: COIN_RADIUS, collected: false },
            { x: 585, y: 90, radius: COIN_RADIUS, collected: false },
            { x: 735, y: 100, radius: COIN_RADIUS, collected: false }
        ],
        enemies: [
            { x: 390, y: 220, width: 32, height: 30, vx: 2.5, minX: 380, maxX: 470, type: "koopa" },
            { x: 680, y: 114, width: 32, height: 30, vx: -2.8, minX: 670, maxX: 770, type: "goomba" },
            { x: 360, y: 90, width: 32, height: 30, vx: 2, minX: 350, maxX: 420, type: "koopa" }
        ]
    }
};

function seededRandom(seed) {
    const x = Math.sin(seed * 9999.13) * 10000;
    return x - Math.floor(x);
}

const themes = [
    { sky: "#6888fc", hill: "#00a800", hillDot: "#005800", isNight: false },
    { sky: "#e07038", hill: "#7e5109", hillDot: "#4a2e04", isNight: false },
    { sky: "#141e30", hill: "#1f3a2e", hillDot: "#0e1d17", isNight: true },
    { sky: "#24070c", hill: "#4a131c", hillDot: "#24070c", isNight: true }
];

function generateLevel(lvl) {
    const theme = themes[(lvl - 1) % themes.length];
    const platforms = [{ x: 0, y: 350, width: 135, height: 50, type: "ground" }];
    const coins = [];
    const enemies = [];

    const difficulty = Math.min(1.6, (lvl - 1) / 30);
    const speedScale = 1 + Math.min(1.2, (lvl - 1) * 0.035);
    const numPlatforms = Math.max(3, 5 - Math.floor(lvl / 18) + (lvl % 2));
    let curX = 160;
    let curY = 300;

    for (let i = 0; i < numPlatforms; i++) {
        const r1 = seededRandom(lvl * 31 + i * 7);
        const r2 = seededRandom(lvl * 19 + i * 13);
        const width = Math.max(82, Math.floor(136 - difficulty * 28 + r1 * 22));
        const gap = 38 + Math.floor(r2 * (26 + difficulty * 16));
        curX = Math.min(800 - width - 12, curX + gap);
        curY = Math.max(132, Math.min(310, curY + (r1 > 0.5 ? -56 : 44)));

        const isMoving = i % 2 === 1 && lvl >= 6 && r2 > 0.32;
        const plat = { x: curX, y: curY, width, height: isMoving ? 26 : 32, type: isMoving ? "moving" : "brick" };

        if (isMoving) {
            if (r1 > 0.5) {
                plat.vx = (1.5 + difficulty * 1.1) * speedScale * (r2 > 0.5 ? 1 : -1);
                plat.minX = Math.max(135, curX - 45);
                plat.maxX = Math.min(790, curX + width + 45);
            } else {
                plat.vy = (1.2 + difficulty * 0.9) * speedScale * (r2 > 0.5 ? 1 : -1);
                plat.minY = Math.max(115, curY - 55);
                plat.maxY = Math.min(330, curY + 55);
            }
        }

        platforms.push(plat);
        coins.push({ x: plat.x + plat.width / 2, y: plat.y - 40, radius: COIN_RADIUS, collected: false });

        const maxEnemies = Math.min(6, 2 + Math.floor(lvl / 7));
        if (!isMoving && plat.width >= 96 && enemies.length < maxEnemies) {
            enemies.push({
                x: plat.x + 14, y: plat.y - 30, width: 32, height: 30,
                vx: (1.5 + difficulty * 1.2) * speedScale * (i % 2 === 0 ? 1 : -1),
                minX: plat.x, maxX: plat.x + plat.width,
                type: (lvl + i) % 2 === 0 ? "koopa" : "goomba"
            });
        }

        curX += width;
        if (curX > 650) break;
    }

    if (coins.length < 3) {
        coins.push({ x: 75, y: 290, radius: COIN_RADIUS, collected: false });
    }

    return { ...theme, platforms, coins, enemies };
}

function createUnderwaterObstacles(lvl) {
    const count = Math.min(7, 3 + Math.floor((lvl - 50) / 8));
    const list = [];
    for (let i = 0; i < count; i++) {
        list.push({
            x: 210 + i * 85,
            y: 95 + ((i * 53) % 210),
            baseY: 95 + ((i * 53) % 210),
            width: 30,
            height: 30,
            vx: (i % 2 === 0 ? -1 : 1) * (1.1 + Math.min(1.4, (lvl - 50) * 0.03)),
            phase: i * 1.15
        });
    }
    return list;
}

function createLavaMonsters(lvl) {
    const count = Math.min(6, 2 + Math.floor((lvl - 100) / 15));
    const list = [];
    for (let i = 0; i < count; i++) {
        const baseY = 120 + (i % 3) * 68;
        list.push({
            x: 240 + i * 95,
            y: baseY,
            baseY,
            width: 38,
            height: 36,
            vx: (i % 2 === 0 ? -1 : 1) * (1.5 + Math.min(1.6, (lvl - 100) * 0.02)),
            hp: 2,
            shootTimer: 70 + i * 35,
            phase: i * 1.2
        });
    }
    return list;
}

function getLevelData(lvl) {
    const speedScale = 1 + Math.min(1.25, (lvl - 1) * 0.03);

    if (lvl >= 100) {
        const base = generateLevel(lvl);
        return {
            ...base,
            sky: "#2a0707",
            hill: "#5c1111",
            hillDot: "#991b1b",
            isNight: true,
            isUnderwater: false,
            isLava: true,
            enemies: base.enemies.map((e) => ({ ...e, vx: e.vx * speedScale }))
        };
    }

    if (lvl >= 50) {
        const base = generateLevel(lvl);
        return {
            ...base,
            sky: "#0c4a6e",
            hill: "#0f766e",
            hillDot: "#115e59",
            isNight: false,
            isUnderwater: true,
            isLava: false,
            enemies: base.enemies.map((e) => ({ ...e, vx: e.vx * speedScale }))
        };
    }

    const normalized = ((lvl - 1) % 30) + 1;
    const base = lvl > 30 ? generateLevel(lvl) : (baseLevels[normalized] || generateLevel(lvl));

    return {
        ...base,
        isNight: base.isNight || lvl % 10 === 0,
        isUnderwater: false,
        isLava: false,
        enemies: base.enemies.map((e) => ({ ...e, vx: e.vx * speedScale }))
    };
}

function createFlyingEnemies(lvl) {
    if (lvl % 10 !== 0) return [];
    const tier = Math.floor(lvl / 10);
    const count = Math.min(6, 1 + tier);
    const list = [];

    for (let i = 0; i < count; i++) {
        const baseY = 105 + (i % 3) * 58;
        const speed = (2.1 + tier * 0.45 + i * 0.15) * (i % 2 === 0 ? -1 : 1);
        list.push({
            x: i % 2 === 0 ? 740 - i * 45 : 80 + i * 45,
            y: baseY,
            baseY,
            width: 34,
            height: 28,
            vx: speed,
            amp: 18 + Math.min(28, tier * 5),
            freq: 0.06 + Math.min(0.06, tier * 0.012),
            phase: i * 1.3
        });
    }
    return list;
}

function createFinishFlag(platforms) {
    const target = [...platforms]
        .filter((p) => p.width >= 80)
        .sort((a, b) => (b.x + b.width) - (a.x + a.width))[0] || platforms[platforms.length - 1];

    const flagHeight = 96;
    const flagX = Math.min(canvas.width - 46, Math.max(120, target.x + target.width - 36));
    return {
        x: flagX,
        y: target.y - flagHeight,
        width: 30,
        height: flagHeight,
        baseY: target.y
    };
}

function createPipes(platforms) {
    const ground = platforms.find((p) => p.type === "ground");
    if (!ground || ground.width < 120) return [];
    return [
        { x: 0, y: ground.y - 54, width: 52, height: 54, hasPlant: true }
    ];
}

function isRectOverlap(a, b) {
    return (
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y
    );
}

let activePlatforms = [];
let activeCoins = [];
let activeEnemies = [];
let activeFlyingEnemies = [];

function spawnParticles(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
        particles.push({
            x, y,
            vx: (Math.random() - 0.5) * 6,
            vy: (Math.random() - 0.7) * 6,
            life: 25 + Math.random() * 15,
            color, size: Math.random() > 0.5 ? 5 : 4
        });
    }
}

function loadLevel(lvl, isRetry = false) {
    currentLevel = Math.max(1, Number(lvl) || 1);
    bgmStep = 0;
    if (!isRetry) {
        levelStartPoints = points;
    } else {
        points = levelStartPoints;
    }

    player.x = 64;
    player.y = 250;
    player.vx = 0;
    player.vy = 0;
    player.facing = 1;
    player.jumpsLeft = getEffectiveMaxJumps();
    shieldHitsLeft = hasEquippedItem("thunder_aura") ? 1 : 0;
    petState = { x: player.x - 28, y: player.y - 14, shootTimer: 40 };

    particles = [];
    bullets = [];
    lavaFireballs = [];
    floatingTexts = [];
    muzzleFlashes = [];
    shootCooldownTimer = 0;

    const data = getLevelData(currentLevel);
    isUnderwaterLevel = Boolean(data.isUnderwater);
    isLavaLevel = Boolean(data.isLava);
    underwaterObstacles = isUnderwaterLevel ? createUnderwaterObstacles(currentLevel) : [];
    lavaMonsters = isLavaLevel ? createLavaMonsters(currentLevel) : [];
    activePlatforms = JSON.parse(JSON.stringify(data.platforms));
    activeCoins = JSON.parse(JSON.stringify(data.coins)).map((c) => ({ ...c, radius: COIN_RADIUS }));
    activeEnemies = JSON.parse(JSON.stringify(data.enemies));
    activeFlyingEnemies = createFlyingEnemies(currentLevel);
    finishFlag = createFinishFlag(activePlatforms);
    pipes = createPipes(activePlatforms);
    saveProgress();
}

function loginAsPlayer(rawName) {
    const clean = normalizeName(rawName);
    if (!clean) {
        profileStatus.textContent = "Silakan isi nama pemain terlebih dahulu.";
        profileStatus.style.color = "#f87171";
        playerNameInput.focus();
        return;
    }

    const map = loadProfilesMap();
    const matchedKey = Object.keys(map).find((k) => k.toLowerCase() === clean.toLowerCase());
    const finalName = matchedKey || clean;

    currentPlayerName = finalName;
    activePlayerLabel.textContent = finalName;

    if (matchedKey && map[matchedKey]) {
        const p = map[matchedKey];
        points = Number(p.points) || 0;
        ownedCharacters = Array.isArray(p.ownedCharacters) && p.ownedCharacters.length
            ? [...p.ownedCharacters]
            : ["classic"];
        selectedCharId = p.selectedCharId || "classic";
        ownedItems = Array.isArray(p.ownedItems) ? [...p.ownedItems] : [];
        equippedItems = Array.isArray(p.equippedItems) ? [...p.equippedItems] : [];
        currentLevel = Math.max(1, Number(p.level) || 1);
    } else {
        points = 0;
        ownedCharacters = ["classic"];
        selectedCharId = "classic";
        ownedItems = [];
        equippedItems = [];
        currentLevel = 1;
        map[finalName] = {
            points: 0,
            level: 1,
            ownedCharacters: ["classic"],
            selectedCharId: "classic",
            ownedItems: [],
            equippedItems: [],
            updatedAt: Date.now()
        };
        saveProfilesMap(map);
    }

    levelStartPoints = points;
    gameOver = false;
    isShopOpen = false;
    isLoggedIn = true;
    applyCharacterStats();
    loadLevel(currentLevel, false);

    loginOverlay.classList.add("hidden");
    unlockAudio();
}

loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    loginAsPlayer(playerNameInput.value);
});

startBtn.addEventListener("click", (e) => {
    e.preventDefault();
    loginAsPlayer(playerNameInput.value);
});

switchPlayerBtn.addEventListener("click", () => {
    saveProgress();
    stopBGM();
    isLoggedIn = false;
    isShopOpen = false;
    renderSavedProfiles(currentPlayerName);
    updateProfilePreview();
    loginOverlay.classList.remove("hidden");
    playerNameInput.focus();
});

function handlePlayerHit() {
    if (shieldHitsLeft > 0) {
        shieldHitsLeft--;
        triggerShake(6, 12);
        spawnParticles(player.x + 15, player.y + 20, "#38bdf8", 18);
        spawnFloatingText(player.x + 15, player.y - 10, "PERISAI!", "#38bdf8");
        player.vy = -7;
        return false;
    }
    triggerGameOver();
    return true;
}

function triggerGameOver() {
    if (!gameOver) {
        gameOver = true;
        triggerShake(8, 18);
        stopBGM();
        playGameOverSound();
    }
}

canvas.addEventListener("click", (e) => {
    if (!isLoggedIn) return;
    unlockAudio();
    const rect = canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * (canvas.width / rect.width);
    const my = (e.clientY - rect.top) * (canvas.height / rect.height);

    if (mx >= 475 && mx <= 605 && my >= 10 && my <= 40 && !gameOver) {
        isShopOpen = !isShopOpen;
        return;
    }

    if (isShopOpen) {
        if (my >= 44 && my <= 72) {
            if (mx >= 170 && mx <= 390) {
                shopTab = "characters";
                return;
            }
            if (mx >= 410 && mx <= 630) {
                shopTab = "items";
                return;
            }
        }

        if (shopTab === "characters") {
            for (let i = 0; i < characters.length; i++) {
                const boxY = 82 + i * 37;
                if (mx >= 110 && mx <= 690 && my >= boxY && my <= boxY + 32) {
                    selectOrBuyCharacter(i);
                    return;
                }
            }
        } else {
            for (let i = 0; i < shopItems.length; i++) {
                const boxY = 92 + i * 62;
                if (mx >= 110 && mx <= 690 && my >= boxY && my <= boxY + 54) {
                    toggleOrBuyShopItem(i);
                    return;
                }
            }
        }
    }
});

function updateDragonPet() {
    if (!hasEquippedItem("dragon_pet")) return;

    const targetX = player.x - player.facing * 26;
    const targetY = player.y - 16 + Math.sin(frameCount * 0.12) * 5;
    petState.x += (targetX - petState.x) * 0.14;
    petState.y += (targetY - petState.y) * 0.14;

    if (petState.shootTimer > 0) {
        petState.shootTimer--;
        return;
    }

    const allTargets = [...activeEnemies, ...activeFlyingEnemies, ...lavaMonsters];
    if (allTargets.length === 0) return;

    let nearest = null;
    let bestDist = 360;
    allTargets.forEach((t) => {
        const d = Math.hypot((t.x + t.width / 2) - petState.x, (t.y + t.height / 2) - petState.y);
        if (d < bestDist) {
            bestDist = d;
            nearest = t;
        }
    });

    if (nearest) {
        petState.shootTimer = 55;
        const dir = nearest.x >= petState.x ? 1 : -1;
        bullets.push({
            x: petState.x + 14,
            y: petState.y + 8,
            vx: dir * 10,
            width: 12,
            height: 8,
            color: "#fb923c",
            pierce: false,
            life: 55
        });
        playShootSound(false);
    }
}

function update() {
    frameCount++;
    updateEffects();
    if (shootCooldownTimer > 0) shootCooldownTimer--;

    clouds.forEach(c => {
        c.x += 0.25 * c.size;
        if (c.x > canvas.width + 80) c.x = -80;
    });

    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += isUnderwaterLevel ? 0.06 : 0.22;
        p.life--;
        if (p.life <= 0) particles.splice(i, 1);
    }

    if (!isLoggedIn || isShopOpen) return;

    if (gameOver) {
        if (keys["KeyR"]) {
            gameOver = false;
            loadLevel(currentLevel, true);
            startBGM();
        } else if (keys["KeyN"]) {
            gameOver = false;
            loadLevel(1, false);
            startBGM();
        }
        return;
    }

    activePlatforms.forEach(plat => {
        if (plat.vx) {
            plat.x += plat.vx;
            if (plat.x < plat.minX || plat.x + plat.width > plat.maxX) plat.vx *= -1;
        }
        if (plat.vy) {
            plat.y += plat.vy;
            if (plat.y < plat.minY || plat.y > plat.maxY) plat.vy *= -1;
        }
    });

    if (keys["ArrowLeft"] || keys["KeyA"]) {
        player.vx = -(isUnderwaterLevel ? player.speed * 0.85 : player.speed);
        player.facing = -1;
        player.walkFrame += isUnderwaterLevel ? 0.14 : 0.24;
    } else if (keys["ArrowRight"] || keys["KeyD"]) {
        player.vx = isUnderwaterLevel ? player.speed * 0.85 : player.speed;
        player.facing = 1;
        player.walkFrame += isUnderwaterLevel ? 0.14 : 0.24;
    } else {
        player.vx = 0;
        player.walkFrame = 0;
    }

    const wantJump = keys["ArrowUp"] || keys["Space"];
    if (isUnderwaterLevel) {
        if (wantJump && shootCooldownTimer === 0) {
            player.vy = Math.max(-5.8, player.vy - 1.35);
            if (frameCount % 8 === 0) playJumpSound();
        }
        if (keys["ArrowDown"] || keys["KeyS"]) {
            player.vy = Math.min(4.2, player.vy + 0.45);
        }
    } else if (wantJump && !player.jumpPressed && player.jumpsLeft > 0) {
        player.vy = player.jumpPower;
        player.grounded = false;
        player.jumpsLeft--;
        playJumpSound();
    }
    player.jumpPressed = wantJump;

    const prevBottom = player.y + player.height;
    const activeGravity = isUnderwaterLevel ? 0.16 : player.gravity;
    player.vy = (player.vy + activeGravity) * (isUnderwaterLevel ? 0.96 : 1);
    player.x += player.vx;
    player.y += player.vy;

    if (player.x < 0) player.x = 0;
    if (player.x + player.width > canvas.width) player.x = canvas.width - player.width;
    if (isUnderwaterLevel && player.y < 46) {
        player.y = 46;
        if (player.vy < 0) player.vy = 0;
    }

    player.grounded = false;
    activePlatforms.forEach(plat => {
        const withinX = player.x + player.width > plat.x && player.x < plat.x + plat.width;
        const landingOnTop =
            withinX &&
            player.vy >= 0 &&
            prevBottom <= plat.y + 8 &&
            player.y + player.height >= plat.y;

        if (landingOnTop) {
            player.y = plat.y - player.height;
            player.vy = 0;
            player.grounded = true;
            player.jumpsLeft = getEffectiveMaxJumps();
            if (plat.vx) player.x += plat.vx;
        }
    });

    updateDragonPet();

    if (isUnderwaterLevel) {
        waterBubbles.forEach((b) => {
            b.y -= b.speed;
            if (b.y < -10) {
                b.y = canvas.height + 10;
                b.x = Math.random() * canvas.width;
            }
        });

        for (let oi = underwaterObstacles.length - 1; oi >= 0; oi--) {
            const obs = underwaterObstacles[oi];
            obs.x += obs.vx;
            obs.y = obs.baseY + Math.sin(frameCount * 0.05 + obs.phase) * 18;
            if (obs.x < 70) { obs.x = 70; obs.vx = Math.abs(obs.vx); }
            if (obs.x + obs.width > canvas.width - 70) { obs.x = canvas.width - 70 - obs.width; obs.vx = -Math.abs(obs.vx); }

            if (isRectOverlap(player, obs)) {
                underwaterObstacles.splice(oi, 1);
                if (handlePlayerHit()) return;
            }
        }
    }

    if (isLavaLevel) {
        lavaEmbers.forEach((em) => {
            em.y += em.vy;
            em.x += em.vx + Math.sin(frameCount * 0.06 + em.r) * 0.35;
            if (em.y < -10) {
                em.y = canvas.height + 10;
                em.x = Math.random() * canvas.width;
            }
        });

        for (let mi = lavaMonsters.length - 1; mi >= 0; mi--) {
            const m = lavaMonsters[mi];
            m.x += m.vx;
            m.y = m.baseY + Math.sin(frameCount * 0.05 + m.phase) * 16;
            if (m.x < 80) { m.x = 80; m.vx = Math.abs(m.vx); }
            if (m.x + m.width > canvas.width - 80) { m.x = canvas.width - 80 - m.width; m.vx = -Math.abs(m.vx); }

            m.shootTimer--;
            if (m.shootTimer <= 0) {
                m.shootTimer = 115;
                const dir = player.x < m.x ? -1 : 1;
                lavaFireballs.push({
                    x: m.x + m.width / 2,
                    y: m.y + m.height / 2,
                    vx: dir * 3.6,
                    vy: (player.y - m.y) / 140,
                    width: 14,
                    height: 14,
                    life: 160
                });
            }

            if (isRectOverlap(player, m)) {
                if (player.vy > 0 && prevBottom <= m.y + 14) {
                    m.hp--;
                    player.vy = -8.5;
                    triggerShake(5, 8);
                    playStompSound();
                    if (m.hp <= 0) {
                        spawnParticles(m.x + 19, m.y + 18, "#fb923c", 20);
                        lavaMonsters.splice(mi, 1);
                        points += 120;
                        spawnFloatingText(m.x + 19, m.y, "+120", "#fdba74");
                        saveProgress();
                    } else {
                        spawnParticles(m.x + 19, m.y + 18, "#ef4444", 10);
                        spawnFloatingText(m.x + 19, m.y, "CRACK!", "#fca5a5");
                    }
                } else {
                    lavaMonsters.splice(mi, 1);
                    if (handlePlayerHit()) return;
                }
            }
        }

        for (let fi = lavaFireballs.length - 1; fi >= 0; fi--) {
            const fb = lavaFireballs[fi];
            fb.x += fb.vx;
            fb.y += fb.vy;
            fb.life--;
            if (isRectOverlap(player, fb)) {
                lavaFireballs.splice(fi, 1);
                if (handlePlayerHit()) return;
                continue;
            }
            if (fb.life <= 0 || fb.x < -30 || fb.x > canvas.width + 30) {
                lavaFireballs.splice(fi, 1);
            }
        }
    }

    for (let bi = bullets.length - 1; bi >= 0; bi--) {
        const b = bullets[bi];
        b.x += b.vx;
        b.life--;

        let hit = false;

        for (let ei = activeEnemies.length - 1; ei >= 0; ei--) {
            if (isRectOverlap(b, activeEnemies[ei])) {
                const dead = activeEnemies[ei];
                spawnParticles(dead.x + dead.width / 2, dead.y + dead.height / 2, b.color, 14);
                activeEnemies.splice(ei, 1);
                points += 40;
                spawnFloatingText(dead.x + 16, dead.y, "+40", "#fb923c");
                triggerShake(2.5, 5);
                saveProgress();
                playStompSound();
                hit = true;
                if (!b.pierce) break;
            }
        }

        if (!hit || b.pierce) {
            for (let fi = activeFlyingEnemies.length - 1; fi >= 0; fi--) {
                if (isRectOverlap(b, activeFlyingEnemies[fi])) {
                    const dead = activeFlyingEnemies[fi];
                    spawnParticles(dead.x + dead.width / 2, dead.y + dead.height / 2, "#f43f5e", 16);
                    activeFlyingEnemies.splice(fi, 1);
                    points += 60;
                    spawnFloatingText(dead.x + 16, dead.y, "+60", "#f43f5e");
                    triggerShake(4, 8);
                    saveProgress();
                    playStompSound();
                    hit = true;
                    if (!b.pierce) break;
                }
            }
        }

        if (isUnderwaterLevel && (!hit || b.pierce)) {
            for (let oi = underwaterObstacles.length - 1; oi >= 0; oi--) {
                if (isRectOverlap(b, underwaterObstacles[oi])) {
                    const dead = underwaterObstacles[oi];
                    spawnParticles(dead.x + 15, dead.y + 15, "#38bdf8", 12);
                    underwaterObstacles.splice(oi, 1);
                    points += 35;
                    spawnFloatingText(dead.x + 15, dead.y, "+35", "#7dd3fc");
                    saveProgress();
                    playStompSound();
                    hit = true;
                    if (!b.pierce) break;
                }
            }
        }

        if (isLavaLevel && (!hit || b.pierce)) {
            for (let mi = lavaMonsters.length - 1; mi >= 0; mi--) {
                const m = lavaMonsters[mi];
                if (isRectOverlap(b, m)) {
                    m.hp--;
                    hit = true;
                    if (m.hp <= 0) {
                        spawnParticles(m.x + 19, m.y + 18, "#f97316", 20);
                        lavaMonsters.splice(mi, 1);
                        points += 120;
                        spawnFloatingText(m.x + 19, m.y, "+120", "#fdba74");
                        triggerShake(5, 8);
                        saveProgress();
                    } else {
                        spawnParticles(b.x, b.y, "#fde047", 8);
                        spawnFloatingText(m.x + 19, m.y, "HIT", "#fde047");
                    }
                    playStompSound();
                    if (!b.pierce) break;
                }
            }
        }

        if (b.life <= 0 || b.x < -30 || b.x > canvas.width + 30 || (hit && !b.pierce)) {
            bullets.splice(bi, 1);
        }
    }

    const playerCenterX = player.x + player.width / 2;
    const playerCenterY = player.y + player.height / 2;
    const playerRadius = Math.max(player.width, player.height) * 0.45;
    const activeChar = getActiveCharacter();
    const coinReward = COIN_POINTS + (hasEquippedItem("royal_crown") ? 2 : 0);

    activeCoins.forEach(coin => {
        if (!coin.collected) {
            const r = coin.radius || COIN_RADIUS;
            const distX = playerCenterX - coin.x;
            const distY = playerCenterY - coin.y;
            const dist = Math.hypot(distX, distY);

            if (activeChar.magnet && dist < 150 && dist > 1) {
                coin.x += (distX / dist) * 5.0;
                coin.y += (distY / dist) * 5.0;
            }

            if (dist < r + playerRadius) {
                coin.collected = true;
                points += coinReward;
                spawnFloatingText(coin.x, coin.y - 12, `+${coinReward}`, "#fde047");
                saveProgress();
                playCoinSound();
                spawnParticles(coin.x, coin.y, "#f8d800", 14);
            }
        }
    });

    if (isRectOverlap(player, finishFlag)) {
        spawnParticles(finishFlag.x + 12, finishFlag.y + 20, "#00d800", 18);
        playWinLevelSound();
        loadLevel(currentLevel + 1, false);
        return;
    }

    for (let idx = activeEnemies.length - 1; idx >= 0; idx--) {
        const enemy = activeEnemies[idx];
        enemy.x += enemy.vx;
        if (enemy.x < enemy.minX || enemy.x + enemy.width > enemy.maxX) {
            enemy.vx *= -1;
        }

        if (isRectOverlap(player, enemy)) {
            if (player.vy > 0 && prevBottom <= enemy.y + 12) {
                spawnParticles(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, "#f8d800", 14);
                activeEnemies.splice(idx, 1);
                player.vy = -7;
                points += 50;
                spawnFloatingText(enemy.x + 16, enemy.y, "+50", "#fde047");
                triggerShake(3, 6);
                saveProgress();
                playStompSound();
            } else {
                activeEnemies.splice(idx, 1);
                if (handlePlayerHit()) return;
            }
        }
    }

    for (let idx = activeFlyingEnemies.length - 1; idx >= 0; idx--) {
        const fly = activeFlyingEnemies[idx];
        fly.x += fly.vx;
        if (fly.x < 10) {
            fly.x = 10;
            fly.vx = Math.abs(fly.vx);
        } else if (fly.x + fly.width > canvas.width - 10) {
            fly.x = canvas.width - 10 - fly.width;
            fly.vx = -Math.abs(fly.vx);
        }
        fly.y = fly.baseY + Math.sin(frameCount * fly.freq + fly.phase) * fly.amp;

        if (isRectOverlap(player, fly)) {
            if (player.vy > 0 && prevBottom <= fly.y + 12) {
                spawnParticles(fly.x + fly.width / 2, fly.y + fly.height / 2, "#f43f5e", 16);
                activeFlyingEnemies.splice(idx, 1);
                player.vy = -8;
                points += 75;
                spawnFloatingText(fly.x + 16, fly.y, "+75", "#fda4af");
                triggerShake(5, 10);
                saveProgress();
                playStompSound();
            } else {
                activeFlyingEnemies.splice(idx, 1);
                if (handlePlayerHit()) return;
            }
        }
    }

    if (player.y > canvas.height) {
        triggerGameOver();
    }
}

function drawPixelCloud(x, y, scale, isNight) {
    const p = Math.round(6 * scale);
    const fill = isNight ? "#334155" : "#fcfcfc";
    const shade = isNight ? "#1e293b" : "#3cbcFC";
    const outline = "#000000";

    const rects = [
        [2, 0, 4, 1, outline],
        [1, 1, 1, 1, outline], [2, 1, 4, 1, fill], [6, 1, 1, 1, outline],
        [0, 2, 1, 1, outline], [1, 2, 7, 1, fill], [8, 2, 1, 1, outline],
        [0, 3, 1, 1, outline], [1, 3, 5, 1, fill], [6, 3, 2, 1, shade], [8, 3, 1, 1, outline],
        [1, 4, 7, 1, outline]
    ];

    rects.forEach(([rx, ry, rw, rh, col]) => {
        ctx.fillStyle = col;
        ctx.fillRect(Math.round(x + rx * p), Math.round(y + ry * p), rw * p, rh * p);
    });
}

function drawBackground(lvlData) {
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = lvlData.sky;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (lvlData.isNight) {
        ctx.fillStyle = isLavaLevel ? "#fb923c" : "#fef08a";
        stars.forEach(s => ctx.fillRect(s.x, s.y, s.r, s.r));
        ctx.fillStyle = isLavaLevel ? "#ef4444" : "#fef9c3";
        ctx.fillRect(680, 48, 36, 36);
        ctx.strokeStyle = "#000";
        ctx.lineWidth = 3;
        ctx.strokeRect(680, 48, 36, 36);
    }

    if (!isUnderwaterLevel && !isLavaLevel) {
        clouds.forEach(c => drawPixelCloud(c.x, c.y, c.size, lvlData.isNight));
    }

    const hills = [
        { x: 140, r: 125 },
        { x: 465, r: 165 },
        { x: 720, r: 115 }
    ];
    hills.forEach(h => {
        ctx.fillStyle = lvlData.hill;
        ctx.beginPath();
        ctx.arc(h.x, 350, h.r, Math.PI, 0);
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#000";
        ctx.stroke();

        ctx.fillStyle = lvlData.hillDot;
        ctx.fillRect(h.x - 24, 290, 8, 12);
        ctx.fillRect(h.x + 16, 275, 8, 12);
        ctx.fillRect(h.x - 4, 315, 8, 12);
    });
}

function drawPipe(pipe) {
    const x = Math.round(pipe.x);
    const y = Math.round(pipe.y);

    if (pipe.hasPlant) {
        const chomp = Math.abs(Math.sin(frameCount * 0.12)) * 8;
        ctx.fillStyle = "#00a800";
        ctx.fillRect(x + 21, y - 24, 10, 24);
        ctx.strokeStyle = "#000";
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 21, y - 24, 10, 24);

        ctx.fillStyle = "#00d800";
        ctx.fillRect(x + 10, y - 42, 32, 22);
        ctx.strokeRect(x + 10, y - 42, 32, 22);
        ctx.fillStyle = "#fcfcfc";
        ctx.fillRect(x + 14, y - 38 + chomp * 0.4, 6, 6);
        ctx.fillRect(x + 32, y - 38 + chomp * 0.4, 6, 6);
    }

    ctx.fillStyle = "#00a800";
    ctx.fillRect(x + 4, y + 16, pipe.width - 8, pipe.height - 16);
    ctx.fillStyle = "#80d010";
    ctx.fillRect(x + 9, y + 16, 10, pipe.height - 16);
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 4, y + 16, pipe.width - 8, pipe.height - 16);

    ctx.fillStyle = "#00b800";
    ctx.fillRect(x, y, pipe.width, 18);
    ctx.fillStyle = "#80d010";
    ctx.fillRect(x + 5, y + 2, 12, 14);
    ctx.strokeRect(x, y, pipe.width, 18);
}

function drawPlatform(plat) {
    const x = Math.round(plat.x);
    const y = Math.round(plat.y);

    if (plat.type === "ground") {
        const tile = 24;
        for (let tx = x; tx < x + plat.width; tx += tile) {
            for (let ty = y; ty < y + plat.height; ty += tile) {
                const w = Math.min(tile, x + plat.width - tx);
                const h = Math.min(tile, y + plat.height - ty);
                ctx.fillStyle = isLavaLevel ? "#450a0a" : isUnderwaterLevel ? "#115e59" : "#c84c0c";
                ctx.fillRect(tx, ty, w, h);
                ctx.fillStyle = isLavaLevel ? "#f97316" : isUnderwaterLevel ? "#2dd4bf" : "#fc9838";
                ctx.fillRect(tx + 2, ty + 2, w - 4, 5);
                ctx.strokeStyle = "#000";
                ctx.lineWidth = 2;
                ctx.strokeRect(tx, ty, w, h);
            }
        }
    } else if (plat.type === "brick") {
        const brickW = 32;
        const brickH = 16;
        for (let by = y; by < y + plat.height; by += brickH) {
            const offset = ((by - y) / brickH) % 2 === 1 ? brickW / 2 : 0;
            for (let bx = x - offset; bx < x + plat.width; bx += brickW) {
                const drawX = Math.max(x, bx);
                const drawW = Math.min(x + plat.width, bx + brickW) - drawX;
                if (drawW <= 0) continue;
                ctx.fillStyle = isLavaLevel ? "#7f1d1d" : isUnderwaterLevel ? "#0f766e" : "#c84c0c";
                ctx.fillRect(drawX, by, drawW, Math.min(brickH, y + plat.height - by));
                ctx.fillStyle = isLavaLevel ? "#fb923c" : isUnderwaterLevel ? "#5eead4" : "#fc9838";
                ctx.fillRect(drawX + 2, by + 2, Math.max(0, drawW - 4), 4);
                ctx.strokeStyle = "#000";
                ctx.lineWidth = 2;
                ctx.strokeRect(drawX, by, drawW, Math.min(brickH, y + plat.height - by));
            }
        }
    } else {
        ctx.fillStyle = "#8e44ad";
        ctx.fillRect(x, y, plat.width, plat.height);
        ctx.fillStyle = "#d2b4de";
        ctx.fillRect(x + 3, y + 3, plat.width - 6, 5);
        ctx.strokeStyle = "#000";
        ctx.lineWidth = 3;
        ctx.strokeRect(x, y, plat.width, plat.height);
    }
}

function drawPlayer() {
    drawDimensionCharacter(getActiveCharacter(), player);
    drawDragonPet();
}

function drawBullets() {
    bullets.forEach(b => {
        ctx.fillStyle = b.color;
        ctx.fillRect(Math.round(b.x), Math.round(b.y), b.width, b.height);
        ctx.strokeStyle = "#000";
        ctx.lineWidth = 2;
        ctx.strokeRect(Math.round(b.x), Math.round(b.y), b.width, b.height);
    });
}

function drawEnemy(enemy) {
    drawGroundShadow(enemy, activePlatforms);

    const x = Math.round(enemy.x);
    const y = Math.round(enemy.y);
    const dir = enemy.vx >= 0 ? 1 : -1;
    const wobble = Math.sin(frameCount * 0.22) * 2.5;

    ctx.save();
    ctx.strokeStyle = "#090d16";
    ctx.lineWidth = 2;

    if (enemy.type === "koopa") {
        const shellGrad = ctx.createLinearGradient(x, y + 8, x + 26, y + 28);
        shellGrad.addColorStop(0, shadeHex("#00a800", -28));
        shellGrad.addColorStop(0.55, "#00a800");
        shellGrad.addColorStop(1, shadeHex("#00a800", 30));

        ctx.fillStyle = shellGrad;
        drawRoundRect(ctx, x + 2, y + 10, 24, 18, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#fef9c3";
        drawRoundRect(ctx, x + 7, y + 14, 14, 10, 3);
        ctx.fill();
        ctx.stroke();

        const headGrad = ctx.createLinearGradient(x + 15, y, x + 31, y + 16);
        headGrad.addColorStop(0, "#fca044");
        headGrad.addColorStop(1, "#c2410c");
        ctx.fillStyle = headGrad;
        drawRoundRect(ctx, dir === 1 ? x + 16 : x + 2, y + 2, 14, 14, 5);
        ctx.fill();
        ctx.stroke();

        const eyeX = dir === 1 ? x + 22 : x + 6;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(eyeX, y + 5, 5, 7);
        ctx.fillStyle = "#090d16";
        ctx.fillRect(dir === 1 ? eyeX + 2 : eyeX, y + 7, 3, 4);

        ctx.fillStyle = "#7c2d12";
        drawRoundRect(ctx, x + 3 + wobble, y + 26, 9, 4, 2);
        ctx.fill();
        ctx.stroke();
        drawRoundRect(ctx, x + 17 - wobble, y + 26, 9, 4, 2);
        ctx.fill();
        ctx.stroke();
    } else {
        const bodyGrad = ctx.createLinearGradient(x, y + 2, x + 32, y + 24);
        bodyGrad.addColorStop(0, shadeHex("#c84c0c", -28));
        bodyGrad.addColorStop(0.55, "#c84c0c");
        bodyGrad.addColorStop(1, shadeHex("#fc9838", 22));

        ctx.fillStyle = bodyGrad;
        drawRoundRect(ctx, x + 2, y + 3, 28, 20, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x + 7, y + 9, 6, 7);
        ctx.fillRect(x + 19, y + 9, 6, 7);
        ctx.fillStyle = "#090d16";
        ctx.fillRect(x + 9 + (dir === 1 ? 1 : 0), y + 11, 3, 4);
        ctx.fillRect(x + 20 + (dir === 1 ? 1 : 0), y + 11, 3, 4);

        ctx.fillStyle = "#451a03";
        drawRoundRect(ctx, x + 3 + wobble, y + 22, 11, 8, 3);
        ctx.fill();
        ctx.stroke();
        drawRoundRect(ctx, x + 18 - wobble, y + 22, 11, 8, 3);
        ctx.fill();
        ctx.stroke();
    }

    ctx.restore();
}

function drawFlyingEnemy(fly) {
    const x = Math.round(fly.x);
    const y = Math.round(fly.y);
    const flap = Math.sin(frameCount * 0.45 + fly.phase) * 8;

    ctx.save();
    ctx.strokeStyle = "#090d16";
    ctx.lineWidth = 2;

    const wingGrad = ctx.createLinearGradient(0, y, 0, y + 20);
    wingGrad.addColorStop(0, "#ffffff");
    wingGrad.addColorStop(1, "#cbd5e1");
    ctx.fillStyle = wingGrad;
    drawRoundRect(ctx, x - 4, y + 4 + flap, 13, 9, 4);
    ctx.fill();
    ctx.stroke();
    drawRoundRect(ctx, x + 25, y + 4 - flap, 13, 9, 4);
    ctx.fill();
    ctx.stroke();

    const bodyGrad = ctx.createLinearGradient(x + 6, y + 2, x + 28, y + 26);
    bodyGrad.addColorStop(0, "#fb7185");
    bodyGrad.addColorStop(0.6, "#e11d48");
    bodyGrad.addColorStop(1, "#881337");
    ctx.fillStyle = bodyGrad;
    drawRoundRect(ctx, x + 6, y + 3, 22, 22, 7);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fef08a";
    ctx.fillRect(x + 10, y + 9, 5, 5);
    ctx.fillRect(x + 19, y + 9, 5, 5);
    ctx.fillStyle = "#090d16";
    ctx.fillRect(x + 12, y + 11, 2, 3);
    ctx.fillRect(x + 21, y + 11, 2, 3);

    ctx.restore();
}

function drawUnderwaterObstacles() {
    underwaterObstacles.forEach((obs) => {
        const cx = obs.x + obs.width / 2;
        const cy = obs.y + obs.height / 2;
        ctx.save();
        ctx.fillStyle = "#1e293b";
        ctx.strokeStyle = "#090d16";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#ef4444";
        ctx.fillRect(cx - 2, cy - 18, 4, 6);
        ctx.fillRect(cx - 2, cy + 12, 4, 6);
        ctx.fillRect(cx - 18, cy - 2, 6, 4);
        ctx.fillRect(cx + 12, cy - 2, 6, 4);
        ctx.restore();
    });
}

function drawWaterOverlay() {
    ctx.save();
    ctx.fillStyle = "rgba(14, 165, 233, 0.18)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "rgba(186, 230, 253, 0.55)";
    ctx.lineWidth = 1.5;
    waterBubbles.forEach((b) => {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.stroke();
    });
    ctx.restore();
}

function drawLavaMonsters() {
    lavaMonsters.forEach((m) => {
        const x = Math.round(m.x);
        const y = Math.round(m.y);
        ctx.save();
        ctx.fillStyle = m.hp > 1 ? "#7f1d1d" : "#ea580c";
        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 2;
        drawRoundRect(ctx, x, y, m.width, m.height, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#fde047";
        ctx.fillRect(x + 7, y + 10, 7, 7);
        ctx.fillRect(x + 24, y + 10, 7, 7);
        ctx.fillStyle = "#090d16";
        ctx.fillRect(x + 9, y + 12, 3, 4);
        ctx.fillRect(x + 26, y + 12, 3, 4);

        ctx.fillStyle = "#fb923c";
        ctx.fillRect(x + 8, y + 25, 22, 5);
        ctx.restore();
    });

    lavaFireballs.forEach((fb) => {
        ctx.save();
        ctx.fillStyle = "#f97316";
        ctx.beginPath();
        ctx.arc(fb.x + fb.width / 2, fb.y + fb.height / 2, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fef08a";
        ctx.beginPath();
        ctx.arc(fb.x + fb.width / 2, fb.y + fb.height / 2, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    });
}

function drawLavaOverlay() {
    ctx.save();
    ctx.fillStyle = "rgba(234, 88, 12, 0.14)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#fb923c";
    lavaEmbers.forEach((em) => {
        ctx.fillRect(Math.round(em.x), Math.round(em.y), em.r, em.r);
    });
    ctx.restore();
}

function drawCoin(coin) {
    const pulse = Math.round(Math.sin(frameCount * 0.1 + coin.x) * 3);
    const x = Math.round(coin.x);
    const y = Math.round(coin.y + pulse);
    const r = coin.radius || COIN_RADIUS;
    const w = Math.round(r * 1.35);
    const h = Math.round(r * 1.9);

    ctx.fillStyle = "#fcb000";
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 3;
    ctx.strokeRect(x - w / 2, y - h / 2, w, h);

    ctx.fillStyle = "#fef08a";
    ctx.fillRect(x - Math.round(w * 0.25), y - Math.round(h * 0.34), Math.round(w * 0.2), Math.round(h * 0.68));
    ctx.fillStyle = "#fcfcfc";
    ctx.fillRect(x - 2, y - Math.round(h * 0.28), 4, Math.round(h * 0.56));
}

function drawFinishFlag() {
    const poleX = Math.round(finishFlag.x + 8);
    const poleTop = Math.round(finishFlag.y);
    const poleBottom = Math.round(finishFlag.baseY);

    ctx.fillStyle = "#fcfcfc";
    ctx.fillRect(poleX, poleTop, 6, poleBottom - poleTop);
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 2;
    ctx.strokeRect(poleX, poleTop, 6, poleBottom - poleTop);

    ctx.fillStyle = "#fcb000";
    ctx.fillRect(poleX - 3, poleTop - 6, 12, 10);
    ctx.strokeRect(poleX - 3, poleTop - 6, 12, 10);

    const wave = Math.round(Math.sin(frameCount * 0.18) * 3);
    ctx.fillStyle = "#00d800";
    ctx.beginPath();
    ctx.moveTo(poleX + 6, poleTop + 6);
    ctx.lineTo(poleX + 34, poleTop + 16 + wave);
    ctx.lineTo(poleX + 6, poleTop + 28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fff";
    ctx.font = "bold 10px monospace";
    ctx.fillText("FINISH", finishFlag.x - 4, poleTop - 13);
}

function drawShopModal() {
    ctx.fillStyle = "rgba(0, 0, 0, 0.9)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#fcb000";
    ctx.font = "bold 18px monospace";
    ctx.textAlign = "center";
    ctx.fillText(`TOKO (${currentPlayerName}) • Poin: ${points}`, canvas.width / 2, 28);

    const drawTab = (x, label, active) => {
        ctx.fillStyle = active ? "#facc15" : "#1e293b";
        ctx.fillRect(x, 44, 220, 28);
        ctx.strokeStyle = active ? "#fef08a" : "#475569";
        ctx.lineWidth = 2;
        ctx.strokeRect(x, 44, 220, 28);
        ctx.fillStyle = active ? "#0f172a" : "#e2e8f0";
        ctx.font = "bold 12px monospace";
        ctx.fillText(label, x + 110, 62);
    };
    drawTab(170, "KARAKTER (8)", shopTab === "characters");
    drawTab(410, "ITEM MEWAH & PET (4)", shopTab === "items");

    if (shopTab === "characters") {
        characters.forEach((ch, i) => {
            const y = 82 + i * 37;
            const owned = ownedCharacters.includes(ch.id);
            const equipped = selectedCharId === ch.id;
            const canAfford = points >= ch.price;

            ctx.fillStyle = equipped ? "#166534" : owned ? "#1e293b" : canAfford ? "#334155" : "#111827";
            ctx.fillRect(110, y, 580, 32);
            ctx.strokeStyle = equipped ? "#4ade80" : canAfford ? "#fcb000" : "#475569";
            ctx.lineWidth = 2;
            ctx.strokeRect(110, y, 580, 32);

            ctx.fillStyle = ch.hatColor;
            ctx.fillRect(122, y + 5, 20, 9);
            ctx.fillStyle = ch.overallColor;
            ctx.fillRect(122, y + 14, 20, 12);
            ctx.strokeStyle = "#000";
            ctx.strokeRect(122, y + 5, 20, 21);

            ctx.textAlign = "left";
            ctx.fillStyle = "#fff";
            ctx.font = "bold 12.5px monospace";
            ctx.fillText(`${i + 1}. ${ch.name}`, 154, y + 14);
            ctx.fillStyle = "#cbd5e1";
            ctx.font = "11px monospace";
            ctx.fillText(ch.desc, 154, y + 27);

            ctx.textAlign = "right";
            ctx.font = "bold 12.5px monospace";
            if (equipped) {
                ctx.fillStyle = "#4ade80";
                ctx.fillText("DIPAKAI", 676, y + 20);
            } else if (owned) {
                ctx.fillStyle = "#93c5fd";
                ctx.fillText("PAKAI", 676, y + 20);
            } else {
                ctx.fillStyle = canAfford ? "#fcb000" : "#94a3b8";
                ctx.fillText(ch.price + " Poin", 676, y + 20);
            }
        });
    } else {
        shopItems.forEach((item, i) => {
            const y = 92 + i * 62;
            const owned = ownedItems.includes(item.id);
            const equipped = equippedItems.includes(item.id);
            const canAfford = points >= item.price;

            ctx.fillStyle = equipped ? "#166534" : owned ? "#1e293b" : canAfford ? "#334155" : "#111827";
            ctx.fillRect(110, y, 580, 54);
            ctx.strokeStyle = equipped ? "#4ade80" : canAfford ? "#facc15" : "#475569";
            ctx.lineWidth = 2;
            ctx.strokeRect(110, y, 580, 54);

            ctx.fillStyle = item.color;
            ctx.fillRect(124, y + 14, 26, 26);
            ctx.strokeStyle = "#000";
            ctx.strokeRect(124, y + 14, 26, 26);

            ctx.textAlign = "left";
            ctx.fillStyle = "#fff";
            ctx.font = "bold 14px monospace";
            ctx.fillText(`${i + 1}. ${item.name}`, 164, y + 22);
            ctx.fillStyle = "#cbd5e1";
            ctx.font = "11.5px monospace";
            ctx.fillText(item.desc, 164, y + 40);

            ctx.textAlign = "right";
            ctx.font = "bold 13px monospace";
            if (equipped) {
                ctx.fillStyle = "#4ade80";
                ctx.fillText("AKTIF (LEPAS)", 676, y + 31);
            } else if (owned) {
                ctx.fillStyle = "#93c5fd";
                ctx.fillText("PASANG", 676, y + 31);
            } else {
                ctx.fillStyle = canAfford ? "#facc15" : "#94a3b8";
                ctx.fillText(`${item.price} Poin`, 676, y + 31);
            }
        });
    }

    ctx.textAlign = "center";
    ctx.fillStyle = "#94a3b8";
    ctx.font = "11px monospace";
    ctx.fillText("Klik tab / tekan [Q] ganti kategori • Tekan [1-8] beli/pasang • [T] tutup", canvas.width / 2, 390);

    drawFloatingTexts();
    ctx.textAlign = "left";
}

function draw() {
    ctx.save();
    if (shakeTimer > 0) {
        const dx = (Math.random() - 0.5) * shakeIntensity * 2;
        const dy = (Math.random() - 0.5) * shakeIntensity * 2;
        ctx.translate(dx, dy);
    }

    drawBackground(getLevelData(currentLevel));
    activePlatforms.forEach(drawPlatform);
    pipes.forEach(drawPipe);
    drawFinishFlag();
    activeCoins.forEach(coin => { if (!coin.collected) drawCoin(coin); });
    activeEnemies.forEach(drawEnemy);
    activeFlyingEnemies.forEach(drawFlyingEnemy);
    if (isUnderwaterLevel) drawUnderwaterObstacles();
    if (isLavaLevel) drawLavaMonsters();
    drawBullets();
    drawPlayer();
    drawMuzzleFlashes();

    particles.forEach(p => {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.life / 40);
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
        ctx.strokeStyle = "#000";
        ctx.lineWidth = 1;
        ctx.strokeRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    });
    ctx.globalAlpha = 1;

    if (isUnderwaterLevel) drawWaterOverlay();
    if (isLavaLevel) drawLavaOverlay();

    if (!isShopOpen) {
        drawFloatingTexts();
    }
    ctx.restore();

    ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
    ctx.fillRect(12, 10, 155, 30);
    ctx.fillRect(320, 10, 130, 30);
    ctx.fillRect(475, 10, 130, 30);
    ctx.fillRect(635, 10, 153, 30);

    ctx.fillStyle = "#fff";
    ctx.font = "bold 14px monospace";
    ctx.fillText("Poin: " + points, 22, 30);
    ctx.fillText(isMuted ? "Audio: OFF[M]" : "Audio: ON [M]", 330, 30);
    ctx.fillStyle = "#fcb000";
    ctx.fillText("Toko [T]", 505, 30);
    ctx.fillStyle = "#fff";
    ctx.fillText("Babak: " + currentLevel, 648, 30);

    const activeChar = getActiveCharacter();
    if (activeChar.weapon && !isShopOpen && !gameOver) {
        ctx.fillStyle = "rgba(15, 23, 42, 0.8)";
        ctx.fillRect(12, 46, 175, 22);
        ctx.fillStyle = "#fde047";
        ctx.font = "bold 11px monospace";
        ctx.fillText("Senjata Aktif: Tekan [F]", 20, 61);
    }

    if (shieldHitsLeft > 0 && !isShopOpen && !gameOver) {
        ctx.fillStyle = "rgba(2, 132, 199, 0.85)";
        ctx.fillRect(200, 46, 155, 22);
        ctx.fillStyle = "#e0f2fe";
        ctx.font = "bold 11px monospace";
        ctx.fillText("Perisai Petir: AKTIF", 210, 61);
    }

    if (currentLevel % 10 === 0 && !isShopOpen && !gameOver) {
        const bannerY = activeChar.weapon ? 74 : 48;
        ctx.fillStyle = "rgba(225, 29, 72, 0.85)";
        ctx.fillRect(12, bannerY, 220, 24);
        ctx.fillStyle = "#fff";
        ctx.font = "bold 12px monospace";
        ctx.fillText(`SWARM TERBANG (x${activeFlyingEnemies.length})`, 20, bannerY + 16);
    }

    if (isUnderwaterLevel && !isShopOpen && !gameOver) {
        ctx.fillStyle = "rgba(2, 132, 199, 0.9)";
        ctx.fillRect(12, 104, 240, 24);
        ctx.fillStyle = "#e0f2fe";
        ctx.font = "bold 12px monospace";
        ctx.fillText("MODE AIR: Tahan Spasi Renang", 20, 120);
    }

    if (isLavaLevel && !isShopOpen && !gameOver) {
        ctx.fillStyle = "rgba(185, 28, 28, 0.92)";
        ctx.fillRect(12, 104, 250, 24);
        ctx.fillStyle = "#fef08a";
        ctx.font = "bold 12px monospace";
        ctx.fillText("MODE LAVA: Awas Bola Api", 20, 120);
    }

    if (isShopOpen) {
        drawShopModal();
        return;
    }

    if (gameOver) {
        ctx.fillStyle = "rgba(0, 0, 0, 0.78)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#ff4d4d";
        ctx.font = "bold 32px monospace";
        ctx.textAlign = "center";
        ctx.fillText("GAME OVER (BABAK " + currentLevel + ")", canvas.width / 2, canvas.height / 2 - 20);
        ctx.fillStyle = "#fff";
        ctx.font = "15px monospace";
        ctx.fillText("Tekan 'R' Ulang Babak " + currentLevel + " | 'N' Mulai Babak 1", canvas.width / 2, canvas.height / 2 + 20);
        ctx.textAlign = "left";
    }
}

function loop() {
    update();
    draw();
    if (!isLoggedIn) {
        drawPreviewCharacter();
    }
    requestAnimationFrame(loop);
}

renderSavedProfiles();
updateProfilePreview();
playerNameInput.focus();
loop();
