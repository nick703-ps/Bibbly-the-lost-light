const SWIM_SPEED = 218;
const BOOST_SPEED = 415;
const BOOST_DRAIN = 0.64;
const BOOST_RECOVERY = 0.37;

export class Player {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.vx = 0;
        this.vy = 0;
        this.hitbox = { rx: 10, ry: 8, offsetX: 0, offsetY: -2 };
        this.health = 3;
        this.invincible = 0;
        this.energy = 1;
        this.boosting = false;
        this.boostSpent = false;
    }

    update(input, dt, width, height) {
        const moving = Math.hypot(input.x, input.y) > 0.03;
        if (!input.boost) this.boostSpent = false;
        this.boosting = input.boost && moving && !this.boostSpent && this.energy > 0;

        if (this.boosting) {
            this.energy = Math.max(0, this.energy - BOOST_DRAIN * dt);
            if (this.energy === 0) this.boostSpent = true;
        } else {
            this.energy = Math.min(1, this.energy + BOOST_RECOVERY * dt);
        }

        const speed = this.boosting ? BOOST_SPEED : SWIM_SPEED;
        const response = 1 - Math.exp(-dt * (moving ? 13 : 16));
        this.vx += (input.x * speed - this.vx) * response;
        this.vy += (input.y * speed - this.vy) * response;
        const { rx, ry, offsetY } = this.hitbox;
        this.x = Math.max(rx, Math.min(width - rx, this.x + this.vx * dt));
        this.y = Math.max(ry - offsetY, Math.min(height - 24, this.y + this.vy * dt));
        this.invincible = Math.max(0, this.invincible - dt);
    }

    draw(ctx, time, reducedMotion) {
        const pulse = reducedMotion ? 0 : Math.sin(time * (this.boosting ? 10 : 4));
        const tilt = Math.max(-0.38, Math.min(0.38, this.vx / 520));
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(tilt);
        ctx.globalAlpha = this.invincible > 0 ? 0.70 + Math.sin(time * 22) * 0.28 : 1;

        const aura = ctx.createRadialGradient(0, -3, 1, 0, -3, this.boosting ? 56 : 34);
        aura.addColorStop(0, this.boosting ? "#9efffba0" : "#8feff574");
        aura.addColorStop(0.42, "#44cad53b");
        aura.addColorStop(1, "#44cad500");
        ctx.fillStyle = aura;
        ctx.fillRect(-58, -61, 116, 116);

        if (this.boosting) {
            ctx.strokeStyle = "#90e9ed88";
            ctx.lineWidth = 0.9;
            for (let index = 0; index < 6; index++) {
                const distance = 12 + ((time * 95 + index * 11) % 44);
                const side = (index - 2.5) * 3;
                const x = -this.vx / BOOST_SPEED * distance + side;
                const y = -this.vy / BOOST_SPEED * distance + side;
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x - this.vx / 50, y - this.vy / 50);
                ctx.stroke();
            }
        }

        ctx.lineCap = "round";
        for (let index = -4; index <= 4; index++) {
            const x = index * 2.35;
            const tip = 18 + (4 - Math.abs(index)) * 2;
            const drift = -this.vx / 46 + Math.sin(time * 4 + index * 1.4) * (reducedMotion ? 0 : 3);
            const filament = ctx.createLinearGradient(0, 2, 0, tip);
            filament.addColorStop(0, index % 2 ? "#c8ffedcc" : "#e2f7fff1");
            filament.addColorStop(1, "#69bdd710");
            ctx.strokeStyle = filament;
            ctx.lineWidth = index % 2 ? 0.6 : 1;
            ctx.beginPath();
            ctx.moveTo(x, 2);
            ctx.bezierCurveTo(x - 3, 9, x + drift + 4, tip - 5, x + drift, tip);
            ctx.stroke();
        }

        const bellWidth = 13 - pulse * 1.05;
        const bell = ctx.createLinearGradient(0, -15, 0, 6);
        bell.addColorStop(0, "#f2fff4");
        bell.addColorStop(0.34, "#a8eef1dd");
        bell.addColorStop(0.74, "#6991b898");
        bell.addColorStop(1, "#7df8edcf");
        ctx.fillStyle = bell;
        ctx.strokeStyle = "#ddfff3c2";
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(-bellWidth, 1);
        ctx.bezierCurveTo(-bellWidth, -7, -7, -14 - pulse, 0, -14 - pulse);
        ctx.bezierCurveTo(8, -14 - pulse, bellWidth, -7, bellWidth, 1);
        ctx.quadraticCurveTo(5, 7, 0, 4);
        ctx.quadraticCurveTo(-6, 7, -bellWidth, 1);
        ctx.fill();
        ctx.stroke();

        const core = ctx.createRadialGradient(0, -4, 0.5, 0, -4, 7);
        core.addColorStop(0, "#fff4cebd");
        core.addColorStop(1, "#f6c88e00");
        ctx.fillStyle = core;
        ctx.fillRect(-7, -11, 14, 14);

        ctx.strokeStyle = "#426b8caa";
        ctx.lineWidth = 1;
        for (let index = 0; index < 4; index++) {
            const x = (index - 1.5) * 3.1;
            ctx.beginPath();
            ctx.ellipse(x, -4, 1.65, 2.15, x * 0.1, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.restore();
    }
}
