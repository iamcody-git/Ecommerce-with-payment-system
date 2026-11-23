export const INVENTORY_POLICY = Object.freeze({
  salesWindowDays: 10,
  fastMoverUnitsPerDay: 10,
  defaultLeadTimeDays: 7,
  defaultSafetyStock: 5,
});

export const calculateInventoryMetrics = (product, unitsSold = 0) => {
  const stock = Math.max(0, Number(product.stock) || 0);
  const leadTimeDays =
    Number.isSafeInteger(product.leadTimeDays) && product.leadTimeDays > 0
      ? product.leadTimeDays
      : INVENTORY_POLICY.defaultLeadTimeDays;
  const safetyStock =
    Number.isSafeInteger(product.safetyStock) && product.safetyStock >= 0
      ? product.safetyStock
      : INVENTORY_POLICY.defaultSafetyStock;
  const normalizedUnitsSold =
    Number.isFinite(unitsSold) && unitsSold > 0 ? unitsSold : 0;
  const averageDailyDemand =
    normalizedUnitsSold / INVENTORY_POLICY.salesWindowDays;
  const reorderPoint = Math.ceil(
    averageDailyDemand * leadTimeDays + safetyStock
  );
  const reorderRecommended = stock <= reorderPoint;

  return {
    stock,
    unitsSold: normalizedUnitsSold,
    averageDailyDemand,
    leadTimeDays,
    safetyStock,
    reorderPoint,
    recommendedReorderQuantity: reorderRecommended
      ? Math.max(1, Math.ceil(averageDailyDemand * leadTimeDays))
      : 0,
    availability: stock === 0 ? "Out of stock" : "In stock",
    reorderRecommended,
    movementSpeed:
      averageDailyDemand >= INVENTORY_POLICY.fastMoverUnitsPerDay
        ? "Fast-moving"
        : normalizedUnitsSold === 0
          ? "Slow-moving"
          : "Regular",
  };
};
