import assert from "node:assert/strict";
import { test } from "node:test";
import {
  fitLinearRegression,
  evaluateLinearRegression,
  forecastNextMonths,
  assessForecastConfidence,
} from "../utils/linearRegression.js";
import {
  standardize,
  trainLogisticRegression,
  evaluateLogisticRegression,
  chronologicalSplit,
  prepareFeatures,
} from "../utils/logisticRegression.js";

test("linear regression: fit on increasing trend", () => {
  const y = [10, 15, 20, 25, 30];
  const model = fitLinearRegression(y);
  assert.ok(model.slope > 0);
  assert.ok(model.predict(5) > 30);
});

test("linear regression: fit on decreasing trend", () => {
  const y = [30, 25, 20, 15, 10];
  const model = fitLinearRegression(y);
  assert.ok(model.slope < 0);
  assert.ok(model.predict(5) < 10);
});

test("linear regression: fit on flat data", () => {
  const y = [10, 10, 10, 10];
  const model = fitLinearRegression(y);
  assert.equal(model.slope, 0);
  assert.equal(model.predict(4), 10);
});

test("linear regression: evaluate with chronological split", () => {
  const train = [10, 15, 20, 25];
  const test = [30, 35];
  const metrics = evaluateLinearRegression(train, test);
  assert.ok(typeof metrics.mae === "number");
  assert.ok(typeof metrics.rmse === "number");
  assert.ok(metrics.mae >= 0);
});

test("linear regression: forecast next months", () => {
  const y = [10, 15, 20, 25];
  const result = forecastNextMonths(y, 3);
  assert.equal(result.forecasts.length, 3);
  assert.ok(result.forecasts.every((v) => v >= 0));
  assert.equal(result.trendDirection, "increasing");
});

test("linear regression: confidence assessment - low data", () => {
  const assessment = assessForecastConfidence([10, 15], 6);
  assert.equal(assessment.level, "low");
  assert.ok(assessment.reason.includes("months of data"));
});

test("linear regression: confidence assessment - high volatility", () => {
  const y = [0, 0, 0, 0, 100, 0]; // CV = 2.0 > 1
  const assessment = assessForecastConfidence(y, 6);
  assert.equal(assessment.level, "low");
  assert.ok(assessment.reason.includes("volatility"));
});

test("standardize: normalizes features to zero mean, unit variance", () => {
  const features = [
    [1, 2, 3],
    [2, 4, 6],
    [3, 6, 9],
  ];
  const { data, mean, std } = standardize(features);
  assert.equal(data.length, 3);
  for (let j = 0; j < 3; j++) {
    const colMean = data.reduce((sum, row) => sum + row[j], 0) / data.length;
    assert.ok(Math.abs(colMean) < 0.01, `Column ${j} mean not zero: ${colMean}`);
  }
});

test("logistic regression: train on separable data", () => {
  const X = [
    [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], // positive
    [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], // negative
  ];
  const y = [1, 1, 1, 1, 1, 0, 0, 0, 0, 0];
  const model = trainLogisticRegression(X, y, { iterations: 2000 });
  assert.equal(model.weights.length, 2);
  assert.equal(model.predict([10, 0]), 1);
  assert.equal(model.predict([0, 10]), 0);
});

test("logistic regression: fails with single class", () => {
  const X = [[1], [2], [3]];
  const y = [1, 1, 1];
  const model = trainLogisticRegression(X, y);
  assert.ok(model.message.includes("one class"));
});

test("chronological split: preserves order", () => {
  const samples = [
    { month: "2026-01", features: {}, target: 0 },
    { month: "2026-02", features: {}, target: 0 },
    { month: "2026-03", features: {}, target: 1 },
    { month: "2026-04", features: {}, target: 1 },
  ];
  const { train, test } = chronologicalSplit(samples, 0.5);
  assert.equal(train.length, 2);
  assert.equal(test.length, 2);
  assert.ok(train[1].month <= test[0].month);
});

test("prepareFeatures: extracts feature vectors", () => {
  const samples = [
    {
      features: {
        avgDailySales: 1,
        salesLast30d: 30,
        salesLast60d: 60,
        stock: 10,
        leadTimeDays: 7,
        safetyStock: 5,
        stockoutFreq: 0.1,
        salesVariability: 0.2,
      },
      target: 1,
    },
  ];
  const { X, y } = prepareFeatures(samples);
  assert.equal(X.length, 1);
  assert.equal(X[0].length, 8);
  assert.equal(y[0], 1);
});

test("logistic regression evaluation: computes metrics", () => {
  const X = [[1], [2], [3], [4]];
  const y = [0, 0, 1, 1];
  const model = trainLogisticRegression(X, y, { iterations: 2000 });
  const metrics = evaluateLogisticRegression(model, X, y);
  assert.ok(typeof metrics.accuracy === "number");
  assert.ok(typeof metrics.precision === "number");
  assert.ok(typeof metrics.recall === "number");
  assert.ok(typeof metrics.f1Score === "number");
  assert.ok(metrics.confusionMatrix);
});