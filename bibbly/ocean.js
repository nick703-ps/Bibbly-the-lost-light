const TAU = Math.PI * 2;
const sceneCache = new WeakMap();
const backdropFiles = {
    reef: "sunlight.webp", kelp: "twilight.webp", canyon: "midnight.webp",
    vents: "abyssal.webp", trench: "hadal.webp"
};
const backdrops = new Map();

function random(seed) {
    const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return value - Math.floor(value);
}

function ink(ctx, color) {
    ctx.fillStyle = color;
    ctx.fill();
}

function line(ctx, color, width = 1) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
}

function oval(ctx, x, y, width, height, color, tilt = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, width, height, tilt, 0, TAU);
    ink(ctx, color);
}

function wash(ctx, top, middle, bottom) {
    const fill = ctx.createLinearGradient(0, -23, 0, 30);
    fill.addColorStop(0, top);
    fill.addColorStop(0.51, middle);
    fill.addColorStop(1, bottom);
    return fill;
}

function terrainData(level) {
    if (sceneCache.has(level)) return sceneCache.get(level);
    const seed = level.width + level.height;
    const rock = Array.from({ length: 3 }, (_, layer) =>
        Array.from({ length: Math.ceil(level.width / (210 - layer * 42)) + 5 }, (_, i) => {
            const index = seed + i + 37 * layer;
            return {
                x: i * (210 - layer * 42) - 400,
                height: 90 + random(index) * (255 + level.darkness * 310),
                skew: 22 + random(index + 8) * 105,
                flank: 112 + random(index + 31) * 205
            };
        })
    );
    const fish = Array.from({ length: 12 }, (_, i) => ({
        x: random(seed + i * 3 + 9) * level.width,
        y: level.height * (0.11 + random(seed + i * 3) * 0.69),
        count: 9 + Math.round(random(seed + i * 3 + 13) * 11),
        direction: i % 2 ? 1 : -1
    }));
    const decor = level.landmarks.map((mark, i) => ({
        ...mark,
        seed: seed + i * 19,
        accents: Array.from({ length: 12 }, (_, j) => random(seed + i * 19 + j * 7))
    }));
    const scene = { rock, fish, decor };
    sceneCache.set(level, scene);
    return scene;
}

function drawRidges(ctx, level, view, rock) {
    rock.forEach((ridge, layer) => {
        const parallax = 0.27 + layer * 0.19;
        const floor = level.height * (0.44 + layer * 0.16) - view.y * parallax;
        const fill = ctx.createLinearGradient(0, floor - 235, 0, floor + 170);
        fill.addColorStop(0, `rgba(${level.veil}, ${0.055 + layer * 0.062})`);
        fill.addColorStop(1, `rgba(${level.veil}, ${0.32 + layer * 0.087})`);
        ctx.fillStyle = fill;
        ctx.beginPath();
        for (const stone of ridge) {
            const x = stone.x - view.x * parallax;
            if (x + stone.flank < -12 || x - stone.flank > view.width + 12) continue;
            const peak = floor - stone.height;
            ctx.moveTo(x - stone.flank, floor + 80);
            ctx.bezierCurveTo(x - 84, floor + 32, x - 115, peak + 110, x - 67, peak + 68);
            ctx.lineTo(x - 18, peak + 51);
            ctx.quadraticCurveTo(x - 11, peak - 3, x + 22, peak + 6);
            ctx.lineTo(x + stone.skew, peak + 64);
            ctx.bezierCurveTo(x + stone.skew + 26, peak + 91, x + 94, floor + 18, x + stone.flank, floor + 80);
            ctx.lineTo(x + stone.flank, view.height + 20);
            ctx.lineTo(x - stone.flank, view.height + 20);
            ctx.closePath();
        }
        ctx.fill();
    });
}

function drawShafts(ctx, level, view, time) {
    if (level.darkness >= 0.44) return;
    const fade = Math.max(0, 1 - view.y / (level.height * 0.7));
    const strength = (0.16 - level.darkness * 0.45) * fade;
    if (strength <= 0.005) return;
    const xOffset = view.x * 0.2;
    const height = view.height * 1.13;
    const drift = 0.46;
    const start = Math.floor(xOffset / 180) - 1;
    const end = Math.ceil((view.width + xOffset + height * drift) / 180) + 2;
    for (let i = start; i < end; i++) {
        const x = i * 180 - xOffset + Math.sin(time * 0.29 + i) * 28;
        const width = 16 + random(i + 5) * 53;
        const intensity = strength * (0.33 + random(i + 12) * 0.67);
        const nx = width * 1.1;
        const ny = nx * drift;
        const shaft = ctx.createLinearGradient(x - nx, -ny, x + nx, ny);
        shaft.addColorStop(0, "rgba(170, 237, 218, 0)");
        shaft.addColorStop(0.28, `rgba(170, 237, 218, ${intensity * 0.32})`);
        shaft.addColorStop(0.51, `rgba(192, 244, 222, ${intensity})`);
        shaft.addColorStop(0.75, `rgba(170, 237, 218, ${intensity * 0.28})`);
        shaft.addColorStop(1, "rgba(170, 237, 218, 0)");
        ctx.beginPath();
        ctx.moveTo(x - width * 1.38, 0);
        ctx.lineTo(x + width * 1.38, 0);
        ctx.lineTo(x + width * 1.38 - height * drift, height);
        ctx.lineTo(x - width * 1.38 - height * drift, height);
        ctx.closePath();
        ink(ctx, shaft);
    }
}

