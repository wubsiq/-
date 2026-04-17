// Boss关专用组件
import { getGameState, saveGameState } from '../utils/stateManager.js';
import { showToast } from './playerHand.js';
import { progressLogger } from './levelProgress.js';

// Boss关配置 - 8个Boss难度配置
export const BOSS_DIFFICULTY_CONFIG = {
  boss1: { name: '新手Boss', initialHealth: 3, initialScore: 500, difficulty: 1, bossBet: 50, raiseMultiplier: 1.5, callProbability: 0.8 },
  boss2: { name: '入门Boss', initialHealth: 3, initialScore: 600, difficulty: 2, bossBet: 60, raiseMultiplier: 1.6, callProbability: 0.75 },
  boss3: { name: '进阶Boss', initialHealth: 3, initialScore: 700, difficulty: 3, bossBet: 70, raiseMultiplier: 1.7, callProbability: 0.7 },
  boss4: { name: '熟练Boss', initialHealth: 3, initialScore: 800, difficulty: 4, bossBet: 80, raiseMultiplier: 1.8, callProbability: 0.65 },
  boss5: { name: '高手Boss', initialHealth: 3, initialScore: 900, difficulty: 5, bossBet: 90, raiseMultiplier: 1.9, callProbability: 0.6 },
  boss6: { name: '大师Boss', initialHealth: 3, initialScore: 1000, difficulty: 6, bossBet: 100, raiseMultiplier: 2.0, callProbability: 0.55 },
  boss7: { name: '宗师Boss', initialHealth: 3, initialScore: 1200, difficulty: 7, bossBet: 120, raiseMultiplier: 2.2, callProbability: 0.5 },
  boss8: { name: '终极Boss', initialHealth: 3, initialScore: 1500, difficulty: 8, bossBet: 150, raiseMultiplier: 2.5, callProbability: 0.45 }
};

// 获取当前Boss配置
function getCurrentBossConfig() {
  const gameState = getGameState();
  const currentRound = gameState.currentRound || 1;
  const bossKey = `boss${currentRound}`;
  return BOSS_DIFFICULTY_CONFIG[bossKey] || BOSS_DIFFICULTY_CONFIG.boss1;
}

// 事件记录系统
class BossBattleLogger {
  constructor() {
    this.currentMessage = '';
    this.currentType = 'info';
  }

  addEvent(message, type = 'info') {
    this.currentMessage = message;
    this.currentType = type;
    progressLogger.addLog(`[Boss战] ${message}`, type);
    this.updateEventLogUI();
  }

  updateEventLogUI() {
    const eventLog = document.getElementById('boss-event-log');
    if (!eventLog) return;

    const colorClass = this.currentType === 'danger' ? 'text-red-400' :
      this.currentType === 'success' ? 'text-green-400' :
        this.currentType === 'warning' ? 'text-yellow-400' :
          'text-blue-400';

    eventLog.innerHTML = `
      <div class="text-lg font-bold ${colorClass}">
        ${this.currentMessage}
      </div>
    `;
  }

  clearEvents() {
    this.currentMessage = '';
    this.currentType = 'info';
    this.updateEventLogUI();
  }
}

export const bossBattleLogger = new BossBattleLogger();

// 初始化Boss关
export function startBossBattle() {
  try {
    const gameState = getGameState();
    const bossConfig = getCurrentBossConfig();

    gameState.savedState = {
      currentRound: gameState.currentRound,
      totalScore: gameState.totalScore,
      ownedItems: [...gameState.ownedItems]
    };

    gameState.bossBattle = {
      isActive: true,
      bossHealth: bossConfig.initialHealth,
      bossScore: bossConfig.initialScore,
      playerHealth: 3,
      currentBet: 0,
      pot: 0,
      gameStage: 'preflop',
      bossBet: 0,
      playerBet: 0,
      isPlayerTurn: false,
      communityCardsDealt: 0,
      roundNumber: 1,
      phase: 'waiting'
    };

    saveGameState(gameState);

    bossBattleLogger.clearEvents();
    bossBattleLogger.addEvent(`第${gameState.currentRound}大局 Boss战开始！`, 'info');

    switchToBossUI();
  } catch (error) {
    console.error('启动Boss关失败:', error);
    showToast('启动Boss关失败，请重试', 'error');
  }
}

