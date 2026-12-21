// 部隊合建的分類入口與成品製作規劃
import { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Toast from './Toast';
import TopBar from './TopBar';
import TaxRatesModal from './TaxRatesModal';
import { getAllCompanyCraftResultItemIds } from '../services/recipeDatabase';
import { getTwItemsByIds } from '../services/gameData';
import CompanyCraftPlanner from './CompanyCraftPlanner';
import WorkshopCatalog from './WorkshopCatalog';
import { COMPANY_CRAFT_VESSELS } from '../utils/companyCraftVessels';
import { describeWorkshopProject } from '../utils/companyCraftCatalog';

const VESSEL_PART_IDS = Object.fromEntries(Object.entries(COMPANY_CRAFT_VESSELS).map(
  ([key, vessel]) => [key, new Set(vessel.tiers.flatMap(tier => tier.ids))],
));

const WORKSHOP_FILTERS = [
  { id: 'housing', label: '房屋外觀', matches: item => item.nameTW.endsWith('外牆') },
  { id: 'submarine', label: '潛水艇', matches: item => VESSEL_PART_IDS.submarine.has(item.id) },
  { id: 'airship', label: '飛空艇', matches: item => VESSEL_PART_IDS.airship.has(item.id) },
  { id: 'wheel', label: '乙太轉輪', matches: item => item.nameTW.includes('轉輪') },
];
function WorkshopTabs({ category }) {
  return (
    <nav className="workshop-tabs" aria-label="工房類別">
      {WORKSHOP_FILTERS.map(filter => (
        <Link
          key={filter.id}
          to={filter.id === 'housing' ? '/company-craft' : `/company-craft?tab=${filter.id}`}
          className={category === filter.id ? 'is-active' : undefined}
          aria-current={category === filter.id ? 'page' : undefined}
        >{filter.label}</Link>
      ))}
    </nav>
  );
}

export default function CompanyCraftItemsPage({
  excludeCrystals,
  onExcludeCrystalsChange,
  addToast,
  removeToast,
  toasts,
  worlds,
  selectedWorld,
  selectedServerOption,
  onServerOptionChange,
  isServerDataLoaded,
  onItemSelect,
  onSearch,
  searchText,
  setSearchText,
  isSearching,
  onTaxRatesClick,
  isTaxRatesModalOpen,
  setIsTaxRatesModalOpen,
  taxRates,
  isLoadingTaxRates,
  taxSelectedWorld,
  taxServerOption,
  onTaxServerOptionChange,
}) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const projectId = Number(searchParams.get('project'));
  const requestedCategory = WORKSHOP_FILTERS.find(filter => filter.id === searchParams.get('tab'));
  const showPlanner = !projectId && ['submarine', 'airship'].includes(requestedCategory?.id);
  const [items, setItems] = useState(null);
  const [listError, setListError] = useState(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const project = items?.find(item => item.id === projectId);
  const category = requestedCategory ??
    (project && WORKSHOP_FILTERS.find(filter => filter.matches(project))) ??
    WORKSHOP_FILTERS[0];
  const categoryItems = useMemo(() => (items ?? []).filter(category.matches), [category, items]);
  const projectInfo = useMemo(() => describeWorkshopProject(project, categoryItems, category.id), [project, categoryItems, category.id]);

  function selectProject(item, { preserveCount = false } = {}) {
    setSearchParams(previous => {
      const next = new URLSearchParams(previous);
      next.set('project', String(item.id));
      if (!preserveCount) next.delete('count');
      return next;
    });
  }

  useEffect(() => {
    if (showPlanner || items) return undefined;
    const controller = new AbortController();
    (async () => {
      try {
        const ids = await getAllCompanyCraftResultItemIds();
        if (controller.signal.aborted) return;
        const names = await getTwItemsByIds(ids, controller.signal, { includeEquipLevel: false });
        if (controller.signal.aborted) return;
        setItems(ids.map(id => ({ id, nameTW: names[id]?.tw?.trim() || `物品 ${id}` })));
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error('Failed to load company craft items', error);
        setListError('無法載入部隊合建物品。');
      }
    })();
    return () => controller.abort();
  }, [showPlanner, items, loadAttempt]);

  return (
    <div className="app-shell min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 via-purple-950/30 to-slate-950 text-white">
      <TopBar
        onSearch={onSearch}
        isSearching={isSearching}
        searchText={searchText}
        setSearchText={setSearchText}
        isServerDataLoaded={isServerDataLoaded}
        selectedDcName={selectedWorld?.section}
        onItemSelect={onItemSelect}
        showNavigationButtons={true}
        activePage="company-craft"
        onCraftingInspirationClick={() => {
          setSearchText('');
          navigate('/crafting-inspiration');
        }}
        onMSQPriceCheckerClick={() => {
          setSearchText('');
          navigate('/msq-price-checker');
        }}
        onAdvancedSearchClick={() => {
          setSearchText('');
          navigate('/advanced-search');
        }}
        onTaxRatesClick={onTaxRatesClick}
      />

      <div
        className="fixed right-2 mid:right-4 left-2 mid:left-auto z-50 space-y-2 max-w-sm mid:max-w-none"
        style={{ top: 'var(--topbar-toast-offset, 92px)' }}
      >
        {toasts.map((toast) => (
          <Toast
            key={toast.id}
            message={toast.message}
            type={toast.type}
            onClose={() => removeToast(toast.id)}
          />
        ))}
      </div>

      <main className="workshop-page mx-auto max-w-7xl px-3 pb-8 sm:px-5" style={{ paddingTop: 'var(--topbar-content-offset, 96px)' }}>
        <div className="workshop-header rounded-lg border border-slate-700/50 bg-slate-800/50">
          <h1 className="px-3 pt-3 text-lg font-bold text-ffxiv-gold sm:px-4 sm:text-xl">部隊合建</h1>
          <WorkshopTabs category={category.id} />
        </div>
        {showPlanner || project ? (
          <CompanyCraftPlanner
            key={project?.id || category.id}
            workshopProject={project}
            workshopProjectInfo={projectInfo}
            onWorkshopProjectChange={selectProject}
            workshopBackQuery={searchParams.toString()}
            workshopCategory={category.id}
            excludeCrystals={excludeCrystals}
            onExcludeCrystalsChange={onExcludeCrystalsChange}
            addToast={addToast}
            selectedWorld={selectedWorld}
            selectedServerOption={selectedServerOption}
            worlds={worlds}
            onServerOptionChange={onServerOptionChange}
          />
        ) : listError ? (
          <div className="submarine-panel submarine-empty" role="alert">
            {listError}
            <button className="submarine-action" type="button" onClick={() => { setListError(null); setLoadAttempt(value => value + 1); }}>重試</button>
          </div>
        ) : !items ? (
          <p className="submarine-panel submarine-empty" role="status">載入部隊合建物品中…</p>
        ) : (
          <>
            {projectId > 0 && <p className="submarine-panel submarine-empty" role="status">找不到此合建成品。</p>}
            {(category.id === 'airship' || category.id === 'submarine') ? (
              <Link className="submarine-action" to={`/company-craft?tab=${category.id}`}>返回{category.label}配置</Link>
            ) : (
              <WorkshopCatalog
                key={category.id}
                category={category.id}
                items={categoryItems}
                selectedWorld={selectedWorld}
                selectedServerOption={selectedServerOption}
                worlds={worlds}
                onServerOptionChange={onServerOptionChange}
                onSelect={selectProject}
              />
            )}
          </>
        )}

      </main>

      <TaxRatesModal
        isOpen={isTaxRatesModalOpen}
        onClose={() => setIsTaxRatesModalOpen(false)}
        taxRates={taxRates}
        worlds={worlds}
        isLoading={isLoadingTaxRates}
        selectedWorld={taxSelectedWorld || selectedWorld}
        selectedServerOption={taxServerOption ?? selectedServerOption}
        onServerOptionChange={onTaxServerOptionChange || onServerOptionChange}
      />
    </div>
  );
}
