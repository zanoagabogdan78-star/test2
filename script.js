let workTimeSeconds = 25 * 60;
let remainingTimeMs = workTimeSeconds * 1000;
let isRunning = false;
let expectedEndTime = 0;
let animationFrameId = null;
let endTimeoutId = null;

const display = document.getElementById('display');
const startBtn = document.getElementById('startBtn');
const resetBtn = document.getElementById('resetBtn');
const timeInput = document.getElementById('timeInput');
const circle = document.querySelector('.progress-ring__circle');
const root = document.documentElement;

// Dynamically handle user input for time
timeInput.addEventListener('change', () => {
    let minutes = parseInt(timeInput.value);
    if (isNaN(minutes) || minutes < 1) minutes = 1;
    timeInput.value = minutes;
    
    // Auto-update timer if not currently running
    if (!isRunning) {
        workTimeSeconds = minutes * 60;
        remainingTimeMs = workTimeSeconds * 1000;
        updateDisplay();
    }
});

// Set up SVG circle progress
const radius = 140;
const circumference = 2 * Math.PI * radius;
circle.style.strokeDasharray = `${circumference} ${circumference}`;
circle.style.strokeDashoffset = 0;

function setProgress(percent) {
    const offset = circumference - (percent / 100) * circumference;
    circle.style.strokeDashoffset = offset;
}

let lastDisplayedText = "";

function updateDisplay() {
    // Calculate total seconds, ceiling ensures display matches actual time boundary
    const totalSeconds = Math.ceil(remainingTimeMs / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    
    const timeText = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    
    // Only update DOM if text actually changed
    if (lastDisplayedText !== timeText) {
        display.textContent = timeText;
        lastDisplayedText = timeText;
    }
    
    // Update progress ring smoothly
    const timeRatio = remainingTimeMs / (workTimeSeconds * 1000);
    setProgress(timeRatio * 100);

    // Apply color changing effect for the final minute
    if (totalSeconds <= 60 && totalSeconds > 0) {
        root.style.setProperty('--theme-color', 'var(--danger-color)');
        root.style.setProperty('--theme-shadow', 'rgba(239, 68, 68, 0.4)');
    } else {
        root.style.setProperty('--theme-color', 'var(--accent-color)');
        root.style.setProperty('--theme-shadow', 'rgba(0, 255, 136, 0.4)');
    }
}

// Minimal Audio Context wrapper for Notification
let audioCtx;

function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}

function playBeep(time, frequency, duration) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(frequency, time);
    
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(1, time + 0.02);
    // Add slight curve for a softer trailing beep
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.start(time);
    osc.stop(time + duration);
}

function playNotification() {
    initAudio();
    const t = audioCtx.currentTime;
    // Play a friendly 3-beep notification sequence
    playBeep(t, 880, 0.2);
    playBeep(t + 0.3, 880, 0.2);
    playBeep(t + 0.6, 1760, 0.6);
}

function timerLoop() {
    if (!isRunning) return;
    
    remainingTimeMs = expectedEndTime - Date.now();
    
    if (remainingTimeMs <= 0) {
        // Timer completed!
        remainingTimeMs = 0;
        isRunning = false;
        clearTimeout(endTimeoutId);
        updateDisplay();
        startBtn.textContent = 'Start';
        playNotification();
    } else {
        updateDisplay();
        animationFrameId = requestAnimationFrame(timerLoop);
    }
}

function toggleTimer() {
    initAudio(); // Required to unlock audio on first interaction
    
    if (isRunning) {
        // Pause logic
        isRunning = false;
        cancelAnimationFrame(animationFrameId);
        clearTimeout(endTimeoutId);
        remainingTimeMs = expectedEndTime - Date.now();
        startBtn.textContent = 'Resume';
    } else {
        // Start or Resume logic
        if (remainingTimeMs <= 0) {
            let minutes = parseInt(timeInput.value);
            if (isNaN(minutes) || minutes < 1) minutes = 1;
            workTimeSeconds = minutes * 60;
            remainingTimeMs = workTimeSeconds * 1000;
        }
        
        isRunning = true;
        startBtn.textContent = 'Pause';
        
        expectedEndTime = Date.now() + remainingTimeMs;
        animationFrameId = requestAnimationFrame(timerLoop);
        
        // Backup timeout for when the browser tab sends requestAnimationFrame to background sleepy-mode
        endTimeoutId = setTimeout(() => {
            if (isRunning) {
                remainingTimeMs = 0;
                isRunning = false;
                cancelAnimationFrame(animationFrameId);
                updateDisplay();
                startBtn.textContent = 'Start';
                playNotification();
            }
        }, remainingTimeMs);
    }
}

function resetTimer() {
    isRunning = false;
    cancelAnimationFrame(animationFrameId);
    clearTimeout(endTimeoutId);
    
    // Read directly from the input user when resetting
    let minutes = parseInt(timeInput.value);
    if (isNaN(minutes) || minutes < 1) minutes = 1;
    workTimeSeconds = minutes * 60;
    
    remainingTimeMs = workTimeSeconds * 1000;
    updateDisplay();
    startBtn.textContent = 'Start';
}

startBtn.addEventListener('click', toggleTimer);
resetBtn.addEventListener('click', resetTimer);

// --- Tracker Logic ---
const setLossInput = document.getElementById('setLossInput');
const addSetsBtn = document.getElementById('addSetsBtn');
const totalLostSetsDisplay = document.getElementById('totalLostSets');
const resetSetsBtn = document.getElementById('resetSetsBtn');

// Load total sets from LocalStorage, default to 0
let totalSetsLost = parseInt(localStorage.getItem('totalSetsLost')) || 0;

function updateTotalSetsDisplay() {
    totalLostSetsDisplay.textContent = totalSetsLost;
}

addSetsBtn.addEventListener('click', () => {
    const newlyLost = parseInt(setLossInput.value);
    if (!isNaN(newlyLost)) {
        totalSetsLost += newlyLost;
        localStorage.setItem('totalSetsLost', totalSetsLost);
        updateTotalSetsDisplay();
    }
});

resetSetsBtn.addEventListener('click', () => {
    if (confirm("Esti sigur ca vrei sa resetezi totalul pe saptamana asta?")) {
        totalSetsLost = 0;
        localStorage.setItem('totalSetsLost', totalSetsLost);
        updateTotalSetsDisplay();
    }
});

updateTotalSetsDisplay();
// ---------------------

// Initialize static frame
updateDisplay();
