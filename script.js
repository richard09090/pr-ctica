// MAZO DE ARCANOS MAYORES
const TAROT_DECK = [
    { id: 0, numeral: "0", name: "El Loco", icon: "🃏", cost: 1, type: "chaos", value: 18, desc: "50% de hacer 18 de daño o curarte 12." },
    { id: 1, numeral: "I", name: "El Mago", icon: "🪄", cost: 2, type: "attack", value: 14, desc: "Lanza un rayo arcano de 14 de daño." },
    { id: 2, numeral: "II", name: "La Sacerdotisa", icon: "🌙", cost: 2, type: "shield", value: 15, desc: "Otorga +15 de Escudo místico." },
    { id: 3, numeral: "III", name: "La Emperatriz", icon: "👑", cost: 3, type: "heal", value: 18, desc: "Restaura 18 puntos de Vida." },
    { id: 4, numeral: "IV", name: "El Emperador", icon: "⚔️", cost: 3, type: "hybrid", value: 12, desc: "Inflige 12 de daño y gana 8 de Escudo." },
    { id: 7, numeral: "VII", name: "El Carro", icon: "🐎", cost: 4, type: "attack", value: 24, desc: "Embestida imparable: 24 de daño." },
    { id: 11, numeral: "XI", name: "La Justicia", icon: "⚖️", cost: 3, type: "pierce", value: 16, desc: "16 de daño directo (ignora Escudo)." },
    { id: 13, numeral: "XIII", name: "La Muerte", icon: "💀", cost: 5, type: "attack", value: 32, desc: "Golpe devastador de 32 de daño." },
    { id: 15, numeral: "XV", name: "El Diablo", icon: "😈", cost: 3, type: "drain", value: 12, desc: "Roba 12 de vida al oponente." },
    { id: 16, numeral: "XVI", name: "La Torre", icon: "⚡", cost: 4, type: "break", value: 20, desc: "Destruye el escudo rival e inflige 20 de daño." },
    { id: 17, numeral: "XVII", name: "La Estrella", icon: "✨", cost: 1, type: "mana", value: 3, desc: "Recupera +3 de Éter y roba 1 carta." },
    { id: 19, numeral: "XIX", name: "El Sol", icon: "☀️", cost: 4, type: "sun", value: 18, desc: "18 de daño y te cura 10 de Vida." }
];

// ESTADO DEL JUEGO
let state = {
    turn: "player",
    maxMana: 3,
    player: { hp: 100, maxHp: 100, mana: 3, shield: 0, hand: [] },
    enemy: { hp: 100, maxHp: 100, mana: 3, shield: 0, hand: [] }
};

// INICIALIZAR PARTIDA
function initGame() {
    for (let i = 0; i < 4; i++) {
        drawCard("player");
        drawCard("enemy");
    }
    updateUI();
}

// ROBAR CARTA ALEATORIA
function drawCard(who) {
    if (state[who].hand.length >= 6) return; // Límite de 6 cartas en mano
    const randomCard = { ...TAROT_DECK[Math.floor(Math.random() * TAROT_DECK.length)] };
    state[who].hand.push(randomCard);
}

// LOG EN PANTALLA
function addLog(msg, color = "#f4e8c1") {
    const log = document.getElementById("battle-log");
    const p = document.createElement("p");
    p.innerHTML = msg;
    p.style.color = color;
    log.prepend(p);
}

// APLICAR DAÑO (TENIENDO EN CUENTA ESCUDOS)
function dealDamage(target, amount, ignoreShield = false) {
    let remaining = amount;
    if (!ignoreShield && state[target].shield > 0) {
        if (state[target].shield >= remaining) {
            state[target].shield -= remaining;
            remaining = 0;
        } else {
            remaining -= state[target].shield;
            state[target].shield = 0;
        }
    }
    state[target].hp = Math.max(0, state[target].hp - remaining);
}