// 结束Boss关
export function endBossBattle(isVictory) {
  const gameState = getGameState();
  const bossConfig = getCurrentBossConfig();

  if (isVictory) {
    const reward = bossConfig.initialScore * 2;
    gameState.totalScore += reward;
    bossBattleLogger.addEvent(`恭喜！你击败了${bossConfig.name}！获得${reward}积分`, 'success');
    showToast(`Boss关胜利！获得奖励：${reward}积分`, 'success');
  } else {
    const penalty = Math.min(gameState.totalScore, bossConfig.initialScore);
    gameState.totalScore = Math.max(0, gameState.totalScore - penalty);
    bossBattleLogger.addEvent(`你被${bossConfig.name}击败了！损失${penalty}积分`, 'danger');
    showToast(`Boss关失败！损失${penalty}积分`, 'danger');
  }

  delete gameState.bossBattle;
  delete gameState.savedState;

  saveGameState(gameState);

  setTimeout(() => {
    switchToNormalUI();
  }, 3000);
}

// 切换到Boss关UI
function switchToBossUI() {
  try {
    const gamePage = document.getElementById('game-page');
    const bossPage = document.getElementById('boss-page');
    const navLinks = document.querySelectorAll('nav a');

    if (gamePage) gamePage.classList.add('hidden');
    if (bossPage) bossPage.classList.remove('hidden');

    navLinks.forEach(link => {
      link.classList.add('pointer-events-none', 'opacity-50');
    });

    const startBossBtn = document.createElement('button');
    startBossBtn.id = 'start-boss-battle';
    startBossBtn.className = 'bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary text-white px-10 py-4 rounded-xl flex items-center gap-3 transition-all shadow-lg hover:shadow-xl text-lg font-bold mx-auto';
    startBossBtn.innerHTML = '<i class="fa fa-play"></i> 开始Boss战';
    startBossBtn.onclick = startBossGame;

    const actionArea = document.getElementById('boss-action-area');
    if (actionArea) {
      actionArea.parentNode.insertBefore(startBossBtn, actionArea);
    }
  } catch (error) {
    console.error('切换Boss关UI失败:', error);
    showToast('切换Boss关UI失败，请重试', 'error');
  }
}

// 创建牌组
function createDeck() {
  const suits = ['spade', 'heart', 'diamond', 'club'];
  const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  const deck = [];

  for (const suit of suits) {
    for (const rank of ranks) {
      deck.push({ suit, rank });
    }
  }

  return deck;
}

// 洗牌
function shuffleDeck(deck) {
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
}

// 发牌
function dealCards() {
  const deck = createDeck();
  shuffleDeck(deck);

  const playerHand = [deck.pop(), deck.pop()];
  const bossHand = [deck.pop(), deck.pop()];
  const communityCards = deck.splice(0, 5);

  return { playerHand, bossHand, communityCards };
}

// 开始Boss关游戏
function startBossGame() {
  const gameState = getGameState();
  const bossConfig = getCurrentBossConfig();

  const { playerHand, bossHand, communityCards } = dealCards();

  gameState.bossBattle = {
    ...gameState.bossBattle,
    playerHand: playerHand,
    bossHand: bossHand,
    communityCards: communityCards,
    currentBet: 0,
    pot: 0,
    gameStage: 'preflop',
    bossBet: 0,
    playerBet: 0,
    isPlayerTurn: false,
    communityCardsDealt: 0,
    roundNumber: 1,
    phase: 'preflop'
  };

  gameState.bossBattle.bossBet = bossConfig.bossBet;
  gameState.bossBattle.pot = gameState.bossBattle.bossBet;
  gameState.bossBattle.currentBet = gameState.bossBattle.bossBet;
  gameState.bossBattle.isPlayerTurn = true;
  gameState.bossBattle.phase = 'player_action';

  saveGameState(gameState);

  const startBossBtn = document.getElementById('start-boss-battle');
  if (startBossBtn) startBossBtn.remove();

  initBossUI();
  bindBossButtons();
  updateActionButtons();

  bossBattleLogger.addEvent(`${bossConfig.name}下注${bossConfig.bossBet}积分，请选择操作`, 'warning');
}

