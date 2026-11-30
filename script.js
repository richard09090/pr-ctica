const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// CONFIGURACIÓN DE LOS 4 JUGADORES
const PLAYER_CONFIGS = [
    { name: "J1", color: "#58a6ff", up: "KeyW", down: "KeyS", left: "KeyA", right: "KeyD", shoot: "Space", upgrade: "Digit1" },
    { name: "J2", color: "#3fb950", up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight", shoot: "Enter", upgrade: "Digit2" },
    { name: "J3", color: "#d29922", up: "KeyI", down: "KeyK", left: "KeyJ", right: "KeyL", shoot: "KeyU", upgrade: "Digit3" },
    { name: "J4", color: "#bc8cff", up: "KeyT", down: "KeyG", left: "KeyF", right: "KeyH", shoot: "KeyR", upgrade: "Digit4" }
];

// NIVELES DE ARMAS
const WEAPON_TIERS = [
    { name: "Pistola", fireRate: 320, damage: 25, bullets: 1, spread: 0, speed: 9, cost: 0 },
    { name: "Subfusil", fireRate: 150, damage: 22, bullets: 1, spread: 0.08, speed: 10, cost: 50 },
    { name: "Escopeta", fireRate: 420, damage: 24, bullets: 3, spread: 0.22, speed: 9.5, cost: 110 },
    { name: "Rifle Plasma", fireRate: 130, damage: 35, bullets: 2, spread: 0.06, speed: 12, cost: 200 },
    { name: "Cañón Caos", fireRate: 110, damage: 45, bullets: 4, spread: 0.18, speed: 13, cost: 350 }
];

let keys = {};
let players = [];
let zombies = [];
let bullets = [];
let turrets = [];
let particles = [];
let floatingTexts = [];

let gameRunning = false;
let wave = 1;
let cash = 40;
let zombiesToSpawn = 0;
let spawnTimer = 0;
let wavePause = false;

// ESCUCHAR TECLADO
window.addEventListener("keydown", (e) => {
    keys[e.code] = true;

    // Evitar scroll con flechas o espacio
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
        e.preventDefault();
    }

    if (!gameRunning) return;

    // Atajos de mejora individual (1, 2, 3, 4)
    players.forEach((p, idx) => {
        if (e.code === p.config.upgrade) upgradePlayerWeapon(idx);
    });

    // Atajos de tienda global
    if (e.code === "KeyC") buyTeamHeal();
    if (e.code === "KeyV") buyTurret();
});

window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
});

// INICIAR PARTIDA CON N JUGADORES
function startGame(numPlayers) {
    document.getElementById("start-screen").classList.add("hidden");
    players = [];
    zombies = [];
    bullets = [];
    turrets = [];
    particles = [];
    floatingTexts = [];
    wave = 1;
    cash = 40 * numPlayers;

    const startPositions = [
        { x: 430, y: 220 },
        { x: 530, y: 220 },
        { x: 430, y: 290 },
        { x: 530, y: 290 }
    ];

    for (let i = 0; i < numPlayers; i++) {
        players.push({
            id: i,
            config: PLAYER_CONFIGS[i],
            x: startPositions[i].x,
            y: startPositions[i].y,
            radius: 15,
            speed: 3.3,
            hp: 100,
            maxHp: 100,
            dirX: 1,
            dirY: 0,
            weaponLevel: 0,
            lastShot: 0,
            alive: true
        });
    }

    startWave(1);
    gameRunning = true;
    requestAnimationFrame(gameLoop);
}

function startWave(waveNum) {
    wave = waveNum;
    wavePause = false;
    // Escala dificultad según oleada y cantidad de jugadores
    zombiesToSpawn = 5 + wave * 4 + (players.length * 2);
    addFloatingText(canvas.width / 2, canvas.height / 2, `¡OLEADA ${wave}!`, "#ff7b72");

    // Revivir caídos con 40% de vida al pasar de oleada
    players.forEach(p => {
        if (!p.alive) {
            p.alive = true;
            p.hp = 40;
            p.x = canvas.width / 2;
            p.y = canvas.height / 2;
        }
    });
}

