import { createControls } from "./controls.js";
import { levels } from "./level.js";
import { drawCreature, drawDarkness, drawOcean, drawTerrain } from "./ocean.js";
import { Player } from "./player.js";
import { quizzes } from "./quiz.js";
import { loadProgress, resetProgress, saveProgress } from "./storage.js";
import { chapters, ending, storyScenes } from "./story.js";
import { createWorld, touchesEnemy, updateWorld } from "./world.js";

const $ = id => document.getElementById(id);
const stage = $("stage");
const canvas = $("sea");
const ctx = canvas.getContext("2d", { alpha: false });
const overlay = $("overlay");
const heading = $("heading");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const view = { x: 0, y: 0, width: 800, height: 450 };
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

let mode = "home";
let currentLevel = 0;
let world = createWorld(levels[0], 0);
let player = new Player(levels[0].start.x, levels[0].start.y);
let collected = 0;
let questionIndex = 0;
let previousTime = performance.now();
let sceneTime = 0;
let lastPaint = -Infinity;
let paintedMode;
let stepRatio = 1;
let displayedEnergy = -1;
let visibleNavigation = "";

const controls = createControls({
    canPlay: () => mode === "playing",
    onPause: togglePause
});

function centerCamera(dt, snap = false) {
    const level = levels[currentLevel];
    const maxX = Math.max(0, level.width - view.width);
    const maxY = Math.max(0, level.height - view.height);
    const targetX = clamp(player.x + player.vx * 0.18 - view.width / 2, 0, maxX);
    const targetY = clamp(player.y + player.vy * 0.13 - view.height / 2, 0, maxY);
    const follow = snap ? 1 : 1 - Math.exp(-dt * 6.8);
    view.x = clamp(view.x + (targetX - view.x) * follow, 0, maxX);
    view.y = clamp(view.y + (targetY - view.y) * follow, 0, maxY);
}

function resize() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    const density = Math.min(2, window.devicePixelRatio || 1);
    const zoom = clamp(Math.min(width, height) / 500, 0.67, 1.45);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    stepRatio = density * zoom;
    view.width = canvas.width / stepRatio;
    view.height = canvas.height / stepRatio;
    centerCamera(0, true);
    draw(sceneTime);
}

function screen(nextMode, title, text, buttons, artwork) {
    mode = nextMode;
    controls.clear();
    controls.setPlaying(false);
    overlay.dataset.screen = nextMode;
    overlay.scrollTop = 0;
    overlay.hidden = false;
    heading.textContent = title;
    $("message").textContent = text;
    const actionContainer = $("actions");
    actionContainer.replaceChildren();
    for (const [label, callback, disabled = false] of buttons) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = label;
        button.disabled = disabled;
        button.addEventListener("click", callback);
        actionContainer.append(button);
    }

    const image = $("story-image");
    const art = $("story-art");
    image.onload = null;
    image.onerror = null;
    art.hidden = true;
    art.dataset.panel = artwork?.panel || "";
    image.hidden = true;
    if (artwork) {
        image.alt = artwork.alt || title;
        image.onload = () => { art.hidden = image.hidden = false; };
        image.src = artwork.image;
        if (image.complete && image.naturalWidth > 0) image.onload();
    } else {
        image.removeAttribute("src");
    }
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
}

function menu() {
    const progress = loadProgress();
    screen("home", "The Lost Light",
        "Dive through five ocean zones and recover the fragments of the Ocean Heart.", [
            ["Begin adventure", () => showStory(0)],
            ["Continue journey", () => progress.completed ? showEnding() : showChapter(progress.unlocked)],
            ["Select zone", levelSelect],
            ["How to play", instructions],
            ["Settings", settings]
        ]);
}

function instructions() {
    screen("menu", "How to play",
        "Swim with WASD, the arrow keys, or the touch joystick. Hold Space, Shift, or the Boost button to swim faster. Boost recharges when you release it.\n\n" +
        "Follow the marker to collect three crystals. Avoid hazards, then swim through the open gate. Answer all five questions to unlock the next zone.",
        [["Return home", menu]]);
}

function settings() {
    screen("menu", "Settings", "This browser saves your unlocked zones and completion on this device.", [
        ["Reset progress", () => screen("menu", "Reset your journey?",
            "Your unlocked zones and completion will be removed from this browser.", [
                ["Confirm reset", () => { resetProgress(); menu(); }],
                ["Cancel", settings]
            ])],
        ["Return home", menu]
    ]);
}

