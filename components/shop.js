// 商城组件
import { getGameState, saveGameState } from '../utils/stateManager.js';
import { ITEM_TEMPLATES } from '../data/gameData.js';
import { createDeck } from '../utils/cardUtils.js';
import { renderPlayerHand } from './playerHand.js';
import { updatePreCalculationUI } from './preCalculation.js';
import { showToast } from './playerHand.js';

// 刷新商城商品
export function refreshShopItems(gameState) {
  // 判断是否是初始化（第一次生成商品）
  const isInitialLoad = !gameState.shopItems || gameState.shopItems.length === 0;
  
  // 计算刷新价格
  const refreshCount = (gameState.shopRefreshCount || 0);
  let refreshCost = 0;
  
  // 第一次刷新免费，之后按5, 10, 20, 40...倍增
  // 初始化时不收费
  if (!isInitialLoad && refreshCount > 0) {
    refreshCost = 5 * Math.pow(2, refreshCount - 1);
  }
  
  // 检查积分是否足够
  if (gameState.totalScore < refreshCost) {
    showToast(`积分不足，无法刷新！需要${refreshCost}积分`, 'error');
    return gameState;
  }
  
  // 扣除积分
  if (refreshCost > 0) {
    gameState.totalScore -= refreshCost;
  }
  
  // 更新刷新次数（初始化时不增加）
  if (!isInitialLoad) {
    gameState.shopRefreshCount = refreshCount + 1;
  }
  
  gameState.shopItems = [];
  
  // 获取已拥有的道具及其数量
  const ownedItemQuantities = {};
  if (gameState.ownedItems) {
    gameState.ownedItems.forEach(item => {
      ownedItemQuantities[item.id] = item.quantity || 1;
    });
  }
  
  // 随机选择6个道具（避免重复）
  const shuffledTemplates = [...ITEM_TEMPLATES].sort(() => 0.5 - Math.random());
  const selectedTemplates = shuffledTemplates.slice(0, 6);
  
  // 生成商品（价格随机浮动±20%，已拥有的道具价格上浮）
  selectedTemplates.forEach(template => {
    const priceVariation = 0.8 + (Math.random() * 0.4); // 0.8-1.2
    let finalPrice = Math.round(template.basePrice * priceVariation);
    
    // 如果已拥有该道具，价格上浮（每个已拥有的上浮50%）
    const ownedQuantity = ownedItemQuantities[template.id] || 0;
    if (ownedQuantity > 0) {
      const priceMultiplier = 1 + (ownedQuantity * 0.5); // 1个+50%，2个+100%，以此类推
      finalPrice = Math.round(finalPrice * priceMultiplier);
    }
    
    gameState.shopItems.push({
      ...template,
      price: finalPrice,
      sellPrice: Math.floor(finalPrice / 2), // 卖出半价
      purchasedInCurrentShop: false // 标记是否在当前商店已购买
    });
  });
  
  // 保存状态
  saveGameState(gameState);
  
  // 渲染商城
  renderShopItems(gameState);
  
  // 更新余额显示
  const shopBalanceEl = document.getElementById('shop-balance');
  if (shopBalanceEl) {
    shopBalanceEl.textContent = gameState.totalScore || 0;
  }
  
  // 显示提示信息
  if (isInitialLoad) {
    // 初始化时不显示提示
  } else if (refreshCost === 0) {
    showToast(`商城商品已免费刷新！（第${gameState.shopRefreshCount}次）`, 'info');
  } else {
    showToast(`商城商品已刷新！消耗${refreshCost}积分（第${gameState.shopRefreshCount}次）`, 'info');
  }
  
  // 更新下一次刷新价格显示
  const refreshCostEl = document.getElementById('refresh-cost');
  if (refreshCostEl) {
    const nextRefreshCount = gameState.shopRefreshCount || 0;
    if (nextRefreshCount === 0) {
      refreshCostEl.textContent = '免费';
    } else {
      const nextCost = 5 * Math.pow(2, nextRefreshCount - 1);
      refreshCostEl.textContent = `${nextCost}积分`;
    }
  }
  
  return gameState;
}