function drawSchools(ctx, level, view, time, schools) {
    if (level.darkness >= 0.63) return;
    for (let i = 0; i < schools.length; i++) {
        const school = schools[i];
        const x = school.x + Math.sin(time * 0.25 + i) * 92 - view.x * 0.72;
        const y = school.y + Math.cos(time * 0.35 + i) * 28 - view.y * 0.65;
        if (x < -110 || x > view.width + 110 || y < -85 || y > view.height + 85) continue;
        ctx.beginPath();
        for (let fish = 0; fish < school.count; fish++) {
            const phase = fish * 2.39996;
            const spread = Math.sqrt(fish + 1);
            const fx = x + Math.sin(phase + time * 0.22) * spread * 15;
            const fy = y + Math.cos(phase) * spread * 6;
            const scale = (2.3 + random(fish + i) * 3.6) * school.direction;
            ctx.moveTo(fx - scale * 1.3, fy - 1.8);
            ctx.lineTo(fx - scale * 0.65, fy - 0.4);
            ctx.quadraticCurveTo(fx + 0.4 * scale, fy - 2.4, fx + scale, fy);
            ctx.quadraticCurveTo(fx + 0.15 * scale, fy + 2.2, fx - scale * 0.65, fy + 0.35);
            ctx.lineTo(fx - scale * 1.3, fy + 1.8);
            ctx.closePath();
        }
        ink(ctx, `rgba(${level.veil}, ${0.32 + i % 3 * 0.065})`);
    }
}

function drawMarineSnow(ctx, level, view, time) {
    for (let layer = 0; layer < 2; layer++) {
        const step = layer ? 118 : 76;
        const parallax = layer ? 0.94 : 0.49;
        const shiftX = view.x * parallax + time * (layer ? -4.2 : 2.5);
        const shiftY = view.y * parallax + time * (layer ? 7.2 : 3.9);
        const left = Math.floor(shiftX / step) - 1;
        const top = Math.floor(shiftY / step) - 1;
        const columns = Math.ceil(view.width / step) + 3;
        const rows = Math.ceil(view.height / step) + 3;
        ctx.beginPath();
        for (let row = top; row < top + rows; row++) {
            for (let column = left; column < left + columns; column++) {
                const seed = column * 41 + row * 97;
                const x = (column + random(seed)) * step - shiftX + Math.sin(time + seed) * 6;
                const y = (row + random(seed + 13)) * step - shiftY;
                const size = (layer ? 0.65 : 0.35) + random(seed + 43) * (layer ? 1.15 : 0.8);
                ctx.moveTo(x + size, y);
                ctx.arc(x, y, size, 0, TAU);
            }
        }
        ctx.globalAlpha = (layer ? 0.3 : 0.24) * (1 - level.darkness * 0.25);
        ink(ctx, level.glow);
    }
    ctx.globalAlpha = 1;
}

function drawBackdrop(ctx, level, view) {
    const file = backdropFiles[level.terrain];
    if (!file || typeof Image === "undefined") return;
    if (!backdrops.has(file)) {
        const pending = new Image();
        pending.src = `../assets/backgrounds/${file}`;
        backdrops.set(file, pending);
    }
    const image = backdrops.get(file);
    if (!image.complete || !image.naturalWidth) return;
    const scale = Math.max(view.width / image.naturalWidth, view.height / image.naturalHeight) * 1.32;
    const cropWidth = view.width / scale;
    const cropHeight = view.height / scale;
    const positionX = view.x / Math.max(level.width - view.width, 1);
    const positionY = view.y / Math.max(level.height - view.height, 1);
    ctx.globalAlpha = 0.83;
    ctx.drawImage(image, (image.naturalWidth - cropWidth) * positionX,
        (image.naturalHeight - cropHeight) * positionY, cropWidth, cropHeight, 0, 0, view.width, view.height);
    ctx.globalAlpha = 1;
}