// 绑定Boss关按钮事件
function bindBossButtons() {
  const foldBtn = document.getElementById('fold-btn');
  const checkBtn = document.getElementById('check-btn');
  const callBtn = document.getElementById('call-btn');
  const raiseBtn = document.getElementById('raise-btn');
  const allinBtn = document.getElementById('allin-btn');
  const continueBtn = document.getElementById('continue-btn');

  if (foldBtn) foldBtn.onclick = () => fold();
  if (checkBtn) checkBtn.onclick = () => check();
  if (callBtn) callBtn.onclick = () => call();
  if (raiseBtn) raiseBtn.onclick = () => raise();
  if (allinBtn) allinBtn.onclick = () => allin();
  if (continueBtn) continueBtn.onclick = () => continueToNext();
}

// 更新操作按钮状态
function updateActionButtons() {
  const gameState = getGameState();
  const bossConfig = getCurrentBossConfig();

  const foldBtn = document.getElementById('fold-btn');
  const checkBtn = document.getElementById('check-btn');
  const callBtn = document.getElementById('call-btn');
  const raiseBtn = document.getElementById('raise-btn');
  const allinBtn = document.getElementById('allin-btn');

  // 显示当前下注信息
  const currentBetInfo = document.getElementById('current-bet-info');
  if (currentBetInfo) {
    currentBetInfo.textContent = `当前下注：${gameState.bossBattle.currentBet} | 底池：${gameState.bossBattle.pot}`;
  }

  // 显示游戏阶段
  const gameStageEl = document.getElementById('game-stage');
  if (gameStageEl) {
    const dealt = gameState.bossBattle.communityCardsDealt;
    if (dealt === 0) gameStageEl.textContent = '翻牌前';
    else if (dealt <= 3) gameStageEl.textContent = '翻牌';
    else if (dealt === 4) gameStageEl.textContent = '转牌';
    else if (dealt === 5) gameStageEl.textContent = '河牌';
    else gameStageEl.textContent = '摊牌';
  }

  // 跟注按钮
  if (callBtn) {
    const callAmount = Math.max(0, gameState.bossBattle.currentBet - gameState.bossBattle.playerBet);
    callBtn.innerHTML = `<i class="fa fa-plus"></i> 跟注 (${callAmount})`;
  }

  // 加注按钮
  if (raiseBtn) {
    const raiseAmount = Math.floor(gameState.bossBattle.currentBet * bossConfig.raiseMultiplier);
    raiseBtn.innerHTML = `<i class="fa fa-arrow-up"></i> 加注 (${Math.floor(raiseAmount)})`;
  }

  // Allin按钮
  if (allinBtn) {
    allinBtn.innerHTML = `<i class="fa fa-star"></i> All in (${gameState.totalScore})`;
  }

  // 根据游戏阶段禁用/启用按钮
  if (!gameState.bossBattle.isPlayerTurn || gameState.bossBattle.phase !== 'player_action') {
    [foldBtn, checkBtn, callBtn, raiseBtn, allinBtn].forEach(btn => {
      if (btn) btn.disabled = true;
    });
  } else {
    [foldBtn, callBtn, raiseBtn, allinBtn].forEach(btn => {
      if (btn) btn.disabled = false;
    });

    // 检查是否可以过牌
    if (checkBtn) {
      const canCheck = gameState.bossBattle.currentBet <= gameState.bossBattle.playerBet;
      checkBtn.disabled = !canCheck;
      if (!canCheck) {
        checkBtn.classList.add('opacity-50');
      } else {
        checkBtn.classList.remove('opacity-50');
      }
    }
  }
}

// 弃牌
function fold() {
  const gameState = getGameState();

  bossBattleLogger.addEvent(`你弃牌了！`, 'danger');

  gameState.bossBattle.playerHealth--;
  const lostScore = Math.min(gameState.totalScore, gameState.bossBattle.pot);
  gameState.totalScore -= lostScore;

  saveGameState(gameState);

  renderBossHand(gameState, true);

  document.getElementById('player-health').textContent = gameState.bossBattle.playerHealth;
  document.getElementById('current-chips').textContent = gameState.totalScore;

  bossBattleLogger.addEvent(`${getCurrentBossConfig().name}获胜！你损失${lostScore}积分`, 'warning');

  if (gameState.bossBattle.playerHealth <= 0) {
    bossBattleLogger.addEvent(`你输了！`, 'danger');
    showContinueButton();
  } else {
    setTimeout(() => continueNextRound(), 2000);
  }
}