// 渲染商城商品
export function renderShopItems(gameState) {
  const shopItemsEl = document.getElementById('shop-items');
  if (!shopItemsEl) return;

  shopItemsEl.innerHTML = '';

  if (!gameState.shopItems || gameState.shopItems.length === 0) return;

  // 计算下一次刷新价格
  const refreshCount = (gameState.shopRefreshCount || 0);
  let nextRefreshCost = 0;
  if (refreshCount > 0) {
    nextRefreshCost = 5 * Math.pow(2, refreshCount - 1);
  }
  
  // 更新刷新按钮上的价格显示
  const refreshCostEl = document.getElementById('refresh-cost');
  if (refreshCostEl) {
    if (nextRefreshCost === 0) {
      refreshCostEl.textContent = '免费';
    } else {
      refreshCostEl.textContent = `${nextRefreshCost}积分`;
    }
  }

  gameState.shopItems.forEach(item => {
    const itemEl = document.createElement('div');
    
    // 检查是否已拥有该类型道具（用于显示"已拥有"标识）
    const ownedItemsOfType = gameState.ownedItems && gameState.ownedItems.filter(owned => owned.id === item.id);
    const isOwned = ownedItemsOfType && ownedItemsOfType.length > 0;
    const ownedCount = ownedItemsOfType ? ownedItemsOfType.length : 0;
    
    // 检查是否在当前商店已购买（变灰）
    const isPurchasedInCurrentShop = item.purchasedInCurrentShop;
    
    // 设置样式：已购买变灰
    let cardClass = 'bg-gray-50 rounded-lg p-4 border border-gray-200';
    if (isPurchasedInCurrentShop) {
      cardClass = 'bg-gray-200 rounded-lg p-4 border border-gray-300 opacity-60';
    }
    itemEl.className = cardClass;
    
    itemEl.innerHTML = `
      <div class="flex flex-col gap-2">
        <div class="flex-1">
          <h4 class="font-bold text-gray-800 flex items-center gap-2">
            ${item.name}
            ${isOwned ? `<span class="bg-success/10 text-success text-xs px-2 py-0.5 rounded-full">已拥有${ownedCount > 0 ? ' ' + ownedCount + '个' : ''}</span>` : ''}
            ${isPurchasedInCurrentShop ? '<span class="bg-gray-400 text-white text-xs px-2 py-0.5 rounded-full">已购买</span>' : ''}
          </h4>
          <p class="text-xs text-gray-600 mt-1">${item.desc}</p>
        </div>
        <div class="flex justify-between items-center mt-2">
          <div>
            <span class="text-primary font-bold">${item.price}</span>
            <span class="text-xs text-gray-500">积分</span>
          </div>
          <div>
            ${!isPurchasedInCurrentShop ? `
              <button class="buy-item bg-shop text-white text-xs px-3 py-1 rounded-lg hover:bg-shop/90 transition-all" data-id="${item.id}">
                购买
              </button>
            ` : `
              <button class="bg-gray-400 text-white text-xs px-3 py-1 rounded-lg cursor-not-allowed" disabled>
                已购买
              </button>
            `}
          </div>
        </div>
      </div>
    `;
    
    shopItemsEl.appendChild(itemEl);
  });
}