// EJECUTAR EFECTO DE CARTA
function playCard(who, cardIndex) {
    if (state.turn !== who) return;
    const actor = state[who];
    const targetName = who === "player" ? "enemy" : "player";
    const actorLabel = who === "player" ? "Tú" : "El Oráculo";
    const card = actor.hand[cardIndex];

    if (!card || actor.mana < card.cost) return;

    // Gastar maná y quitar carta de la mano
    actor.mana -= card.cost;
    actor.hand.splice(cardIndex, 1);

    // Mostrar carta jugada en el centro
    showPlayedCard(card, actorLabel);

    // Resolver habilidad
    switch (card.type) {
        case "attack":
            dealDamage(targetName, card.value);
            addLog(`${actorLabel} jugó <b>${card.name}</b> e infligió ${card.value} de daño.`, "#ff8fa3");
            break;
        case "shield":
            actor.shield += card.value;
            addLog(`${actorLabel} invocó <b>${card.name}</b> (+${card.value} Escudo).`, "#90e0ef");
            break;
        case "heal":
            actor.hp = Math.min(actor.maxHp, actor.hp + card.value);
            addLog(`${actorLabel} usó <b>${card.name}</b> y sanó ${card.value} PV.`, "#80ed99");
            break;
        case "hybrid":
            dealDamage(targetName, card.value);
            actor.shield += 8;
            addLog(`${actorLabel} jugó <b>${card.name}</b>: ${card.value} daño y +8 Escudo.`, "#ffd166");
            break;
        case "pierce":
            dealDamage(targetName, card.value, true);
            addLog(`${actorLabel} aplicó <b>${card.name}</b>: ${card.value} daño directo sin escudo.`, "#f72585");
            break;
        case "drain":
            dealDamage(targetName, card.value);
            actor.hp = Math.min(actor.maxHp, actor.hp + card.value);
            addLog(`${actorLabel} usó <b>${card.name}</b> y drenó ${card.value} de vida.`, "#c77dff");
            break;
        case "break":
            state[targetName].shield = 0;
            dealDamage(targetName, card.value);
            addLog(`⚡ ¡<b>${card.name}</b> destruyó el escudo rival e hizo ${card.value} de daño!`, "#ff9f1c");
            break;
        case "mana":
            actor.mana = Math.min(10, actor.mana + card.value);
            drawCard(who);
            addLog(`${actorLabel} canalizó <b>${card.name}</b> (+3 Éter y +1 carta).`, "#4cc9f0");
            break;
        case "sun":
            dealDamage(targetName, card.value);
            actor.hp = Math.min(actor.maxHp, actor.hp + 10);
            addLog(`☀️ <b>${card.name}</b> brilló: ${card.value} daño y +10 de curación.`, "#fee440");
            break;
        case "chaos":
            if (Math.random() > 0.5) {
                dealDamage(targetName, card.value);
                addLog(`🃏 <b>El Loco</b> sonrió: ¡${card.value} de daño sorpresa!`, "#ff8fa3");
            } else {
                actor.hp = Math.min(actor.maxHp, actor.hp + 12);
                addLog(`🃏 <b>El Loco</b> tropezó y te curó 12 PV.`, "#80ed99");
            }
            break;
    }

    updateUI();
    checkWinner();
}

function showPlayedCard(card, whoLabel) {
    const display = document.getElementById("played-card-display");
    display.innerHTML = `
        <div class="card" style="cursor:default; transform:none;">
            <div class="card-cost">${card.cost}</div>
            <div class="card-numeral">${card.numeral}</div>
            <div class="card-icon">${card.icon}</div>
            <div class="card-title">${card.name}</div>
            <div class="card-desc">${card.desc}</div>
        </div>
    `;
}

// TERMINAR TURNO DEL JUGADOR
document.getElementById("end-turn-btn").addEventListener("click", () => {
    if (state.turn !== "player") return;
    state.turn = "enemy";
    document.getElementById("end-turn-btn").disabled = true;
    addLog("--- Turno del Oráculo ---", "#aaa");
    
    setTimeout(enemyTurn, 900);
});

