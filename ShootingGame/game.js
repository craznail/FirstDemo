(() => {
    "use strict";

    const canvas = document.getElementById("gameCanvas");
    const ctx = canvas.getContext("2d");
    const overlay = document.getElementById("overlay");
    const startBtn = document.getElementById("startBtn");
    const finalScoreEl = document.getElementById("finalScore");

    const W = 480;
    const H = 720;
    canvas.width = W;
    canvas.height = H;

    // ==================== Game State ====================
    let state = "menu"; // menu | playing | paused | gameover
    let score = 0;
    let level = 1;
    let frameCount = 0;
    let animId = null;

    // ==================== Input ====================
    const keys = {};
    window.addEventListener("keydown", e => { keys[e.key] = true; });
    window.addEventListener("keyup", e => { keys[e.key] = false; });

    // Touch / Mouse support for mobile
    let touchX = null;
    let touchActive = false;

    canvas.addEventListener("touchstart", e => {
        e.preventDefault();
        touchActive = true;
        const rect = canvas.getBoundingClientRect();
        const scaleX = W / rect.width;
        const scaleY = H / rect.height;
        touchX = (e.touches[0].clientX - rect.left) * scaleX;
        player.targetX = touchX;
    });
    canvas.addEventListener("touchmove", e => {
        e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const scaleX = W / rect.width;
        touchX = (e.touches[0].clientX - rect.left) * scaleX;
        player.targetX = touchX;
    });
    canvas.addEventListener("touchend", () => { touchActive = false; });

    // ==================== Stars (background) ====================
    const stars = [];
    for (let i = 0; i < 120; i++) {
        stars.push({
            x: Math.random() * W,
            y: Math.random() * H,
            speed: 0.3 + Math.random() * 1.5,
            size: 0.5 + Math.random() * 1.5,
            brightness: 0.3 + Math.random() * 0.7,
        });
    }

    function updateStars() {
        for (const s of stars) {
            s.y += s.speed;
            if (s.y > H) { s.y = 0; s.x = Math.random() * W; }
        }
    }

    function drawStars() {
        for (const s of stars) {
            ctx.globalAlpha = s.brightness;
            ctx.fillStyle = "#fff";
            ctx.fillRect(s.x, s.y, s.size, s.size);
        }
        ctx.globalAlpha = 1;
    }

    // ==================== Player ====================
    const player = {
        x: W / 2, y: H - 90, w: 44, h: 50,
        speed: 5, hp: 5, maxHp: 5,
        shootCooldown: 0, shootRate: 10,
        invincible: 0,
        targetX: null,
        powerLevel: 1,
    };

    function resetPlayer() {
        player.x = W / 2;
        player.y = H - 90;
        player.hp = 5;
        player.maxHp = 5;
        player.shootCooldown = 0;
        player.invincible = 0;
        player.powerLevel = 1;
    }

    function drawPlayer() {
        if (player.invincible > 0 && Math.floor(frameCount / 3) % 2 === 0) return;

        const { x, y } = player;
        ctx.save();
        ctx.translate(x, y);

        // Engine flame
        const flameH = 12 + Math.sin(frameCount * 0.5) * 4;
        const grad = ctx.createLinearGradient(0, 20, 0, 20 + flameH);
        grad.addColorStop(0, "rgba(255, 200, 50, 0.9)");
        grad.addColorStop(0.5, "rgba(255, 100, 20, 0.7)");
        grad.addColorStop(1, "rgba(255, 50, 20, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-8, 22);
        ctx.lineTo(8, 22);
        ctx.lineTo(2, 22 + flameH);
        ctx.lineTo(-2, 22 + flameH);
        ctx.closePath();
        ctx.fill();

        // Body
        ctx.fillStyle = "#4488ff";
        ctx.beginPath();
        ctx.moveTo(0, -24);
        ctx.lineTo(18, 16);
        ctx.lineTo(12, 22);
        ctx.lineTo(-12, 22);
        ctx.lineTo(-18, 16);
        ctx.closePath();
        ctx.fill();

        // Cockpit
        ctx.fillStyle = "#88ccff";
        ctx.beginPath();
        ctx.ellipse(0, -4, 6, 10, 0, 0, Math.PI * 2);
        ctx.fill();

        // Wings
        ctx.fillStyle = "#3366dd";
        ctx.beginPath();
        ctx.moveTo(-12, 10);
        ctx.lineTo(-28, 20);
        ctx.lineTo(-22, 24);
        ctx.lineTo(-10, 18);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(12, 10);
        ctx.lineTo(28, 20);
        ctx.lineTo(22, 24);
        ctx.lineTo(10, 18);
        ctx.closePath();
        ctx.fill();

        // Shield effect if powered up
        if (player.powerLevel >= 3) {
            ctx.strokeStyle = `rgba(100, 200, 255, ${0.3 + Math.sin(frameCount * 0.1) * 0.15})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, 32, 0, Math.PI * 2);
            ctx.stroke();
        }

        ctx.restore();
    }

    function updatePlayer() {
        const spd = player.speed;
        if (keys["ArrowLeft"] || keys["a"] || keys["A"]) player.x -= spd;
        if (keys["ArrowRight"] || keys["d"] || keys["D"]) player.x += spd;
        if (keys["ArrowUp"] || keys["w"] || keys["W"]) player.y -= spd;
        if (keys["ArrowDown"] || keys["s"] || keys["S"]) player.y += spd;

        if (touchActive && player.targetX !== null) {
            const dx = player.targetX - player.x;
            if (Math.abs(dx) > 3) player.x += Math.sign(dx) * spd;
        }

        player.x = Math.max(28, Math.min(W - 28, player.x));
        player.y = Math.max(30, Math.min(H - 30, player.y));

        if (player.invincible > 0) player.invincible--;

        player.shootCooldown--;
        const autoShoot = touchActive || keys[" "] || keys["Space"];
        if (autoShoot && player.shootCooldown <= 0) {
            shootPlayerBullet();
            player.shootCooldown = player.shootRate;
        }
    }

    // ==================== Bullets ====================
    const playerBullets = [];
    const enemyBullets = [];

    function shootPlayerBullet() {
        const pl = player.powerLevel;
        if (pl >= 2) {
            playerBullets.push({ x: player.x - 10, y: player.y - 20, vx: 0, vy: -10, w: 4, h: 14, dmg: 1 });
            playerBullets.push({ x: player.x + 10, y: player.y - 20, vx: 0, vy: -10, w: 4, h: 14, dmg: 1 });
        }
        if (pl >= 3) {
            playerBullets.push({ x: player.x - 18, y: player.y - 10, vx: -1.5, vy: -9, w: 4, h: 12, dmg: 1 });
            playerBullets.push({ x: player.x + 18, y: player.y - 10, vx: 1.5, vy: -9, w: 4, h: 12, dmg: 1 });
        }
        playerBullets.push({ x: player.x, y: player.y - 26, vx: 0, vy: -11, w: 4, h: 16, dmg: pl >= 2 ? 2 : 1 });
    }

    function drawPlayerBullets() {
        for (const b of playerBullets) {
            const grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
            grad.addColorStop(0, "#aaddff");
            grad.addColorStop(1, "#4488ff");
            ctx.fillStyle = grad;
            ctx.fillRect(b.x - b.w / 2, b.y, b.w, b.h);
            ctx.fillStyle = "rgba(150, 200, 255, 0.3)";
            ctx.fillRect(b.x - b.w, b.y, b.w * 2, b.h);
        }
    }

    function drawEnemyBullets() {
        for (const b of enemyBullets) {
            ctx.fillStyle = "#ff4444";
            ctx.beginPath();
            ctx.arc(b.x, b.y, b.r || 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "rgba(255, 80, 80, 0.3)";
            ctx.beginPath();
            ctx.arc(b.x, b.y, (b.r || 4) + 2, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // ==================== Enemies ====================
    const enemies = [];

    function spawnEnemy() {
        const rand = Math.random();
        const lvl = level;

        if (rand < 0.6) {
            // Small fast enemy
            enemies.push({
                type: "small", x: 30 + Math.random() * (W - 60), y: -30,
                w: 28, h: 28, hp: 1 + Math.floor(lvl / 3), maxHp: 1 + Math.floor(lvl / 3),
                speed: 2 + Math.random() * 1.5 + lvl * 0.15,
                shootTimer: 60 + Math.random() * 80,
                score: 100, color: "#ff6644",
            });
        } else if (rand < 0.85) {
            // Medium enemy
            enemies.push({
                type: "medium", x: 40 + Math.random() * (W - 80), y: -40,
                w: 40, h: 36, hp: 3 + lvl, maxHp: 3 + lvl,
                speed: 1.2 + Math.random() * 0.8 + lvl * 0.1,
                shootTimer: 40 + Math.random() * 50,
                score: 250, color: "#ee44aa",
            });
        } else {
            // Large enemy (boss-like)
            enemies.push({
                type: "large", x: 60 + Math.random() * (W - 120), y: -60,
                w: 56, h: 50, hp: 8 + lvl * 2, maxHp: 8 + lvl * 2,
                speed: 0.6 + Math.random() * 0.4 + lvl * 0.05,
                shootTimer: 25 + Math.random() * 30,
                score: 500, color: "#aa22ff",
            });
        }
    }

    function drawEnemy(e) {
        ctx.save();
        ctx.translate(e.x, e.y);

        if (e.type === "small") {
            ctx.fillStyle = e.color;
            ctx.beginPath();
            ctx.moveTo(0, -14);
            ctx.lineTo(14, 8);
            ctx.lineTo(8, 14);
            ctx.lineTo(-8, 14);
            ctx.lineTo(-14, 8);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = "#ff9966";
            ctx.beginPath();
            ctx.arc(0, 2, 5, 0, Math.PI * 2);
            ctx.fill();
        } else if (e.type === "medium") {
            ctx.fillStyle = e.color;
            ctx.beginPath();
            ctx.moveTo(0, -18);
            ctx.lineTo(20, 0);
            ctx.lineTo(16, 16);
            ctx.lineTo(-16, 16);
            ctx.lineTo(-20, 0);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = "#ff88cc";
            ctx.beginPath();
            ctx.ellipse(0, 2, 8, 6, 0, 0, Math.PI * 2);
            ctx.fill();
            // Wings
            ctx.fillStyle = "#cc3399";
            ctx.fillRect(-26, -2, 10, 8);
            ctx.fillRect(16, -2, 10, 8);
        } else {
            ctx.fillStyle = e.color;
            ctx.beginPath();
            ctx.moveTo(0, -25);
            ctx.lineTo(28, -5);
            ctx.lineTo(24, 20);
            ctx.lineTo(-24, 20);
            ctx.lineTo(-28, -5);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = "#cc66ff";
            ctx.beginPath();
            ctx.ellipse(0, 0, 12, 10, 0, 0, Math.PI * 2);
            ctx.fill();
            // Armor plates
            ctx.fillStyle = "#8811cc";
            ctx.fillRect(-32, -8, 8, 16);
            ctx.fillRect(24, -8, 8, 16);
        }

        // HP bar
        if (e.hp < e.maxHp) {
            const barW = e.w;
            const barH = 4;
            const barX = -barW / 2;
            const barY = -e.h / 2 - 10;
            ctx.fillStyle = "rgba(0,0,0,0.5)";
            ctx.fillRect(barX, barY, barW, barH);
            ctx.fillStyle = e.hp / e.maxHp > 0.5 ? "#44ff44" : "#ff4444";
            ctx.fillRect(barX, barY, barW * (e.hp / e.maxHp), barH);
        }

        ctx.restore();
    }

    function updateEnemies() {
        for (let i = enemies.length - 1; i >= 0; i--) {
            const e = enemies[i];
            e.y += e.speed;
            e.shootTimer--;

            if (e.shootTimer <= 0) {
                const rate = e.type === "large" ? 30 : e.type === "medium" ? 50 : 80;
                e.shootTimer = rate + Math.random() * 30;
                const dx = player.x - e.x;
                const dy = player.y - e.y;
                const dist = Math.sqrt(dx * dx + dy * dy) || 1;
                const bulletSpeed = e.type === "large" ? 4.5 : 3.5;
                enemyBullets.push({
                    x: e.x, y: e.y + e.h / 2,
                    vx: (dx / dist) * bulletSpeed,
                    vy: (dy / dist) * bulletSpeed,
                    r: e.type === "large" ? 5 : 4,
                });
                if (e.type === "large") {
                    const angle = Math.atan2(dy, dx);
                    for (const off of [-0.2, 0.2]) {
                        enemyBullets.push({
                            x: e.x, y: e.y + e.h / 2,
                            vx: Math.cos(angle + off) * bulletSpeed,
                            vy: Math.sin(angle + off) * bulletSpeed,
                            r: 4,
                        });
                    }
                }
            }

            if (e.y > H + 60) { enemies.splice(i, 1); }
        }
    }

    // ==================== Power-ups ====================
    const powerUps = [];

    function spawnPowerUp(x, y) {
        if (Math.random() > 0.15) return;
        const type = Math.random() < 0.5 ? "heal" : "power";
        powerUps.push({ x, y, type, vy: 1.5, size: 14, life: 300 });
    }

    function drawPowerUps() {
        for (const p of powerUps) {
            ctx.save();
            ctx.translate(p.x, p.y);
            const pulse = 1 + Math.sin(frameCount * 0.15) * 0.1;
            ctx.scale(pulse, pulse);

            if (p.type === "heal") {
                ctx.fillStyle = "#44ff88";
                ctx.fillRect(-3, -10, 6, 20);
                ctx.fillRect(-10, -3, 20, 6);
            } else {
                ctx.fillStyle = "#ffdd44";
                ctx.beginPath();
                for (let j = 0; j < 5; j++) {
                    const angle = (j * 4 * Math.PI) / 5 - Math.PI / 2;
                    const r = j === 0 ? 12 : 12;
                    ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
                    const angle2 = angle + (2 * Math.PI) / 10;
                    ctx.lineTo(Math.cos(angle2) * 5, Math.sin(angle2) * 5);
                }
                ctx.closePath();
                ctx.fill();
            }

            // Glow
            ctx.fillStyle = p.type === "heal"
                ? "rgba(60, 255, 120, 0.15)"
                : "rgba(255, 220, 60, 0.15)";
            ctx.beginPath();
            ctx.arc(0, 0, 18, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
        }
    }

    function updatePowerUps() {
        for (let i = powerUps.length - 1; i >= 0; i--) {
            const p = powerUps[i];
            p.y += p.vy;
            p.life--;
            if (p.y > H + 20 || p.life <= 0) { powerUps.splice(i, 1); continue; }

            const dx = player.x - p.x;
            const dy = player.y - p.y;
            if (Math.sqrt(dx * dx + dy * dy) < 28) {
                if (p.type === "heal") {
                    player.hp = Math.min(player.maxHp, player.hp + 1);
                } else {
                    player.powerLevel = Math.min(3, player.powerLevel + 1);
                }
                spawnParticles(p.x, p.y, p.type === "heal" ? "#44ff88" : "#ffdd44", 8);
                powerUps.splice(i, 1);
            }
        }
    }

    // ==================== Particles ====================
    const particles = [];

    function spawnParticles(x, y, color, count) {
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 1 + Math.random() * 3;
            particles.push({
                x, y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 20 + Math.random() * 20,
                maxLife: 40,
                size: 2 + Math.random() * 3,
                color,
            });
        }
    }

    function updateParticles() {
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vx *= 0.96;
            p.vy *= 0.96;
            p.life--;
            if (p.life <= 0) particles.splice(i, 1);
        }
    }

    function drawParticles() {
        for (const p of particles) {
            ctx.globalAlpha = p.life / p.maxLife;
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        }
        ctx.globalAlpha = 1;
    }

    // ==================== Collisions ====================
    function checkCollisions() {
        // Player bullets vs enemies
        for (let bi = playerBullets.length - 1; bi >= 0; bi--) {
            const b = playerBullets[bi];
            for (let ei = enemies.length - 1; ei >= 0; ei--) {
                const e = enemies[ei];
                if (rectHit(b.x - b.w / 2, b.y, b.w, b.h, e.x - e.w / 2, e.y - e.h / 2, e.w, e.h)) {
                    e.hp -= b.dmg;
                    playerBullets.splice(bi, 1);
                    spawnParticles(b.x, b.y, "#88ccff", 3);
                    if (e.hp <= 0) {
                        score += e.score;
                        spawnParticles(e.x, e.y, e.color, 15);
                        spawnPowerUp(e.x, e.y);
                        enemies.splice(ei, 1);
                    }
                    break;
                }
            }
        }

        // Enemy bullets vs player
        if (player.invincible <= 0) {
            for (let i = enemyBullets.length - 1; i >= 0; i--) {
                const b = enemyBullets[i];
                const dx = player.x - b.x;
                const dy = player.y - b.y;
                if (Math.sqrt(dx * dx + dy * dy) < 18 + (b.r || 4)) {
                    player.hp--;
                    player.invincible = 60;
                    spawnParticles(player.x, player.y, "#ff4444", 8);
                    enemyBullets.splice(i, 1);
                    if (player.hp <= 0) { gameOver(); return; }
                }
            }
        }

        // Enemy body vs player
        if (player.invincible <= 0) {
            for (const e of enemies) {
                const dx = player.x - e.x;
                const dy = player.y - e.y;
                if (Math.sqrt(dx * dx + dy * dy) < 30 + e.w / 2) {
                    player.hp -= 2;
                    player.invincible = 90;
                    spawnParticles(player.x, player.y, "#ff8844", 12);
                    if (player.hp <= 0) { gameOver(); return; }
                }
            }
        }
    }

    function rectHit(ax, ay, aw, ah, bx, by, bw, bh) {
        return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
    }

    // ==================== HUD ====================
    function drawHUD() {
        // Score
        ctx.fillStyle = "#fff";
        ctx.font = "bold 20px 'Segoe UI', 'Microsoft YaHei', sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(`分数: ${score}`, 16, 32);

        // Level
        ctx.textAlign = "right";
        ctx.fillText(`关卡: ${level}`, W - 16, 32);

        // HP bar
        const hpBarW = 160;
        const hpBarH = 12;
        const hpBarX = 16;
        const hpBarY = 44;
        ctx.fillStyle = "rgba(255,255,255,0.15)";
        ctx.fillRect(hpBarX, hpBarY, hpBarW, hpBarH);
        const hpRatio = player.hp / player.maxHp;
        const hpColor = hpRatio > 0.5 ? "#44dd66" : hpRatio > 0.25 ? "#ddaa22" : "#dd3333";
        ctx.fillStyle = hpColor;
        ctx.fillRect(hpBarX, hpBarY, hpBarW * hpRatio, hpBarH);
        ctx.strokeStyle = "rgba(255,255,255,0.3)";
        ctx.strokeRect(hpBarX, hpBarY, hpBarW, hpBarH);

        // HP text
        ctx.fillStyle = "#fff";
        ctx.font = "12px 'Segoe UI', 'Microsoft YaHei', sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(`HP: ${player.hp}/${player.maxHp}`, hpBarX + 4, hpBarY + 10);

        // Power level
        ctx.fillStyle = "#ffdd44";
        ctx.font = "14px 'Segoe UI', 'Microsoft YaHei', sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(`火力: ${"★".repeat(player.powerLevel)}${"☆".repeat(3 - player.powerLevel)}`, 16, hpBarY + 28);

        // Pause hint
        if (state === "paused") {
            ctx.fillStyle = "rgba(0,0,0,0.6)";
            ctx.fillRect(0, 0, W, H);
            ctx.fillStyle = "#fff";
            ctx.font = "bold 36px 'Segoe UI', 'Microsoft YaHei', sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("已暂停", W / 2, H / 2);
            ctx.font = "18px 'Segoe UI', 'Microsoft YaHei', sans-serif";
            ctx.fillText("按 P 继续", W / 2, H / 2 + 36);
        }
    }

    // ==================== Game Control ====================
    function startGame() {
        state = "playing";
        score = 0;
        level = 1;
        frameCount = 0;
        enemies.length = 0;
        playerBullets.length = 0;
        enemyBullets.length = 0;
        particles.length = 0;
        powerUps.length = 0;
        resetPlayer();
        overlay.classList.add("hidden");
        finalScoreEl.style.display = "none";
        loop();
    }

    function gameOver() {
        state = "gameover";
        overlay.classList.remove("hidden");
        overlay.querySelector("h1").textContent = "💥 游戏结束";
        overlay.querySelector(".subtitle").textContent = "勇士，你已尽力了！";
        finalScoreEl.textContent = `最终得分: ${score}`;
        finalScoreEl.style.display = "block";
        startBtn.textContent = "再来一局";
    }

    function togglePause() {
        if (state === "playing") { state = "paused"; }
        else if (state === "paused") { state = "playing"; loop(); }
    }

    window.addEventListener("keydown", e => {
        if ((e.key === "p" || e.key === "P") && (state === "playing" || state === "paused")) {
            togglePause();
        }
    });

    startBtn.addEventListener("click", startGame);

    // ==================== Main Loop ====================
    function loop() {
        if (state !== "playing") return;
        animId = requestAnimationFrame(loop);
        frameCount++;

        // Level progression
        level = Math.floor(score / 2000) + 1;

        // Spawn enemies
        const spawnRate = Math.max(15, 50 - level * 3);
        if (frameCount % spawnRate === 0) spawnEnemy();

        // Update
        updatePlayer();
        for (let i = playerBullets.length - 1; i >= 0; i--) {
            const b = playerBullets[i];
            b.x += b.vx;
            b.y += b.vy;
            if (b.y < -20 || b.x < -20 || b.x > W + 20) playerBullets.splice(i, 1);
        }
        for (let i = enemyBullets.length - 1; i >= 0; i--) {
            const b = enemyBullets[i];
            b.x += b.vx;
            b.y += b.vy;
            if (b.y > H + 20 || b.y < -20 || b.x < -20 || b.x > W + 20) enemyBullets.splice(i, 1);
        }
        updateEnemies();
        updatePowerUps();
        updateParticles();
        checkCollisions();
        updateStars();

        // Draw
        ctx.fillStyle = "#0a0a2e";
        ctx.fillRect(0, 0, W, H);
        drawStars();
        drawPowerUps();
        drawEnemyBullets();
        drawPlayerBullets();
        for (const e of enemies) drawEnemy(e);
        drawPlayer();
        drawParticles();
        drawHUD();
    }

    // Draw initial background on menu
    function drawMenuBg() {
        if (state !== "menu" && state !== "gameover") return;
        requestAnimationFrame(drawMenuBg);
        updateStars();
        ctx.fillStyle = "#0a0a2e";
        ctx.fillRect(0, 0, W, H);
        drawStars();
    }
    drawMenuBg();

})();