// TIENDA Y MEJORAS
function upgradePlayerWeapon(idx) {
    const p = players[idx];
    if (!p || !p.alive) return;
    const nextLvl = p.weaponLevel + 1;
    if (nextLvl >= WEAPON_TIERS.length) return;

    const cost = WEAPON_TIERS[nextLvl].cost;
    if (cash >= cost) {
        cash -= cost;
        p.weaponLevel = nextLvl;
        addFloatingText(p.x, p.y - 25, `⬆️ ${WEAPON_TIERS[nextLvl].name}`, p.config.color);
    }
}

function buyTeamHeal() {
    if (!gameRunning || cash < 60) return;
    cash -= 60;
    players.forEach(p => {
        if (p.alive) {
            p.hp = Math.min(p.maxHp, p.hp + 45);
        } else {
            p.alive = true;
            p.hp = 50;
        }
    });
    addFloatingText(canvas.width / 2, 80, "❤️ ¡Equipo Curado!", "#3fb950");
}

function buyTurret() {
    if (!gameRunning || cash < 100 || turrets.length >= 4) return;
    const alivePlayer = players.find(p => p.alive);
    if (!alivePlayer) return;

    cash -= 100;
    turrets.push({
        x: alivePlayer.x,
        y: alivePlayer.y,
        lastShot: 0,
        range: 240
    });
    addFloatingText(alivePlayer.x, alivePlayer.y - 20, "🔫 Torreta Desplegada", "#f2cc60");
}

function addFloatingText(x, y, text, color) {
    floatingTexts.push({ x, y, text, color, life: 55 });
}

function spawnZombie() {
    const side = Math.floor(Math.random() * 4);
    let x, y;
    if (side === 0) { x = Math.random() * canvas.width; y = -20; }
    else if (side === 1) { x = canvas.width + 20; y = Math.random() * canvas.height; }
    else if (side === 2) { x = Math.random() * canvas.width; y = canvas.height + 20; }
    else { x = -20; y = Math.random() * canvas.height; }

    // Tipos de zombies según oleada
    const roll = Math.random();
    let type = "normal";
    let hp = 40 + wave * 12;
    let speed = 1.1 + Math.min(1.2, wave * 0.08);
    let radius = 14;
    let color = "#2ea043";
    let reward = 10;

    if (wave >= 2 && roll < 0.25) {
        type = "runner";
        hp = 28 + wave * 7;
        speed = 2.1 + Math.min(1.3, wave * 0.08);
        radius = 11;
        color = "#d29922";
        reward = 14;
    } else if (wave >= 3 && roll > 0.82) {
        type = "tank";
        hp = 130 + wave * 35;
        speed = 0.75;
        radius = 22;
        color = "#da3633";
        reward = 28;
    }

    zombies.push({ x, y, hp, maxHp: hp, speed, radius, color, reward, type });
}

function shootBullet(x, y, dirX, dirY, weapon, ownerColor) {
    const baseAngle = Math.atan2(dirY, dirX);
    for (let i = 0; i < weapon.bullets; i++) {
        const offset = (i - (weapon.bullets - 1) / 2) * weapon.spread;
        const angle = baseAngle + offset;
        bullets.push({
            x, y,
            vx: Math.cos(angle) * weapon.speed,
            vy: Math.sin(angle) * weapon.speed,
            damage: weapon.damage,
            color: ownerColor,
            life: 65
        });
    }
}

// BUCLE PRINCIPAL
function gameLoop(timestamp) {
    if (!gameRunning) return;

    update(timestamp);
    draw();
    updateHUD();

    requestAnimationFrame(gameLoop);
}

