// ==========================================================================
// TypingMaster — Arcade Engine (Meteor Drop, Word Sprint, Precision Streak)
// ==========================================================================

document.addEventListener("DOMContentLoaded", () => {
    const mobileToggle = document.getElementById("mobile-toggle");
    const navMenu = document.getElementById("nav-menu");
    if (mobileToggle && navMenu) {
        mobileToggle.addEventListener("click", () => {
            const isOpen = navMenu.classList.toggle("is-open");
            mobileToggle.setAttribute("aria-expanded", String(isOpen));
        });
    }

    // ----------------------------------------------------------------------
    // Shared Web Audio Sound Synthesizer
    // ----------------------------------------------------------------------
    const SOUND_MODES = ["mech", "soft", "typewriter", "off"];
    const SOUND_LABELS = {
        mech: "Sound: Mech",
        soft: "Sound: Thock",
        typewriter: "Sound: Crisp",
        off: "Sound: Off"
    };

    let soundMode = localStorage.getItem("tm_sound_mode") || "mech";
    if (!SOUND_MODES.includes(soundMode)) soundMode = "mech";

    let audioCtx = null;
    let noiseBuffer = null;

    function ensureAudio() {
        if (soundMode === "off") return null;
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return null;
        if (!audioCtx) {
            audioCtx = new AudioContextClass();
            const len = Math.floor(audioCtx.sampleRate * 0.05);
            noiseBuffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
            const data = noiseBuffer.getChannelData(0);
            for (let i = 0; i < len; i++) {
                data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (audioCtx.sampleRate * 0.008));
            }
        }
        if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
        return audioCtx;
    }

    function playTone(freqStart, freqEnd, dur, vol, type = "sine") {
        const ctx = ensureAudio();
        if (!ctx) return;
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freqStart, t);
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + dur);
        gain.gain.setValueAtTime(vol, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + dur + 0.01);
    }

    function playKeySound(isCorrect) {
        if (soundMode === "off") return;
        const ctx = ensureAudio();
        if (!ctx || !noiseBuffer) return;

        if (!isCorrect) {
            playTone(150, 75, 0.08, 0.18, "triangle");
            return;
        }

        const now = ctx.currentTime;
        const noise = ctx.createBufferSource();
        noise.buffer = noiseBuffer;
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        if (soundMode === "mech") {
            filter.type = "bandpass";
            filter.frequency.setValueAtTime(1850 + Math.random() * 250, now);
            filter.Q.setValueAtTime(2.4, now);
            gain.gain.setValueAtTime(0.22, now);
        } else if (soundMode === "soft") {
            filter.type = "lowpass";
            filter.frequency.setValueAtTime(660 + Math.random() * 120, now);
            gain.gain.setValueAtTime(0.20, now);
        } else {
            filter.type = "highpass";
            filter.frequency.setValueAtTime(2100 + Math.random() * 300, now);
            gain.gain.setValueAtTime(0.18, now);
        }

        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        noise.start(now);
        noise.stop(now + 0.045);

        playTone(soundMode === "soft" ? 135 : 185, 58, 0.04, 0.11, "sine");
    }

    function playWordClearSound(isBonus = false) {
        if (soundMode === "off") return;
        if (isBonus) {
            playTone(587.33, 880, 0.14, 0.13, "sine");
            setTimeout(() => playTone(880, 1174.66, 0.14, 0.10, "sine"), 70);
        } else {
            playTone(540, 720, 0.09, 0.10, "sine");
        }
    }

    function playLifeLostSound() {
        if (soundMode === "off") return;
        playTone(210, 85, 0.22, 0.18, "sawtooth");
    }

    // ----------------------------------------------------------------------
    // Expanded Word Bank (3 Difficulty Tiers)
    // ----------------------------------------------------------------------
    const WORDS = {
        chill: [
            "flow", "calm", "code", "type", "glow", "keys", "mind", "echo", "star", "loop",
            "fast", "pure", "note", "grid", "byte", "zen", "lamp", "spark", "tone", "wind",
            "path", "focus", "drift", "pulse", "amber", "clean", "craft", "shift", "quiet",
            "leaf", "wave", "mist", "snow", "dawn", "dusk", "beam", "core", "link", "node",
            "port", "disk", "file", "view", "edit", "save", "play", "dash", "jump", "soar",
            "warm", "bold", "crisp", "fresh", "clear", "swift", "glide", "frame", "stage",
            "chord", "tempo", "space", "enter", "track", "orbit", "lunar", "solar", "flare",
            "river", "stone", "cloud", "trail", "ridge", "grove", "bloom", "ridge", "spire"
        ],
        normal: [
            "keyboard", "velocity", "terminal", "function", "database", "accuracy", "practice",
            "sequence", "variable", "protocol", "compiler", "momentum", "abstract", "reactive",
            "pipeline", "endpoint", "snapshot", "monolith", "feedback", "spectrum", "balanced",
            "baseline", "hardware", "keystroke", "strategy", "platform", "interval", "framework",
            "iterator", "callback", "promise", "resolver", "viewport", "template", "gradient",
            "refactor", "debugger", "checksum", "payload", "session", "browser", "storage",
            "network", "gateway", "routing", "latency", "runtime", "thread", "package", "version",
            "sandbox", "migrate", "pattern", "factory", "adapter", "builder", "observer", "command",
            "horizon", "lantern", "compass", "voyager", "cascade", "whisper", "crystal", "diamond",
            "dynamic", "harmony", "precision", "cadence", "kinetic", "rhythm", "circuit", "beacon"
        ],
        overdrive: [
            "synchronization", "architecture", "authentication", "configuration", "observability",
            "containerization", "microseconds", "polymorphism", "deterministic", "cryptography",
            "optimization", "asynchronous", "serialization", "concatenation", "implementation",
            "virtualization", "infrastructure", "documentation", "performance", "compatibility",
            "acknowledgment", "backpressure", "benchmarking", "broadcasting", "capabilities",
            "centralization", "characteristic", "classification", "collaborative", "comprehension",
            "concurrency", "confidentiality", "consistency", "constructivism", "decomposition",
            "deduplication", "deserialization", "differentiation", "disambiguation", "encapsulation",
            "fragmentation", "generalization", "hyperthreading", "idempotency", "instrumentation",
            "interoperability", "interpretation", "loadbalancing", "memoization", "microservices",
            "multiplexing", "orchestration", "parallelization", "parameterized", "partitioning",
            "predictability", "preprocessing", "recommendation", "reconciliation", "representation",
            "responsiveness", "reusability", "specifications", "standardization", "throughput"
        ]
    };

    const DIFF_SETTINGS = {
        chill: { fallSpeed: 40, spawnMs: 2200, fuseMs: 4400 },
        normal: { fallSpeed: 62, spawnMs: 1650, fuseMs: 3300 },
        overdrive: { fallSpeed: 88, spawnMs: 1200, fuseMs: 2450 }
    };

    const SPEED_MULTIPLIERS = {
        slow: { fallMult: 0.62, spawnMult: 1.40, fuseMult: 1.45, scoreMult: 0.85 },
        normal: { fallMult: 1.0, spawnMult: 1.0, fuseMult: 1.0, scoreMult: 1.0 },
        fast: { fallMult: 1.50, spawnMult: 0.72, fuseMult: 0.70, scoreMult: 1.25 }
    };

    // ----------------------------------------------------------------------
    // DOM References
    // ----------------------------------------------------------------------
    const arena = document.getElementById("arcade-arena");
    const canvas = document.getElementById("meteor-canvas");
    const ctx2d = canvas.getContext("2d");
    const sprintStage = document.getElementById("sprint-stage");
    const sprintWordEl = document.getElementById("sprint-word");
    const sprintFuseTrack = document.getElementById("sprint-fuse-track");
    const sprintFuseEl = document.getElementById("sprint-fuse-fill");
    const sprintNextEl = document.getElementById("sprint-next-word");
    const sprintSubEl = document.getElementById("sprint-sub");

    const overlay = document.getElementById("arena-overlay");
    const overlayTag = document.getElementById("overlay-tag");
    const overlayTitle = document.getElementById("overlay-title");
    const overlayDesc = document.getElementById("overlay-desc");
    const overlayStats = document.getElementById("overlay-stats");
    const startBtn = document.getElementById("start-game-btn");
    const pauseBtn = document.getElementById("pause-game-btn");
    const restartBtn = document.getElementById("restart-game-btn");
    const inputBar = document.getElementById("arcade-input-bar");
    const input = document.getElementById("arcade-input");

    const scoreEl = document.getElementById("hud-score");
    const comboEl = document.getElementById("hud-combo");
    const wpmHudEl = document.getElementById("hud-wpm");
    const stageLabelEl = document.getElementById("hud-stage-label");
    const stageEl = document.getElementById("hud-stage");
    const timeHudEl = document.getElementById("hud-time");
    const livesEl = document.getElementById("hud-lives");
    const bestEl = document.getElementById("hud-best");
    const gameCustomTimeForm = document.getElementById("game-custom-time-form");
    const gameCustomTimeInput = document.getElementById("game-custom-time-input");

    const soundBtn = document.getElementById("game-sound-btn");
    const soundLabelEl = document.getElementById("game-sound-label");

    // ----------------------------------------------------------------------
    // Game State
    // ----------------------------------------------------------------------
    let gameMode = "meteor"; // "meteor" | "sprint" | "precision"
    let difficulty = "normal";
    let speedPreset = "normal"; // "slow" | "normal" | "fast"
    let gameDuration = Number(localStorage.getItem("tm_game_time") || 0) || 0; // 0 = endless
    let gameTimeLeftMs = 0;
    let running = false;
    let paused = false;
    let rafId = null;
    let lastTs = 0;

    let score = 0;
    let combo = 0;
    let lives = 3;
    let wordsCleared = 0;
    let wave = 1;
    let totalKeystrokes = 0;
    let correctKeystrokes = 0;
    let activePlayMs = 0;
    let prevInputLen = 0;

    // Meteor Drop state
    let meteors = [];
    let particles = [];
    let floaters = [];
    let lockedMeteorId = null;
    let spawnAccumulator = 0;
    let meteorSeq = 1;
    let dangerFlash = 0;

    // Word Sprint / Precision state
    let sprintTarget = "";
    let sprintNextWord = "";
    let sprintFuseTotal = 3300;
    let sprintFuseLeft = 3300;

    function bestKey() {
        return `tm_game_best_${gameMode}_${difficulty}_${speedPreset}_${gameDuration}`;
    }

    function getBestScore() {
        return Number(localStorage.getItem(bestKey()) || 0);
    }

    function computeLiveWPM() {
        if (activePlayMs < 1000) return 0;
        const mins = activePlayMs / 60000;
        return Math.max(0, Math.round((correctKeystrokes / 5) / mins));
    }

    function triggerErrorShake() {
        inputBar.classList.remove("is-error-shake");
        void inputBar.offsetWidth;
        inputBar.classList.add("is-error-shake");
        setTimeout(() => inputBar.classList.remove("is-error-shake"), 190);
    }

    function syncSoundUI() {
        soundLabelEl.textContent = SOUND_LABELS[soundMode];
        soundBtn.classList.toggle("is-muted", soundMode === "off");
    }

    soundBtn.addEventListener("click", () => {
        const nextIdx = (SOUND_MODES.indexOf(soundMode) + 1) % SOUND_MODES.length;
        soundMode = SOUND_MODES[nextIdx];
        localStorage.setItem("tm_sound_mode", soundMode);
        syncSoundUI();
        if (soundMode !== "off") playKeySound(true);
        if (running && !paused) input.focus();
    });
    syncSoundUI();

    function resizeCanvas() {
        const rect = arena.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.max(300, Math.floor(rect.width * dpr));
        canvas.height = Math.max(240, Math.floor(rect.height * dpr));
        ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    window.addEventListener("resize", resizeCanvas);
    resizeCanvas();

    function pickWord() {
        const pool = [...WORDS[difficulty]];
        if ((wave >= 3 || wordsCleared >= 12) && difficulty === "chill") pool.push(...WORDS.normal.slice(0, 12));
        if ((wave >= 3 || wordsCleared >= 12) && difficulty === "normal") pool.push(...WORDS.overdrive.slice(0, 10));
        const activeTexts = new Set(meteors.map((m) => m.word));
        const candidates = pool.filter((w) => !activeTexts.has(w) && w !== sprintTarget && w !== sprintNextWord);
        const list = candidates.length ? candidates : pool;
        return list[Math.floor(Math.random() * list.length)];
    }

    function updateTimeHUD() {
        if (!timeHudEl) return;
        if (gameDuration <= 0) {
            timeHudEl.textContent = "∞";
            timeHudEl.style.color = "";
            return;
        }
        const secs = running || paused
            ? Math.max(0, Math.ceil(gameTimeLeftMs / 1000))
            : gameDuration;
        timeHudEl.textContent = `${secs}s`;
        timeHudEl.style.color = (running && secs <= 10) ? "var(--danger)" : "";
    }

    function updateHUD() {
        const mult = Math.min(4, 1 + Math.floor(combo / 4));
        scoreEl.textContent = String(score);
        comboEl.textContent = `${mult}x`;
        wpmHudEl.textContent = String(computeLiveWPM());
        stageLabelEl.textContent = gameMode === "meteor" ? "Wave" : "Streak";
        stageEl.textContent = gameMode === "meteor" ? String(wave) : String(combo);
        bestEl.textContent = String(Math.max(score, getBestScore()));
        updateTimeHUD();

        const pips = livesEl.querySelectorAll(".life-pip");
        pips.forEach((pip, idx) => pip.classList.toggle("is-lost", idx >= lives));
    }

    function configureIdleOverlay() {
        paused = false;
        pauseBtn.disabled = true;
        pauseBtn.textContent = "Pause";
        overlayStats.hidden = true;

        if (gameMode === "meteor") {
            overlayTag.textContent = "Arcade · Falling Words";
            overlayTitle.textContent = "Meteor Drop";
            overlayDesc.textContent = "Type falling words before they cross the bottom line. Clear rare gold words for double points and +1 life.";
            canvas.style.display = "block";
            sprintStage.hidden = true;
        } else if (gameMode === "sprint") {
            overlayTag.textContent = "Arcade · Reflex Blitz";
            overlayTitle.textContent = "Word Sprint";
            overlayDesc.textContent = "Clear each prompt before its amber fuse drains. Use the Next preview to read ahead as the timer tightens.";
            canvas.style.display = "none";
            sprintStage.hidden = false;
            sprintFuseTrack.style.display = "block";
        } else {
            overlayTag.textContent = "Arcade · Zero Mistake Drill";
            overlayTitle.textContent = "Precision Streak";
            overlayDesc.textContent = "No timer pressure—focus purely on accuracy. Every wrong keystroke breaks your combo and costs 1 shield.";
            canvas.style.display = "none";
            sprintStage.hidden = false;
            sprintFuseTrack.style.display = "none";
        }

        startBtn.textContent = "Start Game";
        overlay.hidden = false;
        updateHUD();
    }

    function togglePause() {
        if (!running) return;
        paused = !paused;
        if (paused) {
            cancelAnimationFrame(rafId);
            rafId = null;
            input.disabled = true;
            pauseBtn.textContent = "Resume";
            overlayTag.textContent = "Paused";
            overlayTitle.textContent = "Game Paused";
            overlayDesc.textContent = "Take a breather or press Resume to jump right back in.";
            overlayStats.hidden = true;
            startBtn.textContent = "Resume Game";
            overlay.hidden = false;
        } else {
            overlay.hidden = true;
            input.disabled = false;
            pauseBtn.textContent = "Pause";
            lastTs = performance.now();
            input.focus();
            rafId = requestAnimationFrame(gameLoop);
        }
    }

    function endGame(reason = "lives") {
        running = false;
        paused = false;
        cancelAnimationFrame(rafId);
        rafId = null;
        input.disabled = true;
        pauseBtn.disabled = true;
        pauseBtn.textContent = "Pause";
        arena.classList.remove("is-focused");

        const prevBest = getBestScore();
        const best = Math.max(prevBest, score);
        localStorage.setItem(bestKey(), String(best));

        const acc = totalKeystrokes > 0 ? Math.round((correctKeystrokes / totalKeystrokes) * 100) : 100;
        const avgWpm = computeLiveWPM();

        overlayTag.textContent = reason === "time" ? "Time's Up" : "Game Over";
        overlayTitle.textContent = score > prevBest && score > 0 ? "New Personal Best!" : "Run Complete";
        overlayDesc.textContent = `Cleared ${wordsCleared} word${wordsCleared === 1 ? "" : "s"} on ${difficulty} · ${speedPreset} speed.`;
        document.getElementById("over-score").textContent = String(score);
        document.getElementById("over-words").textContent = String(wordsCleared);
        document.getElementById("over-wpm").textContent = String(avgWpm);
        document.getElementById("over-acc").textContent = `${acc}%`;
        document.getElementById("over-best").textContent = String(best);
        overlayStats.hidden = false;
        startBtn.textContent = "Play Again";
        overlay.hidden = false;
        updateHUD();
    }

    // ----------------------------------------------------------------------
    // Meteor Drop Logic (with Gold Bonus Words & Floating Score Popups)
    // ----------------------------------------------------------------------
    function spawnMeteor() {
        const rect = arena.getBoundingClientRect();
        const word = pickWord();
        ctx2d.font = "600 18px 'JetBrains Mono', monospace";
        const textWidth = ctx2d.measureText(word).width;
        const margin = 24;
        const maxX = Math.max(margin, rect.width - textWidth - margin);

        // Pick an X slot that avoids overlapping meteors near the top
        let bestX = margin + Math.random() * (maxX - margin);
        for (let attempt = 0; attempt < 6; attempt++) {
            const candidate = margin + Math.random() * (maxX - margin);
            const tooClose = meteors.some(
                (m) => m.y < 70 && Math.abs(m.x - candidate) < textWidth + 24
            );
            if (!tooClose) {
                bestX = candidate;
                break;
            }
        }

        const isBonus = wordsCleared > 0 && Math.random() < 0.14;
        const speedBase = DIFF_SETTINGS[difficulty].fallSpeed * SPEED_MULTIPLIERS[speedPreset].fallMult;
        const speed = (speedBase + (wave - 1) * 9 * SPEED_MULTIPLIERS[speedPreset].fallMult + Math.random() * 14) * (isBonus ? 1.12 : 1);

        meteors.push({
            id: meteorSeq++,
            word,
            x: bestX,
            y: -14,
            speed,
            isBonus
        });
    }

    function spawnParticles(x, y, isBonus = false) {
        const count = isBonus ? 20 : 12;
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
            const speed = 55 + Math.random() * 125;
            particles.push({
                x,
                y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 0.48,
                maxLife: 0.48,
                isBonus
            });
        }
    }

    function spawnFloater(x, y, text, isBonus = false) {
        floaters.push({ x, y, text, life: 0.85, maxLife: 0.85, isBonus });
    }

    function renderMeteors(dt) {
        const rect = arena.getBoundingClientRect();
        const w = rect.width;
        const h = rect.height;

        ctx2d.clearRect(0, 0, w, h);

        const floorY = h - 24;
        ctx2d.strokeStyle = dangerFlash > 0 ? "rgba(239, 68, 68, 0.85)" : "rgba(245, 158, 11, 0.25)";
        ctx2d.lineWidth = 1.5;
        ctx2d.beginPath();
        ctx2d.moveTo(16, floorY);
        ctx2d.lineTo(w - 16, floorY);
        ctx2d.stroke();

        if (dangerFlash > 0) {
            ctx2d.fillStyle = `rgba(239, 68, 68, ${0.14 * dangerFlash})`;
            ctx2d.fillRect(0, 0, w, h);
            dangerFlash = Math.max(0, dangerFlash - dt * 2.5);
        }

        // Particles
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.life -= dt;
            if (p.life <= 0) {
                particles.splice(i, 1);
                continue;
            }
            const alpha = p.life / p.maxLife;
            ctx2d.fillStyle = p.isBonus
                ? `rgba(251, 191, 36, ${alpha.toFixed(2)})`
                : `rgba(245, 158, 11, ${alpha.toFixed(2)})`;
            ctx2d.beginPath();
            ctx2d.arc(p.x, p.y, p.isBonus ? 3 : 2.3, 0, Math.PI * 2);
            ctx2d.fill();
        }

        const typed = input.value;
        ctx2d.font = "600 18px 'JetBrains Mono', monospace";
        ctx2d.textBaseline = "middle";

        for (let i = meteors.length - 1; i >= 0; i--) {
            const m = meteors[i];
            m.y += m.speed * dt;

            if (m.y >= floorY) {
                meteors.splice(i, 1);
                if (lockedMeteorId === m.id) {
                    lockedMeteorId = null;
                    input.value = "";
                    prevInputLen = 0;
                }
                lives--;
                combo = 0;
                dangerFlash = 1;
                playLifeLostSound();
                updateHUD();
                if (lives <= 0) {
                    endGame();
                    return;
                }
                continue;
            }

            const isLocked = m.id === lockedMeteorId && typed.length > 0 && m.word.startsWith(typed);
            const wordW = ctx2d.measureText(m.word).width;
            const padX = 11;

            ctx2d.fillStyle = isLocked
                ? "rgba(245, 158, 11, 0.18)"
                : (m.isBonus ? "rgba(245, 158, 11, 0.08)" : "rgba(20, 20, 24, 0.88)");
            ctx2d.strokeStyle = isLocked
                ? "rgba(251, 191, 36, 0.9)"
                : (m.isBonus ? "rgba(245, 158, 11, 0.55)" : "rgba(255, 255, 255, 0.11)");
            ctx2d.lineWidth = m.isBonus || isLocked ? 1.5 : 1;
            ctx2d.beginPath();
            ctx2d.roundRect(m.x - padX, m.y - 16, wordW + padX * 2, 32, 8);
            ctx2d.fill();
            ctx2d.stroke();

            if (isLocked) {
                const matchedW = ctx2d.measureText(typed).width;
                ctx2d.fillStyle = "#fbbf24";
                ctx2d.fillText(typed, m.x, m.y);
                ctx2d.fillStyle = "#f4f4f5";
                ctx2d.fillText(m.word.slice(typed.length), m.x + matchedW, m.y);
            } else {
                ctx2d.fillStyle = m.isBonus ? "#fde68a" : "#e4e4e7";
                ctx2d.fillText(m.word, m.x, m.y);
            }
        }

        // Floating score popups
        ctx2d.font = "700 13px 'JetBrains Mono', monospace";
        for (let i = floaters.length - 1; i >= 0; i--) {
            const f = floaters[i];
            f.y -= 34 * dt;
            f.life -= dt;
            if (f.life <= 0) {
                floaters.splice(i, 1);
                continue;
            }
            const alpha = f.life / f.maxLife;
            ctx2d.fillStyle = f.isBonus
                ? `rgba(52, 211, 153, ${alpha.toFixed(2)})`
                : `rgba(251, 191, 36, ${alpha.toFixed(2)})`;
            ctx2d.fillText(f.text, f.x, f.y);
        }
    }

    // ----------------------------------------------------------------------
    // Word Sprint & Precision Streak Logic
    // ----------------------------------------------------------------------
    function loadNextSprintWord() {
        sprintTarget = sprintNextWord || pickWord();
        sprintNextWord = pickWord();
        sprintNextEl.textContent = sprintNextWord;

        input.value = "";
        prevInputLen = 0;

        if (gameMode === "sprint") {
            const baseFuse = DIFF_SETTINGS[difficulty].fuseMs * SPEED_MULTIPLIERS[speedPreset].fuseMult;
            const speedUp = Math.min(baseFuse * 0.45, combo * 55);
            sprintFuseTotal = Math.max(850, baseFuse - speedUp);
            sprintFuseLeft = sprintFuseTotal;
        }

        sprintWordEl.classList.remove("is-pop");
        void sprintWordEl.offsetWidth;
        sprintWordEl.classList.add("is-pop");
        renderSprintWord();
    }

    function renderSprintWord() {
        const typed = input.value;
        let okLen = 0;
        for (let i = 0; i < typed.length; i++) {
            if (typed[i] === sprintTarget[i]) okLen++;
            else break;
        }
        const okPart = sprintTarget.slice(0, okLen);
        const errPart = typed.length > okLen ? sprintTarget.slice(okLen, Math.min(typed.length, sprintTarget.length)) : "";
        const restPart = sprintTarget.slice(okLen + errPart.length);

        sprintWordEl.innerHTML =
            `<span class="typed-ok">${okPart}</span>` +
            `<span class="typed-err">${errPart}</span>` +
            `<span>${restPart}</span>`;
    }

    function stepSprint(dtMs) {
        if (gameMode !== "sprint") return;
        sprintFuseLeft -= dtMs;
        const pct = Math.max(0, (sprintFuseLeft / sprintFuseTotal) * 100);
        sprintFuseEl.style.width = `${pct.toFixed(1)}%`;
        sprintFuseEl.classList.toggle("is-low", pct < 30);

        if (sprintFuseLeft <= 0) {
            lives--;
            combo = 0;
            playLifeLostSound();
            triggerErrorShake();
            sprintSubEl.textContent = `Missed "${sprintTarget}"! Stay sharp.`;
            updateHUD();
            if (lives <= 0) {
                endGame();
                return;
            }
            loadNextSprintWord();
        }
    }

    // ----------------------------------------------------------------------
    // Main Animation Loop
    // ----------------------------------------------------------------------
    function gameLoop(ts) {
        if (!running || paused) return;
        const dtMs = Math.min(60, ts - lastTs);
        const dt = dtMs / 1000;
        lastTs = ts;
        activePlayMs += dtMs;

        if (gameDuration > 0) {
            gameTimeLeftMs -= dtMs;
            updateTimeHUD();
            if (gameTimeLeftMs <= 0) {
                gameTimeLeftMs = 0;
                playWordClearSound(true);
                endGame("time");
                return;
            }
        }

        if (gameMode === "meteor") {
            const baseInterval = DIFF_SETTINGS[difficulty].spawnMs * SPEED_MULTIPLIERS[speedPreset].spawnMult;
            const spawnInterval = Math.max(450, baseInterval - (wave - 1) * 105);
            spawnAccumulator += dtMs;
            if (spawnAccumulator >= spawnInterval) {
                spawnAccumulator = 0;
                if (meteors.length < 8) spawnMeteor();
            }
            renderMeteors(dt);
        } else {
            stepSprint(dtMs);
            if (Math.floor(activePlayMs / 500) !== Math.floor((activePlayMs - dtMs) / 500)) {
                wpmHudEl.textContent = String(computeLiveWPM());
            }
        }

        if (running && !paused) {
            rafId = requestAnimationFrame(gameLoop);
        }
    }

    function startGame() {
        if (paused) {
            togglePause();
            return;
        }
        resizeCanvas();
        running = true;
        paused = false;
        score = 0;
        combo = 0;
        lives = 3;
        wordsCleared = 0;
        wave = 1;
        totalKeystrokes = 0;
        correctKeystrokes = 0;
        activePlayMs = 0;
        gameTimeLeftMs = gameDuration > 0 ? gameDuration * 1000 : 0;
        prevInputLen = 0;

        meteors = [];
        particles = [];
        floaters = [];
        lockedMeteorId = null;
        spawnAccumulator = 0;
        dangerFlash = 0;
        sprintTarget = "";
        sprintNextWord = "";

        input.value = "";
        input.disabled = false;
        pauseBtn.disabled = false;
        pauseBtn.textContent = "Pause";
        overlay.hidden = true;
        arena.classList.add("is-focused");

        if (gameMode === "meteor") {
            canvas.style.display = "block";
            sprintStage.hidden = true;
            input.placeholder = "Type any falling word...";
            spawnMeteor();
        } else {
            canvas.style.display = "none";
            sprintStage.hidden = false;
            sprintFuseTrack.style.display = gameMode === "sprint" ? "block" : "none";
            input.placeholder = "Type the displayed word...";
            sprintSubEl.textContent = gameMode === "sprint"
                ? "Type the word before the fuse drains"
                : "Zero-typo mode — every mistake costs 1 shield";
            loadNextSprintWord();
        }

        updateHUD();
        input.focus();
        lastTs = performance.now();
        cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(gameLoop);
    }

    // ----------------------------------------------------------------------
    // Input Handling
    // ----------------------------------------------------------------------
    input.addEventListener("input", () => {
        if (!running || paused) return;
        const val = input.value.trimStart();
        if (val !== input.value) input.value = val;

        const isForward = val.length > prevInputLen;
        prevInputLen = val.length;

        if (!isForward) {
            // Backspace/clear: update lock or display without counting as a typo
            if (gameMode === "meteor" && !val) lockedMeteorId = null;
            if (gameMode !== "meteor") renderSprintWord();
            return;
        }

        if (gameMode === "meteor") {
            let target = meteors.find((m) => m.id === lockedMeteorId);
            if (!target || !target.word.startsWith(val)) {
                const matches = meteors
                    .filter((m) => m.word.startsWith(val))
                    .sort((a, b) => b.y - a.y);
                target = matches[0] || null;
                lockedMeteorId = target ? target.id : null;
            }

            totalKeystrokes++;
            if (target) {
                correctKeystrokes++;
                playKeySound(true);
                if (val === target.word) {
                    const mult = Math.min(4, 1 + Math.floor(combo / 4));
                    const pts = Math.round(target.word.length * 10 * mult * (target.isBonus ? 2 : 1) * SPEED_MULTIPLIERS[speedPreset].scoreMult);
                    score += pts;
                    combo++;
                    wordsCleared++;
                    wave = 1 + Math.floor(wordsCleared / 8);

                    let healed = false;
                    if (target.isBonus && lives < 3) {
                        lives++;
                        healed = true;
                    }

                    const cx = target.x + ctx2d.measureText(target.word).width / 2;
                    spawnParticles(cx, target.y, target.isBonus);
                    spawnFloater(target.x, target.y - 16, healed ? `+${pts} · +1 LIFE` : `+${pts}`, target.isBonus);
                    meteors = meteors.filter((m) => m.id !== target.id);
                    lockedMeteorId = null;
                    input.value = "";
                    prevInputLen = 0;
                    playWordClearSound(target.isBonus);
                    if (meteors.length === 0) spawnMeteor();
                    updateHUD();
                }
            } else {
                playKeySound(false);
                triggerErrorShake();
                combo = 0;
                input.value = val.slice(0, -1);
                prevInputLen = input.value.length;
                updateHUD();
            }
        } else {
            // Word Sprint or Precision Streak
            totalKeystrokes++;
            if (sprintTarget.startsWith(val)) {
                correctKeystrokes++;
                playKeySound(true);
                renderSprintWord();

                if (val === sprintTarget) {
                    const mult = Math.min(4, 1 + Math.floor(combo / 4));
                    const pts = Math.round(sprintTarget.length * (gameMode === "precision" ? 15 : 12) * mult * SPEED_MULTIPLIERS[speedPreset].scoreMult);
                    score += pts;
                    combo++;
                    wordsCleared++;
                    playWordClearSound(combo > 0 && combo % 10 === 0);
                    sprintSubEl.textContent = `+${pts} pts · ${combo} streak`;
                    loadNextSprintWord();
                    updateHUD();
                }
            } else {
                playKeySound(false);
                triggerErrorShake();
                combo = 0;
                input.value = val.slice(0, -1);
                prevInputLen = input.value.length;
                renderSprintWord();

                if (gameMode === "precision") {
                    lives--;
                    playLifeLostSound();
                    sprintSubEl.textContent = `Miskeyed on "${sprintTarget}"! Shield lost.`;
                    updateHUD();
                    if (lives <= 0) {
                        endGame();
                        return;
                    }
                } else {
                    updateHUD();
                }
            }
        }
    });

    arena.addEventListener("click", () => {
        if (running && !paused) input.focus();
    });

    startBtn.addEventListener("click", startGame);
    pauseBtn.addEventListener("click", togglePause);
    restartBtn.addEventListener("click", () => {
        if (running || paused) {
            paused = false;
            startGame();
        } else {
            configureIdleOverlay();
        }
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            e.preventDefault();
            if (running || paused) {
                paused = false;
                startGame();
            }
            return;
        }
        if (e.key === "Enter" && !overlay.hidden && document.activeElement !== gameCustomTimeInput) {
            e.preventDefault();
            startGame();
        }
    });

    function syncGameTimeButtons() {
        let matchedPreset = false;
        document.querySelectorAll("#game-time-group .pill-btn").forEach((btn) => {
            const isMatch = Number(btn.dataset.time) === gameDuration;
            btn.classList.toggle("active", isMatch);
            if (isMatch) matchedPreset = true;
        });
        if (gameCustomTimeForm) {
            gameCustomTimeForm.classList.toggle("active", !matchedPreset && gameDuration > 0);
            if (!matchedPreset && gameDuration > 0 && gameCustomTimeInput) {
                gameCustomTimeInput.value = String(gameDuration);
            }
        }
    }

    document.querySelectorAll("#game-time-group .pill-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            gameDuration = Number(btn.dataset.time || 0);
            localStorage.setItem("tm_game_time", String(gameDuration));
            if (gameCustomTimeInput) gameCustomTimeInput.value = "";
            syncGameTimeButtons();
            if (running || paused) {
                paused = false;
                startGame();
            } else {
                updateHUD();
            }
        });
    });

    if (gameCustomTimeForm && gameCustomTimeInput) {
        gameCustomTimeForm.addEventListener("submit", (e) => {
            e.preventDefault();
            const parsed = parseInt(gameCustomTimeInput.value, 10);
            if (Number.isNaN(parsed)) {
                gameCustomTimeInput.focus();
                return;
            }
            gameDuration = Math.max(10, Math.min(600, parsed));
            gameCustomTimeInput.value = String(gameDuration);
            localStorage.setItem("tm_game_time", String(gameDuration));
            syncGameTimeButtons();
            if (running || paused) {
                paused = false;
                startGame();
            } else {
                updateHUD();
            }
        });
    }

    syncGameTimeButtons();

    document.querySelectorAll("#game-mode-group .pill-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            document.querySelectorAll("#game-mode-group .pill-btn").forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            gameMode = btn.dataset.game || "meteor";
            running = false;
            paused = false;
            cancelAnimationFrame(rafId);
            input.value = "";
            prevInputLen = 0;
            input.disabled = true;
            configureIdleOverlay();
        });
    });

    document.querySelectorAll("#game-diff-group .pill-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            document.querySelectorAll("#game-diff-group .pill-btn").forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            difficulty = btn.dataset.diff || "normal";
            if (running || paused) {
                paused = false;
                startGame();
            } else {
                updateHUD();
            }
        });
    });

    document.querySelectorAll("#game-speed-group .pill-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            document.querySelectorAll("#game-speed-group .pill-btn").forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            speedPreset = btn.dataset.speed || "normal";
            if (running || paused) {
                paused = false;
                startGame();
            } else {
                updateHUD();
            }
        });
    });

    configureIdleOverlay();
});