export function drawOcean(ctx, level, view, time) {
    const ocean = ctx.createLinearGradient(0, -view.y, 0, level.height - view.y);
    ocean.addColorStop(0, level.top);
    ocean.addColorStop(1, level.bottom);
    ctx.fillStyle = ocean;
    ctx.fillRect(0, 0, view.width, view.height);
    drawBackdrop(ctx, level, view);

    const atmosphere = ctx.createRadialGradient(view.width * 0.45, 0, 0, view.width * 0.45, 0, view.width * 0.9);
    atmosphere.addColorStop(0, "rgba(142, 217, 230, 0.17)");
    atmosphere.addColorStop(1, "rgba(142, 217, 230, 0)");
    ctx.fillStyle = atmosphere;
    ctx.fillRect(0, 0, view.width, view.height);

    const { rock, fish } = terrainData(level);
    drawRidges(ctx, level, view, rock);
    drawSchools(ctx, level, view, time, fish);
    drawShafts(ctx, level, view, time);
    drawMarineSnow(ctx, level, view, time);
}

function drawRock(ctx, level, seed, variant) {
    const fill = ctx.createLinearGradient(-0.27, -0.51, 0.26, 0.31);
    fill.addColorStop(0, `rgba(${level.veil}, 0.46)`);
    fill.addColorStop(1, `rgba(${level.veil}, 0.96)`);
    const lip = -0.33 - random(seed + 15) * 0.13;
    const step = 0.17 * random(seed);
    ctx.beginPath();
    ctx.moveTo(-0.53, 0.53);
    ctx.lineTo(-0.37, 0.14);
    ctx.lineTo(-0.42 + step, -0.15);
    ctx.lineTo(-0.22, -0.18);
    ctx.lineTo(-0.14, lip);
    ctx.lineTo(0.02, lip + 0.04);
    ctx.lineTo(0.12, -0.38 + step);
    ctx.lineTo(0.24, -0.39 + step);
    ctx.lineTo(0.36, -0.15);
    ctx.lineTo(0.46 - step, 0.04);
    ctx.lineTo(0.53, 0.53);
    ctx.closePath();
    ink(ctx, fill);

    ctx.beginPath();
    ctx.moveTo(-0.36, 0.18);
    ctx.lineTo(-0.35 + step, -0.12);
    ctx.lineTo(-0.19, -0.16);
    ctx.lineTo(-0.12, lip + 0.015);
    ctx.lineTo(-0.01, lip + 0.061);
    ctx.lineTo(0.045, -0.14);
    ctx.lineTo(-0.03, 0.17);
    ctx.lineTo(-0.12, 0.41);
    ctx.lineTo(-0.19, 0.05);
    ctx.closePath();
    ink(ctx, variant === "vents" ? "rgba(88, 125, 117, 0.2)" : "rgba(99, 148, 164, 0.14)");

    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
        const y = -0.15 + i * 0.069;
        ctx.moveTo(-0.32 - i * 0.009, y + 0.036);
        ctx.lineTo(-0.165 + 0.028 * Math.sin(i), y - 0.03);
        ctx.lineTo(0.023 + i * 0.016, y - 0.065 + 0.01 * Math.cos(i));
        ctx.lineTo(0.35 + i * 0.019, y - 0.023);
    }
    line(ctx, "rgba(154, 191, 201, 0.14)", 0.003);
}

function drawCoral(ctx, level, decor, time) {
    ctx.save();
    ctx.scale(1, decor.height / decor.width);
    for (let i = 0; i < 8; i++) {
        const x = -0.37 + i * 0.107;
        const variation = decor.accents[i];
        const h = -0.05 - variation * 0.42;
        const tip = x + Math.sin(time * 0.7 + i) * 0.008;
        const palette = ["#8c6377", "#b57d71", "#635d81", "#927b88"];
        const coral = ctx.createLinearGradient(x, 0.26, x, h);
        coral.addColorStop(0, `rgba(${level.veil}, 0.89)`);
        coral.addColorStop(1, palette[i % palette.length]);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x, 0.32);
        ctx.bezierCurveTo(x - 0.018, 0.12, x + 0.048, h + 0.11, tip, h);
        const branch = h * 0.55;
        ctx.moveTo(x + 0.017, branch + 0.095);
        ctx.quadraticCurveTo(x - 0.04, branch + 0.04, x - 0.047, branch - 0.035);
        ctx.moveTo(x + 0.02, branch + 0.028);
        ctx.quadraticCurveTo(x + 0.074, branch - 0.015, x + 0.064, branch - 0.079);
        line(ctx, coral, 0.008 + variation * 0.011);
        oval(ctx, tip, h, 0.008, 0.009, palette[i % palette.length]);
    }
    ctx.restore();
}

