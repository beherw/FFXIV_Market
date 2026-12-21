export const HOUSE_SIZES = [
  { id: 'S', label: '小型', part: '小屋' },
  { id: 'M', label: '中型', part: '公館' },
  { id: 'L', label: '大型', part: '別墅' },
];

export const WHEEL_GROUPS = [
  {
    label: '經驗值',
    effects: {
      教練: '討伐經驗值提高',
      修練: '採集經驗值提高',
      鍛鍊: '製作經驗值提高',
      特訓: '搭檔經驗值提高',
      新兵: '鼓勵新人',
    },
  },
  {
    label: '採集與製作',
    effects: {
      達識: '獲得力提高',
      博識: '鑑別力提高',
      名匠: '作業精度提高',
      巨匠: '加工精度提高',
      精煉: '精煉度增加量提高',
    },
  },
  {
    label: '貨幣與戰績',
    effects: { 戰績: 'PvP 戰績提高', 軍功: '軍票提高', 遊戲: '金碟幣提高' },
  },
  {
    label: '日常便利',
    effects: { 美食: '食物效果時間延長', 耐久: '裝備損耗降低', 疾風: '城內衝刺效果時間延長', 旅人: '傳送優惠' },
  },
];

// Verified against the Traditional Chinese item descriptions for the craftable stands.
const STAND_SLOTS = {
  9462: [1, 1, 0],
  9463: [1, 1, 1],
  9464: [2, 1, 1],
  9465: [2, 2, 1],
  9466: [3, 2, 1],
};

function groupVariants(items, describe) {
  const groups = new Map();
  for (const item of items) {
    const entry = describe(item);
    if (!groups.has(entry.key)) groups.set(entry.key, { ...entry, variants: [] });
    groups.get(entry.key).variants.push({ ...item, variant: entry.variant, order: entry.order });
  }
  return [...groups.values()].map(group => ({
    ...group,
    variants: group.variants.sort((a, b) => a.order - b.order),
  }));
}

export function groupHouseExteriors(items) {
  return groupVariants(items, item => {
    const name = item.nameTW.replace(/外牆$/, '');
    const index = HOUSE_SIZES.findIndex(size => name.startsWith(size.label) || name.endsWith(size.part));
    const size = HOUSE_SIZES[index];
    const style = size
      ? name.startsWith(size.label) ? name.slice(size.label.length) : name.slice(0, -size.part.length)
      : name;
    return { key: style, title: style, variant: size?.id ?? '', order: index };
  }).sort((a, b) => a.title.localeCompare(b.title, 'zh-Hant'));
}

export function groupAetherialWheels(items) {
  return groupVariants(items.filter(item => !item.nameTW.startsWith('轉輪台')), item => {
    const [, rank, effect] = item.nameTW.match(/^(\d+)級(.+)乙太轉輪$/) ?? [];
    const group = WHEEL_GROUPS.find(entry => Object.hasOwn(entry.effects, effect));
    return {
      key: effect ?? item.nameTW,
      title: group?.effects[effect] ?? effect ?? item.nameTW,
      category: group?.label ?? '其他效果',
      variant: rank ?? '',
      order: Number(rank) || 0,
    };
  }).sort((a, b) => a.title.localeCompare(b.title, 'zh-Hant'));
}

export function getWheelStands(items) {
  return items.filter(item => item.nameTW.startsWith('轉輪台')).sort((a, b) => a.id - b.id)
    .map(item => ({ ...item, slots: STAND_SLOTS[item.id] }));
}

export function describeWorkshopProject(project, items, category) {
  if (!project) return null;
  if (category === 'housing') {
    const group = groupHouseExteriors(items).find(entry => entry.variants.some(item => item.id === project.id));
    const current = group?.variants.find(item => item.id === project.id);
    const size = HOUSE_SIZES.find(entry => entry.id === current?.variant);
    return group && {
      label: '房屋尺寸',
      note: size ? `適用 ${size.id} ${size.label}房 · 整套外觀` : '整套外觀',
      variants: group.variants.map(item => ({ ...item, label: item.variant || item.nameTW })),
    };
  }
  if (category === 'wheel') {
    const stand = getWheelStands(items).find(item => item.id === project.id);
    if (stand) return {
      note: stand.slots?.map((count, index) => `${index + 1} 級 ×${count}`).join(' · '),
    };
    const group = groupAetherialWheels(items).find(entry => entry.variants.some(item => item.id === project.id));
    return group && {
      label: '切換等級',
      note: `充能後：${group.title}`,
      variants: group.variants.map(item => ({ ...item, label: item.variant ? `${item.variant} 級` : item.nameTW })),
    };
  }
  return null;
}
