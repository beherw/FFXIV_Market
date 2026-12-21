// Part IDs are the Company Craft results. The submarine order follows common configuration codes.
const SLOTS = ['船體', '船尾', '船首', '艦橋'];
const TIERS = [
  { label: '鯊魚級', ids: [21794, 21795, 21792, 21793] },
  { label: '甲鱟級', ids: [21798, 21799, 21796, 21797] },
  { label: '鬚鯨級', ids: [22528, 22529, 22526, 22527] },
  { label: '腔棘魚級', ids: [23905, 23906, 23903, 23904] },
  { label: '希爾德拉級', ids: [24346, 24347, 24344, 24345] },
  { label: '鯊魚改級', ids: [24350, 24351, 24348, 24349] },
  { label: '甲鱟改級', ids: [24354, 24355, 24352, 24353] },
  { label: '鬚鯨改級', ids: [24358, 24359, 24356, 24357] },
  { label: '腔棘魚改級', ids: [24362, 24363, 24360, 24361] },
  { label: '希爾德拉改級', ids: [24366, 24367, 24364, 24365] },
];
const PRESETS = ['1111', '1121', '1122', '1123', '3113', '3122', '3124'];

const AIRSHIP_SLOTS = ['船體', '推進部件', '船首', '船尾'];
const AIRSHIP_TIERS = [
  { label: '野馬級', drive: '氣囊', ids: [10156, 10162, 10168, 10174] },
  { label: '無敵級', drive: '螺旋槳', ids: [10157, 10163, 10169, 10175] },
  { label: '企業級', drive: '氣囊', ids: [10158, 10164, 10170, 10176] },
  { label: '無敵改級', drive: '螺旋槳', ids: [10159, 10165, 10171, 10177] },
  { label: '奧德賽級', drive: '氣囊', ids: [10160, 10166, 10172, 10178] },
  { label: '塔塔諾拉級', drive: '螺旋槳', ids: [10161, 10167, 10173, 10179] },
  { label: '威爾特甘斯級', drive: '靈翼', ids: [14003, 14004, 14005, 14006] },
];

const submarine = {
  title: '潛水艇',
  slots: SLOTS,
  tiers: TIERS,
  defaultIds: TIERS[0].ids,
  presets: PRESETS.map(label => ({
    label,
    ids: [...label].map((digit, index) => TIERS[Number(digit) - 1].ids[index]),
  })),
};

const airship = {
  title: '飛空艇',
  slots: AIRSHIP_SLOTS,
  tiers: AIRSHIP_TIERS,
  defaultIds: AIRSHIP_TIERS[0].ids,
  presets: AIRSHIP_TIERS.map(({ label, ids }) => ({ label, ids })),
};

export const COMPANY_CRAFT_VESSELS = { submarine, airship };

export function getVesselPartName(vessel, tier, slotIndex) {
  return `${tier.label}${tier.drive && slotIndex === 1 ? tier.drive : vessel.slots[slotIndex]}`;
}

export function getVesselSelection(vessel, value) {
  const ids = value?.split(',') ?? [];
  return vessel.slots.map((_, index) => {
    if (ids[index] === '0') return 0;
    return vessel.tiers.find(tier => tier.ids[index] === Number(ids[index]))?.ids[index] ?? vessel.defaultIds[index];
  });
}

export function describeVesselParts(vessel, ids) {
  return ids.map((id, index) => {
    const tier = vessel.tiers.findIndex(row => row.ids[index] === id);
    return {
      id,
      slot: vessel.slots[index],
      code: tier < 0 ? '—' : tier < 5 ? String(tier + 1) : `${tier - 4}改`,
      name: tier < 0 ? '略過此部件' : getVesselPartName(vessel, vessel.tiers[tier], index),
    };
  });
}