function drawKelp(ctx, level, decor, time) {
    for (let i = 0; i < decor.accents.length; i++) {
        const length = 0.51 + decor.accents[i] * 0.44;
        const base = -0.39 + i * 0.071;
        const lean = Math.sin(time * 0.51 + decor.seed + i * 0.48) * 0.084 + 0.034;
        const green = i % 2 === 0 ? "rgba(51, 125, 106, 0.7)" : "rgba(53, 91, 110, 0.92)";
        ctx.beginPath();
        ctx.moveTo(base, 0.49);
        ctx.bezierCurveTo(base - 0.051, 0.23, base + lean * 0.6, -0.04, base + lean, 0.49 - length);
        ctx.bezierCurveTo(base + lean * 0.6 + 0.05, -0.07, base - 0.03, 0.24, base + 0.018, 0.49);
        ctx.closePath();
        const fill = ctx.createLinearGradient(0, 0.53, 0, 0.49 - length);
        fill.addColorStop(0, `rgba(${level.veil}, 0.92)`);
        fill.addColorStop(1, green);
        ink(ctx, fill);
        ctx.beginPath();
        ctx.moveTo(base + 0.009, 0.43);
        ctx.quadraticCurveTo(base - 0.007, 0.03, base + lean, 0.49 - length);
        line(ctx, "rgba(122, 189, 141, 0.23)", 0.0028);
    }
}

function drawVents(ctx, level, decor, time) {
    const { accents } = decor;
    for (let i = 0; i < 4; i++) {
        const x = -0.36 + i * 0.21;
        const top = 0.10 - accents[i] * 0.37;
        const rock = ctx.createLinearGradient(x - 0.08, 0, x + 0.07, 0);
        rock.addColorStop(0, "#263a42");
        rock.addColorStop(1, `rgba(${level.veil}, 0.98)`);
        ctx.beginPath();
        ctx.moveTo(x - 0.065, 0.48);
        ctx.lineTo(x - 0.035, top + 0.014);
        ctx.lineTo(x + 0.04, top);
        ctx.lineTo(x + 0.07, 0.48);
        ctx.closePath();
        ink(ctx, rock);
        oval(ctx, x + 0.005, top + 0.004, 0.037, 0.012, "rgba(197, 159, 96, 0.69)");

        const plume = ctx.createLinearGradient(0, top, 0, top - 0.5);
        plume.addColorStop(0, "rgba(184, 151, 103, 0.25)");
        plume.addColorStop(1, "rgba(184, 151, 103, 0)");
        ctx.beginPath();
        ctx.moveTo(x - 0.017, top);
        ctx.bezierCurveTo(x - 0.04, top - 0.2, x + 0.14, top - 0.3, x + 0.05, top - 0.53);
        ctx.bezierCurveTo(x + 0.24, top - 0.35, x + 0.02, top - 0.19, x + 0.03, top);
        ink(ctx, plume);
        for (let j = 0; j < 7; j++) {
            const lift = (time * (0.28 + i * 0.025) + j * 0.142 + accents[j]) % 1;
            const drift = Math.sin(lift * 10 + time * 0.8 + i) * lift * 0.075;
            const size = 0.004 + accents[j] * 0.006;
            oval(ctx, x + drift, top - lift * 0.58, size, size, `rgba(222, 186, 128, ${(1 - lift) * 0.37})`);
        }
    }
}

function drawTrenchLights(ctx, decor, time) {
    for (let i = 0; i < decor.accents.length; i++) {
        const x = -0.25 + i * 0.049;
        const y = 0.06 + 0.21 * Math.sin(i * 0.57 + decor.seed) + 0.05 * decor.accents[i];
        const alpha = 0.22 + (1 + Math.sin(time * 2 + i * 0.72)) * 0.09;
        oval(ctx, x, y, 0.007, 0.006, `rgba(132, 192, 252, ${alpha})`);
        oval(ctx, x, y, 0.015, 0.014, `rgba(105, 137, 233, ${alpha * 0.27})`);
    }
}

export function drawTerrain(ctx, level, view, time) {
    if (view.y + view.height > level.height - 115) {
        const floor = ctx.createLinearGradient(0, level.height - 160, 0, level.height);
        floor.addColorStop(0, `rgba(${level.veil}, 0)`);
        floor.addColorStop(1, `rgba(${level.veil}, 0.94)`);
        ctx.fillStyle = floor;
        ctx.fillRect(view.x, level.height - 160, view.width, 160);
    }

    for (const decor of terrainData(level).decor) {
        if (decor.x + decor.width * 0.65 < view.x || decor.x - decor.width * 0.65 > view.x + view.width ||
            decor.y + decor.height * 0.56 < view.y || decor.y - decor.height * 0.85 > view.y + view.height) continue;
        ctx.save();
        ctx.translate(decor.x, decor.y);
        ctx.scale(decor.width, decor.height);
        const reversed = decor.y < level.height * 0.35;
        if (reversed) ctx.scale(1, -1);
        if (level.terrain !== "kelp") drawRock(ctx, level, decor.seed, level.terrain);
        if (level.terrain === "reef") drawCoral(ctx, level, decor, time);
        if (level.terrain === "kelp") drawKelp(ctx, level, decor, time);
        if (level.terrain === "vents") drawVents(ctx, level, decor, time);
        if (level.terrain === "trench") drawTrenchLights(ctx, decor, time);
        ctx.restore();
    }
}

