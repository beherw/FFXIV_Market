import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ItemImage from './ItemImage';
import WorkshopSelect from './WorkshopSelect';
import WorkshopServerSelect from './WorkshopServerSelect';
import WorkshopMarketQuote from './WorkshopMarketQuote';
import { loadWorkshopMarketQuotes } from '../services/workshopMarket';
import { getWheelStands, groupAetherialWheels, groupHouseExteriors, HOUSE_SIZES, WHEEL_GROUPS } from '../utils/companyCraftCatalog';

const EXTERIOR_GALLERY = 'https://ffxiv.consolegameswiki.com/wiki/Exterior_Wall_Gallery';

function VariantRow({ item, label, onSelect, quoteProps }) {
  return (
    <li className="workshop-card-option">
      <button
        type="button"
        className="workshop-option-button"
        aria-label={`查看${item.nameTW}材料`}
        title={item.nameTW}
        onClick={() => onSelect(item)}
      >
        <span>{label || item.nameTW}</span>
        <span className="workshop-option-arrow" aria-hidden="true">›</span>
      </button>
      <WorkshopMarketQuote row={{ id: item.id, name: item.nameTW }} {...quoteProps} />
    </li>
  );
}

function CatalogCard({ title, note, iconId, children }) {
  return (
    <article className="workshop-catalog-card">
      <div className="workshop-card-heading">
        <ItemImage itemId={iconId} alt="" className="workshop-card-icon" />
        <div>
          <h3>{title}</h3>
          {note && <p>{note}</p>}
        </div>
      </div>
      <ul className="workshop-card-options">{children}</ul>
    </article>
  );
}

