import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import ItemImage from './ItemImage';
import CopyItemNameButton from './CopyItemNameButton';
import WorkshopSelect from './WorkshopSelect';
import WorkshopServerSelect from './WorkshopServerSelect';
import VesselConfigurations from './VesselConfigurations';
import WorkshopMarketQuote from './WorkshopMarketQuote';
import TreeCrystalToggle from './TreeCrystalToggle';
import '../styles/SubmarineMaterials.css';
import { buildCraftingTree, loadRecipeDatabase } from '../services/recipeDatabase';
import { getTwItemsByIds } from '../services/gameData';
import { loadWorkshopMarketQuotes } from '../services/workshopMarket';
import { downloadMaterialsCsv, formatMaterialsCsv } from '../utils/craftingMaterialsExport';
import { generateItemUrl } from '../utils/urlSlug';
import { buildCompanyCraftMaterialPlan } from '../utils/companyCraftMaterials';
import { COMPANY_CRAFT_VESSELS, describeVesselParts, getVesselSelection } from '../utils/companyCraftVessels';
import { MULTI_ITEM_TREE_PATH } from '../constants/multiItemTreeWindow';

const MultiItemCombinedTree = lazy(() => import('./MultiItemCombinedTree'));
const CraftingTree = lazy(() => import('./CraftingTree'));

const VIEWS = [
  { id: 'parts', label: '部件明細' },
  { id: 'tree', label: '製作樹' },
];
const NUMBER = new Intl.NumberFormat('zh-TW');
const CONTROL = 'submarine-action';
const PANEL = 'submarine-panel';

function materialRows(amounts, names) {
  return [...amounts].map(([id, amount]) => ({ id, amount, name: names[id] || `物品 ${id}` }))
    .sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));
}

async function loadMaterials(partIds, count, signal) {
  const { byResult } = await loadRecipeDatabase();
  const plan = buildCompanyCraftMaterialPlan(partIds, byResult, count);
  const ids = [...plan.delivery.keys()];
  const items = await getTwItemsByIds(ids, signal, { includeEquipLevel: false });
  const names = Object.fromEntries(ids.map(id => [id, items[id]?.tw || `物品 ${id}`]));
  return { ...plan, names, materialIds: ids };
}

function MaterialName({ row, query, addToast }) {
  return (
    <span className="submarine-material-name">
      <Link to={generateItemUrl(row.id, row.name) + query} className="submarine-material-link">
        <ItemImage itemId={row.id} alt="" className="submarine-material-icon" />
        <span>{row.name}</span>
      </Link>
      <CopyItemNameButton
        text={row.name}
        onCopy={() => addToast?.('已複製物品名稱', 'success')}
        onError={() => addToast?.('複製失敗', 'error')}
      />
    </span>
  );
}

