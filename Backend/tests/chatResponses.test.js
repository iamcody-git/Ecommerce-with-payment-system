import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getCatalogChatAnswer,
  getBestSellerProducts,
  getCommonChatAnswer,
} from "../utils/chatResponses.js";

test("answers common store questions without a generated response", () => {
  assert.match(getCommonChatAnswer("How can I pay with Khalti?"), /Khalti/);
  assert.match(getCommonChatAnswer("Where is my order?"), /Orders page/);
});

test("responds differently when catalog matches are or are not found", () => {
  assert.match(getCatalogChatAnswer("recommend serum", [{}]), /products you may like/);
  assert.match(getCatalogChatAnswer("purple elephant", []), /couldn't find/);
});

test("returns only products marked as best sellers", () => {
  const bestSeller = { _id: "1", bestseller: true };
  const regularProduct = { _id: "2", bestseller: false };

  assert.deepEqual(
    getBestSellerProducts([regularProduct, bestSeller]),
    [bestSeller]
  );
  assert.match(
    getCatalogChatAnswer("show best sellers", [bestSeller]),
    /best-selling products/
  );
});