// 过牌
function check() {
  const gameState = getGameState();

  bossBattleLogger.addEvent(`你过牌`, 'info');

  gameState.bossBattle.isPlayerTurn = false;
  gameState.bossBattle.phase = 'boss_action';

  saveGameState(gameState);
  updateActionButtons();

  setTimeout(() => bossAction(), 1000);
}

// 跟注
function call() {
  const gameState = getGameState();

  const callAmount = Math.max(0, gameState.bossBattle.currentBet - gameState.bossBattle.playerBet);

  bossBattleLogger.addEvent(`你跟注：${callAmount}积分`, 'success');

  gameState.bossBattle.playerBet = gameState.bossBattle.currentBet;
  gameState.bossBattle.pot += callAmount;
  gameState.totalScore -= callAmount;

  saveGameState(gameState);

  document.getElementById('current-chips').textContent = gameState.totalScore;

  // 开公共牌
  gameState.bossBattle.isPlayerTurn = false;
  gameState.bossBattle.phase = 'dealing';

  saveGameState(gameState);
  updateActionButtons();

  setTimeout(() => dealCommunityCards(), 1000);
}

// 加注
function raise() {
  const gameState = getGameState();
  const bossConfig = getCurrentBossConfig();

  const raiseAmount = Math.floor(gameState.bossBattle.currentBet * bossConfig.raiseMultiplier);

  bossBattleLogger.addEvent(`你加注：${raiseAmount}积分`, 'success');

  gameState.bossBattle.playerBet = raiseAmount;
  gameState.bossBattle.pot += raiseAmount;
  gameState.totalScore -= raiseAmount;
  gameState.bossBattle.currentBet = raiseAmount;

  saveGameState(gameState);

  document.getElementById('current-chips').textContent = gameState.totalScore;
  updateActionButtons();

  gameState.bossBattle.isPlayerTurn = false;
  gameState.bossBattle.phase = 'boss_decision';
  saveGameState(gameState);

  setTimeout(() => bossDecide(), 1000);
}

// Allin
function allin() {
  const gameState = getGameState();

  const allinAmount = gameState.totalScore;

  bossBattleLogger.addEvent(`你All in：${allinAmount}积分！`, 'warning');

  gameState.bossBattle.playerBet += allinAmount;
  gameState.bossBattle.pot += allinAmount;
  gameState.bossBattle.currentBet = gameState.bossBattle.playerBet;
  gameState.totalScore = 0;

  saveGameState(gameState);

  document.getElementById('current-chips').textContent = gameState.totalScore;
  updateActionButtons();

  gameState.bossBattle.isPlayerTurn = false;
  gameState.bossBattle.phase = 'boss_decision';
  saveGameState(gameState);

  setTimeout(() => bossDecide(), 1000);
}

