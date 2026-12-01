// ==========================================================================
// TypingMaster — Zen Studio Engine, Web Audio Synthesizer & Keycap Heatmap
// ==========================================================================

document.addEventListener("DOMContentLoaded", () => {
    // Mobile navigation toggle
    const mobileToggle = document.getElementById("mobile-toggle");
    const navMenu = document.getElementById("nav-menu");
    if (mobileToggle && navMenu) {
        mobileToggle.addEventListener("click", () => {
            const isOpen = navMenu.classList.toggle("is-open");
            mobileToggle.setAttribute("aria-expanded", String(isOpen));
        });
    }

    const stage = document.getElementById("typing-stage");
    const input = document.getElementById("typing-input");
    const textDisplay = document.getElementById("text-display");
    if (!stage || !input || !textDisplay) return;

    // ----------------------------------------------------------------------
    // Web Audio API Tactile Keystroke Sound Engine (Zero External Files)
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
            const sampleRate = audioCtx.sampleRate;
            const len = Math.floor(sampleRate * 0.05);
            noiseBuffer = audioCtx.createBuffer(1, len, sampleRate);
            const data = noiseBuffer.getChannelData(0);
            for (let i = 0; i < len; i++) {
                data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleRate * 0.008));
            }
        }
        if (audioCtx.state === "suspended") {
            audioCtx.resume().catch(() => {});
        }
        return audioCtx;
    }

    function playKeySound(isCorrect, isSpace) {
        if (soundMode === "off") return;
        const ctx = ensureAudio();
        if (!ctx || !noiseBuffer) return;

        const now = ctx.currentTime;

        if (!isCorrect) {
            // Subtle muted error thud
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "triangle";
            osc.frequency.setValueAtTime(145, now);
            osc.frequency.exponentialRampToValueAtTime(75, now + 0.075);
            gain.gain.setValueAtTime(0.18, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.085);
            return;
        }

        // Click noise burst
        const noise = ctx.createBufferSource();
        noise.buffer = noiseBuffer;

        const filter = ctx.createBiquadFilter();
        const noiseGain = ctx.createGain();

        if (soundMode === "mech") {
            filter.type = "bandpass";
            filter.frequency.setValueAtTime(isSpace ? 900 : 1850 + Math.random() * 280, now);
            filter.Q.setValueAtTime(2.4, now);
            noiseGain.gain.setValueAtTime(0.24, now);
            noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
        } else if (soundMode === "soft") {
            filter.type = "lowpass";
            filter.frequency.setValueAtTime(isSpace ? 420 : 680 + Math.random() * 120, now);
            noiseGain.gain.setValueAtTime(0.22, now);
            noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
        } else {
            // typewriter crisp
            filter.type = "highpass";
            filter.frequency.setValueAtTime(isSpace ? 1100 : 2100 + Math.random() * 350, now);
            noiseGain.gain.setValueAtTime(0.20, now);
            noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
        }

        noise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(ctx.destination);
        noise.start(now);
        noise.stop(now + 0.045);

        // Low body thock oscillator
        const bodyOsc = ctx.createOscillator();
        const bodyGain = ctx.createGain();
        bodyOsc.type = "sine";
        const baseFreq = soundMode === "soft" ? 135 : (soundMode === "mech" ? 175 : 220);
        bodyOsc.frequency.setValueAtTime(isSpace ? baseFreq * 0.78 : baseFreq + Math.random() * 22, now);
        bodyOsc.frequency.exponentialRampToValueAtTime(55, now + 0.038);

        bodyGain.gain.setValueAtTime(soundMode === "soft" ? 0.17 : 0.12, now);
        bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

        bodyOsc.connect(bodyGain);
        bodyGain.connect(ctx.destination);
        bodyOsc.start(now);
        bodyOsc.stop(now + 0.045);
    }

    function playCompleteChime() {
        if (soundMode === "off") return;
        const ctx = ensureAudio();
        if (!ctx) return;

        const notes = [523.25, 659.25, 783.99]; // C5 E5 G5
        notes.forEach((freq, idx) => {
            const t = ctx.currentTime + idx * 0.075;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, t);
            gain.gain.setValueAtTime(0.001, t);
            gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(t);
            osc.stop(t + 0.30);
        });
    }

    // ----------------------------------------------------------------------
    // Curated Prompt Library & Dynamic Natural Word Bank
    // ----------------------------------------------------------------------
    const WORD_FLOW_BANK = [
        "time", "work", "mind", "flow", "hand", "keys", "fast", "calm", "move", "open",
        "code", "plan", "read", "play", "step", "home", "line", "word", "note", "clear",
        "focus", "build", "learn", "write", "skill", "speed", "sound", "light", "quiet", "peace",
        "ready", "start", "steady", "rhythm", "smooth", "clean", "sharp", "smart", "fresh", "brief",
        "every", "never", "still", "where", "while", "since", "under", "above", "along", "across",
        "around", "before", "beyond", "inside", "within", "toward", "simple", "direct", "modern", "bright",
        "strong", "stable", "silent", "gentle", "nature", "forest", "stream", "breeze", "silver", "harbor",
        "window", "garden", "shadow", "summer", "winter", "spring", "autumn", "planet", "orbit", "signal",
        "bridge", "castle", "canvas", "moment", "memory", "future", "design", "format", "method", "system",
        "engine", "client", "server", "record", "search", "filter", "window", "button", "cursor", "screen",
        "letter", "phrase", "syntax", "module", "packet", "branch", "commit", "review", "launch", "deploy",
        "spirit", "energy", "motion", "effort", "result", "target", "growth", "craft", "habit", "muscle",
        "finger", "detail", "anchor", "beacon", "vessel", "horizon", "thunder", "whisper", "crystal", "lantern"
    ];

    const PROMPTS = {
        standard: [
            "the silent rhythm of keys moves across a quiet mind where focus builds steady flow without effort as clarity guides every clean keystroke forward",
            "consistent daily practice builds muscle memory faster than occasional long sessions focus on keeping a steady rhythm and accurate keystrokes first",
            "clean code is not written by following rigid rules it comes from caring about clarity consistent naming and predictable data flow across every module",
            "morning light drifts through the open window while a calm breeze carries the quiet hum of steady focus across the wooden desk",
            "small daily habits shape long term mastery when patience guides each step forward without rushing toward the finish line"
        ],
        quotes: [
            "Simplicity is prerequisite to reliability. Before optimizing an algorithm or adding another abstraction layer, make sure the underlying problem is clearly understood.",
            "First solve the problem accurately, then refine the architecture, and finally measure performance where real bottlenecks exist rather than guessing in the dark.",
            "Programs must be written for people to read, and only incidentally for machines to execute. Readability is the foundation of software that lasts.",
            "Perfection is achieved, not when there is nothing more to add, but when there is nothing left to take away.",
            "Make it work, make it right, make it fast. Clean design emerges when each stage respects the lessons of the one before it.",
            "Quality is never an accident; it is always the result of high intention, sincere effort, intelligent direction, and skillful execution.",
            "Controlling complexity is the essence of computer programming. Great engineers turn tangled requirements into simple, composable parts.",
            "We are what we repeatedly do. Excellence, then, is not an act, but a habit practiced calmly every single day.",
            "Any fool can write code that a computer can understand. Good programmers write code that humans can understand without effort.",
            "Slow is smooth, and smooth is fast. Keep your shoulders relaxed, let your fingers glide, and accuracy will carry your speed upward."
        ],
        code: [
            "def calculate_wpm(correct_chars, elapsed): return 0 if elapsed <= 0 else round((correct_chars / 5) / (elapsed / 60))",
            "SELECT u.username, l.best_wpm, ROUND(l.avg_accuracy, 1) AS acc FROM leaderboard l JOIN users u ON u.id = l.user_id ORDER BY l.best_wpm DESC LIMIT 10;",
            "async function saveResult(data) { const res = await fetch('/save_score', { method: 'POST', body: new URLSearchParams(data) }); return res.ok; }",
            "const topPlayers = scores.filter((s) => s.accuracy >= 95).sort((a, b) => b.wpm - a.wpm).slice(0, 5);",
            "def verify_token(serializer, token, max_age=1800): return serializer.loads(token, max_age=max_age)",
            "INSERT INTO typing_history (user_id, wpm, accuracy, mistakes) VALUES (%s, %s, %s, %s);",
            "git checkout -b feat/zen-sound-engine && git add -A && git commit -m 'Add Web Audio keystroke synthesizer'",
            "const debounce = (fn, ms = 250) => { let id; return (...args) => { clearTimeout(id); id = setTimeout(() => fn(...args), ms); }; };",
            "docker compose up --build -d && docker compose logs -f web",
            "interface TypingMetrics { wpm: number; accuracy: number; mistakes: number; elapsedMs: number; }"
        ],
        technical: [
            "Distributed systems balance consistency, availability, and partition tolerance across replicated nodes while structured observability keeps services resilient under load.",
            "HTTP/2 multiplexing reduces head-of-line blocking at the application layer, while connection pooling and prepared SQL statements minimize database round-trip latency.",
            "Content delivery networks cache static assets close to end users, cutting round-trip times and shielding origin servers during sudden traffic spikes.",
            "Idempotent API endpoints ensure that retried network requests never create duplicate side effects, even when clients experience intermittent packet loss.",
            "B-tree indexes accelerate range queries and sorted lookups in relational databases, though excessive indexing adds write amplification during bulk inserts.",
            "Event-driven architectures decouple producers from consumers through durable message queues, enabling independent scaling and graceful backpressure handling.",
            "Cryptographic password hashing with per-user salts and memory-hard functions like scrypt or Argon2 protects stored credentials against offline brute-force attacks.",
            "Browser rendering pipelines stay at sixty frames per second when animations target GPU-composited properties like transform and opacity instead of layout geometry."
        ]
    };

    const wpmEl = document.getElementById("wpm-value");
    const accEl = document.getElementById("accuracy-value");
    const timerEl = document.getElementById("timer-value");
    const errorsEl = document.getElementById("errors-value");
    const progressEl = document.getElementById("progress-fill");
    const statusText = document.getElementById("stage-status-text");
    const focusHint = document.getElementById("focus-hint");
    const resultPanel = document.getElementById("result-panel");
    const saveStatusEl = document.getElementById("save-status");
    const retrySaveBtn = document.getElementById("retry-save-btn");
    const soundBtn = document.getElementById("sound-toggle-btn");
    const soundLabelEl = document.getElementById("sound-label");
    const kbWrap = document.getElementById("keyboard-wrap");
    const kbToggleBtn = document.getElementById("kb-toggle-btn");
    const isAuthenticated = document.body.dataset.authenticated === "true";

    let duration = Math.max(5, Math.min(600, Number(localStorage.getItem("tm_duration") || 60) || 60));
    let mode = "standard";
    let timeLeft = duration;
    let timerId = null;
    let started = false;
    let finished = false;
    let startTimestamp = null;
    let targetText = "";
    let charSpans = [];
    let prevTypedLength = 0;
    let completedCorrect = 0;
    let completedTotal = 0;
    let completedErrors = 0;
    let lastPayload = null;

    // ----------------------------------------------------------------------
    // Sound & Keyboard UI Controls
    // ----------------------------------------------------------------------
    function syncSoundUI() {
        if (!soundBtn || !soundLabelEl) return;
        soundLabelEl.textContent = SOUND_LABELS[soundMode];
        soundBtn.classList.toggle("is-muted", soundMode === "off");
    }

    if (soundBtn) {
        syncSoundUI();
        soundBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            const nextIdx = (SOUND_MODES.indexOf(soundMode) + 1) % SOUND_MODES.length;
            soundMode = SOUND_MODES[nextIdx];
            localStorage.setItem("tm_sound_mode", soundMode);
            syncSoundUI();
            if (soundMode !== "off") playKeySound(true, false);
            if (!finished) input.focus();
        });
    }

    let showKeyboard = localStorage.getItem("tm_show_kb") !== "false";
    function syncKeyboardVisibility() {
        if (!kbWrap || !kbToggleBtn) return;
        kbWrap.classList.toggle("is-hidden", !showKeyboard);
        kbToggleBtn.classList.toggle("active", showKeyboard);
    }
    if (kbToggleBtn && kbWrap) {
        syncKeyboardVisibility();
        kbToggleBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            showKeyboard = !showKeyboard;
            localStorage.setItem("tm_show_kb", String(showKeyboard));
            syncKeyboardVisibility();
            if (!finished) input.focus();
        });
    }

    function normalizeKeyToken(ch) {
        if (!ch) return "";
        if (ch === " ") return " ";
        return ch.toLowerCase();
    }

    function highlightTargetKey(expectedChar) {
        if (!kbWrap) return;
        const token = normalizeKeyToken(expectedChar);
        kbWrap.querySelectorAll(".kb-key").forEach((el) => {
            el.classList.toggle("is-target", el.dataset.key === token);
        });
    }

    function flashPressedKey(typedChar, isCorrect) {
        if (!kbWrap || !typedChar) return;
        const token = normalizeKeyToken(typedChar);
        const keyEl = [...kbWrap.querySelectorAll(".kb-key")].find((el) => el.dataset.key === token);
        if (!keyEl) return;

        const cls = isCorrect ? "is-hit" : "is-miss";
        keyEl.classList.remove("is-hit", "is-miss");
        void keyEl.offsetWidth; // restart transition
        keyEl.classList.add(cls);
        setTimeout(() => keyEl.classList.remove(cls), 130);
    }

    // ----------------------------------------------------------------------
    // Prompt Rendering & Active Word Span Calculation
    // ----------------------------------------------------------------------
    function buildWordFlow(count) {
        const words = [];
        for (let i = 0; i < count; i++) {
            const recent = words.slice(-18);
            const pool = WORD_FLOW_BANK.filter((w) => !recent.includes(w));
            const source = pool.length ? pool : WORD_FLOW_BANK;
            words.push(source[Math.floor(Math.random() * source.length)]);
        }
        return words.join(" ");
    }

    function pickPrompt() {
        if (mode === "standard") {
            const targetWords = Math.max(25, Math.min(240, Math.round(duration * 1.1)));
            // Alternate between curated sentences and fresh random word flows on short runs
            if (Math.random() < 0.35 && duration <= 30) {
                const list = PROMPTS.standard.filter((p) => p !== targetText);
                return list[Math.floor(Math.random() * list.length)];
            }
            return buildWordFlow(targetWords);
        }

        const list = PROMPTS[mode] || PROMPTS.quotes;
        const candidates = list.length > 1 ? list.filter((p) => p !== targetText) : list;
        const first = candidates[Math.floor(Math.random() * candidates.length)];

        // Chain additional distinct prompts for longer custom/preset durations
        if (duration >= 60 && list.length > 2) {
            const extraCount = duration >= 150 ? 2 : 1;
            const chosen = [first];
            for (let i = 0; i < extraCount; i++) {
                const rest = list.filter((p) => !chosen.includes(p) && p !== targetText);
                if (rest.length) {
                    chosen.push(rest[Math.floor(Math.random() * rest.length)]);
                }
            }
            return chosen.join(" ");
        }
        return first;
    }

    function renderPrompt() {
        targetText = pickPrompt();
        textDisplay.textContent = "";
        const fragment = document.createDocumentFragment();
        charSpans = [...targetText].map((ch, idx) => {
            const span = document.createElement("span");
            span.className = idx === 0 ? "char current" : "char";
            span.textContent = ch;
            fragment.appendChild(span);
            return span;
        });
        textDisplay.appendChild(fragment);
        textDisplay.scrollTop = 0;
        textDisplay.classList.remove("is-refreshing");
        void textDisplay.offsetWidth;
        textDisplay.classList.add("is-refreshing");
        highlightTargetKey(targetText[0]);
    }

    function getActiveWordRange(pos) {
        if (pos >= targetText.length) return [-1, -1];
        let start = pos;
        while (start > 0 && targetText[start - 1] !== " ") start--;
        let end = pos;
        while (end < targetText.length && targetText[end] !== " ") end++;
        return [start, end];
    }

    function updateStatusIndicator() {
        if (finished) {
            statusText.textContent = "completed";
        } else if (started) {
            statusText.textContent = "recording";
        } else if (document.activeElement === input) {
            statusText.textContent = "focused";
        } else {
            statusText.textContent = "ready";
        }
    }

    function resetTest({ keepPrompt = false } = {}) {
        clearInterval(timerId);
        timerId = null;
        started = false;
        finished = false;
        startTimestamp = null;
        timeLeft = duration;
        prevTypedLength = 0;
        completedCorrect = 0;
        completedTotal = 0;
        completedErrors = 0;
        lastPayload = null;

        input.value = "";
        input.disabled = false;

        stage.classList.remove("is-started");
        timerEl.classList.remove("is-warning");
        resultPanel.hidden = true;
        if (retrySaveBtn) retrySaveBtn.hidden = true;

        wpmEl.textContent = "0";
        accEl.textContent = "100%";
        timerEl.textContent = `${duration}s`;
        errorsEl.textContent = "0";
        progressEl.style.width = "0%";
        focusHint.textContent = "click here or start typing to begin";

        if (!keepPrompt || !targetText) {
            renderPrompt();
        } else {
            textDisplay.scrollTop = 0;
        }
        computeStats();
        updateStatusIndicator();
        input.focus();
    }

    function computeStats() {
        const typed = input.value;
        const [wordStart, wordEnd] = getActiveWordRange(typed.length);
        let lineCorrect = 0;
        let lineErrors = 0;

        for (let idx = 0; idx < charSpans.length; idx++) {
            const span = charSpans[idx];
            const inWord = idx >= wordStart && idx < wordEnd && targetText[idx] !== " ";
            let cls = "char";
            if (inWord) cls += " in-active-word";

            if (idx < typed.length) {
                if (typed[idx] === targetText[idx]) {
                    cls += " correct";
                    lineCorrect++;
                } else {
                    cls += " incorrect";
                    lineErrors++;
                }
            } else if (idx === typed.length) {
                cls += " current";
                const relativeTop = span.offsetTop - textDisplay.offsetTop;
                const targetScroll = Math.max(0, relativeTop - 46);
                if (Math.abs(textDisplay.scrollTop - targetScroll) > 10) {
                    textDisplay.scrollTop = targetScroll;
                }
            }
            span.className = cls;
        }

        const totalCorrect = completedCorrect + lineCorrect;
        const totalTyped = completedTotal + typed.length;
        const totalErrors = completedErrors + lineErrors;

        const elapsedSeconds = startTimestamp
            ? Math.max(1, (Date.now() - startTimestamp) / 1000)
            : 1;
        const wpm = started ? Math.max(0, Math.round((totalCorrect / 5) / (elapsedSeconds / 60))) : 0;
        const accuracy = totalTyped > 0 ? Math.round((totalCorrect / totalTyped) * 100) : 100;

        wpmEl.textContent = String(wpm);
        accEl.textContent = `${accuracy}%`;
        errorsEl.textContent = String(totalErrors);

        const pct = started
            ? Math.min(100, ((duration - timeLeft) / duration) * 100)
            : 0;
        progressEl.style.width = `${pct.toFixed(1)}%`;

        highlightTargetKey(targetText[typed.length] || "");

        return {
            wpm,
            accuracy,
            correct: totalCorrect,
            errors: totalErrors,
            total: totalTyped,
            lineCorrect,
            lineErrors,
            lineTotal: typed.length
        };
    }

    function advanceToNextPrompt(lineStats) {
        completedCorrect += lineStats.lineCorrect;
        completedTotal += lineStats.lineTotal;
        completedErrors += lineStats.lineErrors;
        input.value = "";
        prevTypedLength = 0;
        renderPrompt();
        computeStats();
    }

    function getFeedbackMessage(wpm, accuracy) {
        if (wpm >= 85 && accuracy >= 95) return "Exceptional speed and precision. Ready for top leaderboard ranks.";
        if (wpm >= 65 && accuracy >= 92) return "Strong pace with clean accuracy. Keep pushing your consistency.";
        if (wpm >= 45) return "Solid baseline. Aim for 95%+ accuracy to unlock faster bursts.";
        return "Steady progress. Focus on clean keystrokes over rushing to build lasting speed.";
    }

    async function persistScore(stats) {
        if (!isAuthenticated) {
            saveStatusEl.className = "save-status";
            saveStatusEl.textContent = "guest mode — not saved";
            return;
        }

        saveStatusEl.className = "save-status";
        saveStatusEl.textContent = "saving...";
        if (retrySaveBtn) retrySaveBtn.hidden = true;

        lastPayload = {
            wpm: stats.wpm,
            accuracy: stats.accuracy,
            mistakes: stats.errors
        };

        try {
            const response = await fetch("/save_score", {
                method: "POST",
                credentials: "same-origin",
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
                body: new URLSearchParams(lastPayload)
            });

            if (response.ok) {
                saveStatusEl.className = "save-status is-saved";
                saveStatusEl.textContent = "saved to leaderboard";
            } else {
                throw new Error(`HTTP ${response.status}`);
            }
        } catch (err) {
            saveStatusEl.className = "save-status is-error";
            saveStatusEl.textContent = "could not save";
            if (retrySaveBtn) retrySaveBtn.hidden = false;
        }
    }

    function finishTest() {
        if (finished) return;
        finished = true;
        clearInterval(timerId);
        timerId = null;
        input.disabled = true;

        const stats = computeStats();
        playCompleteChime();

        const prevBest = Number(localStorage.getItem("tm_best_wpm") || 0);
        const best = Math.max(prevBest, stats.wpm);
        localStorage.setItem("tm_best_wpm", String(best));

        document.getElementById("final-wpm").textContent = `${stats.wpm} WPM`;
        document.getElementById("final-accuracy").textContent = `${stats.accuracy}%`;
        document.getElementById("final-chars").textContent = `${stats.correct} / ${stats.total}`;
        document.getElementById("final-errors").textContent = String(stats.errors);
        document.getElementById("best-badge").textContent = `best: ${best} WPM`;
        document.getElementById("result-feedback").textContent = getFeedbackMessage(stats.wpm, stats.accuracy);

        updateStatusIndicator();
        resultPanel.hidden = false;
        resultPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });

        persistScore(stats);
    }

    function startTimer() {
        if (started || finished) return;
        started = true;
        startTimestamp = Date.now();
        stage.classList.add("is-started");
        updateStatusIndicator();

        timerId = setInterval(() => {
            timeLeft--;
            timerEl.textContent = `${Math.max(0, timeLeft)}s`;

            if (timeLeft <= 10) {
                timerEl.classList.add("is-warning");
            }

            computeStats();
            if (timeLeft <= 0) {
                finishTest();
            }
        }, 1000);
    }

    input.addEventListener("input", () => {
        if (finished) return;
        if (input.value.length > targetText.length) {
            input.value = input.value.slice(0, targetText.length);
        }

        const typed = input.value;
        // Play sound & animate keycap when typing forward
        if (typed.length > prevTypedLength) {
            const idx = typed.length - 1;
            const lastChar = typed[idx];
            const isCorrect = lastChar === targetText[idx];
            playKeySound(isCorrect, lastChar === " ");
            flashPressedKey(lastChar, isCorrect);
        } else if (typed.length < prevTypedLength) {
            // Subtle backspace tick
            playKeySound(true, false);
        }
        prevTypedLength = typed.length;

        if (!started && typed.length > 0) {
            startTimer();
        }
        const stats = computeStats();
        if (typed.length >= targetText.length) {
            if (timeLeft > 0) {
                advanceToNextPrompt(stats);
            } else {
                finishTest();
            }
        }
    });

    stage.addEventListener("click", () => {
        if (!finished) input.focus();
    });

    input.addEventListener("focus", () => {
        stage.classList.add("is-focused");
        focusHint.textContent = started ? "" : "type to start timer";
        updateStatusIndicator();
    });

    input.addEventListener("blur", () => {
        stage.classList.remove("is-focused");
        if (!finished) {
            focusHint.textContent = started ? "paused — click to resume" : "click here or start typing to begin";
        }
        updateStatusIndicator();
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            e.preventDefault();
            resetTest();
            return;
        }

        if (finished || document.activeElement === input) return;

        const tag = document.activeElement?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
            input.focus();
        }
    });

    document.getElementById("restart-btn").addEventListener("click", (e) => {
        e.stopPropagation();
        if (started && !finished) {
            input.value = "";
            prevTypedLength = 0;
            renderPrompt();
            computeStats();
            input.focus();
        } else {
            resetTest();
        }
    });

    document.getElementById("result-restart-btn").addEventListener("click", () => resetTest());

    if (retrySaveBtn) {
        retrySaveBtn.addEventListener("click", () => {
            if (lastPayload) {
                persistScore({
                    wpm: lastPayload.wpm,
                    accuracy: lastPayload.accuracy,
                    errors: lastPayload.mistakes
                });
            }
        });
    }

    const customDurForm = document.getElementById("custom-duration-form");
    const customDurInput = document.getElementById("custom-duration-input");

    function syncDurationButtons() {
        let matchedPreset = false;
        document.querySelectorAll("#duration-group .pill-btn").forEach((btn) => {
            const isMatch = Number(btn.dataset.duration) === duration;
            btn.classList.toggle("active", isMatch);
            if (isMatch) matchedPreset = true;
        });
        if (customDurForm) {
            customDurForm.classList.toggle("active", !matchedPreset);
            if (!matchedPreset && customDurInput) {
                customDurInput.value = String(duration);
            }
        }
    }

    document.querySelectorAll("#duration-group .pill-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            duration = Number(btn.dataset.duration || 60);
            localStorage.setItem("tm_duration", String(duration));
            if (customDurInput) customDurInput.value = "";
            syncDurationButtons();
            resetTest({ keepPrompt: true });
        });
    });

    if (customDurForm && customDurInput) {
        customDurForm.addEventListener("submit", (e) => {
            e.preventDefault();
            const parsed = parseInt(customDurInput.value, 10);
            if (Number.isNaN(parsed)) {
                customDurInput.focus();
                return;
            }
            duration = Math.max(5, Math.min(600, parsed));
            customDurInput.value = String(duration);
            localStorage.setItem("tm_duration", String(duration));
            syncDurationButtons();
            resetTest({ keepPrompt: true });
        });
    }

    syncDurationButtons();

    document.querySelectorAll("#mode-group .pill-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            const nextMode = btn.dataset.mode || "standard";
            if (nextMode === mode) {
                if (!finished) input.focus();
                return;
            }
            document.querySelectorAll("#mode-group .pill-btn").forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            mode = nextMode;
            resetTest();
        });
    });

    resetTest();
});
