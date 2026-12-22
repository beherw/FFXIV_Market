import { getMarketItemsByIds } from './gameData';
import { fetchAggregatedPricesForItemTable } from '../utils/fetchAggregatedPricesForItemTable';

export async function loadWorkshopMarketQuotes({ ids, selectedWorld, scope, signal }) {
  const marketable = await getMarketItemsByIds(ids, signal);
  signal.throwIfAborted();
  const { itemMinListings, itemQuoteDetails, failedItemIds } = await fetchAggregatedPricesForItemTable({
    selectedWorld,
    selectedServerOption: scope,
    itemIdsToQuery: [...marketable],
    finalItemIds: ids,
    includeQuoteDetails: true,
    signal,
  });
  signal.throwIfAborted();

  const dcQuery = scope === selectedWorld.section;
  const allowed = new Set((dcQuery ? selectedWorld.dcObj?.worlds ?? [] : [scope]).map(String));
  const inScope = worldId => !worldId || !allowed.size || allowed.has(String(worldId));
  const listings = new Map();
  const details = {};

  for (const id of marketable) {
    const { listingWorldId, latestSale } = itemQuoteDetails[id] ?? {};
    const listing = itemMinListings[id];
    const price = typeof listing === 'number' ? listing : listing?.price;
    // Some aggregate responses contain a world outside the requested data center.
    if (Number.isFinite(price) && price > 0 && inScope(listingWorldId)) {
      listings.set(id, price);
    }
    details[id] = {
      listingWorldId: listings.has(id) ? listingWorldId : undefined,
      latestSale: latestSale?.price > 0 && latestSale.timestamp > 0 && inScope(latestSale.worldId) ? latestSale : undefined,
    };
  }
  return { marketable, listings, details, failedIds: new Set(failedItemIds) };
}