export function drawDarkness(ctx, level, view, player) {
    const x = player.x - view.x;
    const y = player.y - view.y;
    const radius = level.visibility;
    const light = ctx.createRadialGradient(x, y, radius * 0.10, x, y, radius);
    const darkness = level.darkness;
    light.addColorStop(0, `rgba(${level.veil}, ${darkness * 0.01})`);
    light.addColorStop(0.28, `rgba(${level.veil}, ${darkness * 0.075})`);
    light.addColorStop(0.64, `rgba(${level.veil}, ${darkness * 0.66})`);
    light.addColorStop(1, `rgba(${level.veil}, ${darkness})`);
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, view.width, view.height);

    const vignette = ctx.createRadialGradient(view.width * 0.5, view.height * 0.5, view.height * 0.29,
        view.width * 0.5, view.height * 0.5, Math.hypot(view.width, view.height) * 0.61);
    vignette.addColorStop(0, "rgba(2, 10, 20, 0)");
    vignette.addColorStop(1, `rgba(2, 10, 20, ${0.28 + darkness * 0.34})`);
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, view.width, view.height);
}

function tail(ctx, x, y, beat, color, long = false) {
    ctx.beginPath();
    ctx.moveTo(x + 2, y - 2);
    ctx.quadraticCurveTo(x - 8, y - 5, x - (long ? 19 : 14), y - 17 + beat);
    ctx.quadraticCurveTo(x - (long ? 18 : 13), y - 4, x - 10, y + beat * 0.4);
    ctx.quadraticCurveTo(x - 14, y + 5, x - (long ? 17 : 12), y + 13 + beat);
    ctx.quadraticCurveTo(x - 5, y + 8, x + 2, y + 2);
    ctx.closePath();
    ink(ctx, color);
}

function eye(ctx, x, y, color, tell, size = 1) {
    oval(ctx, x, y, 5 * size, 3.7 * size, "rgba(2, 9, 20, 0.74)");
    if (tell > 0) oval(ctx, x, y, (7 + tell * 3) * size, (5 + tell * 2) * size, `rgba(253, 145, 111, ${tell * 0.24})`);
    oval(ctx, x + 0.45 * size, y, 2.55 * size, 2.15 * size, tell > 0.36 ? "#ffd1a7" : color);
    oval(ctx, x + 1.22 * size, y + 0.23 * size, 0.82 * size, 1.2 * size, "#0d1d29");
}

function drawShark(ctx, beat, tell) {
    tail(ctx, -34, 4, beat, "#7296a4", true);
    ctx.beginPath();
    ctx.moveTo(-14, -6);
    ctx.bezierCurveTo(-15, -11, -7, -25, -3, -28);
    ctx.quadraticCurveTo(-1, -14, 9, -10);
    ctx.closePath();
    ink(ctx, "#567e96");
    ctx.beginPath();
    ctx.moveTo(-37, 2 + beat * 0.24);
    ctx.bezierCurveTo(-18, -1, -8, -14, 11, -13);
    ctx.bezierCurveTo(26, -14, 41, -8, 48, -1);
    ctx.quadraticCurveTo(45, 3, 38, 5);
    ctx.quadraticCurveTo(31, 17, 12, 14);
    ctx.bezierCurveTo(-4, 15, -25, 10, -37, 6 + beat * 0.23);
    ctx.closePath();
    ink(ctx, wash(ctx, "#8fb8bd", "#476f89", "#213a59"));
    line(ctx, "rgba(156, 217, 216, 0.48)", 0.95);
    ctx.beginPath();
    ctx.moveTo(-9, 6);
    ctx.quadraticCurveTo(20, 11, 38, 5);
    ctx.quadraticCurveTo(35, 14, 16, 15);
    ctx.quadraticCurveTo(1, 13, -9, 6);
    ink(ctx, "#92aab6");
    ctx.beginPath();
    ctx.moveTo(11, 9);
    ctx.quadraticCurveTo(5, 23, -10, 28);
    ctx.lineTo(-4, 16);
    ctx.lineTo(3, 8);
    ctx.closePath();
    ink(ctx, "#345c75");
    ctx.beginPath();
    ctx.moveTo(28, 7);
    ctx.quadraticCurveTo(34, 9, 40, 4);
    for (let i = 0; i < 3; i++) {
        ctx.moveTo(19 - i * 3, -1);
        ctx.quadraticCurveTo(16 - i * 3, 3, 18 - i * 3, 6);
    }
    line(ctx, "#233c53", 1.2);
    eye(ctx, 34, -4, "#d5e7bb", tell, 0.7);
}