function EmbeddedMaterialTree({ parts, count, selectedServerOption, selectedWorld, worlds, excludeCrystals, onExcludeCrystalsChange }) {
  const navigate = useNavigate();
  const [result, setResult] = useState(null);
  const [retry, setRetry] = useState(0);
  const [selectedPart, setSelectedPart] = useState(0);
  const outputs = useMemo(() => parts.filter(part => part.id), [parts]);
  const partId = outputs.length === 1 ? outputs[0].id : selectedPart;
  const activePartId = outputs.some(part => part.id === partId) ? partId : 0;

  useEffect(() => {
    let cancelled = false;
    const selected = activePartId ? outputs.filter(part => part.id === activePartId) : outputs;
    Promise.all(selected.map(async part => ({
      itemId: part.id,
      name: part.name,
      quantity: count,
      tree: await buildCraftingTree(part.id, 1, new Set(), 0, excludeCrystals),
    }))).then(itemList => {
      if (!cancelled) setResult({ outputs, activePartId, count, excludeCrystals, itemList });
    }).catch(error => {
      if (cancelled) return;
      console.error('Failed to build workshop material tree', error);
      setResult({ outputs, activePartId, count, excludeCrystals, failed: true });
    });
    return () => { cancelled = true; };
  }, [outputs, activePartId, count, excludeCrystals, retry]);

  const current = result?.outputs === outputs && result.activePartId === activePartId &&
    result.count === count && result.excludeCrystals === excludeCrystals ? result : null;
  const treeQuery = new URLSearchParams({ items: outputs.map(part => part.id).join(',') });
  if (!excludeCrystals) treeQuery.set('crystals', '0');
  if (selectedServerOption) treeQuery.set('server', String(selectedServerOption));
  if (selectedWorld?.section) treeQuery.set('dc', selectedWorld.section);
  const treeProps = {
    selectedServerOption,
    selectedWorld,
    worlds,
    excludeCrystals,
    onItemSelect: item => {
      const query = selectedServerOption ? `?${new URLSearchParams({ server: String(selectedServerOption) })}` : '';
      navigate(generateItemUrl(item.id, item.nameTW || item.name) + query);
    },
  };

  return (
    <>
      <div className="submarine-tree-controls">
        <div className="submarine-actions">
          {outputs.length > 1 && (
            <label className="submarine-filter">
              查看
              <WorkshopSelect aria-label="選擇製作樹部件" value={activePartId} onChange={event => setSelectedPart(Number(event.target.value))}>
                <option value={0}>整套組合</option>
                {outputs.map(part => <option key={part.id} value={part.id}>{part.name}</option>)}
              </WorkshopSelect>
            </label>
          )}
          <TreeCrystalToggle excludeCrystals={excludeCrystals} onExcludeCrystalsChange={onExcludeCrystalsChange} />
        </div>
        {!activePartId && count === 1 && (
          <Link className={CONTROL} to={`${MULTI_ITEM_TREE_PATH}?${treeQuery}`}>在獨立頁面查看</Link>
        )}
      </div>
      {current?.failed ? (
        <p className="submarine-empty" role="alert">
          無法建立製作樹。 <button type="button" className={CONTROL} onClick={() => { setResult(null); setRetry(attempt => attempt + 1); }}>重試</button>
        </p>
      ) : !current || !selectedServerOption ? <p className="submarine-empty" role="status">建立製作樹中…</p> : (
        <Suspense fallback={<p className="submarine-empty" role="status">載入製作樹中…</p>}>
          {activePartId ? (
            <CraftingTree key={activePartId} tree={current.itemList[0].tree} fixedRootQuantity={count} {...treeProps} />
          ) : (
            <MultiItemCombinedTree embedded itemList={current.itemList} {...treeProps} />
          )}
        </Suspense>
      )}
    </>
  );
}