// 渲染已拥有道具
export function renderOwnedItems(gameState) {
  const ownedItemsEl = document.getElementById('owned-items');
  if (!ownedItemsEl) return;
  
  ownedItemsEl.innerHTML = '';
  
  if (!gameState.ownedItems || gameState.ownedItems.length === 0) {
    ownedItemsEl.innerHTML = '<p class="text-gray-500 text-sm text-center py-4">暂无道具</p>';
    return;
  }
  
  gameState.ownedItems.forEach(item => {
    const itemEl = document.createElement('div');
    itemEl.className = 'flex items-center justify-between p-3 bg-gray-50 rounded-lg';
    
    // 确保每个道具都有uniqueId
    if (!item.uniqueId) {
      item.uniqueId = Date.now() + Math.random();
    }
    
    itemEl.innerHTML = `
      <div class="flex flex-col gap-1">
        <div class="flex-1">
          <h4 class="font-bold text-gray-800 text-sm">${item.name}</h4>
          <p class="text-xs text-gray-600 mt-1">${item.desc}</p>
          <div class="flex gap-2 mt-2 text-xs">
            <span class="bg-primary/10 text-primary px-2 py-0.5 rounded">购入：${item.buyPrice}积分</span>
            <span class="bg-danger/10 text-danger px-2 py-0.5 rounded">出售：${item.sellPrice}积分</span>
          </div>
        </div>
        <div class="flex justify-end mt-2">
          <button class="sell-item-sidebar bg-danger text-white text-xs px-3 py-1 rounded-lg hover:bg-danger/90 transition-all" data-unique-id="${item.uniqueId}">
            售出
          </button>
        </div>
      </div>
    `;
    
    ownedItemsEl.appendChild(itemEl);
  });

}

// 购买道具
export function buyItem(itemId) {
  let gameState = getGameState();
  const item = gameState.shopItems.find(i => i.id === itemId);
  
  if (!item) return;
  
  // 检查积分
  if (gameState.totalScore < item.price) {
    showToast('积分不足，无法购买！', 'error');
    return;
  }
  
  // 检查是否是一次性购买的道具（价格为0）
  if (item.basePrice === 0) {
    // 检查是否已经购买过这类一次性道具
    const hasPurchasedWifeFund = gameState.ownedItems.some(i => i.id === 'wife_fund');
    const hasPurchasedCoffinFund = gameState.ownedItems.some(i => i.id === 'coffin_fund');
    
    if ((itemId === 'wife_fund' && hasPurchasedWifeFund) || 
        (itemId === 'coffin_fund' && hasPurchasedCoffinFund)) {
      showToast('该道具只能购买一次！', 'warning');
      return;
    }
  }

  // 确保MAX_OWNED_ITEMS存在
  if (gameState.MAX_OWNED_ITEMS === undefined) {
    gameState.MAX_OWNED_ITEMS = 6;
  }

  // 确保ownedItemsCount存在
  if (gameState.ownedItemsCount === undefined) {
    gameState.ownedItemsCount = gameState.ownedItems ? gameState.ownedItems.length : 0;
  }

  // 检查道具持有数量限制（每个道具都占用格子）
  // 但允许购买一次性道具（价格为0的道具）
  if (item.basePrice > 0 && gameState.ownedItemsCount >= gameState.MAX_OWNED_ITEMS) {
    showToast(`道具栏已满！最多只能持有${gameState.MAX_OWNED_ITEMS}个道具。`, 'error');
    return;
  }

  // 扣除积分
  gameState.totalScore -= item.price;

  // 生成字符串类型的唯一标识，避免类型转换问题
  const newUniqueId = Date.now() + '_' + Math.random().toString(36).substring(2);
  
  // 添加新道具（独立存在，不合并）
  gameState.ownedItems.push({
    id: item.id,
    name: item.name,
    desc: item.desc,
    type: item.type,
    target: item.target,
    value: item.value,
    buyPrice: item.price,
    sellPrice: item.sellPrice,
    icon: item.icon,
    uniqueId: newUniqueId // 使用字符串类型的唯一标识，用于区分相同道具
  });

  // 特殊处理：突破阈值道具增加最大道具持有数量
  if (item.id === 'break_threshold') {
    gameState.MAX_OWNED_ITEMS += item.value || 2;
  }

  // 特殊处理：贪婪的恶魔道具增加总局数
  if (item.id === 'greedy_demon') {
    // 这个效果在游戏逻辑中处理
  }

  // 特殊处理：一次性道具增加积分
  if (item.id === 'wife_fund' || item.id === 'coffin_fund') {
    gameState.totalScore += item.value || 0;
  }

  // 更新道具计数（每个道具都计数）
  if (item.basePrice > 0) {
    gameState.ownedItemsCount = gameState.ownedItems.length;
  }

  // 标记该道具在当前商店中已购买（用于变灰显示）
  const shopItem = gameState.shopItems.find(i => i.id === itemId);
  if (shopItem) {
    shopItem.purchasedInCurrentShop = true;
  }

  // 保存状态
  saveGameState(gameState);

  // 更新UI
  document.getElementById('shop-balance').textContent = gameState.totalScore;
  document.getElementById('item-count').textContent = gameState.ownedItemsCount;
  // 更新最大道具数量信息
  const maxItemsInfoEl = document.getElementById('max-items-info');
  if (maxItemsInfoEl) {
    maxItemsInfoEl.textContent = `/ ${gameState.MAX_OWNED_ITEMS}`;
  }
  renderShopItems(gameState);
  renderOwnedItems(gameState);
  
  // 如果当前在游戏页，更新游戏相关UI
  if (!document.getElementById('game-page').classList.contains('hidden')) {
    // 重新创建牌堆（应用新道具效果）
    gameState.deck = createDeck(gameState);
    if (gameState.playerHand.length > 0) {
      // 根据道具调整手牌数量
      const handSize = gameState.playerHand.length; // 保持当前手牌数量
      gameState.playerHand = gameState.deck.splice(0, handSize);
    }
    saveGameState(gameState);
    renderPlayerHand(gameState);
    updatePreCalculationUI(gameState);
  }
  
  showToast(`成功购买【${item.name}】！当前拥有${gameState.ownedItemsCount}个道具，消耗${item.price}积分`, 'success');
}

