/**
 * Linear Regression implementation with evaluation metrics.
 * Uses simple least-squares method for time-series forecasting.
 */

/**
 * Fit a simple linear regression model: y = slope * x + intercept
 * @param {number[]} yValues - Dependent variable values (chronological)
 * @returns {Object} Model with predict function and coefficients
 */
export function fitLinearRegression(yValues) {
  const n = yValues.length;
  if (n === 0) {
    return {
      slope: 0,
      intercept: 0,
      predict: () => 0,
      rSquared: 0,
    };
  }

  // X = chronological indices [0, 1, 2, ...]
  const xValues = Array.from({ length: n }, (_, i) => i);
  const xMean = (n - 1) / 2;
  const yMean = yValues.reduce((sum, v) => sum + v, 0) / n;

  let numerator = 0;
  let denominator = 0;
  for (let i = 0; i < n; i++) {
    numerator += (xValues[i] - xMean) * (yValues[i] - yMean);
    denominator += (xValues[i] - xMean) ** 2;
  }

  const slope = denominator === 0 ? 0 : numerator / denominator;
  const intercept = yMean - slope * xMean;

  // Calculate R-squared
  let ssRes = 0;
  let ssTot = 0;
  for (let i = 0; i < n; i++) {
    const predicted = intercept + slope * xValues[i];
    ssRes += (yValues[i] - predicted) ** 2;
    ssTot += (yValues[i] - yMean) ** 2;
  }
  const rSquared = ssTot === 0 ? 0 : 1 - ssRes / ssTot;

  return {
    slope,
    intercept,
    rSquared,
    predict: (x) => Math.max(0, intercept + slope * x),
  };
}

/**
 * Evaluate linear regression model using chronological test set.
 * @param {number[]} trainY - Training target values
 * @param {number[]} testY - Test target values (chronologically after train)
 * @returns {Object} Evaluation metrics
 */
export function evaluateLinearRegression(trainY, testY) {
  if (trainY.length === 0 || testY.length === 0) {
    return { mae: null, rmse: null, mape: null, message: "Insufficient data for evaluation" };
  }

  const model = fitLinearRegression(trainY);
  const trainLength = trainY.length;

  let mae = 0;
  let rmse = 0;
  let mape = 0;
  let validMapeCount = 0;

  for (let i = 0; i < testY.length; i++) {
    const predicted = model.predict(trainLength + i);
    const actual = testY[i];
    const error = Math.abs(predicted - actual);

    mae += error;
    rmse += error ** 2;
    if (actual !== 0) {
      mape += error / actual;
      validMapeCount++;
    }
  }

  const n = testY.length;
  return {
    mae: Number((mae / n).toFixed(4)),
    rmse: Number(Math.sqrt(rmse / n).toFixed(4)),
    mape: validMapeCount > 0 ? Number(((mape / validMapeCount) * 100).toFixed(2)) : null,
    rSquared: Number(model.rSquared.toFixed(4)),
    slope: Number(model.slope.toFixed(4)),
    intercept: Number(model.intercept.toFixed(4)),
    testSize: n,
    trainSize: trainY.length,
  };
}

/**
 * Generate forecasts for the next N months.
 * @param {number[]} yValues - Historical values
 * @param {number} horizon - Number of months to forecast
 * @returns {Object} Forecasts and model info
 */
export function forecastNextMonths(yValues, horizon = 3) {
  const model = fitLinearRegression(yValues);
  const forecasts = Array.from({ length: horizon }, (_, i) =>
    Math.max(0, Math.round(model.predict(yValues.length + i)))
  );

  return {
    forecasts,
    slope: model.slope,
    intercept: model.intercept,
    rSquared: model.rSquared,
    trendDirection: model.slope > 0 ? "increasing" : model.slope < 0 ? "decreasing" : "stable",
    equation: `y = ${model.slope.toFixed(4)}x + ${model.intercept.toFixed(4)}`,
  };
}

/**
 * Evaluate forecast quality by checking if recent actuals follow the trend.
 * Returns a confidence assessment.
 */
export function assessForecastConfidence(yValues, minMonths = 6) {
  if (yValues.length < minMonths) {
    return {
      level: "low",
      reason: `Only ${yValues.length} months of data (minimum ${minMonths} recommended)`,
      monthsAvailable: yValues.length,
    };
  }

  const model = fitLinearRegression(yValues);

  // Check for extreme volatility
  const mean = yValues.reduce((a, b) => a + b, 0) / yValues.length;
  if (mean === 0) {
    return {
      level: "low",
      reason: "No sales history available",
      monthsAvailable: yValues.length,
    };
  }

  const cv = Math.sqrt(
    yValues.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / yValues.length
  ) / mean;

  if (cv > 1.0) {
    return {
      level: "low",
      reason: `High volatility (CV = ${cv.toFixed(2)}). Forecasts may be unreliable.`,
      monthsAvailable: yValues.length,
    };
  }

  if (model.rSquared < 0.3) {
    return {
      level: "medium",
      reason: `Weak trend (R² = ${model.rSquared.toFixed(2)}). Linear assumption may not hold.`,
      monthsAvailable: yValues.length,
    };
  }

  return {
    level: "high",
    reason: `Good trend fit (R² = ${model.rSquared.toFixed(2)}, CV = ${cv.toFixed(2)})`,
    monthsAvailable: yValues.length,
  };
}