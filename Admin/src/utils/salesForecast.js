export function linearRegression(values) {
  const count = values.length;
  if (count === 0) {
    return { predict: () => 0 };
  }

  const xMean = (count - 1) / 2;
  const yMean = values.reduce((total, value) => total + value, 0) / count;
  const numerator = values.reduce(
    (total, value, index) => total + (index - xMean) * (value - yMean),
    0
  );
  const denominator = values.reduce(
    (total, _value, index) => total + (index - xMean) ** 2,
    0
  );
  const slope = denominator === 0 ? 0 : numerator / denominator;
  const intercept = yMean - slope * xMean;

  return {
    predict: (monthIndex) => Math.max(0, Math.round(intercept + slope * monthIndex)),
  };
}

function sigmoid(value) {
  return 1 / (1 + Math.exp(-value));
}

function trainRestockClassifier() {
  const samples = Array.from({ length: 201 }, (_, index) => {
    const coverageGap = (index / 100) - 1;
    return { coverageGap, needsRestock: coverageGap >= 0 ? 1 : 0 };
  });
  let weight = 0;
  let bias = 0;
  const learningRate = 0.15;

  for (let iteration = 0; iteration < 800; iteration += 1) {
    let weightGradient = 0;
    let biasGradient = 0;

    samples.forEach(({ coverageGap, needsRestock }) => {
      const error = sigmoid(weight * coverageGap + bias) - needsRestock;
      weightGradient += error * coverageGap;
      biasGradient += error;
    });

    weight -= learningRate * (weightGradient / samples.length + 0.001 * weight);
    bias -= learningRate * (biasGradient / samples.length);
  }

  return (coverageGap) => sigmoid(weight * coverageGap + bias);
}

const predictRestockProbability = trainRestockClassifier();

export function getRestockForecast(product, forecastUnits) {
  const leadTimeDemand = (forecastUnits * product.leadTimeDays) / 30;
  const requiredStock = leadTimeDemand + product.safetyStock;
  const coverageGap =
    (requiredStock - product.stock) / Math.max(1, requiredStock + product.stock);
  const probability = predictRestockProbability(coverageGap);

  return {
    probability,
    recommendedUnits: Math.max(0, Math.ceil(requiredStock - product.stock)),
    requiredStock: Math.ceil(requiredStock),
    needsRestock: probability >= 0.5,
  };
}

export function formatMonthLabel(monthKey) {
  const [year, month] = monthKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleString("en", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  });
}

export function shiftMonthKey(monthKey, offset) {
  const [year, month] = monthKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 + offset, 1))
    .toISOString()
    .slice(0, 7);
}
