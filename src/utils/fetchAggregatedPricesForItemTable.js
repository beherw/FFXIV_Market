/**
 * Batch-fetch Universalis aggregated API and map into ItemTable / SearchResultsTable state shape.
 * Shared by MSQ-style pages and Company Craft list (same response parsing as MSQPriceChecker).
 */

import { fetchAggregated } from '../services/universalis';

function quoteDetails(item, isDCQuery) {
  const scoped = (quote) => isDCQuery ? quote?.dc ?? quote?.world : quote?.world;
  const qualities = [item.nq, item.hq];
  const listing = qualities.map(data => scoped(data?.minListing))
    .filter(quote => Number.isFinite(quote?.price))
    .sort((a, b) => a.price - b.price)[0];
  const sale = qualities.map(data => scoped(data?.recentPurchase))
    .filter(quote => Number.isFinite(quote?.price) && Number.isFinite(quote?.timestamp))
    .sort((a, b) => b.timestamp - a.timestamp)[0];
  return { listingWorldId: listing?.worldId, latestSale: sale };
}

/**
 * @param {object} params
 * @param {{ section: string, dcObj?: { worlds?: unknown[] } }} params.selectedWorld
 * @param {string|number} params.selectedServerOption
 * @param {number[]} params.itemIdsToQuery - tradeable IDs to request
 * @param {number[]} params.finalItemIds - all item IDs to mark tradability for
 * @param {(msg: string, type?: string) => void} [params.addToast]
 * @param {boolean} [params.includeQuoteDetails]
 * @param {AbortSignal} [params.signal]
 * @param {(partial: object) => void} [params.onProgress] - called with the results so far after each batch
 * @returns {Promise<{ itemVelocities: Object, itemAveragePrices: Object, itemMinListings: Object, itemRecentPurchases: Object, itemTradability: Object, failedItemIds: number[], itemQuoteDetails: Object }>}
 */
