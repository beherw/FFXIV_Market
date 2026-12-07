// Standalone, shareable page for a multi-item crafting tree.
import { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import MultiItemCombinedTree from './MultiItemCombinedTree';
import ServerSelector from './ServerSelector';
import TopBar from './TopBar';
import bundledServers from '../constants/universalisServers.json';
import { buildCraftingTree } from '../services/recipeDatabase';
import { getTwItemsByIds } from '../services/gameData';
import { SELECT_ITEM_MESSAGE } from '../constants/multiItemTreeWindow.js';

const SERVER_CACHE_KEY = 'universalis-servers-v1';

function readServers() {
  try {
    const cached = JSON.parse(localStorage.getItem(SERVER_CACHE_KEY) || 'null');
    if (cached?.dataCenters && cached?.worlds) return cached;
  } catch { /* use bundled server list */ }
  return bundledServers;
}

function parseItemIds(value) {
  return [...new Set((value || '').split(',').map(Number).filter(id => Number.isSafeInteger(id) && id > 0))].slice(0, 25);
}

export default function MultiItemTreeWindow() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [itemList, setItemList] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [servers] = useState(readServers);
  const [excludeCrystals] = useState(() => searchParams.get('crystals') !== '0');
  const itemIds = searchParams.get('items') || '';

  useEffect(() => {
    document.title = '多物品組合樹｜FFXIV Market';
  }, []);

  useEffect(() => {
    let cancelled = false;
    const ids = parseItemIds(itemIds);
    setIsLoading(true);
    setLoadError(false);
    if (!ids.length) {
      setItemList([]);
      setIsLoading(false);
      return () => { cancelled = true; };
    }
    (async () => {
      try {
        const names = await getTwItemsByIds(ids);
        const trees = await Promise.all(ids.map(async id => ({
          itemId: id,
          name: names?.[id]?.tw || `物品 ${id}`,
          tree: await buildCraftingTree(id, 1, new Set(), 0, excludeCrystals),
        })));
        if (!cancelled) setItemList(trees);
      } catch (error) {
        console.error('Failed to build shared multi-item tree:', error);
        if (!cancelled) setLoadError(true);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [itemIds, excludeCrystals]);

  const { worlds, selectedWorld, selectedServerOption } = useMemo(() => {
    const worldsMap = Object.fromEntries(servers.worlds.map(world => [world.id, world.name]));
    const serverParam = searchParams.get('server');
    const dcParam = searchParams.get('dc');
    const serverId = /^\d+$/.test(serverParam || '') ? Number(serverParam) : null;
    const dc = servers.dataCenters.find(entry => entry.name === dcParam)
      || servers.dataCenters.find(entry => serverId && entry.worlds?.includes(serverId))
      || servers.dataCenters.find(entry => entry.region?.startsWith('繁中服') && entry.worlds?.length)
      || servers.dataCenters.find(entry => entry.worlds?.length);
    const option = serverParam
      ? (serverId ?? serverParam)
      : dc?.name;
    return {
      worlds: worldsMap,
      selectedWorld: dc ? { region: dc.region || '', section: dc.name, apiName: dc.name, world: dc.worlds[0], dcObj: dc } : null,
      selectedServerOption: option || null,
    };
  }, [servers, searchParams]);

  const handleServerChange = useCallback((option) => {
    const next = new URLSearchParams(searchParams);
    next.set('server', String(option));
    if (selectedWorld?.section) next.set('dc', selectedWorld.section);
    setSearchParams(next, { replace: true });
  }, [searchParams, selectedWorld, setSearchParams]);

  // Clicking an item returns to the main window when it is still open.
  const handleItemSelect = useCallback((item) => {
    const opener = window.opener;
    if (opener && !opener.closed) {
      try {
        opener.postMessage({ type: SELECT_ITEM_MESSAGE, itemId: item.id }, window.location.origin);
        opener.focus();
        return true;
      } catch { /* opener is no longer available */ }
    }
    navigate(`/item/${item.id}`);
    return true;
  }, [navigate]);

  const handleSearch = useCallback((query) => {
    const trimmed = query?.trim();
    if (trimmed) navigate(`/search?q=${encodeURIComponent(trimmed)}`);
  }, [navigate]);

  const serverSelector = (
    <ServerSelector
      datacenters={servers.dataCenters}
      worlds={worlds}
      selectedWorld={selectedWorld}
      onWorldChange={() => {}}
      selectedServerOption={selectedServerOption}
      onServerOptionChange={handleServerChange}
    />
  );

  let pageContent;
  if (isLoading) pageContent = <div className="min-h-[60vh] flex items-center justify-center text-gray-300">正在建立多物品組合樹…</div>;
  else if (loadError) pageContent = <div className="min-h-[60vh] flex items-center justify-center text-red-300">組合樹載入失敗，請重新整理頁面。</div>;
  else if (!itemList.length) pageContent = <div className="min-h-[60vh] flex items-center justify-center text-gray-400">網址缺少有效的物品 ID，請從多物品組合樹清單重新生成。</div>;
  else pageContent = (
    <MultiItemCombinedTree
      standalone
      itemList={itemList}
      selectedServerOption={selectedServerOption}
      selectedWorld={selectedWorld}
      worlds={worlds}
      onItemSelect={handleItemSelect}
      excludeCrystals={excludeCrystals}
      serverSelector={serverSelector}
    />
  );

  return (
    <div className="min-h-screen bg-slate-900" style={{ paddingTop: 'var(--topbar-height, 56px)' }}>
      <TopBar
        onSearch={handleSearch}
        searchText={searchText}
        setSearchText={setSearchText}
        showNavigationButtons
        isServerDataLoaded
        selectedDcName={selectedWorld?.section || ''}
        onItemSelect={handleItemSelect}
      />
      {pageContent}
    </div>
  );
}