function update(now) {
    // 1. Generar zombies de la oleada
    if (zombiesToSpawn > 0) {
        spawnTimer++;
        const spawnDelay = Math.max(18, 65 - wave * 4);
        if (spawnTimer >= spawnDelay) {
            spawnZombie();
            zombiesToSpawn--;
            spawnTimer = 0;
        }
    } else if (zombies.length === 0 && !wavePause) {
        wavePause = true;
        setTimeout(() => {
            if (gameRunning) startWave(wave + 1);
        }, 2200);
    }

    // 2. Mover y disparar jugadores
    players.forEach(p => {
        if (!p.alive) return;

        let mx = 0, my = 0;
        if (keys[p.config.up]) my -= 1;
        if (keys[p.config.down]) my += 1;
        if (keys[p.config.left]) mx -= 1;
        if (keys[p.config.right]) mx += 1;

        if (mx !== 0 || my !== 0) {
            const len = Math.hypot(mx, my);
            p.dirX = mx / len;
            p.dirY = my / len;
            p.x += p.dirX * p.speed;
            p.y += p.dirY * p.speed;

            // Limites del mapa
            p.x = Math.max(p.radius, Math.min(canvas.width - p.radius, p.x));
            p.y = Math.max(p.radius, Math.min(canvas.height - p.radius, p.y));
        }

        // Disparo automático al mantener tecla
        const weapon = WEAPON_TIERS[p.weaponLevel];
        if (keys[p.config.shoot] && now - p.lastShot >= weapon.fireRate) {
            shootBullet(p.x + p.dirX * 16, p.y + p.dirY * 16, p.dirX, p.dirY, weapon, p.config.color);
            p.lastShot = now;
        }
    });

    // 3. Torretas automáticas
    turrets.forEach(t => {
        if (now - t.lastShot < 360 || zombies.length === 0) return;
        let closest = null;
        let minDist = t.range;
        zombies.forEach(z => {
            const d = Math.hypot(z.x - t.x, z.y - t.y);
            if (d < minDist) { minDist = d; closest = z; }
        });
        if (closest) {
            const dx = (closest.x - t.x) / minDist;
            const dy = (closest.y - t.y) / minDist;
            shootBullet(t.x, t.y, dx, dy, { bullets: 1, spread: 0, speed: 11, damage: 22 }, "#f2cc60");
            t.lastShot = now;
        }
    });

    // 4. Actualizar balas
    for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.x += b.vx;
        b.y += b.vy;
        b.life--;

        if (b.life <= 0 || b.x < 0 || b.x > canvas.width || b.y < 0 || b.y > canvas.height) {
            bullets.splice(i, 1);
            continue;
        }

        for (let j = zombies.length - 1; j >= 0; j--) {
            const z = zombies[j];
            if (Math.hypot(b.x - z.x, b.y - z.y) < z.radius + 4) {
                z.hp -= b.damage;
                bullets.splice(i, 1);

                // Partículas de impacto
                for (let k = 0; k < 4; k++) {
                    particles.push({
                        x: z.x, y: z.y,
                        vx: (Math.random() - 0.5) * 4,
                        vy: (Math.random() - 0.5) * 4,
                        color: "#ff7b72", life: 15
                    });
                }

                if (z.hp <= 0) {
                    cash += z.reward;
                    addFloatingText(z.x, z.y, `+$${z.reward}`, "#f2cc60");
                    zombies.splice(j, 1);
                }
                break;
            }
        }
    }

    // 5. Mover zombies hacia el jugador vivo más cercano
    const alivePlayers = players.filter(p => p.alive);
    if (alivePlayers.length === 0) {
        gameRunning = false;
        document.getElementById("final-stats").innerText = `Sobrevivieron hasta la Oleada ${wave}`;
        document.getElementById("gameover-screen").classList.remove("hidden");
        return;
    }

    zombies.forEach(z => {
        let target = alivePlayers[0];
        let minDist = Infinity;
        alivePlayers.forEach(p => {
            const d = Math.hypot(p.x - z.x, p.y - z.y);
            if (d < minDist) { minDist = d; target = p; }
        });

        if (minDist > 1) {
            z.x += ((target.x - z.x) / minDist) * z.speed;
            z.y += ((target.y - z.y) / minDist) * z.speed;
        }

        // Daño al tocar jugador
        if (minDist < z.radius + target.radius) {
            target.hp -= 0.45;
            if (target.hp <= 0) {
                target.hp = 0;
                target.alive = false;
                addFloatingText(target.x, target.y, `💀 ${target.config.name} cayó`, "#da3633");
            }
        }
    });

    // 6. Partículas y textos flotantes
    particles.forEach((pt, i) => {
        pt.x += pt.vx; pt.y += pt.vy; pt.life--;
        if (pt.life <= 0) particles.splice(i, 1);
    });

    floatingTexts.forEach((ft, i) => {
        ft.y -= 0.6; ft.life--;
        if (ft.life <= 0) floatingTexts.splice(i, 1);
    });
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Cuadrícula sutil de piso
    ctx.strokeStyle = "#1b222c";
    ctx.lineWidth = 1;
    for (let x = 0; x < canvas.width; x += 40) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += 40) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
    }

    // Torretas
    turrets.forEach(t => {
        ctx.fillStyle = "#f2cc60";
        ctx.beginPath();
        ctx.arc(t.x, t.y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(242, 204, 96, 0.15)";
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.range, 0, Math.PI * 2);
        ctx.stroke();
    });

    // Zombies
    zombies.forEach(z => {
        ctx.fillStyle = z.color;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.fill();

        // Barra de vida arriba del zombie
        const barW = z.radius * 2;
        ctx.fillStyle = "#000";
        ctx.fillRect(z.x - z.radius, z.y - z.radius - 7, barW, 4);
        ctx.fillStyle = "#ff7b72";
        ctx.fillRect(z.x - z.radius, z.y - z.radius - 7, barW * (z.hp / z.maxHp), 4);
    });

    // Jugadores
    players.forEach(p => {
        if (!p.alive) return;

        // Mira / cañón del arma
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + p.dirX * 22, p.y + p.dirY * 22);
        ctx.stroke();

        // Cuerpo
        ctx.fillStyle = p.config.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#fff";
        ctx.stroke();

        // Etiqueta J1, J2...
        ctx.fillStyle = "#fff";
        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(p.config.name, p.x, p.y + 4);
    });

    // Balas
    bullets.forEach(b => {
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
        ctx.fill();
    });

    // Partículas
    particles.forEach(pt => {
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x, pt.y, 3, 3);
    });

    // Textos flotantes
    floatingTexts.forEach(ft => {
        ctx.fillStyle = ft.color;
        ctx.font = "bold 14px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(ft.text, ft.x, ft.y);
    });
}