// Boss决策（面对加注/Allin）
function bossDecide() {
  const gameState = getGameState();
  const bossConfig = getCurrentBossConfig();

  const callProb = bossConfig.callProbability;

  if (gameState.bossBattle.bossScore < gameState.bossBattle.currentBet) {
    bossBattleLogger.addEvent(`${bossConfig.name}积分不足，弃牌！你获胜！赢得底池：${gameState.bossBattle.pot}积分`, 'success');
    gameState.bossBattle.bossHealth--;
    gameState.totalScore += gameState.bossBattle.pot;

    saveGameState(gameState);

    renderBossHand(gameState, true);

    document.getElementById('boss-health').textContent = gameState.bossBattle.bossHealth;
    document.getElementById('current-chips').textContent = gameState.totalScore;

    if (gameState.bossBattle.bossHealth <= 0) {
      bossBattleLogger.addEvent(`你击败了${bossConfig.name}！`, 'success');
      showContinueButton();
    } else {
      setTimeout(() => continueNextRound(), 2000);
    }
    return;
  }

  const random = Math.random();

  if (random < callProb) {
    const callAmount = gameState.bossBattle.currentBet - gameState.bossBattle.bossBet;
    gameState.bossBattle.bossBet = gameState.bossBattle.currentBet;
    gameState.bossBattle.pot += callAmount;

    bossBattleLogger.addEvent(`${bossConfig.name}跟注：${callAmount}积分`, 'warning');

    saveGameState(gameState);

    gameState.bossBattle.phase = 'dealing';
    saveGameState(gameState);
    updateActionButtons();

    setTimeout(() => dealCommunityCards(), 1000);
  } else {
    bossBattleLogger.addEvent(`${bossConfig.name}弃牌！你获胜！赢得底池：${gameState.bossBattle.pot}积分`, 'success');
    gameState.bossBattle.bossHealth--;
    gameState.totalScore += gameState.bossBattle.pot;

    saveGameState(gameState);

    renderBossHand(gameState, true);

    document.getElementById('boss-health').textContent = gameState.bossBattle.bossHealth;
    document.getElementById('current-chips').textContent = gameState.totalScore;

    if (gameState.bossBattle.bossHealth <= 0) {
      bossBattleLogger.addEvent(`你击败了${bossConfig.name}！`, 'success');
      showContinueButton();
    } else {
      setTimeout(() => continueNextRound(), 2000);
    }
  }
}

// 开公共牌 - 德州扑克正确流程
function dealCommunityCards() {
  const gameState = getGameState();

  // communityCardsDealt: 0=翻牌前, 1-3=翻牌(3张), 4=转牌, 5=河牌, 6+=摊牌

  if (gameState.bossBattle.communityCardsDealt === 0) {
    // 第一次开牌：翻牌，开3张
    gameState.bossBattle.communityCardsDealt = 3;
    bossBattleLogger.addEvent(`翻牌：开3张公共牌`, 'info');
    saveGameState(gameState);
    renderCommunityCards(gameState);
    updateActionButtons();

    // 进入玩家行动
    gameState.bossBattle.isPlayerTurn = true;
    gameState.bossBattle.phase = 'player_action';
    saveGameState(gameState);
    updateActionButtons();
    bossBattleLogger.addEvent(`你的回合`, 'info');

  } else if (gameState.bossBattle.communityCardsDealt < 5) {
    // 转牌和河牌阶段，每次开1张
    gameState.bossBattle.communityCardsDealt++;

    if (gameState.bossBattle.communityCardsDealt === 4) {
      bossBattleLogger.addEvent(`转牌：开第4张牌`, 'info');
    } else if (gameState.bossBattle.communityCardsDealt === 5) {
      bossBattleLogger.addEvent(`河牌：开第5张牌`, 'info');
    }

    saveGameState(gameState);
    renderCommunityCards(gameState);
    updateActionButtons();

    // 进入摊牌
    setTimeout(() => showdown(), 1000);

  } else {
    // 已经开了5张，进入摊牌
    setTimeout(() => showdown(), 500);
  }
}

