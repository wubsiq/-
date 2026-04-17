// 关卡进度控制系统
import { getGameState, saveGameState } from '../utils/stateManager.js';
import { startBossBattle } from './bossBattle.js';

// 关卡进度日志系统
class ProgressLogger {
  constructor() {
    this.logs = [];
  }
  
  // 添加日志
  addLog(message, type = 'info') {
    const log = {
      timestamp: new Date().toISOString(),
      message: message,
      type: type
    };
    this.logs.push(log);
    
    // 显示日志
    console.log(`[${type.toUpperCase()}] ${message}`);
    
    // 最多保存100条日志
    if (this.logs.length > 100) {
      this.logs.shift();
    }
  }
  
  // 获取所有日志
  getLogs() {
    return this.logs;
  }
  
  // 清空日志
  clearLogs() {
    this.logs = [];
  }
}

export const progressLogger = new ProgressLogger();

// 关卡进度系统类
export class LevelProgressSystem {
  constructor() {
    this.loadProgress();
  }
  
  // 初始化游戏进度
  initializeProgress() {
    return {
      currentRound: 1,
      currentSubround: 1,
      totalRounds: 8,
      subroundsPerRound: 3,
      isBossBattle: false,
      bossProgress: 0,
      totalScore: 0,
      ownedItems: []
    };
  }
  
  // 加载游戏进度
  loadProgress() {
    const gameState = getGameState();
    
    // 如果没有进度数据，初始化
    if (!gameState.progress) {
      gameState.progress = this.initializeProgress();
      saveGameState(gameState);
      progressLogger.addLog('游戏进度初始化完成', 'info');
    } else {
      progressLogger.addLog('游戏进度加载完成', 'info');
    }
    
    this.progress = gameState.progress;
  }
  
  // 保存游戏进度
  saveProgress() {
    const gameState = getGameState();
    gameState.progress = this.progress;
    saveGameState(gameState);
  }
  
  // 下一小局
  nextSubround() {
    this.progress.currentSubround++;
    this.saveProgress();
    progressLogger.addLog(`进入第${this.progress.currentRound}大局第${this.progress.currentSubround}小局`, 'info');
  }
  
  // 下一大局
  nextRound() {
    this.progress.currentRound++;
    this.progress.currentSubround = 1;
    this.saveProgress();
    progressLogger.addLog(`进入第${this.progress.currentRound}大局`, 'info');
  }
  
  // 开始Boss关
  startBossBattle() {
    this.progress.isBossBattle = true;
    this.saveProgress();
    
    // 调用Boss关启动函数
    startBossBattle();
    progressLogger.addLog(`进入第${this.progress.currentRound}大局Boss关`, 'info');
  }
  
  // 结束Boss关
  endBossBattle(isVictory) {
    this.progress.isBossBattle = false;
    if (isVictory) {
      this.nextRound();
      progressLogger.addLog(`Boss关胜利，进入第${this.progress.currentRound}大局`, 'success');
    } else {
      progressLogger.addLog(`Boss关失败，重新挑战`, 'error');
    }
    this.saveProgress();
  }
  
  // 检查是否在最后一小局
  isLastSubround() {
    return this.progress.currentSubround >= this.progress.subroundsPerRound;
  }
  
  // 检查积分是否达标
  isScoreRequiredMet() {
    const required = ROUND_REQUIREMENTS[this.progress.currentRound - 1];
    return this.progress.totalScore >= required;
  }
  
  // 控制游戏流程
  controlGameFlow() {
    if (this.isLastSubround()) {
      if (this.isScoreRequiredMet()) {
        // 进入Boss关
        this.startBossBattle();
      } else {
        // 游戏失败
        showGameResult(false);
      }
    } else {
      // 进入下一小局
      this.nextSubround();
    }
  }
  
  // 更新积分
  updateScore(score) {
    this.progress.totalScore += score;
    this.saveProgress();
  }
  
  // 添加道具
  addItem(item) {
    this.progress.ownedItems.push(item);
    this.saveProgress();
  }
  
  // 移除道具
  removeItem(itemId) {
    this.progress.ownedItems = this.progress.ownedItems.filter(item => item.id !== itemId);
    this.saveProgress();
  }
  
  // 获取当前进度
  getProgress() {
    return this.progress;
  }
  
  // 重置游戏进度
  resetProgress() {
    this.progress = this.initializeProgress();
    this.saveProgress();
  }
}

// 全局关卡进度系统实例
export const progressSystem = new LevelProgressSystem();