export async function fetchAggregatedPricesForItemTable({
  selectedWorld,
  selectedServerOption,
  itemIdsToQuery,
  finalItemIds,
  addToast,
  onProgress,
  signal,
  includeQuoteDetails = false,
}) {
  const empty = {
    itemVelocities: {},
    itemAveragePrices: {},
    itemMinListings: {},
    itemRecentPurchases: {},
    itemTradability: {},
    failedItemIds: [],
    itemQuoteDetails: {},
  };

  if (!selectedWorld || !selectedServerOption) {
    if (addToast) addToast('請選擇伺服器', 'warning');
    return empty;
  }

  const isDCQuery = selectedServerOption === selectedWorld.section;
  const queryTarget = isDCQuery ? selectedWorld.section : selectedServerOption;

  // Universalis response time grows with batch size (~0.4s + ~18ms/item). A small first batch puts
  // prices on the first rows quickly; the rest go in mid-size batches, a few at a time.
  const FIRST_BATCH_SIZE = 20;
  const batchSize = 50;
  const allVelocities = {};
  const allAveragePrices = {};
  const allMinListings = {};
  const allRecentPurchases = {};
  const allTradability = {};
  const failedItemIds = [];
  const itemQuoteDetails = {};

  const batches = [];
  if (itemIdsToQuery.length > 0) batches.push(itemIdsToQuery.slice(0, FIRST_BATCH_SIZE));
  for (let i = FIRST_BATCH_SIZE; i < itemIdsToQuery.length; i += batchSize) {
    batches.push(itemIdsToQuery.slice(i, i + batchSize));
  }
  const snapshot = () => ({
    itemVelocities: { ...allVelocities },
    itemAveragePrices: { ...allAveragePrices },
    itemMinListings: { ...allMinListings },
    itemRecentPurchases: { ...allRecentPurchases },
    itemTradability: { ...allTradability },
  });

  const processBatch = async (batch) => {
    try {
      const data = await fetchAggregated(queryTarget, batch, { signal });
      if (data && data.results) {
        data.results.forEach((item) => {
          const itemId = item.itemId;
          if (includeQuoteDetails) itemQuoteDetails[itemId] = quoteDetails(item, isDCQuery);

          const getValue = (nqData, hqData, field) => {
            const nqWorld = nqData?.world?.[field];
            const hqWorld = hqData?.world?.[field];
            const nqDc = nqData?.dc?.[field];
            const hqDc = hqData?.dc?.[field];

            const nqValue = isDCQuery
              ? (nqDc !== undefined ? nqDc : nqWorld)
              : (nqWorld !== undefined ? nqWorld : undefined);
            const hqValue = isDCQuery
              ? (hqDc !== undefined ? hqDc : hqWorld)
              : (hqWorld !== undefined ? hqWorld : undefined);

            if (field === 'quantity') {
              if (nqValue !== undefined || hqValue !== undefined) {
                return (nqValue || 0) + (hqValue || 0);
              }
            } else {
              if (nqValue !== undefined && hqValue !== undefined) {
                return Math.min(nqValue, hqValue);
              }
              if (hqValue !== undefined) return hqValue;
              if (nqValue !== undefined) return nqValue;
            }
            return null;
          };

          const velocity = getValue(
            item.nq?.dailySaleVelocity,
            item.hq?.dailySaleVelocity,
            'quantity'
          );

          let averagePrice = null;
          if (!isDCQuery) {
            const nqWorld = item.nq?.averageSalePrice?.world?.price;
            const hqWorld = item.hq?.averageSalePrice?.world?.price;
            const nqDc = item.nq?.averageSalePrice?.dc?.price;
            const hqDc = item.hq?.averageSalePrice?.dc?.price;

            const nqValue = nqWorld !== undefined ? nqWorld : nqDc;
            const hqValue = hqWorld !== undefined ? hqWorld : hqDc;

            if (nqValue !== undefined && hqValue !== undefined) {
              averagePrice = Math.min(nqValue, hqValue);
            } else if (hqValue !== undefined) {
              averagePrice = hqValue;
            } else if (nqValue !== undefined) {
              averagePrice = nqValue;
            }
          } else {
            averagePrice = getValue(
              item.nq?.averageSalePrice,
              item.hq?.averageSalePrice,
              'price'
            );
          }

          const minListingPrice = getValue(
            item.nq?.minListing,
            item.hq?.minListing,
            'price'
          );

          const recentPurchasePrice = getValue(
            item.nq?.recentPurchase,
            item.hq?.recentPurchase,
            'price'
          );

          let minListing = null;
          if (minListingPrice !== null && minListingPrice !== undefined) {
            if (!isDCQuery) {
              const nqWorldPrice = item.nq?.minListing?.world?.price;
              const hqWorldPrice = item.hq?.minListing?.world?.price;

              let selectedData = null;
              if (nqWorldPrice !== undefined && hqWorldPrice !== undefined) {
                selectedData =
                  hqWorldPrice <= nqWorldPrice
                    ? item.hq?.minListing?.world
                    : item.nq?.minListing?.world;
              } else if (hqWorldPrice !== undefined) {
                selectedData = item.hq?.minListing?.world;
              } else if (nqWorldPrice !== undefined) {
                selectedData = item.nq?.minListing?.world;
              }

              const region = selectedData?.region;
              minListing = { price: minListingPrice };
              if (region !== undefined) {
                minListing.region = region;
              }
            } else {
              minListing = minListingPrice;
            }
          }

          let recentPurchase = null;
          if (recentPurchasePrice !== null && recentPurchasePrice !== undefined) {
            if (!isDCQuery) {
              const nqWorldPrice = item.nq?.recentPurchase?.world?.price;
              const hqWorldPrice = item.hq?.recentPurchase?.world?.price;

              let selectedData = null;
              if (nqWorldPrice !== undefined && hqWorldPrice !== undefined) {
                selectedData =
                  hqWorldPrice <= nqWorldPrice
                    ? item.hq?.recentPurchase?.world
                    : item.nq?.recentPurchase?.world;
              } else if (hqWorldPrice !== undefined) {
                selectedData = item.hq?.recentPurchase?.world;
              } else if (nqWorldPrice !== undefined) {
                selectedData = item.nq?.recentPurchase?.world;
              }

              const region = selectedData?.region;
              recentPurchase = { price: recentPurchasePrice };
              if (region !== undefined) {
                recentPurchase.region = region;
              }
            } else {
              recentPurchase = recentPurchasePrice;
            }
          }

          if (velocity !== null && velocity !== undefined) {
            allVelocities[itemId] = velocity;
          }
          if (averagePrice !== null && averagePrice !== undefined) {
            allAveragePrices[itemId] = Math.round(averagePrice);
          }
          if (minListing !== null && minListing !== undefined) {
            allMinListings[itemId] = minListing;
          }
          if (recentPurchase !== null && recentPurchase !== undefined) {
            allRecentPurchases[itemId] = recentPurchase;
          }
          allTradability[itemId] = true;
        });
      }

      batch.forEach((itemId) => {
        if (!Object.prototype.hasOwnProperty.call(allTradability, itemId)) {
          allTradability[itemId] = false;
        }
      });
    } catch (error) {
      if (signal?.aborted) return;
      failedItemIds.push(...batch);
      console.error('Error fetching market data:', error);
      batch.forEach((itemId) => {
        if (!Object.prototype.hasOwnProperty.call(allTradability, itemId)) {
          allTradability[itemId] = false;
        }
      });
    }
  };

  // Run batches a few at a time instead of one after another: a 400-item list takes about one
  // round trip instead of four
  const CONCURRENCY = 4;
  let nextBatch = 0;
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, batches.length) }, async () => {
      while (nextBatch < batches.length && !signal?.aborted) {
        await processBatch(batches[nextBatch++]);
        if (!signal?.aborted && onProgress) onProgress(snapshot());
      }
    })
  );

  finalItemIds.forEach((itemId) => {
    if (!itemIdsToQuery.includes(itemId)) {
      allTradability[itemId] = false;
    }
  });

  return {
    itemVelocities: allVelocities,
    itemAveragePrices: allAveragePrices,
    itemMinListings: allMinListings,
    itemRecentPurchases: allRecentPurchases,
    itemTradability: allTradability,
    failedItemIds,
    itemQuoteDetails,
  };
}