// Boss行动（翻牌后的回合）
function bossAction() {
  const gameState = getGameState();
  const bossConfig = getCurrentBossConfig();

  // 如果已经开了5张牌，直接进入摊牌
  if (gameState.bossBattle.communityCardsDealt >= 5) {
    setTimeout(() => showdown(), 500);
    return;
  }

  const actions = ['check', 'call', 'raise'];
  const probabilities = [0.4, 0.4, 0.2];

  const random = Math.random();
  let actionIndex = 0;
  let cumulative = 0;

  for (let i = 0; i < probabilities.length; i++) {
    cumulative += probabilities[i];
    if (random < cumulative) {
      actionIndex = i;
      break;
    }
  }

  const action = actions[actionIndex];

  if (action === 'check') {
    bossBattleLogger.addEvent(`${bossConfig.name}过牌`, 'warning');
    gameState.bossBattle.isPlayerTurn = true;
    gameState.bossBattle.phase = 'player_action';
    saveGameState(gameState);
    updateActionButtons();
    bossBattleLogger.addEvent(`你的回合`, 'info');

  } else if (action === 'call') {
    const callAmount = Math.max(0, gameState.bossBattle.currentBet - gameState.bossBattle.bossBet);
    gameState.bossBattle.bossBet = gameState.bossBattle.currentBet;
    gameState.bossBattle.pot += callAmount;
    bossBattleLogger.addEvent(`${bossConfig.name}跟注：${callAmount}积分`, 'warning');
    saveGameState(gameState);
    updateActionButtons();

    // 开下一张公共牌
    setTimeout(() => dealCommunityCards(), 1000);

  } else if (action === 'raise') {
    const raiseAmount = Math.floor(gameState.bossBattle.currentBet * bossConfig.raiseMultiplier);
    gameState.bossBattle.bossBet = raiseAmount;
    gameState.bossBattle.pot += raiseAmount + (raiseAmount - gameState.bossBattle.currentBet);
    gameState.bossBattle.currentBet = raiseAmount;
    bossBattleLogger.addEvent(`${bossConfig.name}加注：${raiseAmount}积分`, 'warning');
    saveGameState(gameState);
    updateActionButtons();

    gameState.bossBattle.isPlayerTurn = true;
    gameState.bossBattle.phase = 'player_action';
    saveGameState(gameState);
    updateActionButtons();
    bossBattleLogger.addEvent(`你的回合 - 决定是否跟注`, 'info');
  }
}

// 摊牌
function showdown() {
  const gameState = getGameState();

  bossBattleLogger.addEvent(`========== 摊牌 ==========`, 'info');

  renderBossHand(gameState, true);

  const playerRank = evaluateHand(gameState.bossBattle.playerHand, gameState.bossBattle.communityCards);
  const bossRank = evaluateHand(gameState.bossBattle.bossHand, gameState.bossBattle.communityCards);

  bossBattleLogger.addEvent(`你的牌型：${getHandName(playerRank)}`, 'info');
  bossBattleLogger.addEvent(`${getCurrentBossConfig().name}牌型：${getHandName(bossRank)}`, 'info');

  if (playerRank > bossRank) {
    bossBattleLogger.addEvent(`你获胜！赢得底池：${gameState.bossBattle.pot}积分`, 'success');
    gameState.bossBattle.bossHealth--;
    gameState.totalScore += gameState.bossBattle.pot;
    saveGameState(gameState);

    document.getElementById('boss-health').textContent = gameState.bossBattle.bossHealth;
    document.getElementById('current-chips').textContent = gameState.totalScore;

    if (gameState.bossBattle.bossHealth <= 0) {
      bossBattleLogger.addEvent(`你击败了${getCurrentBossConfig().name}！`, 'success');
      showContinueButton();
    } else {
      showContinueButton();
    }
  } else if (playerRank < bossRank) {
    bossBattleLogger.addEvent(`你输了！损失底池：${gameState.bossBattle.pot}积分`, 'danger');
    gameState.bossBattle.playerHealth--;
    gameState.totalScore = Math.max(0, gameState.totalScore - gameState.bossBattle.pot);
    saveGameState(gameState);

    document.getElementById('player-health').textContent = gameState.bossBattle.playerHealth;
    document.getElementById('current-chips').textContent = gameState.totalScore;

    if (gameState.bossBattle.playerHealth <= 0) {
      bossBattleLogger.addEvent(`你输了！`, 'danger');
      showContinueButton();
    } else {
      showContinueButton();
    }
  } else {
    bossBattleLogger.addEvent(`平局！各拿回底池：${Math.floor(gameState.bossBattle.pot / 2)}积分`, 'warning');
    gameState.totalScore += Math.floor(gameState.bossBattle.pot / 2);
    saveGameState(gameState);

    document.getElementById('current-chips').textContent = gameState.totalScore;
    showContinueButton();
  }
}

// 显示继续按钮
function showContinueButton() {
  const continueBtnArea = document.getElementById('continue-btn-area');
  if (continueBtnArea) {
    continueBtnArea.classList.remove('hidden');
  }

  const foldBtn = document.getElementById('fold-btn');
  const checkBtn = document.getElementById('check-btn');
  const callBtn = document.getElementById('call-btn');
  const raiseBtn = document.getElementById('raise-btn');
  const allinBtn = document.getElementById('allin-btn');

  [foldBtn, checkBtn, callBtn, raiseBtn, allinBtn].forEach(btn => {
    if (btn) btn.disabled = true;
  });
}