export default function WorkshopCatalog({
  category, items, selectedWorld, selectedServerOption, worlds, onServerOptionChange, onSelect,
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('filter') ?? '';
  const size = searchParams.get('size') ?? '';
  const rank = searchParams.get('rank') ?? '';
  const grouping = searchParams.get('effect') ?? '';
  const housing = category === 'housing';
  const stands = !housing && searchParams.get('wheel') === 'stand';
  const [priceState, setPriceState] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const scope = selectedWorld ? selectedServerOption : null;
  const quoteIds = useMemo(() => items.map(item => item.id), [items]);
  const prices = priceState?.quoteIds === quoteIds && priceState.scope === scope ? priceState : null;

  useEffect(() => {
    if (!scope || !quoteIds.length) return undefined;
    const controller = new AbortController();

    (async () => {
      try {
        const quotes = await loadWorkshopMarketQuotes({ ids: quoteIds, selectedWorld, scope, signal: controller.signal });
        if (!controller.signal.aborted) setPriceState({ quoteIds, scope, ...quotes });
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error('Failed to load workshop catalog prices', error);
        setPriceState({ quoteIds, scope, failed: true });
      }
    })();
    return () => controller.abort();
  }, [scope, quoteIds, selectedWorld, attempt]);

  const houseGroups = useMemo(() => housing ? groupHouseExteriors(items) : [], [housing, items]);
  const wheels = useMemo(() => housing ? [] : groupAetherialWheels(items), [housing, items]);
  const standItems = useMemo(() => housing ? [] : getWheelStands(items), [housing, items]);
  const term = query.trim().toLocaleLowerCase('zh-Hant');
  const matches = text => text.toLocaleLowerCase('zh-Hant').includes(term);
  const visibleHouses = houseGroups.map(group => ({
    ...group,
    variants: group.variants.filter(item => (!size || item.variant === size) && (matches(group.title) || matches(item.nameTW))),
  })).filter(group => group.variants.length);
  const visibleWheels = wheels.map(group => ({
    ...group,
    variants: group.variants.filter(item => (!rank || item.variant === rank) &&
      (!grouping || group.category === grouping) && (matches(group.title) || matches(item.nameTW))),
  })).filter(group => group.variants.length);
  const visibleStands = standItems.filter(item => matches(item.nameTW));
  const count = housing ? visibleHouses.length : stands ? visibleStands.length : visibleWheels.length;
  const quoteProps = { prices, worlds, scope };

  function setFilters(values) {
    setSearchParams(previous => {
      const next = new URLSearchParams(previous);
      for (const [key, value] of Object.entries(values)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      return next;
    }, { replace: true });
  }

  return (
    <section className="workshop-catalog" aria-labelledby="workshop-catalog-title">
      <div className="submarine-panel workshop-catalog-toolbar">
        <div className="workshop-catalog-heading">
          <div>
            <h2 id="workshop-catalog-title">{housing ? '房屋外觀' : '乙太轉輪'}</h2>
            <p>{housing ? '比較同款外牆的 S／M／L 尺寸，點尺寸查看材料。' : '依部隊增益查轉輪，或比較各轉輪台可充能的等級與數量。'}</p>
          </div>
          {housing && <a className="submarine-action" href={EXTERIOR_GALLERY} target="_blank" rel="noreferrer">外牆實景圖鑑（英文） ↗</a>}
          {!housing && (
            <div className="workshop-toggle" role="group" aria-label="轉輪種類">
              <button type="button" className="submarine-action" aria-pressed={!stands} onClick={() => setFilters({ wheel: '', filter: '' })}>效果轉輪</button>
              <button type="button" className="submarine-action" aria-pressed={stands} onClick={() => setFilters({ wheel: 'stand', filter: '' })}>轉輪台</button>
            </div>
          )}
        </div>
        <div className="workshop-catalog-controls">
          <label className="workshop-catalog-search">
            <span>{housing ? '搜尋外觀' : stands ? '搜尋轉輪台' : '搜尋效果或轉輪'}</span>
            <input
              type="search"
              value={query}
              onChange={event => setFilters({ filter: event.target.value })}
              placeholder={housing ? '例如 咖啡館、東洋城堡' : stands ? '例如 VI' : '例如 食物、軍票、鍛鍊'}
            />
          </label>
          {housing && (
            <div className="workshop-catalog-filter">
              <span>房屋尺寸</span>
              <div className="workshop-toggle" role="group" aria-label="房屋尺寸">
                <button type="button" className="submarine-action" aria-pressed={!size} onClick={() => setFilters({ size: '' })}>全部尺寸</button>
                {HOUSE_SIZES.map(entry => (
                  <button key={entry.id} type="button" className="submarine-action" aria-pressed={size === entry.id} onClick={() => setFilters({ size: entry.id })}>
                    {entry.id} {entry.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {!housing && !stands && (
            <>
              <label>
                <span>效果分類</span>
                <WorkshopSelect aria-label="效果分類" value={grouping} onChange={event => setFilters({ effect: event.target.value })}>
                  <option value="">所有效果</option>
                  {WHEEL_GROUPS.map(group => <option key={group.label} value={group.label}>{group.label}</option>)}
                  {wheels.some(group => group.category === '其他效果') && <option>其他效果</option>}
                </WorkshopSelect>
              </label>
              <label>
                <span>製作等級</span>
                <WorkshopSelect aria-label="製作等級" value={rank} onChange={event => setFilters({ rank: event.target.value })}>
                  <option value="">全部等級</option>
                  {[...new Set(wheels.flatMap(group => group.variants.map(item => item.variant)).filter(Boolean))].sort().map(level => (
                    <option key={level} value={level}>{level} 級</option>
                  ))}
                </WorkshopSelect>
              </label>
            </>
          )}
        </div>
        <div className="workshop-catalog-market">
          {prices?.failed || prices?.failedIds?.size > 0 ? (
            <button type="button" className="submarine-action" onClick={() => { setPriceState(null); setAttempt(value => value + 1); }}>重新查價</button>
          ) : scope && quoteIds.length > 0 && !prices ? <span role="status">查價中…</span> : <span>成品最低在售價</span>}
          <WorkshopServerSelect
            worlds={worlds}
            selectedWorld={selectedWorld}
            selectedServerOption={selectedServerOption}
            onServerOptionChange={onServerOptionChange}
          />
        </div>
      </div>

      <div className="workshop-catalog-results">
        <h3>{housing ? `${count} 款外觀` : stands ? `${count} 種轉輪台` : `${count} 種效果`}</h3>
        {count === 0 && <p className="submarine-panel submarine-empty">沒有符合條件的成品。</p>}
        {housing ? (
          <div className="workshop-catalog-grid">
            {visibleHouses.map(group => (
              <CatalogCard key={group.key} title={group.title} iconId={group.variants[0].id}>
                {group.variants.map(item => {
                  const option = HOUSE_SIZES.find(entry => entry.id === item.variant);
                  return <VariantRow key={item.id} item={item} label={option && `${option.id} ${option.label}`} onSelect={onSelect} quoteProps={quoteProps} />;
                })}
              </CatalogCard>
            ))}
          </div>
        ) : stands ? (
          <div className="workshop-catalog-grid workshop-stand-grid">
            {visibleStands.map(item => (
              <article key={item.id} className="workshop-catalog-card">
                <div className="workshop-card-heading">
                  <ItemImage itemId={item.id} alt="" className="workshop-card-icon" />
                  <div>
                    <h3>{item.nameTW}</h3>
                    {item.slots && <p>可同時充能 {item.slots.reduce((total, value) => total + value, 0)} 個</p>}
                  </div>
                </div>
                {item.slots && (
                  <dl className="workshop-stand-slots">
                    {item.slots.map((slots, index) => (
                      <div key={index} data-disabled={slots === 0 || undefined}><dt>{index + 1} 級</dt><dd>{slots ? `×${slots}` : '不支援'}</dd></div>
                    ))}
                  </dl>
                )}
                <ul className="workshop-card-options">
                  <VariantRow item={item} label="查看材料" onSelect={onSelect} quoteProps={quoteProps} />
                </ul>
              </article>
            ))}
          </div>
        ) : (
          <div className="workshop-catalog-wheel-groups">
            {[...WHEEL_GROUPS.map(group => group.label), '其他效果'].map(label => {
              const effects = visibleWheels.filter(group => group.category === label);
              return effects.length > 0 && (
                <section key={label}>
                  <h4>{label}</h4>
                  <div className="workshop-catalog-grid">
                    {effects.map(group => (
                      <CatalogCard key={group.key} title={group.title} note={`${group.key}乙太轉輪`} iconId={group.variants[0].id}>
                        {group.variants.map(item => (
                          <VariantRow key={item.id} item={item} label={item.variant && `${item.variant} 級`} onSelect={onSelect} quoteProps={quoteProps} />
                        ))}
                      </CatalogCard>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
