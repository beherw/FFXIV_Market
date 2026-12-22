import { Link } from 'react-router-dom';
import { generateItemUrl } from '../utils/urlSlug';

const NUMBER = new Intl.NumberFormat('zh-TW');
const SALE_TIME = new Intl.DateTimeFormat('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });

function getWorkshopPriceStatus(prices, id) {
  if (!prices?.marketable) return '—';
  if (prices.failedIds.has(id)) return '查價失敗';
  return prices.marketable.has(id) ? '無報價' : '不可交易';
}

export default function WorkshopMarketQuote({ row, prices, worlds, scope }) {
  const listedPrice = prices?.listings?.get(row.id);
  const price = listedPrice > 0 ? listedPrice : undefined;
  const { listingWorldId, latestSale } = prices?.details?.[row.id] ?? {};
  const worldId = listingWorldId ?? (typeof scope === 'number' ? scope : null);
  const world = worlds?.[worldId];
  const saleWorld = worlds?.[latestSale?.worldId];
  const server = worldId ?? scope;
  const query = server ? `?${new URLSearchParams({ server: String(server) })}` : '';
  const saleText = latestSale
    ? `最近成交 ${NUMBER.format(latestSale.price)} Gil · ${SALE_TIME.format(latestSale.timestamp)}${saleWorld ? ` · ${saleWorld}` : ''}`
    : '暫無近期成交';
  if (!price && !latestSale) return <span className="submarine-muted">{getWorkshopPriceStatus(prices, row.id)}</span>;

  return (
    <Link
      className="submarine-quote"
      to={generateItemUrl(row.id, row.name) + query}
      aria-label={`${row.name}行情，${price ? `最低掛牌 ${NUMBER.format(price)} Gil` : '無掛牌'}${price && world ? `，${world}` : ''}，${saleText}`}
      title={saleText}
    >
      <span>{price ? NUMBER.format(price) : getWorkshopPriceStatus(prices, row.id)}</span>
      {price && world && <small>{world}</small>}
    </Link>
  );
}