// 继续到下一回合
function continueToNext() {
  const gameState = getGameState();
  const bossConfig = getCurrentBossConfig();

  if (gameState.bossBattle.bossHealth <= 0) {
    endBossBattle(true);
    return;
  }

  if (gameState.bossBattle.playerHealth <= 0) {
    endBossBattle(false);
    return;
  }

  const continueBtnArea = document.getElementById('continue-btn-area');
  if (continueBtnArea) {
    continueBtnArea.classList.add('hidden');
  }

  gameState.bossBattle.currentBet = 0;
  gameState.bossBattle.pot = 0;
  gameState.bossBattle.bossBet = 0;
  gameState.bossBattle.playerBet = 0;
  gameState.bossBattle.communityCardsDealt = 0;
  gameState.bossBattle.isPlayerTurn = false;
  gameState.bossBattle.roundNumber++;
  gameState.bossBattle.phase = 'preflop';

  const { playerHand, bossHand, communityCards } = dealCards();
  gameState.bossBattle.playerHand = playerHand;
  gameState.bossBattle.bossHand = bossHand;
  gameState.bossBattle.communityCards = communityCards;

  gameState.bossBattle.bossBet = bossConfig.bossBet;
  gameState.bossBattle.pot = gameState.bossBattle.bossBet;
  gameState.bossBattle.currentBet = gameState.bossBattle.bossBet;
  gameState.bossBattle.isPlayerTurn = true;
  gameState.bossBattle.phase = 'player_action';

  saveGameState(gameState);

  bossBattleLogger.addEvent(`========== 第${gameState.bossBattle.roundNumber}回合 ==========`, 'info');
  bossBattleLogger.addEvent(`${bossConfig.name}下注${bossConfig.bossBet}积分，请选择操作`, 'warning');

  renderBossPlayerHand(gameState);
  renderBossHand(gameState);
  renderCommunityCards(gameState);
  updateActionButtons();
}

// 继续下一轮
function continueNextRound() {
  continueToNext();
}

