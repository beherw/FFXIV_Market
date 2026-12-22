function addAmount(amounts, id, amount) {
  amounts.set(id, (amounts.get(id) ?? 0) + amount);
}

function isCompanyRecipe(recipe) {
  return recipe.companyCraft || String(recipe.id).startsWith('fc');
}

export function buildCompanyCraftMaterialPlan(partIds, byResult, count = 1) {
  const delivery = new Map();
  const byPart = new Map();

  for (const id of partIds.filter(Boolean)) {
    const recipe = byResult.get(id)?.find(isCompanyRecipe);
    if (!recipe?.ingredients?.length) throw new Error(`Missing Company Craft recipe for ${id}`);
    const amounts = new Map();
    for (const { id: materialId, amount } of recipe.ingredients) {
      addAmount(delivery, materialId, amount * count);
      addAmount(amounts, materialId, amount * count);
    }
    byPart.set(id, amounts);
  }

  return { delivery, byPart };
}
