/**
 * Logistic Regression implementation trained on real historical data.
 * Uses gradient descent with L2 regularization.
 * Includes evaluation metrics for binary classification.
 */

const sigmoid = (z) => 1 / (1 + Math.exp(-Math.clamp(z, -500, 500)));

// Polyfill Math.clamp for environments without it
if (!Math.clamp) {
  Math.clamp = (v, min, max) => Math.min(Math.max(v, min), max);
}

/**
 * Standardize features (z-score normalization).
 * Returns normalized data and normalization parameters for inference.
 */
export function standardize(features) {
  if (features.length === 0) return { data: [], mean: [], std: [] };

  const numFeatures = features[0].length;
  const mean = Array(numFeatures).fill(0);
  const std = Array(numFeatures).fill(1);

  // Calculate mean
  for (const row of features) {
    for (let j = 0; j < numFeatures; j++) {
      mean[j] += row[j];
    }
  }
  for (let j = 0; j < numFeatures; j++) {
    mean[j] /= features.length;
  }

  // Calculate std
  for (const row of features) {
    for (let j = 0; j < numFeatures; j++) {
      std[j] += Math.pow(row[j] - mean[j], 2);
    }
  }
  for (let j = 0; j < numFeatures; j++) {
    std[j] = Math.sqrt(std[j] / features.length) || 1;
  }

  // Normalize
  const data = features.map((row) =>
    row.map((v, j) => (v - mean[j]) / std[j])
  );

  return { data, mean, std };
}

/**
 * Train logistic regression on real data.
 * @param {number[][]} X - Feature vectors
 * @param {number[]} y - Binary targets (0 or 1)
 * @param {Object} options - Training options
 * @returns {Object} Trained model
 */
export function trainLogisticRegression(X, y, options = {}) {
  const { learningRate = 0.1, iterations = 1000, lambda = 0.01 } = options;

  if (X.length === 0 || X.length !== y.length) {
    return {
      weights: [],
      bias: 0,
      predictProbability: () => 0.5,
      predict: () => 0,
      message: "No valid training data",
    };
  }

  // Standardize features
  const { data: XNorm, mean, std } = standardize(X);

  const numFeatures = XNorm[0].length;
  let weights = Array(numFeatures).fill(0);
  let bias = 0;

  // Check for class imbalance
  const positiveCount = y.filter((v) => v === 1).length;
  const negativeCount = y.length - positiveCount;

  if (positiveCount === 0 || negativeCount === 0) {
    return {
      weights: [],
      bias: 0,
      predictProbability: () => 0.5,
      predict: () => 0,
      message: `Cannot train: only one class present (${positiveCount} positive, ${negativeCount} negative)`,
      classBalance: { positive: positiveCount, negative: negativeCount },
    };
  }

  // Gradient descent
  for (let iter = 0; iter < iterations; iter++) {
    const weightGradients = Array(numFeatures).fill(0);
    let biasGradient = 0;

    for (let i = 0; i < XNorm.length; i++) {
      const z = XNorm[i].reduce((sum, xj, j) => sum + xj * weights[j], bias);
      const predicted = sigmoid(z);
      const error = predicted - y[i];

      for (let j = 0; j < numFeatures; j++) {
        weightGradients[j] += error * XNorm[i][j];
      }
      biasGradient += error;
    }

    // Update with L2 regularization
    const m = XNorm.length;
    for (let j = 0; j < numFeatures; j++) {
      weights[j] -= learningRate * (weightGradients[j] / m + lambda * weights[j]);
    }
    bias -= learningRate * (biasGradient / m);
  }

  // Normalize weights back to original scale for prediction
  const normalizedWeights = weights.map((w, j) => w / std[j]);
  const normalizedBias = bias - weights.reduce((sum, w, j) => sum + (w * mean[j]) / std[j], 0);

  return {
    weights: normalizedWeights,
    bias: normalizedBias,
    mean,
    std,
    predictProbability: (features) => {
      const z = features.reduce((sum, xj, j) => sum + xj * normalizedWeights[j], normalizedBias);
      return sigmoid(z);
    },
    predict: (features, threshold = 0.5) => {
      const z = features.reduce((sum, xj, j) => sum + xj * normalizedWeights[j], normalizedBias);
      return sigmoid(z) >= threshold ? 1 : 0;
    },
    classBalance: { positive: positiveCount, negative: negativeCount },
    trainedOn: X.length,
  };
}