function levelSelect() {
    const progress = loadProgress();
    const buttons = levels.map((level, index) => [
        index <= progress.unlocked ? level.name : `${level.name} · Locked`,
        () => showChapter(index), index > progress.unlocked
    ]);
    buttons.push(["Return home", menu]);
    screen("menu", "Select zone", "Complete each zone to unlock the next.", buttons);
}

function showStory(index) {
    const scene = storyScenes[index];
    const last = index === storyScenes.length - 1;
    const buttons = [[last ? "Begin journey" : "Next scene",
        () => last ? showChapter(0) : showStory(index + 1)]];
    if (index > 0) buttons.push(["Previous scene", () => showStory(index - 1)]);
    buttons.push(["Skip story", () => showChapter(0)]);
    screen("story", scene.title, scene.text, buttons, scene);
}

function setLevel(index) {
    currentLevel = index;
    const level = levels[index];
    world = createWorld(level, index);
    player = new Player(level.start.x, level.start.y);
    collected = 0;
    questionIndex = 0;
    displayedEnergy = -1;
    $("boost-meter").value = 1;
    visibleNavigation = "";
    if ($("navigation")) $("navigation").textContent = "";
    centerCamera(0, true);
    updateHUD();
}

function showChapter(index) {
    setLevel(index);
    const chapter = chapters[index];
    const level = levels[index];
    screen("story", chapter.title, `${chapter.text}\n\n${level.depth} · ${level.topic}`, [
        [`Dive into ${level.name}`, () => startLevel(index)],
        ["Return home", menu]
    ], chapter.image ? chapter : undefined);
}

function startLevel(index) {
    setLevel(index);
    mode = "playing";
    overlay.hidden = true;
    controls.clear();
    controls.setPlaying(true);
}

function updateHUD() {
    const level = levels[currentLevel];
    $("level").textContent = level.name;
    $("depth").textContent = level.depth;
    $("health").textContent = `${"● ".repeat(player.health)}${"○ ".repeat(3 - player.health)}`.trim();
    $("health").setAttribute("aria-label", `${player.health} of 3 health`);
    $("crystals").textContent = `${collected} / ${level.crystalCount}`;
    $("objective").textContent = collected === level.crystalCount ? "Reach the open gate" : "Recover the crystals";
}

function nearestObjective() {
    if (collected === levels[currentLevel].crystalCount) return world.portal;
    let nearest = null;
    let nearestDistance = Infinity;
    for (const crystal of world.crystals) {
        if (crystal.collected) continue;
        const distance = (crystal.x - player.x) ** 2 + (crystal.y - player.y) ** 2;
        if (distance < nearestDistance) {
            nearestDistance = distance;
            nearest = crystal;
        }
    }
    return nearest;
}

function updateNavigation() {
    const navigation = $("navigation");
    if (!navigation) return;
    const target = nearestObjective();
    if (!target) return;
    const distance = Math.round(Math.hypot(target.x - player.x, target.y - player.y) / 50) * 50;
    const label = target === world.portal ? "Gate" : "Crystal";
    const text = distance > 0 ? `${label} · ${distance} m` : `${label} nearby`;
    if (visibleNavigation !== text) {
        visibleNavigation = text;
        navigation.textContent = text;
    }
}

function touchesObjective(item, isPortal = false) {
    const hit = player.hitbox;
    const x = player.x + hit.offsetX - item.x;
    const y = player.y + hit.offsetY - item.y;
    const angle = isPortal ? 0.15 : 0;
    const localX = x * Math.cos(angle) - y * Math.sin(angle);
    const localY = x * Math.sin(angle) + y * Math.cos(angle);
    const rx = item.radius * (isPortal ? 0.78 : 0.65);
    const ry = item.radius * (isPortal ? 1.27 : 0.9);
    return (localX / (rx + hit.rx)) ** 2 + (localY / (ry + hit.ry)) ** 2 < 1;
}

function update(dt) {
    const level = levels[currentLevel];
    const input = controls.read();
    const steps = Math.max(1, Math.ceil(dt / (1 / 90)));
    for (let index = 0; index < steps && mode === "playing"; index++) {
        const step = dt / steps;
        player.update(input, step, level.width, level.height);
        updateWorld(world, player, step);
        checkContacts();
    }
    centerCamera(dt);
    const energy = Math.round(player.energy * 100) / 100;
    if (energy !== displayedEnergy) {
        displayedEnergy = energy;
        $("boost-meter").value = energy;
    }
    if (mode === "playing") updateNavigation();
}