function drawLionfish(ctx, beat, tell) {
    tail(ctx, -28, 3, beat, "#945a68");
    ctx.beginPath();
    ctx.moveTo(-27, -4);
    ctx.quadraticCurveTo(-21, -23, -7, -28);
    ctx.quadraticCurveTo(10, -35, 22, -19);
    ctx.lineTo(27, 4);
    ctx.lineTo(0, 14);
    ctx.closePath();
    ink(ctx, wash(ctx, "#be836d", "#733e60", "#614564"));
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
        const x = -23 + i * 4.7;
        const height = 12 + Math.sin(i / 9 * Math.PI) * 13;
        ctx.moveTo(x + 3, -3);
        ctx.quadraticCurveTo(x, -13, x - 6, -height - 4 + beat * 0.21);
    }
    line(ctx, "#d39c8c", 1.05);
    ctx.beginPath();
    ctx.moveTo(-34, 4);
    ctx.bezierCurveTo(-17, -3, -12, -11, 4, -13);
    ctx.bezierCurveTo(20, -14, 31, -9, 40, 0);
    ctx.quadraticCurveTo(41, 9, 28, 13);
    ctx.quadraticCurveTo(4, 19, -17, 12);
    ctx.lineTo(-34, 7);
    ctx.closePath();
    ink(ctx, wash(ctx, "#efbe9d", "#ca876f", "#65445d"));
    line(ctx, "rgba(231, 192, 177, 0.63)", 1.15);
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
        const x = -27 + i * 10;
        ctx.moveTo(x - 4, -16);
        ctx.bezierCurveTo(x + 2, -6, x + 6, 6, x + 2, 19);
    }
    line(ctx, "#864a61", 4.3);
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(18, 7);
    ctx.quadraticCurveTo(8, 24, -10, 29 + beat * 0.28);
    ctx.quadraticCurveTo(-24, 22, -16, 14);
    ctx.quadraticCurveTo(-6, 7, 12, 5);
    ctx.closePath();
    ink(ctx, "rgba(188, 117, 114, 0.82)");
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
        ctx.moveTo(12, 8);
        ctx.quadraticCurveTo(0, 11 + i * 2, -21 + i * 2.3, 18 + i * 2 + beat * 0.28);
    }
    line(ctx, "rgba(236, 181, 161, 0.73)", 0.85);
    eye(ctx, 31, -2, "#ffd0ad", tell, 0.77);
}

function drawBarracuda(ctx, beat, tell) {
    tail(ctx, -34, 0, beat, "#75aaa4", true);
    ctx.beginPath();
    ctx.moveTo(-17, 0);
    ctx.lineTo(-9, -17);
    ctx.lineTo(-1, -12);
    ctx.lineTo(4, -6);
    ctx.lineTo(13, -18);
    ctx.lineTo(19, -16);
    ctx.lineTo(24, -1);
    ctx.closePath();
    ink(ctx, "#668ca5");
    ctx.beginPath();
    ctx.moveTo(-36, -2 + beat * 0.19);
    ctx.bezierCurveTo(-13, -7, 9, -10, 28, -8);
    ctx.lineTo(47, -2);
    ctx.lineTo(38, 1);
    ctx.lineTo(48, 3);
    ctx.bezierCurveTo(28, 14, -10, 9, -36, 4 + beat * 0.24);
    ctx.closePath();
    ink(ctx, wash(ctx, "#9fd9bb", "#568e9b", "#263b60"));
    line(ctx, "rgba(165, 223, 216, 0.57)", 1);
    ctx.beginPath();
    ctx.moveTo(-19, 3);
    ctx.quadraticCurveTo(7, 8, 39, 3);
    line(ctx, "#bedbd1", 1.65);
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
        const x = -17 + i * 8;
        ctx.moveTo(x, -4);
        ctx.lineTo(x + 4, 0.75);
    }
    line(ctx, "rgba(36, 71, 90, 0.68)", 1.8);
    ctx.beginPath();
    ctx.moveTo(22, 6);
    ctx.lineTo(6, 19);
    ctx.lineTo(11, 9);
    ctx.closePath();
    ink(ctx, "#678da6");
    eye(ctx, 34, -3, "#deeeb6", tell, 0.75);
}