// 评估牌型
function evaluateHand(hand, communityCards) {
  const allCards = [...hand, ...communityCards];

  const rankValues = { '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10, 'J': 11, 'Q': 12, 'K': 13, 'A': 14 };

  let maxRank = 0;
  for (const card of allCards) {
    const value = rankValues[card.rank] || 0;
    if (value > maxRank) {
      maxRank = value;
    }
  }

  return maxRank;
}

// 获取牌型名称
function getHandName(rank) {
  if (rank >= 14) return '高牌 A';
  if (rank >= 13) return '高牌 K';
  if (rank >= 12) return '高牌 Q';
  if (rank >= 11) return '高牌 J';
  return `高牌 ${rank}`;
}

// 初始化Boss关UI
function initBossUI() {
  const gameState = getGameState();
  const bossConfig = getCurrentBossConfig();

  document.getElementById('boss-health').textContent = gameState.bossBattle.bossHealth;
  document.getElementById('player-health').textContent = gameState.bossBattle.playerHealth;
  document.getElementById('current-chips').textContent = gameState.totalScore;
  document.getElementById('boss-name').textContent = bossConfig.name;

  renderBossPlayerHand(gameState);
  renderBossHand(gameState);
  renderCommunityCards(gameState);

  updateActionButtons();
}

// 渲染玩家手牌
function renderBossPlayerHand(gameState) {
  const handContainer = document.getElementById('boss-player-hand');
  handContainer.innerHTML = '';

  gameState.bossBattle.playerHand.forEach((card, index) => {
    const cardElement = document.createElement('div');
    cardElement.className = 'bg-white rounded-lg w-14 h-20 flex flex-col items-center justify-center shadow-md';
    cardElement.innerHTML = `
      <div class="text-center">
        <span class="text-lg font-bold" style="color: ${getSuitColor(card.suit)}">${card.rank}</span>
        <i class="fa fa-${getSuitIcon(card.suit)} text-xl mt-1" style="color: ${getSuitColor(card.suit)}"></i>
      </div>
    `;
    handContainer.appendChild(cardElement);
  });
}

// 渲染Boss手牌
function renderBossHand(gameState, show = false) {
  const handContainer = document.getElementById('boss-hand');
  handContainer.innerHTML = '';

  const bossCards = show ? gameState.bossBattle.bossHand : [
    { rank: '?', suit: 'spade' },
    { rank: '?', suit: 'spade' }
  ];

  bossCards.forEach((card, index) => {
    const cardElement = document.createElement('div');
    cardElement.className = 'bg-white rounded-lg w-14 h-20 flex flex-col items-center justify-center shadow-md';

    if (show) {
      cardElement.innerHTML = `
        <div class="text-center">
          <span class="text-lg font-bold" style="color: ${getSuitColor(card.suit)}">${card.rank}</span>
          <i class="fa fa-${getSuitIcon(card.suit)} text-xl mt-1" style="color: ${getSuitColor(card.suit)}"></i>
        </div>
      `;
    } else {
      cardElement.innerHTML = `
        <div class="text-center">
          <i class="fa fa-question-circle text-2xl text-gray-400"></i>
        </div>
      `;
    }

    handContainer.appendChild(cardElement);
  });
}

// 渲染公共牌
function renderCommunityCards(gameState) {
  const container = document.getElementById('community-cards');
  container.innerHTML = '';

  const dealt = gameState.bossBattle.communityCardsDealt;
  const communityCards = gameState.bossBattle.communityCards;

  for (let i = 0; i < 5; i++) {
    const cardElement = document.createElement('div');

    if (i < dealt) {
      const card = communityCards[i];
      cardElement.className = 'bg-white rounded-lg w-14 h-20 flex flex-col items-center justify-center shadow-md';
      cardElement.innerHTML = `
        <div class="text-center">
          <span class="text-lg font-bold" style="color: ${getSuitColor(card.suit)}">${card.rank}</span>
          <i class="fa fa-${getSuitIcon(card.suit)} text-xl mt-1" style="color: ${getSuitColor(card.suit)}"></i>
        </div>
      `;
    } else {
      cardElement.className = 'bg-gray-300 rounded-lg w-14 h-20 flex flex-col items-center justify-center shadow-md';
      cardElement.innerHTML = `
        <div class="text-center">
          <i class="fa fa-question-circle text-xl text-gray-500"></i>
        </div>
      `;
    }

    container.appendChild(cardElement);
  }
}

// 获取花色颜色
function getSuitColor(suit) {
  const colors = {
    'spade': '#000',
    'heart': '#e74c3c',
    'diamond': '#e74c3c',
    'club': '#000'
  };
  return colors[suit] || '#000';
}

// 获取花色图标
function getSuitIcon(suit) {
  const icons = {
    'spade': 'spade',
    'heart': 'heart',
    'diamond': 'diamond',
    'club': 'club'
  };
  return icons[suit] || 'question';
}

// 切换回普通关卡UI
function switchToNormalUI() {
  const gamePage = document.getElementById('game-page');
  const bossPage = document.getElementById('boss-page');
  const navLinks = document.querySelectorAll('nav a');

  if (bossPage) bossPage.classList.add('hidden');
  if (gamePage) gamePage.classList.remove('hidden');

  navLinks.forEach(link => {
    link.classList.remove('pointer-events-none', 'opacity-50');
  });

  const gameState = getGameState();
  if (gameState.savedState) {
    gameState.currentRound = gameState.savedState.currentRound;
    delete gameState.savedState;
    saveGameState(gameState);
  }

  if (typeof initGamePage === 'function') {
    initGamePage();
  }
}

// 返回普通游戏
function returnToNormalGame() {
  const gameState = getGameState();

  if (gameState.savedState) {
    gameState.currentRound = gameState.savedState.currentRound;
    gameState.totalScore = gameState.savedState.totalScore;
    delete gameState.savedState;
    saveGameState(gameState);
  }

  if (gameState.bossBattle) {
    delete gameState.bossBattle;
    saveGameState(gameState);
  }

  switchToNormalUI();
  showToast('已返回普通关卡', 'info');
}