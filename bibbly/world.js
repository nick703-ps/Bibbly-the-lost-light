const species = {
    "reef-shark": {
        width: 92, height: 42, body: { rx: 27, ry: 9, offsetX: 8, offsetY: 1 },
        pace: 0.27, verticalPace: 0.62
    },
    lionfish: {
        width: 60, height: 50, body: { rx: 17, ry: 13, offsetX: 2, offsetY: 2 },
        pace: 0.32, verticalPace: 1.27
    },
    barracuda: {
        width: 82, height: 26, body: { rx: 27, ry: 7, offsetX: 10, offsetY: 0 },
        pace: 0.45, verticalPace: 0.69
    },
    squid: {
        width: 48, height: 75, body: { rx: 10, ry: 21, offsetX: 0, offsetY: -9 },
        pace: 0.45, verticalPace: 1.41
    },
    angler: {
        width: 58, height: 47, body: { rx: 18, ry: 13, offsetX: 2, offsetY: 4 },
        pace: 0.32, verticalPace: 0.78,
        notice: 170, warning: 0.75, speed: 158, chargeTime: 0.57
    },
    gulper: {
        width: 90, height: 42, body: { rx: 21, ry: 12, offsetX: 19, offsetY: 0 },
        pace: 0.28, verticalPace: 0.8,
        notice: 184, warning: 0.83, speed: 172, chargeTime: 0.65
    },
    leviathan: {
        width: 124, height: 65, body: { rx: 32, ry: 17, offsetX: 23, offsetY: 4 },
        pace: 0.22, verticalPace: 0.72,
        notice: 192, warning: 0.92, speed: 205, chargeTime: 0.72
    }
};

const bound = (value, min, max) => Math.min(max, Math.max(min, value));

export function createWorld(level, levelIndex) {
    const enemies = level.spawns.map(([kind, homeX, homeY, rangeX, rangeY], index) => {
        const profile = species[kind];
        const phase = index * 2.39996 + levelIndex * 0.73;
        return {
            kind,
            profile,
            width: profile.width,
            height: profile.height,
            homeX,
            homeY,
            rangeX,
            rangeY,
            direction: Math.cos(phase) >= 0 ? 1 : -1,
            phase,
            x: homeX + Math.sin(phase) * rangeX,
            y: homeY + Math.sin(phase * profile.verticalPace + 0.8) * rangeY,
            state: "patrol",
            tell: 0,
            remaining: 0,
            aimX: 0,
            aimY: 0,
            cooldown: 0
        };
    });
    return {
        level,
        enemies,
        crystals: level.crystals.map(crystal => ({ ...crystal, radius: 14, collected: false })),
        portal: { ...level.portal, radius: 36 }
    };
}

function approach(enemy, x, y, distance) {
    const dx = x - enemy.x;
    const dy = y - enemy.y;
    const remaining = Math.hypot(dx, dy);

    if (remaining === 0) return;

    const fraction = Math.min(1, distance / remaining);
    enemy.x += dx * fraction;
    enemy.y += dy * fraction;
    if (Math.abs(dx * fraction) > 0.1) enemy.direction = dx > 0 ? 1 : -1;
}

function updateEnemy(enemy, level, player, dt) {
    const { profile } = enemy;
    enemy.phase += dt * profile.pace * level.pace;
    enemy.cooldown = Math.max(0, enemy.cooldown - dt);
    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;

    if (enemy.state === "windup") {
        enemy.remaining -= dt;
        enemy.tell = 1 - bound(enemy.remaining / profile.warning, 0, 1) * 0.74;
        if (enemy.remaining <= 0) {
            const distance = Math.max(1, Math.hypot(dx, dy));
            enemy.aimX = dx / distance;
            enemy.aimY = dy / distance;
            enemy.state = "charge";
            enemy.remaining = profile.chargeTime;
            if (Math.abs(dx) > 3) enemy.direction = dx > 0 ? 1 : -1;
        }
    } else if (enemy.state === "charge") {
        const distance = Math.min(dt, enemy.remaining) * profile.speed * level.pace;
        enemy.x += enemy.aimX * distance;
        enemy.y += enemy.aimY * distance;
        enemy.remaining -= dt;
        enemy.tell = 0.6;
        if (enemy.remaining <= 0) {
            enemy.state = "patrol";
            enemy.cooldown = 2;
            enemy.tell = 0;
        }
    } else if (profile.notice && enemy.cooldown === 0 && Math.hypot(dx, dy) < profile.notice) {
        enemy.state = "windup";
        enemy.remaining = profile.warning;
        enemy.tell = 0.26;
        if (Math.abs(dx) > 3) enemy.direction = dx > 0 ? 1 : -1;
    } else {
        const targetX = enemy.homeX + Math.sin(enemy.phase) * enemy.rangeX;
        const targetY = enemy.homeY + Math.sin(enemy.phase * profile.verticalPace + 0.8) * enemy.rangeY;
        const returnSpeed = profile.speed ? profile.speed * 0.66 : 260;
        approach(enemy, targetX, targetY, returnSpeed * level.pace * dt);
    }

    enemy.x = bound(enemy.x, enemy.width / 2, level.width - enemy.width / 2);
    enemy.y = bound(enemy.y, enemy.height / 2, level.height - enemy.height / 2);
}

export function updateWorld(world, player, dt) {
    for (const enemy of world.enemies) {
        updateEnemy(enemy, world.level, player, dt);
    }
}

export function touchesEnemy(player, enemy) {
    const playerBox = player.hitbox ?? { rx: player.radius, ry: player.radius };
    const enemyBox = enemy.profile.body;
    const dx = player.x + (playerBox.offsetX ?? 0) - enemy.x - enemyBox.offsetX * enemy.direction;
    const dy = player.y + (playerBox.offsetY ?? 0) - enemy.y - enemyBox.offsetY;

    // Fins, lures and trailing tentacles lie outside the damaging body.
    return (dx / (playerBox.rx + enemyBox.rx)) ** 2 + (dy / (playerBox.ry + enemyBox.ry)) ** 2 <= 1;
}
