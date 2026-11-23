import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getRecommendedProducts,
  searchProducts,
} from "../utils/productSimilarity.js";

test("ranks similar products and excludes the current product", () => {
  const currentProduct = {
    _id: "1",
    name: "Vitamin C Serum",
    description: "Brightening facial serum for daily skincare",
    type: "skincare",
    brand: "dermaco",
  };
  const similarProduct = {
    _id: "2",
    name: "Vitamin C Face Serum",
    description: "Brightening skincare serum",
    type: "skincare",
    brand: "dermaco",
  };
  const unrelatedProduct = {
    _id: "3",
    name: "Hair Dryer",
    description: "Styling appliance for drying hair",
    type: "appliances",
    brand: "lotus",
  };

  assert.deepEqual(
    getRecommendedProducts(
      [currentProduct, unrelatedProduct, similarProduct],
      currentProduct
    ),
    [similarProduct]
  );
});

test("searches product type, brand, and text with cosine similarity", () => {
  const skincareProduct = {
    _id: "1",
    name: "Vitamin C Serum",
    description: "Brightening facial serum",
    type: "skincare",
    brand: "dermaco",
  };
  const makeupProduct = {
    _id: "2",
    name: "Liquid Foundation",
    description: "Long lasting makeup",
    type: "makeup",
    brand: "technic",
  };

  assert.deepEqual(searchProducts([makeupProduct, skincareProduct], "skincare"), [
    skincareProduct,
  ]);
  assert.deepEqual(searchProducts([makeupProduct, skincareProduct], "foundation"), [
    makeupProduct,
  ]);
});

test("matches product names when multiple query words contain typos", () => {
  const serum = {
    _id: "1",
    name: "Vitamin C Serum",
    description: "Brightening facial serum",
    type: "skincare",
    brand: "dermaco",
  };
  const foundation = {
    _id: "2",
    name: "Liquid Foundation",
    description: "Long lasting makeup",
    type: "makeup",
    brand: "technic",
  };

  assert.deepEqual(searchProducts([serum, foundation], "vitamn serun"), [serum]);
  assert.deepEqual(
    searchProducts([serum, foundation], "liqiud foudation"),
    [foundation]
  );
});

test("supports legacy category and subCategory fields", () => {
  const currentProduct = {
    _id: "1",
    name: "Vitamin C Serum",
    description: "Brightening facial serum",
    category: "skincare",
    subCategory: "dermaco",
  };
  const similarProduct = {
    _id: "2",
    name: "Daily Face Cream",
    description: "Moisturizing skincare cream",
    category: "skincare",
    subCategory: "dermaco",
  };

  assert.deepEqual(
    getRecommendedProducts([currentProduct, similarProduct], currentProduct),
    [similarProduct]
  );
});
