import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildProductSalesHistory,
  getCompletedMonthKeys,
  getMonthKey,
} from "../utils/salesForecast.js";

test("returns the six complete UTC months before the current month", () => {
  const now = new Date("2026-12-06T11:33:31.661Z");

  assert.deepEqual(getCompletedMonthKeys(now), [
    "2026-06",
    "2026-07",
    "2026-08",
    "2026-09",
    "2026-10",
    "2026-11",
  ]);
  assert.equal(getMonthKey(now), "2026-12");
});

test("fills missing product months with zero and includes month-to-date sales", () => {
  const products = [
    { _id: "product-a", stock: 0 },
    { _id: "product-b", stock: 12 },
  ];
  const sales = [
    { _id: { productId: "product-a", month: "2026-06" }, unitsSold: 3 },
    { _id: { productId: "product-a", month: "2026-12" }, unitsSold: 2 },
    { _id: { productId: "product-b", month: "2026-11" }, unitsSold: 5 },
  ];

  assert.deepEqual(
    buildProductSalesHistory(
      products,
      sales,
      ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"],
      "2026-12"
    ),
    [
      {
        _id: "product-a",
        stock: 0,
        monthlySales: [3, 0, 0, 0, 0, 0],
        currentMonthSales: 2,
      },
      {
        _id: "product-b",
        stock: 12,
        monthlySales: [0, 0, 0, 0, 0, 5],
        currentMonthSales: 0,
      },
    ]
  );
});