function updateHUD() {
    document.getElementById("wave-label").innerText = `OLEADA ${wave}`;
    document.getElementById("zombies-left").innerText = `Zombies: ${zombies.length + zombiesToSpawn}`;
    document.getElementById("squad-cash").innerText = `💰 $${cash}`;

    const hud = document.getElementById("players-hud");
    hud.innerHTML = "";

    players.forEach((p, idx) => {
        const currentWeapon = WEAPON_TIERS[p.weaponLevel];
        const nextWeapon = WEAPON_TIERS[p.weaponLevel + 1];
        const upgradeBtnText = nextWeapon
            ? `Mejorar: ${nextWeapon.name} ($${nextWeapon.cost}) [${idx + 1}]`
            : `⭐ Arma al Máximo`;

        const box = document.createElement("div");
        box.className = `hud-box ${p.alive ? "" : "dead"}`;
        box.style.borderColor = p.alive ? p.config.color : "#da3633";
        box.innerHTML = `
            <div class="hud-header">
                <span style="color:${p.config.color}">${p.config.name} • ${currentWeapon.name}</span>
                <span>${p.alive ? Math.ceil(p.hp) + " HP" : "CAÍDO"}</span>
            </div>
            <div class="hp-track">
                <div class="hp-fill" style="width:${(p.hp / p.maxHp) * 100}%; background:${p.config.color}"></div>
            </div>
            <button style="width:100%; font-size:0.75rem; padding:4px;" onclick="upgradePlayerWeapon(${idx})" ${!nextWeapon || cash < nextWeapon.cost || !p.alive ? "disabled" : ""}>
                ${upgradeBtnText}
            </button>
        `;
        hud.appendChild(box);
    });
}