function drawSquid(ctx, beat, tell) {
    const arms = ["#856d9b", "#a58aba", "#bf8cad"];
    ctx.lineCap = "round";
    for (let i = 0; i < 8; i++) {
        const root = -12 + i * 3.7;
        const bend = beat * (1.8 + i * 0.18) + 2.3 * (i - 3.5);
        const terminal = 19 + Math.sin(i * 1.8 + 0.4) * 7;
        ctx.beginPath();
        ctx.moveTo(root, 3);
        ctx.bezierCurveTo(root - bend * 0.3, 13, root + bend, terminal - 2, root + bend * 0.81, terminal);
        line(ctx, arms[i % arms.length], i % 3 ? 1.75 : 2.65);
    }
    ctx.beginPath();
    ctx.moveTo(-4, -28);
    ctx.quadraticCurveTo(-36, -21, -40, -4 + beat * 0.4);
    ctx.quadraticCurveTo(-30, 4, -11, -2);
    ctx.lineTo(10, -2);
    ctx.quadraticCurveTo(32, 4, 42, -4 - beat * 0.45);
    ctx.quadraticCurveTo(28, -24, 4, -28);
    ctx.closePath();
    ink(ctx, wash(ctx, "#9d83b1", "#5b5582", "#3b365d"));
    line(ctx, "rgba(194, 159, 204, 0.68)", 0.95);
    ctx.beginPath();
    ctx.moveTo(0, -29);
    ctx.bezierCurveTo(-17, -23, -23, -13, -16, -4);
    ctx.quadraticCurveTo(-19, 7, 0, 10);
    ctx.quadraticCurveTo(21, 8, 19, -2);
    ctx.bezierCurveTo(20, -13, 17, -24, 0, -29);
    ctx.closePath();
    ink(ctx, wash(ctx, "#c6a1bc", "#80577e", "#463458"));
    line(ctx, "rgba(215, 175, 215, 0.76)", 0.95);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
        ctx.moveTo(-8 + i * 3.3, -22);
        ctx.quadraticCurveTo(-17 + i * 7, -13, -7 + i * 2.4, -6);
    }
    line(ctx, "rgba(242, 184, 215, 0.24)", 0.8);
    eye(ctx, 11, -0.8, "#efc2d5", tell, 1.08);
    eye(ctx, -11, -0.8, "#efc2d5", tell, 0.76);
}

function drawAngler(ctx, beat, tell) {
    tail(ctx, -34, 7, beat, "#566f8c");
    ctx.beginPath();
    ctx.moveTo(-34, 3 + beat * 0.11);
    ctx.bezierCurveTo(-27, -4, -18, -21, 1, -20);
    ctx.bezierCurveTo(16, -21, 37, -11, 42, 0);
    ctx.bezierCurveTo(34, 3, 24, 2, 18, 7);
    ctx.quadraticCurveTo(26, 15, 44, 12 + tell * 4);
    ctx.quadraticCurveTo(30, 27 + tell * 3, 7, 23);
    ctx.bezierCurveTo(-13, 23, -24, 13, -34, 10 + beat * 0.11);
    ctx.closePath();
    ink(ctx, wash(ctx, "#807f9f", "#524f72", "#302c4e"));
    line(ctx, "rgba(160, 158, 200, 0.66)", 1.25);
    ctx.beginPath();
    ctx.moveTo(27, -13);
    ctx.bezierCurveTo(25, -30, 39, -33, 47, -18 + beat * 0.31);
    line(ctx, "#98b2b1", 1.75);
    const lureY = -18 + beat * 0.31;
    const lure = ctx.createRadialGradient(47, lureY, 0, 47, lureY, 17 + tell * 8);
    lure.addColorStop(0, "rgba(185, 255, 201, 0.91)");
    lure.addColorStop(0.19, "rgba(151, 229, 181, 0.47)");
    lure.addColorStop(1, "rgba(129, 213, 188, 0)");
    oval(ctx, 47, lureY, 17 + tell * 8, 17 + tell * 8, lure);
    oval(ctx, 47, lureY, 2.8, 2.6, "#d3ffe1");
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
        const x = 21 + i * 4;
        ctx.moveTo(x, 5 - i * 0.68);
        ctx.lineTo(x + 2.6, 9 - i * 0.32);
        ctx.lineTo(x + 2.9, 4 - i * 0.71);
        ctx.moveTo(x + 0.5, 11 + i * 0.61 + tell * 3);
        ctx.lineTo(x + 2.7, 8 + i * 0.09);
        ctx.lineTo(x + 3.5, 13 + i * 0.35 + tell * 2);
    }
    ink(ctx, "#b3b8c3");
    ctx.beginPath();
    ctx.moveTo(-2, 10);
    ctx.quadraticCurveTo(-8, 18, -20, 13);
    line(ctx, "#9285ad", 2);
    eye(ctx, 29, -6, "#bdefc8", tell, 0.68);
}

