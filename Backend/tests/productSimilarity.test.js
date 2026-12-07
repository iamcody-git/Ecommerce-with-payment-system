import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getRecommendedProducts,
  searchProducts,
} from "../utils/productSimilarity.js";

test("ranks similar products and excludes the current product", () => {
  const currentProduct = {
    _id: "1",
    name: "Dell XPS Laptop",
    description: "Powerful laptop for daily computing",
    type: "laptop",
    brand: "dell",
  };
  const similarProduct = {
    _id: "2",
    name: "Dell Inspiron Laptop",
    description: "Laptop for office and home use",
    type: "laptop",
    brand: "dell",
  };
  const unrelatedProduct = {
    _id: "3",
    name: "Samsung Mobile",
    description: "Smartphone with 5G support",
    type: "mobile",
    brand: "samsung",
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
  const laptopProduct = {
    _id: "1",
    name: "Dell XPS Laptop",
    description: "Powerful laptop",
    type: "laptop",
    brand: "dell",
  };
  const mobileProduct = {
    _id: "2",
    name: "Samsung Galaxy Mobile",
    description: "Long lasting mobile",
    type: "mobile",
    brand: "samsung",
  };

  assert.deepEqual(searchProducts([mobileProduct, laptopProduct], "laptop"), [
    laptopProduct,
  ]);
  assert.deepEqual(searchProducts([mobileProduct, laptopProduct], "galaxy"), [
    mobileProduct,
  ]);
});

test("matches product names when multiple query words contain typos", () => {
  const xps = {
    _id: "1",
    name: "Dell XPS Laptop",
    description: "Powerful laptop",
    type: "laptop",
    brand: "dell",
  };
  const galaxy = {
    _id: "2",
    name: "Samsung Galaxy Mobile",
    description: "Long lasting mobile",
    type: "mobile",
    brand: "samsung",
  };

  assert.deepEqual(searchProducts([xps, galaxy], "dell xps"), [xps]);
  assert.deepEqual(
    searchProducts([xps, galaxy], "samsung galaxy"),
    [galaxy]
  );
});

test("supports legacy category and subCategory fields", () => {
  const currentProduct = {
    _id: "1",
    name: "Dell XPS Laptop",
    description: "Powerful laptop",
    category: "laptop",
    subCategory: "dell",
  };
  const similarProduct = {
    _id: "2",
    name: "Dell Inspiron Laptop",
    description: "Office laptop",
    category: "laptop",
    subCategory: "dell",
  };

  assert.deepEqual(
    getRecommendedProducts([currentProduct, similarProduct], currentProduct),
    [similarProduct]
  );
});
