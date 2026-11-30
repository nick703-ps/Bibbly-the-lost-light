const directions = {
    left: ["ArrowLeft", "a"],
    right: ["ArrowRight", "d"],
    up: ["ArrowUp", "w"],
    down: ["ArrowDown", "s"]
};
const movementKeys = Object.values(directions).flat();
const boostKeys = [" ", "Shift"];
const joystickDeadZone = 0.12;

export function createControls({ canPlay, onPause }) {
    const shell = document.getElementById("game-shell");
    const stage = document.getElementById("stage");
    const hud = document.getElementById("hud");
    const touchControls = document.getElementById("touch-controls");
    const joystick = document.getElementById("joystick");
    const boost = document.getElementById("boost");
    const pause = document.getElementById("pause");
    const fullscreen = document.getElementById("fullscreen");
    const fullscreenLabel = document.getElementById("fullscreen-label");
    const displayStatus = document.getElementById("display-status");

    const pressed = new Set();
    let joystickPointer = null;
    let boostPointer = null;
    let touchX = 0;
    let touchY = 0;
    let usingFallback = false;
    let fullscreenPending = false;

    function held(bindings) {
        return bindings.some(key => pressed.has(key));
    }

    function moveKnob(x, y) {
        joystick.style.setProperty("--joystick-x", x + "px");
        joystick.style.setProperty("--joystick-y", y + "px");
    }

    function positionJoystick(event) {
        const bounds = joystick.getBoundingClientRect();
        const travel = bounds.width * 0.32;
        if (travel <= 0) return;

        const x = (event.clientX - bounds.left - bounds.width / 2) / travel;
        const y = (event.clientY - bounds.top - bounds.height / 2) / travel;
        const distance = Math.hypot(x, y);
        const limitedDistance = Math.min(1, distance);
        const directionX = distance ? x / distance : 0;
        const directionY = distance ? y / distance : 0;
        const strength = Math.max(0, limitedDistance - joystickDeadZone) / (1 - joystickDeadZone);
        touchX = directionX * strength;
        touchY = directionY * strength;
        moveKnob(directionX * limitedDistance * travel, directionY * limitedDistance * travel);
    }

    function stopJoystick() {
        const pointer = joystickPointer;
        joystickPointer = null;
        touchX = 0;
        touchY = 0;
        moveKnob(0, 0);
        if (pointer !== null && joystick.hasPointerCapture(pointer)) {
            joystick.releasePointerCapture(pointer);
        }
    }

    function stopBoost() {
        const pointer = boostPointer;
        boostPointer = null;
        boost.setAttribute("aria-pressed", "false");
        if (pointer !== null && boost.hasPointerCapture(pointer)) {
            boost.releasePointerCapture(pointer);
        }
    }

    function clear() {
        pressed.clear();
        if (joystickPointer !== null) stopJoystick();
        if (boostPointer !== null) stopBoost();
    }

    function read() {
        const x = Number(held(directions.right)) - Number(held(directions.left)) + touchX;
        const y = Number(held(directions.down)) - Number(held(directions.up)) + touchY;
        const scale = Math.max(1, Math.hypot(x, y));
        return { x: x / scale, y: y / scale, boost: boostPointer !== null || held(boostKeys) };
    }

    function setPlaying(playing) {
        clear();
        hud.hidden = !playing;
        touchControls.hidden = !playing;
        pause.disabled = !playing;
        if (playing) stage.focus({ preventScroll: true });
    }

    function refreshFullscreen() {
        const fullscreenActive = document.fullscreenElement === shell || usingFallback;
        const label = fullscreenActive ? "Exit fullscreen" : "Fullscreen";
        fullscreenLabel.textContent = label;
        fullscreen.setAttribute("aria-pressed", String(fullscreenActive));
        fullscreen.setAttribute("aria-label", fullscreenActive ? label : "Enter fullscreen");
        displayStatus.textContent = fullscreenActive ? "Fullscreen enabled." : "Fullscreen closed.";
    }

    function setFallback(enabled) {
        usingFallback = enabled;
        shell.classList.toggle("is-immersive", enabled);
        document.documentElement.classList.toggle("has-immersive-game", enabled);
        refreshFullscreen();
    }

    async function toggleFullscreen(event) {
        if (fullscreenPending) return;
        clear();
        if (usingFallback) {
            setFallback(false);
            if (event.detail > 0 && canPlay()) stage.focus({ preventScroll: true });
            return;
        }

        fullscreenPending = true;
        try {
            if (document.fullscreenElement === shell) {
                await document.exitFullscreen();
            } else if (document.fullscreenEnabled && shell.requestFullscreen) {
                await shell.requestFullscreen();
            } else {
                setFallback(true);
            }
        } catch {
            if (document.fullscreenElement !== shell) setFallback(true);
        } finally {
            fullscreenPending = false;
            refreshFullscreen();
            if (event.detail > 0 && canPlay()) stage.focus({ preventScroll: true });
        }
    }

    window.addEventListener("keydown", event => {
        const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
        if (key === "Escape" && !event.repeat) {
            if (usingFallback) setFallback(false);
            else onPause();
            return;
        }

        if (!canPlay() || event.altKey || event.ctrlKey || event.metaKey) return;
        if (key === " " && (event.target === pause || event.target === fullscreen)) return;
        if (movementKeys.includes(key) || boostKeys.includes(key)) {
            event.preventDefault();
            pressed.add(key);
        }
    });

    window.addEventListener("keyup", event => {
        const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
        pressed.delete(key);
    });

    window.addEventListener("blur", clear);
    document.addEventListener("visibilitychange", () => {
        if (document.hidden) clear();
    });

    joystick.addEventListener("pointerdown", event => {
        if (!canPlay() || joystickPointer !== null || event.button !== 0) return;
        event.preventDefault();
        joystickPointer = event.pointerId;
        joystick.setPointerCapture(event.pointerId);
        positionJoystick(event);
    });

    joystick.addEventListener("pointermove", event => {
        if (event.pointerId === joystickPointer) positionJoystick(event);
    });

    boost.addEventListener("pointerdown", event => {
        if (!canPlay() || boostPointer !== null || event.button !== 0) return;
        event.preventDefault();
        boostPointer = event.pointerId;
        boost.setPointerCapture(event.pointerId);
        boost.setAttribute("aria-pressed", "true");
    });

    for (const eventType of ["pointerup", "pointercancel", "lostpointercapture"]) {
        joystick.addEventListener(eventType, event => {
            if (event.pointerId === joystickPointer) stopJoystick();
        });
        boost.addEventListener(eventType, event => {
            if (event.pointerId === boostPointer) stopBoost();
        });
    }

    pause.addEventListener("click", onPause);
    fullscreen.addEventListener("click", toggleFullscreen);
    document.addEventListener("fullscreenchange", refreshFullscreen);

    return { read, clear, setPlaying };
}
