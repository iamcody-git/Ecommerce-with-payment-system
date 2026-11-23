import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateInventoryMetrics } from "../utils/inventoryMetrics.js";

test("calculates a reorder point using sales from the configured window", () => {
  const metrics = calculateInventoryMetrics(
    { stock: 40, leadTimeDays: 7, safetyStock: 5 },
    50
  );

  assert.equal(metrics.averageDailyDemand, 5);
  assert.equal(metrics.reorderPoint, 40);
  assert.equal(metrics.reorderRecommended, true);
  assert.equal(metrics.recommendedReorderQuantity, 35);
});

test("classifies fast and slow products using the selected sales threshold", () => {
  assert.equal(
    calculateInventoryMetrics({ stock: 100 }, 100).movementSpeed,
    "Fast-moving"
  );
  assert.equal(
    calculateInventoryMetrics({ stock: 5 }, 0).movementSpeed,
    "Slow-moving"
  );
});
