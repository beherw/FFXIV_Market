// Multi-item combined tree component - Modal version
import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import ItemImage from './ItemImage';
import CopyItemNameButton from './CopyItemNameButton';
import TreeObtainMethodsDialog, { TreeObtainMethodsButton } from './TreeObtainMethodsDialog';
import { getItemById } from '../services/itemDatabase';
import { getInternalUrl } from '../utils/internalUrl.js';
import { getAggregatedMarketData } from '../services/universalis';
import { getTwItemsByIds } from '../services/gameData';
import { generateItemUrl } from '../utils/urlSlug';
import { collectAllTreeMaterials, downloadMaterialsCsv, formatMaterialsCsv } from '../utils/craftingMaterialsExport';

/**
 * Format number with rounding to integer and locale string
 */
function formatPrice(value) {
  if (value === null || value === undefined) return '0';
  return Math.round(value).toLocaleString();
}

/**
 * Single item card component
 */
function ItemCard({
  node,
  itemName,
  priceInfo,
  onItemClick,
  onOpenObtainMethods,
  isHighlighted = false,
  highlightMethod = null,
  isDcQuery = false,
  isParent = false,
  onQuantityChange,
}) {
  const canChangeQuantity = isParent && typeof onQuantityChange === 'function';
  const stepAmount = (node.yields ?? 1) >= 1 ? (node.yields ?? 1) : 1;
  const minQty = stepAmount;
  const maxQty = stepAmount > 1 ? (Math.floor(999 / stepAmount) * stepAmount) : 999;
  const clampToStep = (n) => {
    const v = Math.floor(Number(n) || 0);
    if (v <= minQty) return minQty;
    if (v >= maxQty) return maxQty;
    if (stepAmount <= 1) return Math.max(1, Math.min(999, v));
    return Math.round(v / stepAmount) * stepAmount;
  };
  const handleQtyDelta = (delta) => {
    if (!onQuantityChange) return;
    const current = node.amount || minQty;
    onQuantityChange(clampToStep(current + delta * stepAmount));
  };
  const currentQty = node.amount || minQty;

  return (
    <div
      className={`relative flex flex-col items-center p-2 rounded-lg cursor-pointer transition-all duration-200 ${
        isParent
          ? 'bg-gradient-to-br from-ffxiv-gold/20 to-yellow-500/10 border-2 border-ffxiv-gold/50 hover:border-ffxiv-gold min-w-[120px]'
          : isHighlighted
            ? highlightMethod === 'craft'
              ? 'bg-gradient-to-br from-green-900/40 to-emerald-900/30 border-2 border-green-500/60 hover:border-green-400 min-w-[100px] shadow-[0_0_10px_rgba(34,197,94,0.2)]'
              : 'bg-gradient-to-br from-blue-900/40 to-cyan-900/30 border-2 border-blue-500/60 hover:border-blue-400 min-w-[100px] shadow-[0_0_10px_rgba(59,130,246,0.2)]'
            : 'bg-slate-800/60 border border-purple-500/30 hover:border-purple-400/60 hover:bg-slate-700/60 min-w-[100px]'
      }`}
      onClick={() => onItemClick(node.itemId)}
      onMouseDown={event => {
        if (event.button !== 1) return;
        event.preventDefault();
        event.stopPropagation();
        onItemClick(node.itemId, { openInNewTab: true });
      }}
      title={`查看 ${itemName}`}
    >
      <TreeObtainMethodsButton itemId={node.itemId} itemName={itemName} onOpen={onOpenObtainMethods} />
      {/* Item Image */}
      <div className="relative">
        <ItemImage
          itemId={node.itemId}
          alt={itemName}
          className={`${isParent ? 'w-12 h-12' : 'w-9 h-9'} object-contain rounded border border-purple-500/30`}
        />
        {/* Quantity badge */}
        {!canChangeQuantity && node.amount > 1 && (
          <div className="absolute -bottom-1 -right-1 bg-purple-900/90 text-ffxiv-gold text-xs font-bold px-1 py-0.5 rounded-full border border-purple-500/50 min-w-[18px] text-center leading-none">
            {node.amount}
          </div>
        )}
      </div>

      {/* Item name with copy button */}
      <div className={`mt-1.5 flex items-center gap-0.5 ${isParent ? 'max-w-[120px]' : 'max-w-[100px]'}`}>
        <p className={`text-xs truncate flex-1 ${isParent ? 'font-semibold text-ffxiv-gold' : 'text-gray-300'}`} title={itemName}>
          {itemName}
        </p>
        <CopyItemNameButton text={itemName} />
      </div>

      {/* Quantity controls for parent items */}
      {canChangeQuantity && (
        <div
          className="mt-1.5 flex items-center rounded border border-purple-500/30 bg-slate-800/50 overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            aria-label="減少數量"
            className="w-6 h-7 flex items-center justify-center text-gray-400 hover:text-ffxiv-gold hover:bg-slate-700/60 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
            onClick={(e) => { e.stopPropagation(); handleQtyDelta(-1); }}
            disabled={currentQty <= minQty}
          >
            −
          </button>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={currentQty}
            onChange={(e) => {
              const raw = e.target.value.replace(/\D/g, '');
              if (raw === '') { onQuantityChange(minQty); return; }
              const n = parseInt(raw, 10);
              if (!Number.isNaN(n)) onQuantityChange(clampToStep(n));
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-9 h-7 text-center text-xs font-medium text-gray-200 bg-transparent border-0 border-x border-purple-500/20 focus:outline-none focus:ring-0"
          />
          <button
            type="button"
            aria-label="增加數量"
            className="w-6 h-7 flex items-center justify-center text-gray-400 hover:text-ffxiv-gold hover:bg-slate-700/60 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
            onClick={(e) => { e.stopPropagation(); handleQtyDelta(1); }}
            disabled={currentQty >= maxQty}
          >
            +
          </button>
        </div>
      )}

      {/* Price info */}
      <div className={`mt-1 text-center ${priceInfo?.worldName ? 'h-[32px]' : 'h-[20px]'} flex flex-col justify-center`}>
        {priceInfo && priceInfo.price !== null && priceInfo.price !== undefined && priceInfo.price > 0 ? (
          <div className="flex flex-col items-center gap-0.5">
            <div className="flex items-center gap-1">
              {priceInfo.isHQ && (
                <span className="px-1 py-0.5 text-[10px] font-bold text-ffxiv-gold border border-ffxiv-gold/50 rounded bg-ffxiv-gold/10 cursor-default">
                  HQ
                </span>
              )}
              <span className={`text-xs font-semibold ${priceInfo.isHQ ? 'text-yellow-400' : 'text-green-400'}`}>
                {formatPrice(priceInfo.price)}
              </span>
              {!isDcQuery && priceInfo.priceType === 'minListing' && (
                <span className="text-[8px] text-blue-400 cursor-help" title="最近四天無銷售發生，改為用最低價格">
                  ⚠
                </span>
              )}
            </div>
            {priceInfo.worldName && (
              <span className="text-[10px] text-gray-500 truncate max-w-[80px]" title={priceInfo.worldName}>
                {priceInfo.worldName}
              </span>
            )}
          </div>
        ) : (
          <span className="text-xs text-gray-500">無販售</span>
        )}
      </div>
    </div>
  );
}

/**
 * Recursively scale a tree node's amount and cascade through sub-children,
 * recalculating craftsNeeded at each level to handle yield rounding correctly.
 */
function scaleTree(node, scaleFactor) {
  if (scaleFactor === 1) return node;

  const newAmount = Math.round(node.amount * scaleFactor);

  if (!node.children || node.children.length === 0) {
    return { ...node, amount: newAmount };
  }

  const yields = node.yields || 1;
  const oldCraftsNeeded = node.craftsNeeded || 1;
  const newCraftsNeeded = Math.ceil(newAmount / yields);
  const childScaleFactor = oldCraftsNeeded > 0 ? (newCraftsNeeded / oldCraftsNeeded) : 1;

  return {
    ...node,
    amount: newAmount,
    craftsNeeded: newCraftsNeeded,
    children: node.children.map(child => scaleTree(child, childScaleFactor)),
  };
}

/**
 * Recursively merge children at each level.
 * For duplicate craftable materials, keeps the first occurrence's sub-children
 * and rescales them based on the merged total amount (not summing sub-trees).
 * This ensures yield rounding is applied to the TOTAL merged amount.
 */
function mergeChildrenAtLevel(children) {
  if (!children || children.length === 0) return [];

  const mergedMap = new Map();

  for (const child of children) {
    const childId = child.itemId;

    if (mergedMap.has(childId)) {
      const existing = mergedMap.get(childId);
      existing.amount += child.amount;
      existing.occurrences = (existing.occurrences || 1) + 1;
    } else {
      mergedMap.set(childId, {
        itemId: child.itemId,
        amount: child.amount,
        recipeAmount: child.amount,
        occurrences: 1,
        children: child.children ? [...child.children] : [],
        recipeId: child.recipeId,
        job: child.job,
        level: child.level,
        yields: child.yields,
        craftsNeeded: child.craftsNeeded,
        isBaseMaterial: child.isBaseMaterial,
      });
    }
  }

  const result = Array.from(mergedMap.values());

  result.forEach(node => {
    if (node.children && node.children.length > 0) {
      const yields = node.yields || 1;
      const newCraftsNeeded = Math.ceil(node.amount / yields);
      const oldCraftsNeeded = node.craftsNeeded || 1;

      if (newCraftsNeeded !== oldCraftsNeeded && oldCraftsNeeded > 0) {
        const scaleFactor = newCraftsNeeded / oldCraftsNeeded;
        node.children = node.children.map(subChild => scaleTree(subChild, scaleFactor));
      }

      node.craftsNeeded = newCraftsNeeded;
      node.children = mergeChildrenAtLevel(node.children);
    }
  });

  return result;
}

/**
 * Merge all ingredients from multiple trees with per-item quantity support.
 * Each parent's children are scaled by its quantity before merging,
 * so shared materials are summed correctly (not multiplied).
 */
function mergeTrees(itemList, quantities = {}) {
  if (!itemList || itemList.length === 0) return null;

  const allChildren = [];

  itemList.forEach(item => {
    if (!item.tree || !item.tree.children || item.tree.children.length === 0) return;

    const itemId = item.itemId || item.id;
    const qty = quantities[itemId] || item.quantity || (item.tree.yields || 1);
    const yields = item.tree.yields || 1;
    const parentScale = Math.ceil(qty / yields);

    for (const child of item.tree.children) {
      const cloned = JSON.parse(JSON.stringify(child));
      allChildren.push(parentScale > 1 ? scaleTree(cloned, parentScale) : cloned);
    }
  });

  const mergedChildren = mergeChildrenAtLevel(allChildren);

  const parentNodes = itemList.map(item => {
    const itemId = item.itemId || item.id;
    const qty = quantities[itemId] || item.quantity || (item.tree?.yields || 1);
    return {
      itemId: itemId,
      amount: qty,
      yields: item.tree?.yields || 1,
      children: [],
      isParent: true,
    };
  });

  return {
    itemId: 'multi-root',
    amount: 1,
    children: mergedChildren,
    parentItems: parentNodes,
    isCombinedRoot: true,
  };
}

/**
 * Recursively calculate the cheapest TOTAL cost to obtain the amount stored on
 * a tree node. Using total costs is important for merged trees because recipe
 * yields and craft rounding have already been applied to every node's amount.
 */
function getCheapestCost(node, itemPrices, queriedItemIds) {
  const priceInfo = itemPrices[node.itemId];
  const marketPrice = priceInfo?.price ?? null;
  const amount = Number(node.amount) || 0;
  const marketTotal = marketPrice === null ? null : marketPrice * amount;
  const hasChildren = node.children && node.children.length > 0;
  const isQueried = queriedItemIds.has(node.itemId);
  
  if (!hasChildren) {
    if (isQueried && marketPrice === null) {
      return { cost: 'N/A', method: 'buy', breakdown: null };
    }
    return { cost: marketTotal, method: 'buy', breakdown: null };
  }
  
  let allChildrenQueried = true;
  for (const child of node.children) {
    if (!queriedItemIds.has(child.itemId)) {
      allChildrenQueried = false;
      break;
    }
  }
  
  if (!allChildrenQueried) {
    if (isQueried && marketPrice === null) {
      return { cost: 'N/A', method: 'buy', breakdown: null };
    }
    return { cost: marketTotal, method: 'buy', breakdown: null };
  }
  
  let craftingCost = 0;
  let hasNAChild = false;
  const childBreakdown = [];
  
  for (const child of node.children) {
    const childResult = getCheapestCost(child, itemPrices, queriedItemIds);
    if (childResult.cost === 'N/A') {
      hasNAChild = true;
      break;
    } else if (childResult.cost !== null && typeof childResult.cost === 'number') {
      // Use original amount from the tree (not recipeAmount from merged tree)
      const childAmount = child.amount;
      const childTotal = childResult.cost;
      craftingCost += childTotal;
      childBreakdown.push({
        itemId: child.itemId,
        amount: childAmount,
        unitCost: childAmount > 0 ? childTotal / childAmount : childTotal,
        totalCost: childTotal,
        method: childResult.method,
      });
    } else {
      hasNAChild = true;
      break;
    }
  }
  
  if (hasNAChild) {
    if (marketTotal !== null) {
      return { cost: marketTotal, method: 'buy', breakdown: null };
    } else if (isQueried) {
      return { cost: 'N/A', method: 'buy', breakdown: null };
    } else {
      return { cost: null, method: 'buy', breakdown: null };
    }
  }
  
  if (marketTotal === null) {
    if (isQueried) {
      return { cost: craftingCost, method: 'craft', breakdown: childBreakdown };
    } else {
      return { cost: null, method: 'buy', breakdown: null };
    }
  }
  
  if (craftingCost < marketTotal) {
    return { cost: craftingCost, method: 'craft', breakdown: childBreakdown };
  } else {
    return { cost: marketTotal, method: 'buy', breakdown: null };
  }
}

/**
 * Calculate the crafting cost for a node
 */
function calculateCraftingCost(node, itemPrices, queriedItemIds) {
  if (!node.children || node.children.length === 0) {
    return null;
  }
  
  let allChildrenQueried = true;
  for (const child of node.children) {
    if (!queriedItemIds.has(child.itemId)) {
      allChildrenQueried = false;
      break;
    }
  }
  
  if (!allChildrenQueried) {
    return null;
  }
  
  let craftingCost = 0;
  
  for (const child of node.children) {
    const childResult = getCheapestCost(child, itemPrices, queriedItemIds);
    if (childResult.cost === 'N/A') {
      return 'N/A';
    } else if (childResult.cost !== null && typeof childResult.cost === 'number') {
      craftingCost += childResult.cost;
    } else {
      return null;
    }
  }
  
  return craftingCost;
}

/**
 * Build a map of crafting methods for highlighting
 */
function buildCraftingPathMap(node, itemPrices, queriedItemIds, pathMap = new Map()) {
  const hasChildren = node.children && node.children.length > 0;
  
  if (!hasChildren) {
    pathMap.set(node.itemId, 'buy');
    return pathMap;
  }
  
  let allChildrenQueried = true;
  for (const child of node.children) {
    if (!queriedItemIds.has(child.itemId)) {
      allChildrenQueried = false;
      break;
    }
  }
  
  if (!allChildrenQueried) {
    return pathMap;
  }
  
  const craftingCost = calculateCraftingCost(node, itemPrices, queriedItemIds);
  
  if (craftingCost === null || craftingCost === 'N/A') {
    pathMap.set(node.itemId, 'buy');
    return pathMap;
  }
  
  const marketPrice = itemPrices[node.itemId]?.price ?? null;
  const marketTotal = marketPrice === null ? null : marketPrice * (Number(node.amount) || 0);
  
  if (typeof craftingCost === 'number' && (marketTotal === null || craftingCost < marketTotal)) {
    pathMap.set(node.itemId, 'craft');
    for (const child of node.children) {
      buildCraftingPathMap(child, itemPrices, queriedItemIds, pathMap);
    }
  } else {
    pathMap.set(node.itemId, 'buy');
  }
  
  return pathMap;
}

/**
 * Recursively check if all items in a node tree have been queried
 */
function areAllNodesQueried(node, queriedItemIds) {
  if (!queriedItemIds.has(node.itemId)) {
    return false;
  }
  
  if (node.children && node.children.length > 0) {
    for (const child of node.children) {
      if (!areAllNodesQueried(child, queriedItemIds)) {
        return false;
      }
    }
  }
  
  return true;
}

/**
 * Compare buying all finished items with crafting them from the optimal
 * acquisition route of the single merged material tree.
 */
function calculateMultiItemPriceComparison(combinedNode, itemPrices, queriedItemIds, quantities = {}) {
  if (!combinedNode) return null;

  const parentItems = combinedNode.parentItems || [];

  let totalFinishedPrice = 0;
  let hasFinishedPrice = false;
  let allFinishedQueried = true;
  let finishedCount = 0;

  for (const parent of parentItems) {
    if (!queriedItemIds.has(parent.itemId)) {
      allFinishedQueried = false;
      continue;
    }

    const priceInfo = itemPrices[parent.itemId];
    if (priceInfo && priceInfo.price !== null && priceInfo.price !== undefined) {
      const qty = quantities[parent.itemId] || parent.amount || 1;
      totalFinishedPrice += priceInfo.price * qty;
      hasFinishedPrice = true;
      finishedCount += qty;
    }
  }

  let totalMaterialsCost = 0;
  let hasMaterialsPrice = false;
  let allMaterialsQueried = true;
  let materialsMissingPrice = false;

  for (const child of combinedNode.children || []) {
    const treeResult = getCheapestCost(child, itemPrices, queriedItemIds);

    if (treeResult.cost === 'N/A') {
      materialsMissingPrice = true;
      continue;
    }

    if (treeResult.cost === null) {
      allMaterialsQueried = false;
      continue;
    }

    if (typeof treeResult.cost === 'number') {
      totalMaterialsCost += treeResult.cost;
      hasMaterialsPrice = true;
    }
  }

  // Determine comparison result
  const materialsIsNA = !hasMaterialsPrice || materialsMissingPrice;
  const finishedIsNA = !hasFinishedPrice || !allFinishedQueried;

  return {
    totalMaterialsCost: hasMaterialsPrice ? totalMaterialsCost : null,
    totalFinishedPrice: hasFinishedPrice ? totalFinishedPrice : null,
    materialsIsNA,
    finishedIsNA,
    parentCount: finishedCount,
    allQueried: allMaterialsQueried && allFinishedQueried && !materialsMissingPrice,
  };
}

/**
 * Multi-item price comparison badge component
 * Shows: "材料: X vs N個成品: Y"
 */
function MultiItemPriceComparisonBadge({ 
  priceComparison, 
  isReady 
}) {
  if (!isReady || !priceComparison) {
    return null;
  }

  const { 
    totalMaterialsCost, 
    totalFinishedPrice, 
    materialsIsNA, 
    finishedIsNA, 
    parentCount 
  } = priceComparison;

  // 材料 N/A vs 成品 N/A，資訊不足，不做比對
  if (materialsIsNA && finishedIsNA) {
    return (
      <div className="px-3 py-2 rounded-lg bg-gray-700/50 border border-gray-500/30 text-sm text-gray-400">
        資訊不足
      </div>
    );
  }

  // 材料 N/A vs 成品 有數值，用成品
  if (materialsIsNA && !finishedIsNA) {
    return (
      <div className="px-3 py-2 rounded-lg text-sm font-medium bg-blue-900/50 border border-blue-500/40 text-blue-300 w-max min-w-max">
        <div className="flex flex-col items-center gap-1 whitespace-nowrap">
          <div className="flex items-center gap-2 text-sm opacity-80 whitespace-nowrap">
            <span className="flex-shrink-0">材料: N/A</span>
            <span className="flex-shrink-0">vs</span>
            <span className="flex-shrink-0">{parentCount}個成品: {formatPrice(totalFinishedPrice)}</span>
          </div>
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
            <span className="font-bold flex-shrink-0">建議直購</span>
          </div>
        </div>
      </div>
    );
  }

  // 材料有價格 vs 成品 N/A，用材料
  if (!materialsIsNA && finishedIsNA) {
    return (
      <div className="px-3 py-2 rounded-lg text-sm font-medium bg-green-900/50 border border-green-500/40 text-green-300 w-max min-w-max">
        <div className="flex flex-col items-center gap-1 whitespace-nowrap">
          <div className="flex items-center gap-2 text-sm opacity-80 whitespace-nowrap">
            <span className="flex-shrink-0">材料: {formatPrice(totalMaterialsCost)}</span>
            <span className="flex-shrink-0">vs</span>
            <span className="flex-shrink-0">{parentCount}個成品: N/A</span>
          </div>
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="font-bold flex-shrink-0">建議自製</span>
          </div>
        </div>
      </div>
    );
  }

  // Both have prices - normal comparison
  const savings = totalFinishedPrice - totalMaterialsCost;
  const isCraftCheaper = savings > 0; // materials cost less than finished items
  const absSavings = Math.abs(savings);

  // Use a small tolerance (1 gil) to account for floating point precision issues
  if (absSavings < 1) {
    return (
      <div className="px-3 py-2 rounded-lg bg-gray-700/50 border border-gray-500/30 text-sm text-gray-400 w-max min-w-max">
        <div className="flex flex-col items-center gap-1 whitespace-nowrap">
          <div className="flex items-center gap-2 text-sm opacity-80 whitespace-nowrap">
            <span className="flex-shrink-0">材料: {formatPrice(totalMaterialsCost)}</span>
            <span className="flex-shrink-0">vs</span>
            <span className="flex-shrink-0">{parentCount}個成品: {formatPrice(totalFinishedPrice)}</span>
          </div>
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="font-bold flex-shrink-0">價格相同</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div 
      className={`
        px-3 py-2 rounded-lg text-sm font-medium w-max min-w-max
        ${isCraftCheaper 
          ? 'bg-green-900/50 border border-green-500/40 text-green-300' 
          : 'bg-red-900/50 border border-red-500/40 text-red-300'
        }
      `}
    >
      <div className="flex flex-col items-center gap-1 whitespace-nowrap">
        {/* Price breakdown */}
        <div className="flex items-center gap-2 text-sm opacity-80 whitespace-nowrap">
          <span className="flex-shrink-0">材料: {formatPrice(totalMaterialsCost)}</span>
          <span className="flex-shrink-0">vs</span>
          <span className="flex-shrink-0">{parentCount}個成品: {formatPrice(totalFinishedPrice)}</span>
        </div>
        {/* Recommendation */}
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          {isCraftCheaper ? (
            <>
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span className="font-bold flex-shrink-0">自製省 {formatPrice(absSavings)}</span>
            </>
          ) : (
            <>
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              <span className="font-bold flex-shrink-0">直購省 {formatPrice(absSavings)}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Combined tree node component for multi-item display
 * Shows all parent items at top, with merged ingredients below
 */
function CombinedTreeNode({
  combinedNode,
  itemNames,
  itemPrices,
  queriedItemIds,
  onItemClick,
  onOpenObtainMethods,
  isDcQuery = false,
  rootQuantities = {},
  onQuantityChange,
}) {
  const childrenRef = useRef(null);
  const [lineStyle, setLineStyle] = useState({ left: 0, width: 0 });
  
  const parentItems = combinedNode.parentItems || [];
  const mergedChildren = combinedNode.children || [];
  
  const priceComparison = useMemo(() => {
    return calculateMultiItemPriceComparison(combinedNode, itemPrices, queriedItemIds, rootQuantities);
  }, [combinedNode, itemPrices, queriedItemIds, rootQuantities]);

  const useCraftingRoute = useMemo(() => {
    if (!priceComparison || priceComparison.materialsIsNA) return false;
    if (priceComparison.finishedIsNA) return true;
    return priceComparison.totalMaterialsCost < priceComparison.totalFinishedPrice;
  }, [priceComparison]);
  
  // Check if all items are queried for price comparison
  const allQueried = useMemo(() => {
    const allParentQueried = parentItems.every(p => queriedItemIds.has(p.itemId));
    const allChildQueried = mergedChildren.every(c => areAllNodesQueried(c, queriedItemIds));
    return allParentQueried && allChildQueried;
  }, [parentItems, mergedChildren, queriedItemIds]);
  
  const calculateLinePosition = useCallback(() => {
    if (mergedChildren.length > 1 && childrenRef.current) {
      const container = childrenRef.current;
      const children = container.children;
      if (children.length >= 2) {
        const firstChild = children[0];
        const lastChild = children[children.length - 1];
        const containerRect = container.getBoundingClientRect();
        const firstRect = firstChild.getBoundingClientRect();
        const lastRect = lastChild.getBoundingClientRect();
        
        const left = (firstRect.left + firstRect.width / 2) - containerRect.left;
        const right = (lastRect.left + lastRect.width / 2) - containerRect.left;
        
        if (right - left > 0) {
          setLineStyle({
            left: left,
            width: right - left,
          });
        }
      }
    }
  }, [mergedChildren.length]);

  useEffect(() => {
    const timeoutId = setTimeout(calculateLinePosition, 50);
    
    let resizeObserver;
    if (childrenRef.current && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        calculateLinePosition();
      });
      resizeObserver.observe(childrenRef.current);
    }
    
    return () => {
      clearTimeout(timeoutId);
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
    };
  }, [calculateLinePosition, itemNames, itemPrices]);

  return (
    <div className="flex flex-col items-center">
      {/* Parent items row */}
      <div className="flex gap-3 items-center justify-center mb-2">
        {parentItems.map((parentNode, index) => {
          const itemName = itemNames[parentNode.itemId] || `物品 ${parentNode.itemId}`;
          const priceInfo = itemPrices[parentNode.itemId];

          return (
            <ItemCard
              key={`parent-${parentNode.itemId}-${index}`}
              node={parentNode}
              itemName={itemName}
              priceInfo={priceInfo}
              onItemClick={onItemClick}
              onOpenObtainMethods={onOpenObtainMethods}
              isHighlighted={false}
              isDcQuery={isDcQuery}
              isParent={true}
              onQuantityChange={onQuantityChange ? (newQty) => onQuantityChange(parentNode.itemId, newQty) : undefined}
            />
          );
        })}
      </div>
      
      {/* Connecting line */}
      {mergedChildren.length > 0 && (
        <>
          <div className={`${useCraftingRoute ? 'w-0.5 bg-green-400 shadow-[0_0_6px_rgba(74,222,128,0.6)]' : 'w-px bg-purple-500/50'} h-6`}></div>
          <div className="flex flex-col items-center gap-2">
            <div className="px-3 py-1 rounded-md bg-purple-900/40 border border-purple-500/30 text-xs text-purple-300">
              合併素材清單
            </div>
            
            {/* Price comparison badge */}
            <MultiItemPriceComparisonBadge 
              priceComparison={priceComparison}
              isReady={allQueried}
            />
          </div>
          <div className={`${useCraftingRoute ? 'w-0.5 bg-green-400 shadow-[0_0_6px_rgba(74,222,128,0.6)]' : 'w-px bg-purple-500/50'} h-6`}></div>
        </>
      )}
      
      {/* Merged children */}
      {mergedChildren.length > 0 && (
        <div className="relative">
          {mergedChildren.length > 1 && lineStyle.width > 0 && (
            <div 
              className={`absolute top-0 h-px ${useCraftingRoute ? 'bg-green-400 shadow-[0_0_6px_rgba(74,222,128,0.6)]' : 'bg-purple-500/50'}`}
              style={{
                left: `${lineStyle.left}px`,
                width: `${lineStyle.width}px`,
              }}
            ></div>
          )}
          
          <div ref={childrenRef} className="flex gap-3 items-start">
            {mergedChildren.map((child, index) => {
              // Once the combined decision is "craft", every first-level
              // material belongs to that one optimal route. Each subtree then
              // decides independently whether that material is bought or made.
              const childOptimalPathMap = useCraftingRoute
                ? buildCraftingPathMap(child, itemPrices, queriedItemIds)
                : null;
              
              return (
                <div key={`${child.itemId}-${index}`} className="flex flex-col items-center">
                  <div className={`${useCraftingRoute ? 'w-0.5 bg-green-400 shadow-[0_0_6px_rgba(74,222,128,0.6)]' : 'w-px bg-purple-500/50'} h-4`}></div>
                  
                  <TreeNodeVertical
                    node={child}
                    itemNames={itemNames}
                    itemPrices={itemPrices}
                    queriedItemIds={queriedItemIds}
                    onItemClick={onItemClick}
                    onOpenObtainMethods={onOpenObtainMethods}
                    optimalPathMap={childOptimalPathMap}
                    isCraftingCheaper={useCraftingRoute}
                    isDcQuery={isDcQuery}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Recursive tree node component
 */
function TreeNodeVertical({
  node,
  itemNames,
  itemPrices,
  queriedItemIds,
  onItemClick,
  onOpenObtainMethods,
  optimalPathMap = null,
  isCraftingCheaper = false,
  isDcQuery = false,
}) {
  const childrenRef = useRef(null);
  const [lineStyle, setLineStyle] = useState({ left: 0, width: 0 });
  const hasChildren = node.children && node.children.length > 0;
  const itemName = itemNames[node.itemId] || `物品 ${node.itemId}`;
  const priceInfo = itemPrices[node.itemId];
  
  const optimalMethod = optimalPathMap?.get(node.itemId);
  const isOnOptimalPath = isCraftingCheaper && optimalMethod !== undefined;
  const shouldHighlightChildren = isOnOptimalPath && optimalMethod === 'craft';

  // Note: childrenTotalPrice calculation disabled as it's not used anymore
  // (we don't show per-node price comparison in merged trees)
  const childrenTotalPrice = null;

  const calculateLinePosition = useCallback(() => {
    if (hasChildren && node.children.length > 1 && childrenRef.current) {
      const container = childrenRef.current;
      const children = container.children;
      if (children.length >= 2) {
        const firstChild = children[0];
        const lastChild = children[children.length - 1];
        const containerRect = container.getBoundingClientRect();
        const firstRect = firstChild.getBoundingClientRect();
        const lastRect = lastChild.getBoundingClientRect();
        
        const left = (firstRect.left + firstRect.width / 2) - containerRect.left;
        const right = (lastRect.left + lastRect.width / 2) - containerRect.left;
        
        if (right - left > 0) {
          setLineStyle({
            left: left,
            width: right - left,
          });
        }
      }
    }
  }, [hasChildren, node.children?.length]);

  useEffect(() => {
    const timeoutId = setTimeout(calculateLinePosition, 50);
    
    let resizeObserver;
    if (childrenRef.current && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        calculateLinePosition();
      });
      resizeObserver.observe(childrenRef.current);
    }
    
    return () => {
      clearTimeout(timeoutId);
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
    };
  }, [calculateLinePosition, itemNames, itemPrices]);

  const lineColor = shouldHighlightChildren ? 'bg-green-400' : 'bg-purple-500/50';
  const lineWidth = shouldHighlightChildren ? 'w-0.5' : 'w-px';
  const lineGlow = shouldHighlightChildren ? 'shadow-[0_0_6px_rgba(74,222,128,0.6)]' : '';

  // Calculate total buy price for this node (market price × amount)
  const totalBuyPrice = useMemo(() => {
    if (!priceInfo || priceInfo.price === null) return null;
    return priceInfo.price * node.amount;
  }, [priceInfo, node.amount]);

  // Calculate total crafting cost (sum of all children costs)
  const totalCraftPrice = useMemo(() => {
    if (!hasChildren) return null;
    
    // Check if all children are queried
    for (const child of node.children) {
      if (!queriedItemIds.has(child.itemId)) {
        return null;
      }
    }
    
    let totalCost = 0;
    let hasInvalidChild = false;
    
    for (const child of node.children) {
      const childPriceInfo = itemPrices[child.itemId];
      const childMarketPrice = childPriceInfo?.price ?? null;
      
      if (childMarketPrice === null) {
        hasInvalidChild = true;
        break;
      }
      
      // For each child, use market price × amount
      totalCost += childMarketPrice * child.amount;
    }
    
    if (hasInvalidChild) return null;
    
    return totalCost;
  }, [hasChildren, node.children, itemPrices, queriedItemIds]);

  return (
    <div className="flex flex-col items-center">
      <ItemCard
        node={node}
        itemName={itemName}
        priceInfo={priceInfo}
        onItemClick={onItemClick}
        onOpenObtainMethods={onOpenObtainMethods}
        isHighlighted={isOnOptimalPath}
        highlightMethod={optimalMethod}
        isDcQuery={isDcQuery}
      />
      
      {/* Price comparison info - show total buy price vs total craft price */}
      {hasChildren && totalCraftPrice !== null && (
        <div className="mt-1 flex flex-col items-center gap-0.5 text-[10px]">
          {/* Total market price vs total crafting cost */}
          {totalBuyPrice !== null && (
            <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-900/60 border border-slate-600/40">
              <span className="text-blue-300">購買: {formatPrice(totalBuyPrice)}</span>
              <span className="text-gray-500">vs</span>
              <span className="text-green-300">製作: {formatPrice(totalCraftPrice)}</span>
            </div>
          )}
          
          {/* Savings or loss indicator */}
          {totalBuyPrice !== null && (
            <div className={`px-1.5 py-0.5 rounded font-semibold ${
              totalCraftPrice < totalBuyPrice
                ? 'bg-green-900/40 text-green-300 border border-green-500/30'
                : totalCraftPrice > totalBuyPrice
                ? 'bg-red-900/40 text-red-300 border border-red-500/30'
                : 'bg-gray-700/40 text-gray-300 border border-gray-500/30'
            }`}>
              {totalCraftPrice < totalBuyPrice
                ? `省 ${formatPrice(totalBuyPrice - totalCraftPrice)}`
                : totalCraftPrice > totalBuyPrice
                ? `虧 ${formatPrice(totalCraftPrice - totalBuyPrice)}`
                : '相同'
              }
            </div>
          )}
          
          {/* If no market price, show crafting cost only */}
          {totalBuyPrice === null && (
            <div className="px-1.5 py-0.5 rounded bg-green-900/40 text-green-300 border border-green-500/30 font-semibold">
              製作: {formatPrice(totalCraftPrice)}
            </div>
          )}
        </div>
      )}
      
      {hasChildren && (
        <div className="flex flex-col items-center">
          <div className={`${lineWidth} ${node.yields && node.yields > 1 ? 'h-2' : 'h-4'} ${lineColor} ${lineGlow}`}></div>
          
          {node.yields && node.yields > 1 && (
            <div className="flex flex-col items-center">
              <div className="px-2 py-0.5 rounded-md bg-yellow-900/40 border border-yellow-600/50 text-[10px] text-yellow-300 whitespace-nowrap">
                單次製作產出 {node.yields} 個
              </div>
              <div className={`${lineWidth} h-2 ${lineColor} ${lineGlow}`}></div>
            </div>
          )}
          
          <div className={`${lineWidth} h-4 ${lineColor} ${lineGlow}`}></div>
          
          <div className="relative">
            {node.children.length > 1 && lineStyle.width > 0 && (
              <div 
                className={`absolute top-0 ${shouldHighlightChildren ? 'h-0.5' : 'h-px'} ${lineColor} ${lineGlow}`}
                style={{
                  left: `${lineStyle.left}px`,
                  width: `${lineStyle.width}px`,
                }}
              ></div>
            )}
            
            <div ref={childrenRef} className="flex gap-3 items-start">
              {node.children.map((child, index) => (
                <div key={`${child.itemId}-${index}`} className="flex flex-col items-center">
                  <div className={`${shouldHighlightChildren ? 'w-0.5 bg-green-400 shadow-[0_0_6px_rgba(74,222,128,0.6)]' : 'w-px bg-purple-500/50'} h-4`}></div>
                  
                  <TreeNodeVertical
                    node={child}
                    itemNames={itemNames}
                    itemPrices={itemPrices}
                    queriedItemIds={queriedItemIds}
                    onItemClick={onItemClick}
                    onOpenObtainMethods={onOpenObtainMethods}
                    optimalPathMap={optimalPathMap}
                    isCraftingCheaper={isCraftingCheaper && shouldHighlightChildren}
                    isDcQuery={isDcQuery}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Main MultiItemCombinedTree component. Renders as a modal, or as a full page when `standalone`
 * (the separate browser window opened from the multi-item list).
 */
export default function MultiItemCombinedTree({
  isOpen,
  onClose,
  standalone = false,
  embedded = false,
  itemList,
  selectedServerOption,
  selectedWorld,
  worlds = {},
  onItemSelect,
  excludeCrystals = true,
  onExcludeCrystalsChange,
  currentItemId,
  serverSelector = null,
}) {
  const [itemNames, setItemNames] = useState({});
  const [itemPrices, setItemPrices] = useState({});
  const [queriedItemIds, setQueriedItemIds] = useState(new Set());
  const [isLoadingNames, setIsLoadingNames] = useState(true);
  const [isLoadingPrices, setIsLoadingPrices] = useState(true);
  const [error, setError] = useState(null);
  const scrollContainerRef = useRef(null);
  const [hasHorizontalScroll, setHasHorizontalScroll] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStartX, setDragStartX] = useState(0);
  const [dragStartScrollLeft, setDragStartScrollLeft] = useState(0);
  const [rootQuantities, setRootQuantities] = useState({});
  const [exportStatus, setExportStatus] = useState(null);
  const [obtainItemId, setObtainItemId] = useState(null);

  useEffect(() => {
    if (!itemList || itemList.length === 0) return;
    setRootQuantities(prev => {
      const next = {};
      itemList.forEach(item => {
        const itemId = item.itemId || item.id;
        next[itemId] = item.quantity || prev[itemId] || (item.tree?.yields || 1);
      });
      return next;
    });
  }, [itemList]);

  const handleQuantityChange = useCallback((itemId, newQty) => {
    setRootQuantities(prev => ({ ...prev, [itemId]: newQty }));
  }, []);

  const isDcQuery = useMemo(() => {
    if (!selectedServerOption) return false;
    const dcName = selectedWorld?.section;
    return selectedServerOption === dcName;
  }, [selectedServerOption, selectedWorld]);

  const serverDisplayName = useMemo(() => {
    if (!selectedServerOption) return null;
    const dcName = selectedWorld?.section;
    if (selectedServerOption === dcName) {
      return `${dcName}（全服搜尋）`;
    } else if (typeof selectedServerOption === 'number' || !isNaN(Number(selectedServerOption))) {
      const worldId = typeof selectedServerOption === 'number' ? selectedServerOption : Number(selectedServerOption);
      return worlds[worldId] || `伺服器 ${selectedServerOption}`;
    } else {
      return selectedServerOption;
    }
  }, [selectedServerOption, selectedWorld, worlds]);

  // Handle backdrop click to close
  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  // Load item names from all items in all trees
  useEffect(() => {
    if (!itemList || itemList.length === 0) return;

    setIsLoadingNames(true);

    // Collect all unique item IDs from all trees
    const itemIdsSet = new Set();
    
    const collectItemIds = (node) => {
      if (!node) return;
      itemIdsSet.add(node.itemId);
      if (node.children) {
        node.children.forEach(child => collectItemIds(child));
      }
    };
    
    itemList.forEach(item => {
      const mainItemId = item.itemId || item.id;
      itemIdsSet.add(mainItemId);
      if (item.tree) {
        collectItemIds(item.tree);
      }
    });
    
    const itemIds = Array.from(itemIdsSet);
    
    getTwItemsByIds(itemIds)
      .then((itemsData) => {
        const names = {};
        itemIds.forEach((id) => {
          const itemData = itemsData[id];
          if (itemData && itemData.tw) {
            names[id] = itemData.tw.replace(/^["']|["']$/g, '').trim();
          } else {
            names[id] = `物品 ${id}`;
          }
        });
        setItemNames(names);
        setIsLoadingNames(false);
      })
      .catch((err) => {
        console.error('Failed to load item names:', err);
        setError('載入物品名稱失敗');
        setIsLoadingNames(false);
      });
  }, [itemList]);

  // Load prices from all items in all trees
  useEffect(() => {
    const worldsReady = worlds && Object.keys(worlds).length > 0;
    if (!itemList || itemList.length === 0 || !selectedServerOption || !worldsReady) return;

    // Collect all unique item IDs from all trees
    const itemIdsSet = new Set();
    
    const collectItemIds = (node) => {
      if (!node) return;
      itemIdsSet.add(node.itemId);
      if (node.children) {
        node.children.forEach(child => collectItemIds(child));
      }
    };
    
    itemList.forEach(item => {
      const mainItemId = item.itemId || item.id;
      itemIdsSet.add(mainItemId);
      if (item.tree) {
        collectItemIds(item.tree);
      }
    });
    
    const itemIds = Array.from(itemIdsSet);
    const uniqueItemIds = [...new Set(itemIds)];
    
    setIsLoadingPrices(true);
    setQueriedItemIds(new Set());
    setItemPrices({});
    setError(null);

    let cancelled = false;
    const fetchPrices = async () => {
      try {
        const batches = [];
        for (let i = 0; i < uniqueItemIds.length; i += 100) {
          batches.push(uniqueItemIds.slice(i, i + 100));
        }

        for (let i = 0; i < batches.length; i++) {
          const batch = batches[i];
          const batchResults = await getAggregatedMarketData(
            selectedServerOption,
            batch,
            worlds
          );

          if (cancelled) return;
          setItemPrices(prev => ({ ...prev, ...batchResults }));
          setQueriedItemIds(prev => new Set([...prev, ...batch]));

          if (i < batches.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 50));
          }
        }
      } catch (err) {
        if (cancelled) return;
        console.error('Failed to fetch prices:', err);
        setQueriedItemIds(new Set(uniqueItemIds));
      }
      
      setIsLoadingPrices(false);
    };

    fetchPrices();
    return () => { cancelled = true; };
  }, [itemList, selectedServerOption, worlds]);

  const handleItemClick = useCallback((itemOrId, options = {}) => {
    const itemId = typeof itemOrId === 'object' ? itemOrId.id : itemOrId;
    const openInNewTab = () => {
      const itemUrl = generateItemUrl(itemId, itemNames[itemId] || 'item');
      const search = selectedServerOption ? `?${new URLSearchParams({ server: String(selectedServerOption) })}` : '';
      window.open(`${getInternalUrl(itemUrl)}${search}`, '_blank', 'noopener,noreferrer');
    };

    if (!onItemSelect || options.openInNewTab) {
      openInNewTab();
      return;
    }
    const select = item => {
      if (!item || onItemSelect(item) === false) openInNewTab();
    };
    if (typeof itemOrId === 'object') select(itemOrId);
    else getItemById(itemId).then(select).catch(openInNewTab);
  }, [itemNames, onItemSelect, selectedServerOption]);

  // Check if horizontal scroll is needed
  useEffect(() => {
    const checkScroll = () => {
      if (scrollContainerRef.current) {
        const container = scrollContainerRef.current;
        const hasScroll = container.scrollWidth > container.clientWidth;
        setHasHorizontalScroll(hasScroll);
      }
    };

    checkScroll();
    const resizeObserver = new ResizeObserver(checkScroll);
    if (scrollContainerRef.current) {
      resizeObserver.observe(scrollContainerRef.current);
    }

    const intervalId = setInterval(checkScroll, 500);

    return () => {
      resizeObserver.disconnect();
      clearInterval(intervalId);
    };
  }, [itemList, itemNames, itemPrices]);

  const combinedTree = useMemo(() => {
    if (!itemList || itemList.length === 0) return null;
    return mergeTrees(itemList, rootQuantities);
  }, [itemList, rootQuantities]);

  const handleExportMaterials = async () => {
    if (!combinedTree) return;

    const materials = collectAllTreeMaterials(combinedTree);
    const csv = formatMaterialsCsv({
      materials,
      itemNames,
      outputs: (combinedTree.parentItems || []).map((item) => ({
        itemId: item.itemId,
        amount: item.amount,
      })),
    });

    downloadMaterialsCsv(csv, 'ffxiv-多物品製作樹物品清單.csv');
    setExportStatus('已下載 CSV');
    window.setTimeout(() => setExportStatus(null), 2000);
  };

  // Handle drag to scroll
  const handleMouseDown = useCallback((e) => {
    if (!scrollContainerRef.current || !hasHorizontalScroll) return;
    
    const target = e.target;
    if (
      target.closest('button, a, input, [data-item-id], img, svg, path') ||
      target.tagName === 'BUTTON' ||
      target.tagName === 'A' ||
      target.tagName === 'INPUT' ||
      target.tagName === 'IMG' ||
      target.tagName === 'SVG' ||
      target.tagName === 'PATH' ||
      target.closest('.cursor-pointer')
    ) {
      return;
    }

    setIsDragging(true);
    setDragStartX(e.clientX);
    setDragStartScrollLeft(scrollContainerRef.current.scrollLeft);
    e.preventDefault();
    e.stopPropagation();
  }, [hasHorizontalScroll]);

  const handleDragMove = useCallback((e) => {
    if (!isDragging || !scrollContainerRef.current) return;
    
    const deltaX = e.clientX - dragStartX;
    scrollContainerRef.current.scrollLeft = dragStartScrollLeft - deltaX;
    e.preventDefault();
    e.stopPropagation();
  }, [isDragging, dragStartX, dragStartScrollLeft]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  useEffect(() => {
    if (isDragging) {
      document.addEventListener('mousemove', handleDragMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = 'grabbing';
      document.body.style.userSelect = 'none';
      
      return () => {
        document.removeEventListener('mousemove', handleDragMove);
        document.removeEventListener('mouseup', handleMouseUp);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      };
    }
  }, [isDragging, handleDragMove, handleMouseUp]);

  if (!isOpen && !standalone && !embedded) return null;
  const inPage = standalone || embedded;

  return (
    <div 
      className={embedded ? 'min-w-0' : standalone
        ? 'min-h-screen bg-slate-900 flex flex-col'
        : 'fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4'}
      onClick={inPage ? undefined : handleBackdropClick}
    >
      <div 
        className={embedded ? 'w-full min-w-0 flex flex-col' : standalone
          ? 'bg-slate-800 w-full min-h-screen flex flex-col'
          : 'bg-slate-800 rounded-lg border border-purple-500/50 shadow-xl max-w-6xl w-full max-h-[90vh] overflow-y-auto flex flex-col'}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center gap-3 p-4 flex-shrink-0">
          <div className="flex items-center gap-3 shrink-0">
            <h3 className="text-lg font-semibold text-ffxiv-gold flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
              </svg>
              多物品組合樹
            </h3>
            {!inPage && selectedServerOption && (
              <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-purple-900/40 border border-purple-500/30 text-xs">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
                </svg>
                <span className="text-purple-300">{serverDisplayName}</span>
              </div>
            )}
          </div>
          {standalone && serverSelector && (
            <div className="order-3 w-full min-w-0 sm:order-2 sm:w-auto sm:flex-1 sm:px-2">
              {serverSelector}
            </div>
          )}
          <div className="ml-auto flex items-center gap-2 order-2 sm:order-3">
            {isLoadingPrices && <span className="text-xs text-slate-400" role="status">查價中…</span>}
            <button
              type="button"
              onClick={handleExportMaterials}
              disabled={isLoadingNames || !combinedTree}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                isLoadingNames || !combinedTree
                  ? 'cursor-not-allowed border-slate-700/50 bg-slate-800/40 text-slate-500 opacity-70'
                  : exportStatus
                    ? 'border-green-400/50 bg-green-500/10 text-green-300'
                    : 'border-slate-600/40 bg-slate-800/60 text-gray-400 hover:border-ffxiv-gold/40 hover:text-ffxiv-gold'
              }`}
              title={isLoadingNames ? '請等待物品名稱載入完成' : '匯出所有成品、中間製作物與基礎材料'}
            >
              {exportStatus ? (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v12m0 0l-4-4m4 4l4-4M5 21h14a2 2 0 002-2v-2M3 17v2a2 2 0 002 2" />
                </svg>
              )}
              <span>{exportStatus || '匯出全部物品'}</span>
            </button>
          </div>
          {!inPage && (
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-white transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {error && (
            <div className="mb-4 p-2 bg-red-900/30 border border-red-500/30 rounded text-sm text-red-400">
              {error}
            </div>
          )}

          {isLoadingNames ? (
            <div className="flex items-center justify-center py-8">
              <div className="flex flex-col items-center gap-2">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-ffxiv-gold"></div>
                <span className="text-gray-400">載入中...</span>
              </div>
            </div>
          ) : combinedTree ? (
            <div 
              ref={scrollContainerRef}
              className={`overflow-x-auto pb-2 relative ${hasHorizontalScroll && !isDragging ? 'cursor-grab' : ''} ${isDragging ? 'cursor-grabbing' : ''}`}
              onMouseDown={handleMouseDown}
              onMouseLeave={() => {
                if (isDragging) {
                  setIsDragging(false);
                }
              }}
            >
              <div className="flex justify-center min-w-min py-4">
                <CombinedTreeNode
                  combinedNode={combinedTree}
                  itemNames={itemNames}
                  itemPrices={itemPrices}
                  queriedItemIds={queriedItemIds}
                  onItemClick={handleItemClick}
                  onOpenObtainMethods={setObtainItemId}
                  isDcQuery={isDcQuery}
                  rootQuantities={rootQuantities}
                  onQuantityChange={embedded ? undefined : handleQuantityChange}
                />
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center py-8 text-gray-400">
              無物品列表
            </div>
          )}
        </div>

        {obtainItemId && (
          <TreeObtainMethodsDialog
            key={obtainItemId}
            itemId={obtainItemId}
            itemName={itemNames[obtainItemId]}
            onClose={() => setObtainItemId(null)}
            onItemClick={handleItemClick}
          />
        )}

        {/* Legend */}
        <div className={`border-t border-purple-500/20 p-4 flex-shrink-0 ${standalone ? 'sticky bottom-0 bg-slate-800' : ''}`}>
          <div className="flex flex-wrap gap-4 text-xs text-gray-400">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded bg-slate-800/60 border border-purple-500/30"></div>
              <span>材料</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-green-400 font-semibold">價格</span>
              <span>= {isDcQuery ? '最低價' : '平均價'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
              <span>= 複製名稱</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