function PartMaterials({ part, singleOutput, materials, prices, query, worlds, scope, addToast }) {
  const rows = materialRows(materials.byPart.get(part.id), materials.names);
  return (
    <section className="submarine-part-detail">
      {!singleOutput && (
        <h3>
          <ItemImage itemId={part.id} alt="" className="submarine-material-icon" />
          <span>{part.name}</span>
        </h3>
      )}
      <ul>
        {rows.map(row => (
          <li key={row.id}>
            <div className="submarine-part-material">
              <MaterialName row={row} query={query} addToast={addToast} />
              <span className="submarine-material-amount" aria-label={`需要 ${NUMBER.format(row.amount)} 個`}>×{NUMBER.format(row.amount)}</span>
            </div>
            <WorkshopMarketQuote row={row} prices={prices} worlds={worlds} scope={scope} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function CompanyCraftPlanner({
  selectedWorld, selectedServerOption, worlds, onServerOptionChange, addToast, workshopProject,
  workshopCategory, workshopProjectInfo, onWorkshopProjectChange, workshopBackQuery, excludeCrystals, onExcludeCrystalsChange,
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const vessel = COMPANY_CRAFT_VESSELS[workshopCategory] ?? COMPANY_CRAFT_VESSELS.submarine;
  const isSubmarine = workshopCategory === 'submarine';
  const partParam = searchParams.get('parts');
  const projectId = workshopProject?.id;
  const projectName = workshopProject?.nameTW;
  const count = Math.max(1, Math.min(99, Number.parseInt(searchParams.get('count'), 10) || 1));
  const partIds = useMemo(() => projectId ? [projectId] : getVesselSelection(vessel, partParam), [projectId, vessel, partParam]);
  const parts = useMemo(() => projectId ? [{ id: projectId, name: projectName }] : describeVesselParts(vessel, partIds), [projectId, projectName, vessel, partIds]);
  const activeParts = parts.filter(part => part.id);
  const code = projectId || !isSubmarine ? '' : parts.map(part => part.code.length === 1 ? part.code : `${part.code} `).join('').trim();
  const [view, setView] = useState('parts');
  const [copyResult, setCopyResult] = useState(null);
  const [materialResult, setMaterialResult] = useState(null);
  const [priceResult, setPriceResult] = useState(null);
  const [materialAttempts, setMaterialAttempts] = useState(0);
  const [priceAttempts, setPriceAttempts] = useState(0);
  const configKey = count === 1 ? partIds.join(',') : `${partIds.join(',')};${count}`;
  const materials = materialResult?.configKey === configKey ? materialResult.data : null;
  const materialsFailed = materialResult?.configKey === configKey && materialResult.failed;
  const priceScope = selectedWorld && selectedServerOption ? selectedServerOption : null;
  const quoteIds = useMemo(() => {
    if (!materials || view === 'tree') return undefined;
    return projectId ? [...new Set([...materials.materialIds, projectId])] : materials.materialIds;
  }, [materials, view, projectId]);
  const prices = priceResult?.quoteIds === quoteIds && priceResult?.scope === priceScope ? priceResult : null;
  const visibleCopyResult = copyResult?.configKey === configKey && copyResult?.view === view ? copyResult.message : null;

  useEffect(() => {
    const controller = new AbortController();
    loadMaterials(partIds, count, controller.signal).then(data => {
      if (!controller.signal.aborted) setMaterialResult({ configKey, data });
    }).catch(error => {
      if (controller.signal.aborted) return;
      console.error('Failed to load submarine materials', error);
      setMaterialResult({ configKey, failed: true });
    });
    return () => controller.abort();
  }, [partIds, count, configKey, materialAttempts]);

  useEffect(() => {
    if (!quoteIds?.length || !priceScope) return undefined;
    const controller = new AbortController();
    (async () => {
      try {
        const quotes = await loadWorkshopMarketQuotes({ ids: quoteIds, selectedWorld, scope: priceScope, signal: controller.signal });
        if (!controller.signal.aborted) setPriceResult({ quoteIds, scope: priceScope, ...quotes });
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error('Failed to load submarine material prices', error);
        setPriceResult({ quoteIds, scope: priceScope, failed: true });
      }
    })();
    return () => controller.abort();
  }, [quoteIds, priceScope, selectedWorld, priceAttempts]);

  const priceFailed = prices?.failed || !!prices?.failedIds?.size;
  const backQuery = new URLSearchParams(workshopBackQuery);
  backQuery.delete('project');
  backQuery.delete('count');
  if (workshopCategory === 'housing') backQuery.delete('tab');
  else backQuery.set('tab', workshopCategory);
  const workshopPath = `/company-craft${backQuery.size ? `?${backQuery}` : ''}`;

  function setParts(ids, nextCount = count) {
    setCopyResult(null);
    setSearchParams(previous => {
      const next = new URLSearchParams(previous);
      if (ids.every((id, index) => id === vessel.defaultIds[index])) next.delete('parts');
      else next.set('parts', ids.join(','));
      if (nextCount === 1) next.delete('count');
      else next.set('count', String(nextCount));
      return next;
    }, { replace: true });
  }

  function setCount(value) {
    const nextCount = Math.max(1, Math.min(99, Number.parseInt(value, 10) || 1));
    setSearchParams(previous => {
      const next = new URLSearchParams(previous);
      if (nextCount === 1) next.delete('count');
      else next.set('count', String(nextCount));
      return next;
    }, { replace: true });
  }

  const itemQuery = priceScope ? `?${new URLSearchParams({ server: String(priceScope) })}` : '';

  async function copyMaterials() {
    const title = `${projectName || `${vessel.title}${code ? ` ${code}` : ''}`} × ${count}｜材料清單`;
    const text = [title, ...materialRows(materials.delivery, materials.names).map(row => `${row.name} × ${row.amount}`)].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopyResult({ view, configKey, message: '已複製材料' });
    } catch {
      setCopyResult({ view, configKey, message: '無法複製，可改用匯出 CSV。' });
    }
  }

  function exportMaterials() {
    const outputs = activeParts.map(part => ({ itemId: part.id, amount: count }));
    const itemNames = { ...materials.names, ...Object.fromEntries(activeParts.map(part => [part.id, part.name])) };
    downloadMaterialsCsv(
      formatMaterialsCsv({ materials: materials.delivery, itemNames, outputs }),
      `ffxiv-${projectName || vessel.title}-材料清單.csv`,
    );
  }

  const countControl = (
    <label className="submarine-count">
      {projectId ? '製作數量' : '套數'}
      <input type="number" min="1" max="99" inputMode="numeric" value={count} onChange={event => setCount(event.target.value)} />
    </label>
  );

  return (
    <div className="submarine-page">
      <section className={`${PANEL} submarine-configuration`} aria-labelledby="submarine-configuration">
        <div className="submarine-heading">
          <div className="submarine-heading-name">
            {projectId && <ItemImage itemId={projectId} alt="" priority className="submarine-project-icon" />}
            <div>
              {projectId && <Link className="submarine-parent-link" to={workshopPath}>返回成品清單</Link>}
              <h2 id="submarine-configuration">{projectName || `${vessel.title}配置`}</h2>
              {workshopProjectInfo?.note && <p className="submarine-muted text-sm">{workshopProjectInfo.note}</p>}
              {projectId && (
                <div className="submarine-project-actions">
                  <Link to={generateItemUrl(projectId, projectName) + itemQuery}>成品行情與取得方式</Link>
                  <CopyItemNameButton text={projectName} onCopy={() => addToast?.('已複製物品名稱', 'success')} onError={() => addToast?.('複製失敗', 'error')} />
                </div>
              )}
            </div>
          </div>
          <div className="submarine-config-tools">
            {workshopProjectInfo?.variants?.length > 1 && (
              <label className="submarine-count">
                {workshopProjectInfo.label}
                <WorkshopSelect aria-label={workshopProjectInfo.label} value={projectId} onChange={event => {
                  const item = workshopProjectInfo.variants.find(variant => variant.id === Number(event.target.value));
                  if (item) onWorkshopProjectChange(item, { preserveCount: true });
                }}>
                  {workshopProjectInfo.variants.map(variant => <option key={variant.id} value={variant.id}>{variant.label}</option>)}
                </WorkshopSelect>
              </label>
            )}
            {!projectId && isSubmarine && <output className="submarine-code" aria-label="目前配置">{code}</output>}
            {countControl}
          </div>
        </div>

        {!projectId && (
          <>
            <div className="submarine-parts">
              {parts.map((part, index) => (
                <div key={part.slot} className="submarine-part">
                  <span className="submarine-part-label">{part.slot}</span>
                  <WorkshopSelect
                    aria-label={part.slot}
                    value={part.id}
                    onChange={event => setParts(partIds.map((id, i) => i === index ? Number(event.target.value) : id))}
                    leading={part.id ? (
                      <Link to={generateItemUrl(part.id, part.name) + itemQuery} title={part.name} aria-label={`查看${part.name}`}>
                        <ItemImage itemId={part.id} alt="" priority className="submarine-part-icon" />
                      </Link>
                    ) : <span className="submarine-part-icon submarine-empty-part" aria-hidden="true">—</span>}
                  >
                    <option value={0}>略過</option>
                    {vessel.tiers.map(tier => (
                      <option key={tier.ids[index]} value={tier.ids[index]}>{tier.label}</option>
                    ))}
                  </WorkshopSelect>
                </div>
              ))}
            </div>

            <div className="submarine-config-tools">
              <div className="submarine-presets" role="group" aria-label="常用配置">
                <span>{isSubmarine ? '常用配置' : '同級套件'}</span>
                {vessel.presets.map(preset => (
                  <button
                    key={preset.label}
                    type="button"
                    className={CONTROL}
                    aria-pressed={preset.ids.every((id, index) => id === partIds[index])}
                    title={describeVesselParts(vessel, preset.ids).map(part => part.name).join('、')}
                    onClick={() => setParts(preset.ids)}
                  >{preset.label}</button>
                ))}
              </div>
              <VesselConfigurations
                category={workshopCategory}
                partIds={partIds}
                count={count}
                suggestedName={isSubmarine && code ? `${vessel.title} ${code}` : `${vessel.title}配置`}
                onApply={setParts}
              />
            </div>
          </>
        )}
      </section>

      <section className={`${PANEL} submarine-checklist`} aria-labelledby="submarine-checklist">
        <div className="submarine-checklist-header">
          <div>
            <h2 id="submarine-checklist">製作清單</h2>
          </div>
          {materials?.delivery.size > 0 && view === 'parts' && (
            <div className="submarine-actions">
              <button type="button" className={`${CONTROL} submarine-primary`} onClick={copyMaterials}>複製材料</button>
              <button type="button" className={CONTROL} onClick={exportMaterials}>匯出 CSV</button>
            </div>
          )}
        </div>
        {visibleCopyResult && <p role="status" className="submarine-copy-status">{visibleCopyResult}</p>}
        <div className="submarine-viewbar">
          <div className="submarine-views" role="group" aria-label="材料檢視">
            {VIEWS.map(option => (
              <button
                key={option.id}
                type="button"
                aria-pressed={view === option.id}
                onClick={() => { setView(option.id); setCopyResult(null); }}
              >{projectId && option.id === 'parts' ? '材料明細' : option.label}</button>
            ))}
          </div>
          <div className="submarine-view-actions">
            {view === 'parts' && priceFailed && (
              <button type="button" className={CONTROL} onClick={() => {
                setPriceResult(null);
                setPriceAttempts(attempts => attempts + 1);
              }}>重新查價</button>
            )}
            <WorkshopServerSelect
              worlds={worlds}
              selectedWorld={selectedWorld}
              selectedServerOption={selectedServerOption}
              onServerOptionChange={onServerOptionChange}
            />
          </div>
        </div>
        {view === 'parts' && materials && (
          <div className="submarine-quote-status">
            {!!quoteIds?.length && priceScope && !prices && <span role="status">查價中…</span>}
            {projectId && prices && (
              <span className="submarine-project-quote">
                成品單價 <WorkshopMarketQuote row={{ id: projectId, name: projectName }} prices={prices} worlds={worlds} scope={priceScope} />
              </span>
            )}
          </div>
        )}

        {!activeParts.length ? (
          <p className="submarine-empty">選擇要製作的部件後，這裡會列出所需材料。</p>
        ) : materialsFailed && view === 'parts' ? (
          <div className="submarine-empty" role="alert">
            無法載入材料。
            <button type="button" className={CONTROL} onClick={() => {
              setMaterialResult(null);
              setMaterialAttempts(attempts => attempts + 1);
            }}>重試</button>
          </div>
        ) : view === 'tree' ? (
          <EmbeddedMaterialTree
            parts={parts}
            count={count}
            selectedServerOption={selectedServerOption}
            selectedWorld={selectedWorld}
            worlds={worlds}
            excludeCrystals={excludeCrystals}
            onExcludeCrystalsChange={onExcludeCrystalsChange}
          />
        ) : !materials ? (
          <p className="submarine-empty" role="status">載入材料中…</p>
        ) : (
          <div className={`submarine-part-details ${projectId ? 'is-single' : ''}`}>
            {activeParts.map(part => (
              <PartMaterials
                key={part.id}
                part={part}
                singleOutput={Boolean(projectId)}
                materials={materials}
                prices={prices}
                query={itemQuery}
                worlds={worlds}
                scope={priceScope}
                addToast={addToast}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