function checkContacts() {
    const level = levels[currentLevel];
    if (player.invincible === 0 && world.enemies.some(enemy => touchesEnemy(player, enemy))) {
        player.health--;
        player.invincible = 1.65;
        updateHUD();
        if (player.health === 0) {
            gameOver();
            return;
        }
    }

    for (const crystal of world.crystals) {
        if (!crystal.collected && touchesObjective(crystal)) {
            crystal.collected = true;
            collected++;
            updateHUD();
        }
    }
    if (collected === level.crystalCount && touchesObjective(world.portal, true)) {
        showQuiz();
    }
}

function visible(item, margin) {
    return item.x >= view.x - margin && item.x <= view.x + view.width + margin &&
        item.y >= view.y - margin && item.y <= view.y + view.height + margin;
}

function drawCrystal(crystal, index, time) {
    ctx.save();
    ctx.translate(crystal.x, crystal.y);
    ctx.rotate(Math.sin(time * 1.7 + index) * 0.14);
    const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 35);
    halo.addColorStop(0, "#baffed8c");
    halo.addColorStop(0.5, "#50efd643");
    halo.addColorStop(1, "#65f4da00");
    ctx.fillStyle = halo;
    ctx.fillRect(-36, -36, 72, 72);
    ctx.beginPath();
    ctx.moveTo(1, -13);
    ctx.lineTo(9, -5);
    ctx.lineTo(7, 7);
    ctx.lineTo(-2, 13);
    ctx.lineTo(-8, 5);
    ctx.lineTo(-7, -4);
    ctx.closePath();
    ctx.fillStyle = "#9aefdb";
    ctx.strokeStyle = "#f2fff1";
    ctx.lineWidth = 0.9;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(1, -13);
    ctx.lineTo(3, 1);
    ctx.lineTo(-2, 13);
    ctx.lineTo(7, 7);
    ctx.lineTo(9, -5);
    ctx.closePath();
    ctx.fillStyle = "#429b9f";
    ctx.fill();
    ctx.restore();
}

function drawPortal(time) {
    const { x, y, radius } = world.portal;
    const open = collected === levels[currentLevel].crystalCount;
    ctx.save();
    ctx.translate(x, y);
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 2.5);
    light.addColorStop(0, open ? "#9ffce08c" : "#18394a85");
    light.addColorStop(0.6, open ? "#4ae0c54b" : "#506d7a2f");
    light.addColorStop(1, "#00000000");
    ctx.fillStyle = light;
    ctx.fillRect(-radius * 2.5, -radius * 2.5, radius * 5, radius * 5);
    ctx.rotate(-0.15);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 0.78, radius * 1.27, 0, 0, Math.PI * 2);
    ctx.fillStyle = open ? "#55c7b562" : "#07181dee";
    ctx.strokeStyle = open ? "#baffeb" : "#7e927d";
    ctx.lineWidth = 2.7;
    ctx.fill();
    ctx.stroke();
    const rotation = open ? time * 0.82 : 0;
    for (let index = 0; index < 8; index++) {
        const angle = index * Math.PI / 4 + rotation;
        ctx.beginPath();
        ctx.ellipse(0, 0, radius, radius * 1.49, 0, angle, angle + Math.PI / 9);
        ctx.strokeStyle = open ? "#77e3c9ab" : "#34494f";
        ctx.lineWidth = index % 2 ? 1 : 2;
        ctx.stroke();
    }
    if (!open) {
        ctx.rotate(0.15);
        ctx.font = "600 9px system-ui";
        ctx.textAlign = "center";
        ctx.fillStyle = "#ccd1ad";
        ctx.fillText(`${collected} / ${levels[currentLevel].crystalCount}`, 0, 3);
    }
    ctx.restore();
}