/**
 * Evaluate logistic regression using chronological test set.
 * @param {Object} model - Trained model
 * @param {number[][]} testX - Test features
 * @param {number[]} testY - Test targets
 * @param {number} threshold - Classification threshold
 * @returns {Object} Evaluation metrics
 */
export function evaluateLogisticRegression(model, testX, testY, threshold = 0.5) {
  if (testX.length === 0) {
    return { error: "No test data available" };
  }

  let tp = 0, tn = 0, fp = 0, fn = 0;

  for (let i = 0; i < testX.length; i++) {
    const predicted = model.predict(testX[i], threshold);
    const actual = testY[i];

    if (predicted === 1 && actual === 1) tp++;
    else if (predicted === 0 && actual === 0) tn++;
    else if (predicted === 1 && actual === 0) fp++;
    else fn++;
  }

  const total = tp + tn + fp + fn;
  const accuracy = total > 0 ? (tp + tn) / total : 0;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

  // Calculate ROC-AUC if both classes present in test set
  let rocAuc = null;
  if (testY.some((y) => y === 1) && testY.some((y) => y === 0)) {
    rocAuc = calculateRocAuc(model, testX, testY);
  }

  return {
    accuracy: Number(accuracy.toFixed(4)),
    precision: Number(precision.toFixed(4)),
    recall: Number(recall.toFixed(4)),
    f1Score: Number(f1.toFixed(4)),
    rocAuc: rocAuc !== null ? Number(rocAuc.toFixed(4)) : null,
    confusionMatrix: {
      truePositive: tp,
      trueNegative: tn,
      falsePositive: fp,
      falseNegative: fn,
    },
    testSize: total,
    threshold,
  };
}

/**
 * Calculate ROC-AUC using trapezoidal rule.
 */
function calculateRocAuc(model, testX, testY) {
  const predictions = testX
    .map((x, i) => ({ prob: model.predictProbability(x), actual: testY[i] }))
    .sort((a, b) => b.prob - a.prob);

  const thresholds = [...new Set(predictions.map((p) => p.prob))].sort((a, b) => b - a);
  const rocPoints = [{ fpr: 0, tpr: 0 }];

  const totalPositive = testY.filter((y) => y === 1).length;
  const totalNegative = testY.filter((y) => y === 0).length;

  for (const threshold of thresholds) {
    let tp = 0, fp = 0;
    for (const p of predictions) {
      if (p.prob >= threshold) {
        if (p.actual === 1) tp++;
        else fp++;
      }
    }
    rocPoints.push({
      fpr: totalNegative > 0 ? fp / totalNegative : 0,
      tpr: totalPositive > 0 ? tp / totalPositive : 0,
    });
  }

  rocPoints.push({ fpr: 1, tpr: 1 });

  let auc = 0;
  for (let i = 1; i < rocPoints.length; i++) {
    const dx = rocPoints[i].fpr - rocPoints[i - 1].fpr;
    const avgHeight = (rocPoints[i].tpr + rocPoints[i - 1].tpr) / 2;
    auc += dx * avgHeight;
  }

  return auc;
}

/**
 * Split data chronologically (earlier -> train, later -> test).
 * @param {Array} samples - Samples with a 'month' property for sorting
 * @param {number} trainRatio - Proportion for training (e.g., 0.7)
 * @returns {Object} { train, test }
 */
export function chronologicalSplit(samples, trainRatio = 0.7) {
  if (samples.length === 0) return { train: [], test: [] };

  const sorted = [...samples].sort((a, b) => a.month.localeCompare(b.month));
  const splitIndex = Math.max(Math.floor(sorted.length * trainRatio), 1);
  return {
    train: sorted.slice(0, splitIndex),
    test: sorted.slice(splitIndex),
  };
}

/**
 * Prepare feature vectors and targets from samples.
 */
export function prepareFeatures(samples) {
  const X = samples.map((s) => [
    s.features.avgDailySales,
    s.features.salesLast30d,
    s.features.salesLast60d,
    s.features.stock,
    s.features.leadTimeDays,
    s.features.safetyStock,
    s.features.stockoutFreq,
    s.features.salesVariability,
  ]);
  const y = samples.map((s) => s.target);
  return { X, y };
}