function drawGulper(ctx, beat, tell) {
    ctx.beginPath();
    ctx.moveTo(-10, -2);
    ctx.bezierCurveTo(-22, -14, -34, -12 + beat, -47, 1 + beat);
    ctx.quadraticCurveTo(-45, 7 + beat, -41, 4 + beat);
    ctx.bezierCurveTo(-32, -8 + beat, -17, -7, -7, 9);
    ctx.closePath();
    ink(ctx, "#809397");
    oval(ctx, -46, 3 + beat, 2.03, 2.2, "#d98d87");
    ctx.beginPath();
    ctx.moveTo(-23, 1 + beat * 0.3);
    ctx.bezierCurveTo(-6, -15, 6, -22, 22, -18);
    ctx.quadraticCurveTo(42, -13, 47, -4);
    ctx.quadraticCurveTo(31, -5, 15, 0);
    ctx.quadraticCurveTo(22, 8, 44, 8 + tell * 5);
    ctx.bezierCurveTo(31, 23 + tell * 3, 3, 24, -14, 11);
    ctx.closePath();
    ink(ctx, wash(ctx, "#6e97a8", "#3e6178", "#303550"));
    line(ctx, "rgba(152, 203, 211, 0.62)", 1.15);
    ctx.beginPath();
    ctx.moveTo(-9, 8);
    ctx.quadraticCurveTo(11, 22, 39, 11 + tell * 4);
    ctx.quadraticCurveTo(25, 22, 9, 20);
    ctx.closePath();
    ink(ctx, "rgba(125, 131, 164, 0.61)");
    ctx.beginPath();
    ctx.moveTo(-3, -4);
    ctx.quadraticCurveTo(0, 8, -4, 11);
    ctx.moveTo(2, -5);
    ctx.quadraticCurveTo(6, 7, 1, 12);
    line(ctx, "#9aafbd", 1.05);
    eye(ctx, 34, -8, "#d9d6aa", tell, 0.72);
}

function drawLeviathan(ctx, beat, tell) {
    tail(ctx, -35, -2, beat * 1.25, "#6270a0", true);
    ctx.beginPath();
    ctx.moveTo(-30, 3 + beat * 0.35);
    ctx.bezierCurveTo(-9, -7, -14, -24, 12, -24);
    ctx.bezierCurveTo(27, -25, 38, -16, 48, -10);
    ctx.quadraticCurveTo(52, -4, 45, 1);
    ctx.quadraticCurveTo(28, 2, 24, 7);
    ctx.quadraticCurveTo(34, 15, 49, 12 + tell * 4);
    ctx.bezierCurveTo(37, 28, 17, 27, 0, 16);
    ctx.bezierCurveTo(-12, 9, -20, 9, -34, 5 + beat * 0.35);
    ctx.closePath();
    ink(ctx, wash(ctx, "#807bad", "#424e7b", "#293356"));
    line(ctx, "rgba(161, 180, 225, 0.69)", 1.2);
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
        const x = -28 + i * 6.8;
        const y = 3 - Math.sin(i / 8 * Math.PI) * 24;
        ctx.moveTo(x - 3, y + 2);
        ctx.lineTo(x + 1, y - 4 - 6 * Math.sin(i / 8 * Math.PI));
        ctx.lineTo(x + 5, y + 1);
    }
    ink(ctx, "#9b96bd");
    ctx.beginPath();
    ctx.moveTo(19, 13);
    ctx.quadraticCurveTo(11, 25, -5, 31 + beat * 0.36);
    ctx.quadraticCurveTo(-2, 19, 6, 10);
    ctx.closePath();
    ink(ctx, "#535e8d");
    for (let i = 0; i < 8; i++) {
        const x = -22 + i * 6.05;
        const y = 3 - Math.sin(i * 0.28) * 8;
        oval(ctx, x, y, 1.35 + tell * 0.32, 0.9, i < 4 ? "#6787bd" : "#9bd1e8");
    }
    ctx.beginPath();
    ctx.moveTo(27, 8);
    for (let i = 0; i < 6; i++) {
        const x = 27 + i * 3.36;
        ctx.lineTo(x + 1.67, 10 + i * 0.13);
        ctx.lineTo(x + 3.3, 5.6 - i * 0.18);
    }
    line(ctx, "rgba(201, 206, 226, 0.91)", 0.75);
    eye(ctx, 41, -9.2, "#d0b4ee", tell, 1);
}

const creatureArt = {
    "reef-shark": drawShark,
    lionfish: drawLionfish,
    barracuda: drawBarracuda,
    squid: drawSquid,
    angler: drawAngler,
    gulper: drawGulper,
    leviathan: drawLeviathan
};

export function drawCreature(ctx, enemy, time) {
    const draw = creatureArt[enemy.kind];
    if (!draw) return;
    const beat = Math.sin(time * 5.8 + enemy.phase) * 5;
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.scale(enemy.direction * enemy.width / 101, enemy.height / 62);
    draw(ctx, beat, enemy.tell || 0);
    ctx.restore();
}
