import assert from "node:assert/strict";
import { test } from "node:test";
import jwt from "jsonwebtoken";
import adminAuth from "../middleware/adminAuth.js";

test("returns a login-again response for an expired admin token", () => {
  process.env.JWT_SECRET = "test-secret";
  process.env.ADMIN_EMAIL = "admin@example.com";
  const token = jwt.sign(
    { email: process.env.ADMIN_EMAIL },
    process.env.JWT_SECRET,
    { expiresIn: "-1s" }
  );
  const response = {
    statusCode: null,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };

  adminAuth(
    { headers: { authorization: `Bearer ${token}` } },
    response,
    () => assert.fail("next should not be called for an expired token")
  );

  assert.equal(response.statusCode, 401);
  assert.deepEqual(response.body, {
    success: false,
    message: "Admin session expired. Please log in again.",
  });
});