// INTELIGENCIA ARTIFICIAL DEL ORÁCULO
function enemyTurn() {
    if (state.enemy.hp <= 0 || state.player.hp <= 0) return;

    // Subir maná al inicio de su turno
    state.enemy.mana = state.maxMana;
    drawCard("enemy");
    updateUI();

    const playNextAICard = () => {
        if (state.enemy.hp <= 0 || state.player.hp <= 0) return;

        // Buscar cartas jugables
        const playableIndex = state.enemy.hand.findIndex(c => c.cost <= state.enemy.mana);
        if (playableIndex !== -1) {
            playCard("enemy", playableIndex);
            setTimeout(playNextAICard, 1100);
        } else {
            // Fin del turno enemigo, empieza nuevo turno del jugador
            if (state.maxMana < 10) state.maxMana++;
            state.player.mana = state.maxMana;
            drawCard("player");
            state.turn = "player";
            document.getElementById("end-turn-btn").disabled = false;
            addLog(`--- Tu turno (Éter máximo: ${state.maxMana}) ---`, "#d4af37");
            updateUI();
        }
    };

    setTimeout(playNextAICard, 700);
}

// ACTUALIZAR INTERFAZ
function updateUI() {
    // Barras Jugador
    document.getElementById("player-hp-bar").style.width = `${(state.player.hp / state.player.maxHp) * 100}%`;
    document.getElementById("player-hp-text").innerText = `Vida: ${state.player.hp}/${state.player.maxHp}`;
    document.getElementById("player-mana-bar").style.width = `${(state.player.mana / 10) * 100}%`;
    document.getElementById("player-mana-text").innerText = `Éter: ${state.player.mana}/10`;
    document.getElementById("player-shield").innerText = `🛡️ ${state.player.shield}`;

    // Barras Enemigo
    document.getElementById("enemy-hp-bar").style.width = `${(state.enemy.hp / state.enemy.maxHp) * 100}%`;
    document.getElementById("enemy-hp-text").innerText = `Vida: ${state.enemy.hp}/${state.enemy.maxHp}`;
    document.getElementById("enemy-mana-bar").style.width = `${(state.enemy.mana / 10) * 100}%`;
    document.getElementById("enemy-mana-text").innerText = `Éter: ${state.enemy.mana}/10`;
    document.getElementById("enemy-shield").innerText = `🛡️ ${state.enemy.shield}`;

    // Renderizar mano del jugador
    const playerHandDiv = document.getElementById("player-hand");
    playerHandDiv.innerHTML = "";
    state.player.hand.forEach((card, index) => {
        const canAfford = state.player.mana >= card.cost && state.turn === "player";
        const cardEl = document.createElement("div");
        cardEl.className = `card ${canAfford ? "" : "disabled"}`;
        cardEl.innerHTML = `
            <div class="card-cost">${card.cost}</div>
            <div class="card-numeral">${card.numeral}</div>
            <div class="card-icon">${card.icon}</div>
            <div class="card-title">${card.name}</div>
            <div class="card-desc">${card.desc}</div>
        `;
        if (canAfford) {
            cardEl.onclick = () => playCard("player", index);
        }
        playerHandDiv.appendChild(cardEl);
    });

    // Renderizar cartas ocultas del enemigo
    const enemyHandDiv = document.getElementById("enemy-hand");
    enemyHandDiv.innerHTML = "";
    state.enemy.hand.forEach(() => {
        const back = document.createElement("div");
        back.className = "card-back";
        back.innerText = "👁️";
        enemyHandDiv.appendChild(back);
    });
}

// VERIFICAR GANADOR
function checkWinner() {
    if (state.enemy.hp <= 0 || state.player.hp <= 0) {
        const modal = document.getElementById("game-over-modal");
        const title = document.getElementById("winner-title");
        const desc = document.getElementById("winner-desc");
        modal.classList.remove("hidden");

        if (state.enemy.hp <= 0) {
            title.innerText = "🏆 ¡Destino Conquistado!";
            desc.innerText = "Derrotaste al Oráculo y dominaste los Arcanos Mayores.";
        } else {
            title.innerText = "💀 Las Cartas Sentenciaron tu Caída";
            desc.innerText = "El Oráculo leyó tu derrota. Inténtalo de nuevo.";
        }
    }
}

initGame();