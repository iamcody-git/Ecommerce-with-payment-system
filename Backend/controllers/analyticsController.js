import orderModel from "../models/orderModel.js";
import productModel from "../models/productModel.js";
import inventoryMovementModel from "../models/inventoryMovementModel.js";
import {
  aggregateMonthlySales,
  aggregateProductMonthlySales,
  buildRestockTrainingData,
  getMonthlyKeys,
  getCurrentMonthKey,
} from "../utils/salesAggregation.js";
import {
  fitLinearRegression,
  evaluateLinearRegression,
  forecastNextMonths,
  assessForecastConfidence,
} from "../utils/linearRegression.js";
import {
  trainLogisticRegression,
  evaluateLogisticRegression,
  chronologicalSplit,
  prepareFeatures,
} from "../utils/logisticRegression.js";

/**
 * Get comprehensive sales analytics with forecasting.
 * Aggregates real historical data from MongoDB and fits models.
 */
export const getSalesAnalytics = async (req, res) => {
  try {
    const { monthsBack = 12, horizon = 3 } = req.query;
    const mBack = parseInt(monthsBack, 10) || 12;
    const hzn = parseInt(horizon, 10) || 3;

    // 1. Aggregate monthly sales data
    const monthlyData = await aggregateMonthlySales(mBack);
    const currentMonthKey = getCurrentMonthKey();
    const { productMap, completedMonths, currentMonth } = await aggregateProductMonthlySales(mBack);

    // 2. Build datasets for Linear Regression
    const revenueSeries = monthlyData.map((m) => m.revenue);
    const orderSeries = monthlyData.map((m) => m.orders);
    const unitsSeries = monthlyData.map((m) => m.unitsSold);

    // 3. Fit Linear Regression models
    const revenueModel = fitLinearRegression(revenueSeries);
    const orderModel = fitLinearRegression(orderSeries);
    const unitsModel = fitLinearRegression(unitsSeries);

    // 4. Forecast next month
    const revenueForecast = forecastNextMonths(revenueSeries, hzn);
    const orderForecast = forecastNextMonths(orderSeries, hzn);
    const unitsForecast = forecastNextMonths(unitsSeries, hzn);

    // 5. Evaluate models using chronological split
    // Use first 80% for training, last 20% for testing (chronological)
    const trainRatio = 0.8;
    const trainRevLen = Math.max(1, Math.floor(revenueSeries.length * trainRatio));
    const trainOrderLen = Math.max(1, Math.floor(orderSeries.length * trainRatio));
    const trainUnitsLen = Math.max(1, Math.floor(unitsSeries.length * trainRatio));

    const revTrain = revenueSeries.slice(0, trainRevLen);
    const revTest = revenueSeries.slice(trainRevLen);

    const orderTrain = orderSeries.slice(0, trainOrderLen);
    const orderTest = orderSeries.slice(trainOrderLen);

    const unitsTrain = unitsSeries.slice(0, trainUnitsLen);
    const unitsTest = unitsSeries.slice(trainUnitsLen);

    let revMetrics = { error: "Insufficient data" };
    let orderMetrics = { error: "Insufficient data" };
    let unitsMetrics = { error: "Insufficient data" };

    if (revTest.length >= 2) {
      revMetrics = evaluateLinearRegression(revTrain, revTest);
    }
    if (orderTest.length >= 2) {
      orderMetrics = evaluateLinearRegression(orderTrain, orderTest);
    }
    if (unitsTest.length >= 2) {
      unitsMetrics = evaluateLinearRegression(unitsTrain, unitsTest);
    }

    // 6. Assess forecast confidence
    const revConfidence = assessForecastConfidence(revenueSeries, 6);
    const orderConfidence = assessForecastConfidence(orderSeries, 6);
    const unitsConfidence = assessForecastConfidence(unitsSeries, 6);

    // 7. Build product-wise demand forecasts and restock probabilities
    const productForecasts = [];

    // Try to build logistic regression restock data if we have enough history
    let restockData = null;
    let logisticModel = null;

    // Check if we have enough product-month observations for logistic regression
    const productMonthsCount = Object.values(productMap).length >
      (completedMonths.length > 0 ? completedMonths.length : 1);

    if (productMonthsCount >= 3 && mBack >= 6) {
      restockData = await buildRestockTrainingData(Math.min(mBack, 12));

      if (restockData && restockData.samples && restockData.samples.length >= 5) {
        const { samples } = restockData;
        const { train, test } = chronologicalSplit(samples, 0.7);

        if (train.length >= 3 && test.length >= 3) {
          const { X: trainX, y: trainY } = prepareFeatures(train);
          const { X: testX, y: testY } = prepareFeatures(test);

          // Train logistic regression
          logisticModel = trainLogisticRegression(trainX, trainY, { iterations: 2000, lambda: 0.01 });

          // Evaluate
          const evalMetrics = evaluateLogisticRegression(logisticModel, testX, testY);

          // Get product info for each forecasted product
          const products = await productModel.find({
            _id: { $in: Array.from(productMap.keys()) },
          }).select("name brand type price stock leadTimeDays safetyStock").lean();

          const productInfo = new Map(products.map((p) => [String(p._id), p]));

          // Generate restock probability for each product
          for (const [productId, data] of productMap) {
            const info = productInfo.get(productId);
            if (!info) continue;

            const { monthlySales } = data;
            const stock = info.stock || 0;
            const leadTimeDays = info.leadTimeDays || 7;
            const safetyStock = info.safetyStock || 5;

            // Use the trained model to predict restock probability
            const avgDailySales = monthlySales.reduce((a, b) => a + b, 0) / monthlySales.length / 30;
            const salesLast30d = monthlySales[monthlySales.length - 1] || 0;
            const salesLast60d = (monthlySales[monthlySales.length - 1] || 0) +
              (monthlySales[monthlySales.length - 2] || 0);

            const stockoutFreq = monthlySales.filter((s) => s === 0).length / monthlySales.length;
            const meanSales = avgDailySales * 30;
            const variance = monthlySales.reduce((sum, s) => sum + Math.pow(s - meanSales, 2), 0) / monthlySales.length;
            const salesVariability = meanSales > 0 ? Math.sqrt(variance) / meanSales : 0;

            const features = [
              avgDailySales,
              salesLast30d,
              salesLast60d,
              stock,
              leadTimeDays,
              safetyStock,
              stockoutFreq,
              salesVariability,
            ];

            const probability = logisticModel ? logisticModel.predictProbability(features) : 0.5;
            const needsRestock = logisticModel ? logisticModel.predict(features) : probability >= 0.5 ? 1 : 0;
            const recommendedUnits = Math.max(0, Math.ceil((leadTimeDays * avgDailySales / 30 + safetyStock) - stock));

            productForecasts.push({
              productId,
              productName: info.name,
              brand: info.brand,
              currentStock: stock,
              predictedDemand: monthlySales[monthlySales.length - 1] || 0,
              restockProbability: Number((probability * 100).toFixed(1)),
              needsRestock,
              recommendedReorderQuantity: recommendedUnits,
              restockStatus: needsRestock ? "Restock recommended" : "Stock sufficient",
            });
          }
        }
      }
    }

    // 8. Format response
    const response = {
      success: true,
      period: {
        monthsBack,
        horizon,
        dataPeriod: {
          start: completedMonths[0],
          end: completedMonths[completedMonths.length - 1],
        },
        monthsOfData: monthlyData.length,
      },
      summary: {
        revenue: {
          series: monthlyData.map((m) => ({ month: m.month, revenue: m.revenue })),
          currentMonthRevenue: monthlyData[monthlyData.length - 1]?.revenue || 0,
          forecast: revenueForecast.forecasts,
          forecastHorizon: hzn,
          modelEquation: revenueModel.predict ? `${revenueModel.slope.toFixed(4)}x + ${revenueModel.intercept.toFixed(4)}` : "N/A",
          rSquared: revenueModel.rSquared,
        },
        orders: {
          series: monthlyData.map((m) => ({ month: m.month, orders: m.orders })),
          currentMonthOrders: monthlyData[monthlyData.length - 1]?.orders || 0,
          forecast: orderForecast.forecasts,
          modelEquation: `${orderModel.slope.toFixed(4)}x + ${orderModel.intercept.toFixed(4)}`,
          rSquared: orderModel.rSquared,
        },
        unitsSold: {
          series: monthlyData.map((m) => ({ month: m.month, unitsSold: m.unitsSold })),
          currentMonthUnits: monthlyData[monthlyData.length - 1]?.unitsSold || 0,
          forecast: unitsForecast.forecasts,
          modelEquation: `${unitsModel.slope.toFixed(4)}x + ${unitsModel.intercept.toFixed(4)}`,
          rSquared: unitsModel.rSquared,
        },
      },
      modelEvaluation: {
        revenue: {
          mae: revMetrics.mae,
          rmse: revMetrics.rmse,
          mape: revMetrics.mape,
          testSize: revMetrics.testSize,
          trainSize: revMetrics.trainSize,
        },
        orders: {
          mae: orderMetrics.mae,
          rmse: orderMetrics.rmse,
          mape: orderMetrics.mape,
          testSize: orderMetrics.testSize,
          trainSize: orderMetrics.trainSize,
        },
        unitsSold: {
          mae: unitsMetrics.mae,
          rmse: unitsMetrics.rmse,
          mape: unitsMetrics.mape,
          testSize: unitsMetrics.testSize,
          trainSize: unitsMetrics.trainSize,
        },
      },
      forecastConfidence: {
        revenue: revConfidence,
        orders: orderConfidence,
        unitsSold: unitsConfidence,
      },
      productForecasts: productForecasts.length > 0 ? productForecasts : [],
      dataSufficiency: {
        revenue: {
          monthsAvailable: revenueSeries.length,
          minimumRecommended: 6,
          assessment: revConfidence,
        },
        orders: {
          monthsAvailable: orderSeries.length,
          minimumRecommended: 6,
          assessment: orderConfidence,
        },
        unitsSold: {
          monthsAvailable: unitsSeries.length,
          minimumRecommended: 6,
          assessment: unitsConfidence,
        },
        restockTraining: {
          productsWithHistory: productMonthsCount,
          minimumForLogistic: 3,
          assessment: productMonthsCount >= 3 && mBack >= 6 ? "adequate" : "insufficient",
        },
      },
      metadata: {
        generatedAt: new Date().toISOString(),
        modelTypes: ["linearRegression", "logisticRegression"],
        dataSource: "MongoDB orders collection",
        notes: [],
      },
    };

    // Add notes for data limitations
    const notes = [];
    if (monthlyData.length < 6) {
      notes.push(`Only ${monthlyData.length} months of sales data available (minimum 6 recommended for reliable linear regression).`);
    }
    if (revConfidence.level === "low") {
      notes.push(revConfidence.reason);
    }
    if (orderConfidence.level === "low") {
      notes.push(orderConfidence.reason);
    }
    if (unitsConfidence.level === "low") {
      notes.push(unitsConfidence.reason);
    }
    if (restockData && restockData.samples && restockData.samples.length < 5) {
      notes.push("Insufficient product-month observations for logistic regression restock probability (need ≥5 samples).");
    }
    if (notes.length > 0) {
      response.metadata.notes = notes;
    }

    res.json(response);

  } catch (error) {
    console.error("Sales analytics error:", error);
    res.status(500).json({
      success: false,
      message: "Could not generate sales analytics.",
      error: error.message,
    });
  }
};

