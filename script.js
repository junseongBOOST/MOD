// =============================
// 오리지널 몬스터 로그라이크 1차 프로토타입 (UI/오디오 개선판)
// - 데이터는 data/*.js
// - 이 파일은 게임 진행 로직 + 화면/오디오 제어
// =============================

(function () {
  const STORAGE_KEY = "monster_rogue_best_round_v1";

  const el = {
    startScreen: document.getElementById("start-screen"),
    battleScreen: document.getElementById("battle-screen"),
    shopScreen: document.getElementById("shop-screen"),
    gameoverScreen: document.getElementById("gameover-screen"),

    starterList: document.getElementById("starter-list"),
    bestRoundText: document.getElementById("best-round-text"),

    roundText: document.getElementById("round-text"),
    goldText: document.getElementById("gold-text"),

    playerImage: document.getElementById("player-image"),
    enemyImage: document.getElementById("enemy-image"),

    playerName: document.getElementById("player-name"),
    playerLevelExp: document.getElementById("player-level-exp"),
    playerHp: document.getElementById("player-hp"),
    playerStats: document.getElementById("player-stats"),
    playerHpFill: document.getElementById("player-hp-fill"),
    playerExpFill: document.getElementById("player-exp-fill"),

    enemyName: document.getElementById("enemy-name"),
    enemyLevel: document.getElementById("enemy-level"),
    enemyHp: document.getElementById("enemy-hp"),
    enemyStats: document.getElementById("enemy-stats"),
    enemyHpFill: document.getElementById("enemy-hp-fill"),

    skillButtons: document.getElementById("skill-buttons"),
    battleLog: document.getElementById("battle-log"),

    shopGold: document.getElementById("shop-gold"),
    shopHp: document.getElementById("shop-hp"),
    shopItemList: document.getElementById("shop-item-list"),
    shopMessage: document.getElementById("shop-message"),
    nextBattleBtn: document.getElementById("next-battle-btn"),

    gameoverText: document.getElementById("gameover-text"),
    restartBtn: document.getElementById("restart-btn"),

    globalAudioToggle: document.getElementById("global-audio-toggle"),
    startAudioToggle: document.getElementById("start-audio-toggle"),
  };

  const AUDIO_PATHS = {
    bgm: {
      title: "assets/audio/bgm/title.mp3",
      battle: "assets/audio/bgm/battle.mp3",
      shop: "assets/audio/bgm/shop.mp3",
      boss: "assets/audio/bgm/boss.mp3",
    },
    sfx: {
      attack: "assets/audio/sfx/attack.mp3",
      hit: "assets/audio/sfx/hit.mp3",
      heal: "assets/audio/sfx/heal.mp3",
      buy: "assets/audio/sfx/buy.mp3",
      levelup: "assets/audio/sfx/levelup.mp3",
      victory: "assets/audio/sfx/victory.mp3",
      gameover: "assets/audio/sfx/gameover.mp3",
    },
  };

  // 파일이 없어도 게임이 멈추지 않게 예외를 안전 처리하는 오디오 매니저
  const audioManager = {
    unlocked: false,
    muted: true,
    currentBgmKey: null,
    bgmVolume: 0.4,
    sfxVolume: 0.6,
    bgm: {},
    sfx: {},

    init() {
      Object.entries(AUDIO_PATHS.bgm).forEach(([key, path]) => {
        const a = new Audio(path);
        a.loop = true;
        a.preload = "none";
        a.volume = this.bgmVolume;
        this.bgm[key] = a;
      });

      Object.entries(AUDIO_PATHS.sfx).forEach(([key, path]) => {
        const a = new Audio(path);
        a.preload = "none";
        a.volume = this.sfxVolume;
        this.sfx[key] = a;
      });

      updateAudioToggleText();
    },

    unlockByUserAction() {
      if (!this.unlocked) this.unlocked = true;
    },

    setMuted(value) {
      this.muted = value;
      if (this.muted) {
        this.stopAllBgm();
      } else if (this.currentBgmKey) {
        this.playBgm(this.currentBgmKey);
      }
      updateAudioToggleText();
    },

    toggleMuted() {
      this.unlockByUserAction();
      this.setMuted(!this.muted);
    },

    stopAllBgm() {
      Object.values(this.bgm).forEach((a) => {
        a.pause();
        a.currentTime = 0;
      });
    },

    playBgm(key) {
      this.currentBgmKey = key;
      if (!this.unlocked || this.muted) return;

      Object.entries(this.bgm).forEach(([bgmKey, a]) => {
        if (bgmKey !== key) {
          a.pause();
          a.currentTime = 0;
        }
      });

      const target = this.bgm[key];
      if (!target) return;

      target.volume = this.bgmVolume;
      target.play().catch(() => {
        // 파일 누락/자동재생 제한 시 무시
      });
    },

    playSfx(key) {
      if (!this.unlocked || this.muted) return;
      const sfx = this.sfx[key];
      if (!sfx) return;
      sfx.volume = this.sfxVolume;
      sfx.currentTime = 0;
      sfx.play().catch(() => {
        // 파일 누락 시 무시
      });
    },
  };

  const state = {
    round: 1,
    gold: 0,
    bestRound: loadBestRound(),
    isBattleOver: false,
    player: null,
    enemy: null,
  };

  const skillMap = mapById(window.SKILLS);
  const monsterMap = mapById(window.MONSTERS);

  function mapById(arr) {
    const result = {};
    arr.forEach((item) => {
      result[item.id] = item;
    });
    return result;
  }

  function calculateStats(monster, level) {
    const lvOffset = level - 1;
    return {
      maxHp: Math.round(monster.baseStats.maxHp + monster.growthStats.maxHp * lvOffset),
      attack: Math.round(monster.baseStats.attack + monster.growthStats.attack * lvOffset),
      defense: Math.round(monster.baseStats.defense + monster.growthStats.defense * lvOffset),
      speed: Math.round(monster.baseStats.speed + monster.growthStats.speed * lvOffset),
    };
  }

  function getRequiredExp(level) {
    return 30 + level * 20;
  }

  function loadBestRound() {
    const value = Number(localStorage.getItem(STORAGE_KEY) || 0);
    return Number.isFinite(value) ? value : 0;
  }

  function saveBestRound(round) {
    state.bestRound = Math.max(state.bestRound, round);
    localStorage.setItem(STORAGE_KEY, String(state.bestRound));
  }

  function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function getMonstersByPool(pool) {
    return window.MONSTERS.filter((m) => m.pool === pool);
  }

  function createBattleMonster(monsterTemplate, level) {
    const baseCalculated = calculateStats(monsterTemplate, level);
    return {
      templateId: monsterTemplate.id,
      name: monsterTemplate.name,
      description: monsterTemplate.description,
      type: monsterTemplate.type,
      image: monsterTemplate.image,
      skills: monsterTemplate.skills.slice(),
      level,
      exp: 0,
      bonusStats: { attack: 0, defense: 0, speed: 0 },
      stats: { ...baseCalculated },
      currentHp: baseCalculated.maxHp,
    };
  }

  function getTotalPlayerStats() {
    const template = monsterMap[state.player.templateId];
    const levelStats = calculateStats(template, state.player.level);
    return {
      maxHp: levelStats.maxHp,
      attack: levelStats.attack + state.player.bonusStats.attack,
      defense: levelStats.defense + state.player.bonusStats.defense,
      speed: levelStats.speed + state.player.bonusStats.speed,
    };
  }

  function setFillWidth(element, current, max) {
    const ratio = max <= 0 ? 0 : Math.max(0, Math.min(1, current / max));
    element.style.width = `${Math.round(ratio * 100)}%`;
  }

  function renderMonsterImage(container, monsterName, imagePath) {
    container.innerHTML = "";

    const img = document.createElement("img");
    img.className = "monster-image";
    img.alt = monsterName;
    img.src = imagePath;

    img.onerror = () => {
      container.innerHTML = '<div class="fallback-box">❓</div>';
    };

    container.appendChild(img);
  }

  function appendLog(text) {
    const p = document.createElement("p");
    p.className = "log-line";
    p.textContent = text;
    el.battleLog.prepend(p);
  }

  function setScreen(screenName) {
    el.startScreen.classList.add("hidden");
    el.battleScreen.classList.add("hidden");
    el.shopScreen.classList.add("hidden");
    el.gameoverScreen.classList.add("hidden");

    if (screenName === "start") {
      el.startScreen.classList.remove("hidden");
      audioManager.playBgm("title");
    }
    if (screenName === "battle") {
      el.battleScreen.classList.remove("hidden");
      audioManager.playBgm(state.enemy && state.enemy.isBoss ? "boss" : "battle");
    }
    if (screenName === "shop") {
      el.shopScreen.classList.remove("hidden");
      audioManager.playBgm("shop");
    }
    if (screenName === "gameover") {
      el.gameoverScreen.classList.remove("hidden");
      audioManager.playSfx("gameover");
      audioManager.playBgm("title");
    }
  }

  function renderStartScreen() {
    el.bestRoundText.textContent = `최고 기록: 라운드 ${state.bestRound}`;
    el.starterList.innerHTML = "";

    const starters = getMonstersByPool("starter");
    starters.forEach((starter) => {
      const card = document.createElement("article");
      card.className = "card";

      const stats = calculateStats(starter, 1);

      const title = document.createElement("h3");
      title.textContent = `${starter.name} (${starter.type})`;

      const imageWrap = document.createElement("div");
      imageWrap.className = "monster-image-wrap";
      renderMonsterImage(imageWrap, starter.name, starter.image);

      const desc = document.createElement("p");
      desc.textContent = starter.description;

      const statText = document.createElement("p");
      statText.textContent = `HP ${stats.maxHp} / ATK ${stats.attack} / DEF ${stats.defense} / SPD ${stats.speed}`;

      const pickBtn = document.createElement("button");
      pickBtn.textContent = "이 몬스터로 시작";
      pickBtn.onclick = () => {
        audioManager.unlockByUserAction();
        startNewGame(starter.id);
      };

      card.append(title, imageWrap, desc, statText, pickBtn);
      el.starterList.appendChild(card);
    });

    setScreen("start");
  }

  function startNewGame(starterId) {
    const starterTemplate = monsterMap[starterId];
    state.round = 1;
    state.gold = 0;
    state.isBattleOver = false;
    state.player = createBattleMonster(starterTemplate, 1);
    state.player.exp = 0;

    startRound();
  }

  function chooseBossConfigForRound(round) {
    const candidates = window.BOSSES.filter((b) => b.unlockRound <= round);
    if (!candidates.length) return null;
    return candidates[randomInt(0, candidates.length - 1)];
  }

  function createEnemyForRound(round) {
    const isBossRound = round % 5 === 0;
    const baseLevel = 1 + Math.floor((round - 1) / 2);

    if (isBossRound) {
      const bossConfig = chooseBossConfigForRound(round);
      const bossTemplate = monsterMap[bossConfig.monsterId];
      const boss = createBattleMonster(bossTemplate, baseLevel + 2);
      boss.isBoss = true;
      boss.bossConfig = bossConfig;
      return boss;
    }

    const enemies = getMonstersByPool("enemy");
    const template = enemies[randomInt(0, enemies.length - 1)];
    const enemy = createBattleMonster(template, baseLevel);
    enemy.isBoss = false;
    return enemy;
  }

  function startRound() {
    saveBestRound(state.round);
    state.isBattleOver = false;
    state.enemy = createEnemyForRound(state.round);
    el.battleLog.innerHTML = "";
    appendLog(`라운드 ${state.round} 시작! ${state.enemy.name} 등장!`);

    renderBattleHUD();
    renderSkillButtons();
    setScreen("battle");
  }

  function animateAction(attackerEl, defenderEl) {
    attackerEl.classList.add("attack-anim");
    defenderEl.classList.add("hit-anim");

    setTimeout(() => {
      attackerEl.classList.remove("attack-anim");
      defenderEl.classList.remove("hit-anim");
    }, 260);
  }

  function renderBattleHUD() {
    const playerStats = getTotalPlayerStats();
    const enemyStats = state.enemy.stats;
    const requiredExp = getRequiredExp(state.player.level);

    el.roundText.textContent = String(state.round);
    el.goldText.textContent = String(state.gold);

    renderMonsterImage(el.playerImage, state.player.name, state.player.image);
    renderMonsterImage(el.enemyImage, state.enemy.name, state.enemy.image);

    el.playerName.textContent = `${state.player.name} (${state.player.type})`;
    el.playerLevelExp.textContent = `Lv.${state.player.level} | EXP ${state.player.exp}/${requiredExp}`;
    el.playerHp.textContent = `${state.player.currentHp}/${playerStats.maxHp}`;
    el.playerStats.textContent = `ATK ${playerStats.attack} / DEF ${playerStats.defense} / SPD ${playerStats.speed}`;

    setFillWidth(el.playerHpFill, state.player.currentHp, playerStats.maxHp);
    setFillWidth(el.playerExpFill, state.player.exp, requiredExp);

    el.enemyName.textContent = `${state.enemy.name}${state.enemy.isBoss ? " [보스]" : ""}`;
    el.enemyLevel.textContent = `Lv.${state.enemy.level}`;
    el.enemyHp.textContent = `${state.enemy.currentHp}/${enemyStats.maxHp}`;
    el.enemyStats.textContent = `ATK ${enemyStats.attack} / DEF ${enemyStats.defense} / SPD ${enemyStats.speed}`;

    setFillWidth(el.enemyHpFill, state.enemy.currentHp, enemyStats.maxHp);
  }

  function renderSkillButtons() {
    el.skillButtons.innerHTML = "";

    state.player.skills.forEach((skillId) => {
      const skill = skillMap[skillId];
      const btn = document.createElement("button");
      btn.textContent = `${skill.name} (위력 ${skill.power}, 명중 ${skill.accuracy}%)`;
      btn.onclick = () => onPlayerUseSkill(skill.id);
      btn.disabled = state.isBattleOver;
      el.skillButtons.appendChild(btn);
    });
  }

  function setSkillButtonsDisabled(disabled) {
    [...el.skillButtons.querySelectorAll("button")].forEach((btn) => {
      btn.disabled = disabled;
    });
  }

  function onPlayerUseSkill(skillId) {
    if (state.isBattleOver) return;
    audioManager.unlockByUserAction();
    setSkillButtonsDisabled(true);

    const playerStats = getTotalPlayerStats();
    const enemyStats = state.enemy.stats;

    const playerAction = {
      actor: "player",
      actorName: state.player.name,
      attackerStats: playerStats,
      defenderStats: enemyStats,
      defender: state.enemy,
      skill: skillMap[skillId],
    };

    const enemySkillId = state.enemy.skills[randomInt(0, state.enemy.skills.length - 1)];
    const enemyAction = {
      actor: "enemy",
      actorName: state.enemy.name,
      attackerStats: enemyStats,
      defenderStats: playerStats,
      defender: state.player,
      skill: skillMap[enemySkillId],
    };

    const turnOrder = [];
    if (playerStats.speed > enemyStats.speed) {
      turnOrder.push(playerAction, enemyAction);
    } else if (playerStats.speed < enemyStats.speed) {
      turnOrder.push(enemyAction, playerAction);
    } else {
      if (Math.random() < 0.5) turnOrder.push(playerAction, enemyAction);
      else turnOrder.push(enemyAction, playerAction);
    }

    for (const action of turnOrder) {
      if (state.player.currentHp <= 0 || state.enemy.currentHp <= 0) break;
      performAction(action);
    }

    renderBattleHUD();

    if (state.enemy.currentHp <= 0) {
      handleVictory();
      return;
    }

    if (state.player.currentHp <= 0) {
      handleDefeat();
      return;
    }

    setSkillButtonsDisabled(false);
  }

  function performAction(action) {
    const { actor, actorName, attackerStats, defenderStats, defender, skill } = action;
    const attackerEl = actor === "player" ? el.playerImage : el.enemyImage;
    const defenderEl = actor === "player" ? el.enemyImage : el.playerImage;

    audioManager.playSfx("attack");
    animateAction(attackerEl, defenderEl);

    const hitRoll = randomInt(1, 100);
    if (hitRoll > skill.accuracy) {
      appendLog(`${actorName}의 ${skill.name} 빗나감!`);
      return;
    }

    const rawDamage = attackerStats.attack + skill.power - defenderStats.defense;
    const damage = Math.max(1, rawDamage);
    defender.currentHp = Math.max(0, defender.currentHp - damage);
    audioManager.playSfx("hit");

    appendLog(`${actorName}의 ${skill.name}! ${damage} 피해.`);

    if (defender.currentHp <= 0) {
      appendLog(actor === "player" ? `${state.enemy.name} 쓰러짐!` : `${state.player.name} 쓰러짐!`);
    }
  }

  function handleVictory() {
    state.isBattleOver = true;

    const isBoss = state.enemy.isBoss;
    const goldGain = isBoss ? randomInt(50, 80) : randomInt(10, 25);
    const expGain = isBoss
      ? randomInt(state.enemy.bossConfig.expRewardMin, state.enemy.bossConfig.expRewardMax)
      : randomInt(18, 30);

    state.gold += goldGain;
    appendLog(`승리! 골드 +${goldGain}, EXP +${expGain}`);
    audioManager.playSfx("victory");

    gainExp(expGain);
    renderBattleHUD();

    setTimeout(() => {
      renderShop();
      setScreen("shop");
    }, 500);
  }

  function gainExp(amount) {
    state.player.exp += amount;

    let leveledUp = false;
    while (state.player.exp >= getRequiredExp(state.player.level)) {
      const need = getRequiredExp(state.player.level);
      state.player.exp -= need;
      state.player.level += 1;

      const totalStats = getTotalPlayerStats();
      const healAmount = Math.round(totalStats.maxHp * 0.3);
      state.player.currentHp = Math.min(totalStats.maxHp, state.player.currentHp + healAmount);

      leveledUp = true;
      appendLog(`레벨 업! Lv.${state.player.level} 달성, HP ${healAmount} 회복.`);
      audioManager.playSfx("levelup");
      el.playerImage.classList.add("levelup-flash");
      setTimeout(() => el.playerImage.classList.remove("levelup-flash"), 520);
    }

    if (!leveledUp) {
      appendLog(`다음 레벨까지 EXP ${getRequiredExp(state.player.level) - state.player.exp} 필요.`);
    }
  }

  function handleDefeat() {
    state.isBattleOver = true;
    saveBestRound(state.round);

    el.gameoverText.textContent = `라운드 ${state.round}에서 패배했습니다. 최고 기록: 라운드 ${state.bestRound}`;
    setScreen("gameover");
  }

  function renderShop(options = {}) {
    const stats = getTotalPlayerStats();
    const message = options.message || "아이템을 구매하고 다음 전투를 준비하세요.";
    const isError = Boolean(options.isError);

    el.shopGold.textContent = String(state.gold);
    el.shopHp.textContent = `${state.player.currentHp}/${stats.maxHp}`;
    el.shopMessage.textContent = message;
    el.shopMessage.classList.toggle("error", isError);

    el.shopItemList.innerHTML = "";
    window.ITEMS.forEach((item) => {
      const card = document.createElement("article");
      card.className = "card";

      const canAfford = state.gold >= item.price;
      if (!canAfford) card.classList.add("item-unaffordable");

      const name = document.createElement("h3");
      name.textContent = `${item.name} - ${item.price}G`;

      const desc = document.createElement("p");
      desc.textContent = item.description;

      const effect = document.createElement("p");
      effect.textContent = `효과: ${item.effectType} (${item.effectValue})`;

      const buyBtn = document.createElement("button");
      buyBtn.textContent = canAfford ? "구매" : "골드 부족";
      buyBtn.disabled = !canAfford;
      buyBtn.onclick = () => buyItem(item.id);

      card.append(name, desc, effect, buyBtn);
      el.shopItemList.appendChild(card);
    });
  }

  function buyItem(itemId) {
    const item = window.ITEMS.find((i) => i.id === itemId);
    if (!item) return;

    if (state.gold < item.price) {
      renderShop({ message: "골드가 부족합니다.", isError: true });
      return;
    }

    state.gold -= item.price;
    const itemMessage = applyItemEffect(item);
    audioManager.playSfx("buy");
    appendLog(`상점: ${item.name} 구매.`);

    renderShop({ message: itemMessage, isError: false });
  }

  function applyItemEffect(item) {
    let message = `${item.name} 사용! `;

    if (item.effectType === "heal") {
      const stats = getTotalPlayerStats();
      const beforeHp = state.player.currentHp;
      state.player.currentHp = Math.min(stats.maxHp, state.player.currentHp + item.effectValue);
      const healed = state.player.currentHp - beforeHp;
      message += `HP ${healed} 회복.`;
      appendLog(`${state.player.name}이(가) HP ${healed} 회복.`);
      audioManager.playSfx("heal");
    } else if (item.effectType === "attackBoost") {
      state.player.bonusStats.attack += item.effectValue;
      message += `공격력 +${item.effectValue}.`;
    } else if (item.effectType === "defenseBoost") {
      state.player.bonusStats.defense += item.effectValue;
      message += `방어력 +${item.effectValue}.`;
    } else if (item.effectType === "speedBoost") {
      state.player.bonusStats.speed += item.effectValue;
      message += `속도 +${item.effectValue}.`;
    }

    return message;
  }

  function updateAudioToggleText() {
    const text = audioManager.muted ? "🔇 음소거 해제" : "🔊 음소거";
    if (el.globalAudioToggle) el.globalAudioToggle.textContent = text;
    if (el.startAudioToggle) el.startAudioToggle.textContent = audioManager.muted ? "🎵 음악 켜기" : "🎵 음악 끄기";
  }

  el.nextBattleBtn.addEventListener("click", () => {
    audioManager.unlockByUserAction();
    state.round += 1;
    startRound();
  });

  el.restartBtn.addEventListener("click", () => {
    audioManager.unlockByUserAction();
    renderStartScreen();
  });

  el.globalAudioToggle.addEventListener("click", () => {
    audioManager.toggleMuted();
    if (!audioManager.muted && el.startScreen && !el.startScreen.classList.contains("hidden")) {
      audioManager.playBgm("title");
    }
  });

  el.startAudioToggle.addEventListener("click", () => {
    audioManager.toggleMuted();
    if (!audioManager.muted) audioManager.playBgm("title");
  });

  audioManager.init();
  renderStartScreen();
})();