// 出售道具
export function sellItem(uniqueId) {
  let gameState = getGameState();
  
  // 转换为字符串，避免类型不匹配问题
  const uniqueIdStr = String(uniqueId);
  
  // 使用uniqueId来定位具体道具
  const itemIndex = gameState.ownedItems.findIndex(i => String(i.uniqueId) === uniqueIdStr);
  
  if (itemIndex === -1) {
    // 兼容旧数据，如果没有uniqueId，则使用id查找第一个匹配的
    const fallbackIndex = gameState.ownedItems.findIndex(i => i.id === uniqueId);
    if (fallbackIndex === -1) return;
    
    const fallbackItem = gameState.ownedItems[fallbackIndex];
    // 为旧数据添加uniqueId（字符串类型）
    if (!fallbackItem.uniqueId) {
      fallbackItem.uniqueId = Date.now() + '_' + Math.random().toString(36).substring(2);
    }
    // 重新查找
    const newIndex = gameState.ownedItems.findIndex(i => String(i.uniqueId) === String(fallbackItem.uniqueId));
    if (newIndex === -1) return;
    
    // 继续处理
    const item = gameState.ownedItems[newIndex];
    
    // 添加积分
    gameState.totalScore += item.sellPrice;
    
    // 特殊处理：出售老婆本或棺材本道具需要扣除相应积分
    if (item.id === 'wife_fund' || item.id === 'coffin_fund') {
      let deduction = 0;
      let itemName = '';
      
      if (item.id === 'wife_fund') {
        deduction = 5478;
        itemName = '老婆本';
      } else if (item.id === 'coffin_fund') {
        deduction = 12871;
        itemName = '棺材本';
      }
      
      // 检查玩家是否有足够的积分来赎回
      if (gameState.totalScore >= deduction) {
        gameState.totalScore -= deduction;
      } else {
        // 积分不足，取消出售操作并恢复原状
        gameState.totalScore -= item.sellPrice; // 撤销刚才增加的积分
        saveGameState(gameState);
        showToast(`积分不足，无法出售${itemName}！需要${deduction}积分才能赎回。`, 'error');
        return;
      }
    }
    
    // 移除道具
    gameState.ownedItems.splice(newIndex, 1);
    
    // 更新道具计数
    gameState.ownedItemsCount = gameState.ownedItems.length;
    
    // 确保MAX_OWNED_ITEMS存在
    if (gameState.MAX_OWNED_ITEMS === undefined) {
      gameState.MAX_OWNED_ITEMS = 6;
    }
    
    // 保存状态
    saveGameState(gameState);
    
    // 更新UI
    document.getElementById('shop-balance').textContent = gameState.totalScore;
    document.getElementById('item-count').textContent = gameState.ownedItemsCount;
    // 更新最大道具数量信息
    const maxItemsInfoEl = document.getElementById('max-items-info');
    if (maxItemsInfoEl) {
      maxItemsInfoEl.textContent = `/ ${gameState.MAX_OWNED_ITEMS}`;
    }
    renderShopItems(gameState);
    renderOwnedItems(gameState);
    
    // 如果当前在游戏页，更新游戏相关UI
    if (!document.getElementById('game-page').classList.contains('hidden')) {
      // 重新创建牌堆（移除道具效果）
      gameState.deck = createDeck(gameState);
      if (gameState.playerHand.length > 0) {
        // 根据道具调整手牌数量
        const handSize = gameState.playerHand.length; // 保持当前手牌数量
        gameState.playerHand = gameState.deck.splice(0, handSize);
      }
      saveGameState(gameState);
      renderPlayerHand(gameState);
      updatePreCalculationUI(gameState);
    }
    
    showToast(`成功出售【${item.name}】！获得${item.sellPrice}积分`, 'success');
    return;
  }
  
  const item = gameState.ownedItems[itemIndex];
  
  // 添加积分
  gameState.totalScore += item.sellPrice;
  
  // 特殊处理：出售老婆本或棺材本道具需要扣除相应积分
  if (item.id === 'wife_fund' || item.id === 'coffin_fund') {
    let deduction = 0;
    let itemName = '';
    
    if (item.id === 'wife_fund') {
      deduction = 1200;
      itemName = '老婆本';
    } else if (item.id === 'coffin_fund') {
      deduction = 3000;
      itemName = '棺材本';
    }
    
    // 检查玩家是否有足够的积分来赎回
    if (gameState.totalScore >= deduction) {
      gameState.totalScore -= deduction;
    } else {
      // 积分不足，取消出售操作并恢复原状
      gameState.totalScore -= item.sellPrice; // 撤销刚才增加的积分
      saveGameState(gameState);
      showToast(`积分不足，无法出售${itemName}！需要${deduction}积分才能赎回。`, 'error');
      return;
    }
  }
  
  // 移除道具
  gameState.ownedItems.splice(itemIndex, 1);
  
  // 更新道具计数
  gameState.ownedItemsCount = gameState.ownedItems.length;
  
  // 确保MAX_OWNED_ITEMS存在
  if (gameState.MAX_OWNED_ITEMS === undefined) {
    gameState.MAX_OWNED_ITEMS = 6;
  }
  
  // 保存状态
  saveGameState(gameState);
  
  // 更新UI
  document.getElementById('shop-balance').textContent = gameState.totalScore;
  document.getElementById('item-count').textContent = gameState.ownedItemsCount;
  // 更新最大道具数量信息
  const maxItemsInfoEl = document.getElementById('max-items-info');
  if (maxItemsInfoEl) {
    maxItemsInfoEl.textContent = `/ ${gameState.MAX_OWNED_ITEMS}`;
  }
  renderShopItems(gameState);
  renderOwnedItems(gameState);
  
  // 如果当前在游戏页，更新游戏相关UI
  if (!document.getElementById('game-page').classList.contains('hidden')) {
    // 重新创建牌堆（移除道具效果）
    gameState.deck = createDeck(gameState);
    if (gameState.playerHand.length > 0) {
      // 根据道具调整手牌数量
      const handSize = gameState.playerHand.length; // 保持当前手牌数量
      gameState.playerHand = gameState.deck.splice(0, handSize);
    }
    saveGameState(gameState);
    renderPlayerHand(gameState);
    updatePreCalculationUI(gameState);
  }
  
  showToast(`成功出售【${item.name}】！获得${item.sellPrice}积分`, 'success');
}