/**
 * Get just the forecast values (for API consumers).
 */
export const getForecastSummary = async (req, res) => {
  try {
    const { monthsBack = 12, horizon = 3 } = req.query;
    const mBack = parseInt(monthsBack, 10) || 12;
    const hzn = parseInt(horizon, 10) || 3;

    const monthlyData = await aggregateMonthlySales(mBack);
    const { productMap, completedMonths } = await aggregateProductMonthlySales(mBack);

    const revenueSeries = monthlyData.map((m) => m.revenue);
    const orderSeries = monthlyData.map((m) => m.orders);
    const unitsSeries = monthlyData.map((m) => m.unitsSold);

    const revenueForecast = forecastNextMonths(revenueSeries, hzn);
    const orderForecast = forecastNextMonths(orderSeries, hzn);
    const unitsForecast = forecastNextMonths(unitsSeries, hzn);

    // Calculate AOV from historical orders
    const totalRevenue = revenueSeries.reduce((a, b) => a + b, 0);
    const totalOrders = orderSeries.reduce((a, b) => a + b, 0);
    const aov = totalOrders > 0 ? totalRevenue / totalOrders : 0;

    // Get current month's sales
    const currentMonthRevenue = monthlyData[monthlyData.length - 1]?.revenue || 0;
    const currentMonthOrders = monthlyData[monthlyData.length - 1]?.orders || 0;
    const currentMonthUnits = monthlyData[monthlyData.length - 1]?.unitsSold || 0;

    const products = await productModel.find({}).select("name stock leadTimeDays safetyStock brand").lean();
    const productInfo = new Map(products.map((p) => [String(p._id), p]));

    let productForecasts = [];
    if (Object.keys(productMap).length > 0) {
      productForecasts = Object.keys(productMap).map((productId) => {
        const data = productMap[productId];
        const info = productInfo.get(productId);
        if (!info) return null;
        return {
          productId,
          productName: info.name,
          currentStock: info.stock || 0,
          predictedDemand: data.currentMonthSales || 0,
        };
      }).filter(Boolean);
    }

    res.json({
      success: true,
      summary: {
        totalRevenue: Number(totalRevenue.toFixed(2)),
        totalOrders: totalOrders,
        averageOrderValue: Number(aov.toFixed(2)),
        currentMonth: {
          revenue: currentMonthRevenue,
          orders: currentMonthOrders,
          unitsSold: currentMonthUnits,
        },
        predictedNextMonth: {
          revenue: Number(revenueForecast.forecasts[0] || 0),
          orders: Number(orderForecast.forecasts[0] || 0),
          unitsSold: Number(unitsForecast.forecasts[0] || 0),
        },
        products: productForecasts,
        dataMonths: monthlyData.length,
      },
      modelInfo: {
        revenueSlope: revenueForecast.slope,
        revenueIntercept: revenueForecast.intercept,
        trendDirection: revenueForecast.trendDirection,
      },
    });
  } catch (error) {
    console.error("Forecast summary error:", error);
    res.status(500).json({
      success: false,
      message: "Could not generate forecast summary.",
      error: error.message,
    });
  }
};