function drawIndicator() {
    const target = nearestObjective();
    if (!target) return;
    const insetX = 42;
    const insetTop = Math.min(93, view.height * 0.22);
    const insetBottom = Math.min(129, view.height * 0.30);
    const x = target.x - view.x;
    const y = target.y - view.y;
    if (x >= insetX && x <= view.width - insetX && y >= insetTop && y <= view.height - insetBottom) return;

    const drawX = clamp(x, insetX, view.width - insetX);
    const drawY = clamp(y, insetTop, view.height - insetBottom);
    ctx.save();
    ctx.translate(drawX, drawY);
    ctx.fillStyle = "#031b25e6";
    ctx.strokeStyle = "#a7dbcbaa";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.rotate(Math.atan2(y - drawY, x - drawX));
    ctx.fillStyle = "#b6ffe5";
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-5, -5.5);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-5, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

function draw(time) {
    ctx.setTransform(stepRatio, 0, 0, stepRatio, 0, 0);
    const level = levels[currentLevel];
    drawOcean(ctx, level, view, time);
    if (mode === "home" || mode === "menu" || mode === "story" || mode === "ending") return;

    ctx.save();
    ctx.translate(-view.x, -view.y);
    drawTerrain(ctx, level, view, time);
    world.crystals.forEach((crystal, index) => {
        if (!crystal.collected && visible(crystal, 40)) drawCrystal(crystal, index, time);
    });
    if (visible(world.portal, 100)) drawPortal(time);
    for (const enemy of world.enemies) {
        if (visible(enemy, enemy.width + 40)) drawCreature(ctx, enemy, time);
    }
    ctx.restore();

    drawDarkness(ctx, level, view, player, time);
    ctx.save();
    ctx.translate(-view.x, -view.y);
    player.draw(ctx, time, reducedMotion.matches);
    ctx.restore();
    if (mode === "playing") drawIndicator();
}

function showQuiz() {
    const questions = quizzes[currentLevel];
    const question = questions[questionIndex];
    screen("quiz", `Question ${questionIndex + 1} of ${questions.length}`, question.question,
        question.options.map((option, index) => [option, () => checkAnswer(index)]));
}

function checkAnswer(selected) {
    const questions = quizzes[currentLevel];
    const question = questions[questionIndex];
    if (selected === question.answer) {
        screen("quiz", "Correct", question.explanation, [["Continue", () => {
            questionIndex++;
            if (questionIndex >= questions.length) completeLevel();
            else showQuiz();
        }]]);
    } else {
        screen("quiz", "Try again", question.explanation, [["Return to question", showQuiz]]);
    }
}

function completeLevel() {
    const finalLevel = currentLevel === levels.length - 1;
    saveProgress(currentLevel + 1, finalLevel);
    screen("complete", "Fragment recovered", `You completed ${levels[currentLevel].topic}.`, [
        [finalLevel ? "Restore the Ocean Heart" : "Explore next zone",
            () => finalLevel ? showEnding() : showChapter(currentLevel + 1)],
        ["Return home", menu]
    ]);
}

function showEnding() {
    screen("ending", ending.title, ending.text, [
        ["Begin a new adventure", () => showStory(0)],
        ["Return home", menu]
    ], ending.image ? ending : undefined);
}

function gameOver() {
    screen("gameover", "The dive ended", "You ran out of health. Try the zone again.", [
        ["Retry dive", () => startLevel(currentLevel)],
        ["Return home", menu]
    ]);
}

function togglePause() {
    if (mode === "playing") {
        screen("paused", "Dive paused", levels[currentLevel].name, [
            ["Resume dive", togglePause],
            ["Restart dive", () => startLevel(currentLevel)],
            ["Return home", menu]
        ]);
    } else if (mode === "paused") {
        mode = "playing";
        overlay.hidden = true;
        controls.clear();
        controls.setPlaying(true);
    }
}

function gameLoop(timestamp) {
    const dt = clamp((timestamp - previousTime) / 1000, 0, 0.04);
    previousTime = timestamp;
    if (mode === "playing") update(dt);
    const animatedBackdrop = mode === "menu" || mode === "story" || mode === "ending";
    if (mode === "playing" || animatedBackdrop) {
        sceneTime += reducedMotion.matches ? dt * 0.35 : dt;
    }
    if (mode === "playing" || mode !== paintedMode || (animatedBackdrop && timestamp - lastPaint >= 42)) {
        draw(sceneTime);
        lastPaint = timestamp;
        paintedMode = mode;
    }
    requestAnimationFrame(gameLoop);
}

document.addEventListener("visibilitychange", () => {
    if (document.hidden && mode === "playing") togglePause();
});
new ResizeObserver(resize).observe(stage);
updateHUD();
menu();
resize();
requestAnimationFrame(gameLoop);
