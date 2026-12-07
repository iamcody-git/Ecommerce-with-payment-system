import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  formatMonthLabel,
  getRestockForecast,
  linearRegression,
  shiftMonthKey,
} from "../utils/salesForecast";

const forecastMonths = 3;
const chartWidth = 760;
const chartHeight = 300;
const chartPadding = { top: 24, right: 24, bottom: 42, left: 48 };

const SalesChart = ({ product, months, currentMonth }) => {
  const regression = linearRegression(product.monthlySales);
  const predictions = Array.from({ length: forecastMonths }, (_, index) =>
    regression.predict(product.monthlySales.length + index)
  );
  const labels = [
    ...months.map(formatMonthLabel),
    ...Array.from({ length: forecastMonths }, (_, index) =>
      formatMonthLabel(shiftMonthKey(currentMonth, index))
    ),
  ];
  const values = [...product.monthlySales, ...predictions];
  const maxValue = Math.max(10, Math.ceil(Math.max(...values) / 10) * 10);
  const plotWidth = chartWidth - chartPadding.left - chartPadding.right;
  const plotHeight = chartHeight - chartPadding.top - chartPadding.bottom;
  const pointX = (index) =>
    chartPadding.left + (index / (values.length - 1)) * plotWidth;
  const pointY = (value) =>
    chartPadding.top + plotHeight - (value / maxValue) * plotHeight;
  const actualPath = product.monthlySales
    .map((value, index) => `${index === 0 ? "M" : "L"} ${pointX(index)} ${pointY(value)}`)
    .join(" ");
  const forecastPath = [product.monthlySales.at(-1), ...predictions]
    .map((value, index) => {
      const pointIndex = product.monthlySales.length - 1 + index;
      return `${index === 0 ? "M" : "L"} ${pointX(pointIndex)} ${pointY(value)}`;
    })
    .join(" ");
  const gridValues = [0, maxValue / 2, maxValue];

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        role="img"
        aria-label={`Monthly sales and linear regression forecast for ${product.name}`}
        className="min-w-[620px] w-full"
      >
        {gridValues.map((value) => (
          <g key={value}>
            <line
              x1={chartPadding.left}
              x2={chartWidth - chartPadding.right}
              y1={pointY(value)}
              y2={pointY(value)}
              stroke="#e5e7eb"
              strokeDasharray="4 5"
            />
            <text
              x={chartPadding.left - 10}
              y={pointY(value) + 4}
              textAnchor="end"
              fontSize="11"
              fill="#6b7280"
            >
              {Math.round(value)}
            </text>
          </g>
        ))}

        <path d={actualPath} fill="none" stroke="#be185d" strokeWidth="3" />
        <path
          d={forecastPath}
          fill="none"
          stroke="#2563eb"
          strokeWidth="3"
          strokeDasharray="7 6"
        />
        {values.map((value, index) => (
          <g key={`${labels[index]}-${index}`}>
            <circle
              cx={pointX(index)}
              cy={pointY(value)}
              r={index < product.monthlySales.length ? 4 : 5}
              fill={index < product.monthlySales.length ? "#be185d" : "#2563eb"}
            />
            <text
              x={pointX(index)}
              y={chartHeight - 14}
              textAnchor="middle"
              fontSize="11"
              fill="#6b7280"
            >
              {labels[index]}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
};

const TrendChart = ({ series, forecast, metricLabel, modelEquation }) => {
  const actualValues = series.map((s) => s.value);
  const predictedValues = forecast || [];
  const labels = series.map((s) => s.label);
  const forecastLabels = Array.from({ length: predictedValues.length }, (_, i) => `Month ${labels.length + i + 1}`);

  const allValues = [...actualValues, ...predictedValues];
  const maxValue = Math.max(10, Math.ceil(Math.max(...allValues) / 10) * 10);
  const totalPoints = allValues.length;

  const plotWidth = chartWidth - chartPadding.left - chartPadding.right;
  const plotHeight = chartHeight - chartPadding.top - chartPadding.bottom;
  const pointX = (index) =>
    chartPadding.left + (index / (totalPoints - 1)) * plotWidth;
  const pointY = (value) =>
    chartPadding.top + plotHeight - (value / maxValue) * plotHeight;

  const actualPath = actualValues
    .map((value, index) => `${index === 0 ? "M" : "L"} ${pointX(index)} ${pointY(value)}`)
    .join(" ");

  const forecastPath = [actualValues.at(-1), ...predictedValues]
    .map((value, index) => {
      const pointIndex = actualValues.length - 1 + index;
      return `${index === 0 ? "M" : "L"} ${pointX(pointIndex)} ${pointY(value)}`;
    })
    .join(" ");

  const gridValues = [0, maxValue / 2, maxValue];

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        role="img"
        aria-label={`Historical ${metricLabel} with linear regression forecast`}
        className="min-w-[620px] w-full"
      >
        {gridValues.map((value) => (
          <g key={value}>
            <line
              x1={chartPadding.left}
              x2={chartWidth - chartPadding.right}
              y1={pointY(value)}
              y2={pointY(value)}
              stroke="#e5e7eb"
              strokeDasharray="4 5"
            />
            <text
              x={chartPadding.left - 10}
              y={pointY(value) + 4}
              textAnchor="end"
              fontSize="11"
              fill="#6b7280"
            >
              {Math.round(value)}
            </text>
          </g>
        ))}

        <path d={actualPath} fill="none" stroke="#be185d" strokeWidth="3" />
        <path
          d={forecastPath}
          fill="none"
          stroke="#2563eb"
          strokeWidth="3"
          strokeDasharray="7 6"
        />

        {actualValues.map((value, index) => (
          <g key={`actual-${index}`}>
            <circle
              cx={pointX(index)}
              cy={pointY(value)}
              r={4}
              fill="#be185d"
            />
            <text
              x={pointX(index)}
              y={chartHeight - 14}
              textAnchor="middle"
              fontSize="10"
              fill="#6b7280"
            >
              {labels[index] || index + 1}
            </text>
          </g>
        ))}

        {predictedValues.map((value, index) => (
          <g key={`forecast-${index}`}>
            <circle
              cx={pointX(actualValues.length + index)}
              cy={pointY(value)}
              r={5}
              fill="#2563eb"
            />
            <text
              x={pointX(actualValues.length + index)}
              y={chartHeight - 14}
              textAnchor="middle"
              fontSize="10"
              fill="#6b7280"
            >
              {forecastLabels[index] || index + 1}
            </text>
          </g>
        ))}
      </svg>
      <div className="mt-2 text-xs text-gray-500 flex justify-between">
        <span>Actual ({metricLabel})</span>
        <span>Forecast</span>
        <span>Model: {modelEquation}</span>
      </div>
    </div>
  );
};

const MetricCard = ({ title, value, subtitle, trend, colorClass = "text-gray-800" }) => (
  <article className={`rounded border bg-white p-4 ${colorClass}`}>
    <p className="text-sm text-gray-500">{title}</p>
    <div className="mt-1 flex items-baseline gap-1">
      <p className="text-2xl font-semibold">{value}</p>
      <p className="text-sm font-normal">{trend !== undefined ? `${trend > 0 ? "+" : ""}${trend}` : ""}</p>
    </div>
    <p className="mt-1 text-xs text-gray-500">{subtitle}</p>
  </article>
);

const Forecasting = ({ token, backendUrl }) => {
  const [products, setProducts] = useState([]);
  const [months, setMonths] = useState([]);
  const [currentMonth, setCurrentMonth] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [loadError, setLoadError] = useState("");

  // New analytics data
  const [analytics, setAnalytics] = useState(null);
  const [analyticsError, setAnalyticsError] = useState("");

  const fetchForecast = useCallback(async () => {
    try {
      const response = await axios.get(`${backendUrl}/api/inventory/forecast`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.data.success) {
        throw new Error(response.data.message || "Could not load sales forecast.");
      }

      const forecastProducts = response.data.products;
      setProducts(forecastProducts);
      setMonths(response.data.months);
      setCurrentMonth(response.data.currentMonth);
      setSelectedId((curr) =>
        forecastProducts.some((product) => String(product._id) === curr)
          ? curr
          : String(forecastProducts[0]?._id || "")
      );
      setLoadError("");
    } catch (error) {
      setLoadError(error.response?.data?.message || error.message);
    }
  }, [backendUrl, token]);

  const fetchAnalytics = useCallback(async () => {
    try {
      const response = await axios.get(`${backendUrl}/api/inventory/analytics`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.data.success) {
        throw new Error(response.data.message || "Could not load analytics.");
      }
      setAnalytics(response.data);
      setAnalyticsError("");
    } catch (error) {
      setAnalyticsError(error.response?.data?.message || error.message);
    }
  }, [backendUrl, token]);

  useEffect(() => {
    fetchForecast();
    fetchAnalytics();
    const intervalId = setInterval(() => {
      fetchForecast();
      fetchAnalytics();
    }, 15000);
    return () => clearInterval(intervalId);
  }, [fetchForecast, fetchAnalytics]);

  const product = products.find((item) => String(item._id) === selectedId);
  const regression = useMemo(
    () => linearRegression(product?.monthlySales || []),
    [product]
  );
  const nextMonthKey = currentMonth ? shiftMonthKey(currentMonth, 1) : "";
  const nextMonthForecast = product
    ? regression.predict(product.monthlySales.length + 1)
    : 0;
  const restockForecasts = products.map((item) => {
    const predictedUnits = linearRegression(item.monthlySales).predict(
      item.monthlySales.length + 1
    );
    return {
      product: item,
      predictedUnits,
      ...getRestockForecast(item, predictedUnits),
    };
  });
  const selectedRestock = restockForecasts.find(
    (item) => String(item.product._id) === selectedId
  );

  const revSeries = analytics?.summary?.revenue?.series || [];
  const ordSeries = analytics?.summary?.orders?.series || [];
  const unitsSeries = analytics?.summary?.unitsSold?.series || [];
  const revForecast = analytics?.summary?.revenue?.forecast || [];
  const ordForecast = analytics?.summary?.orders?.forecast || [];
  const unitsForecast = analytics?.summary?.unitsSold?.forecast || [];

  const currentMonthRev = analytics?.summary?.revenue?.currentMonthRevenue || 0;
  const currentMonthOrders = analytics?.summary?.orders?.currentMonthOrders || 0;
  const currentMonthUnits = analytics?.summary?.unitsSold?.currentMonthUnits || 0;

  const dataMonths = analytics?.period?.monthsOfData || 0;

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-gray-800">Sales Forecasting</h1>
          <p className="mt-1 text-sm text-gray-500">
            Forecast product sales from completed orders and plan stock replenishment.
          </p>
        </div>
        <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800">
          ML-powered analytics
        </span>
      </header>

      {loadError && (
        <div role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          Could not refresh the forecast: {loadError}
        </div>
      )}
      {analyticsError && (
        <div role="alert" className="rounded border border-orange-300 bg-orange-50 p-3 text-sm text-orange-800">
          Analytics unavailable: {analyticsError}
        </div>
      )}

      {/* Data sufficiency warnings */}
      {analytics && analytics.dataSufficiency && (
        <div className="rounded border border-yellow-200 bg-yellow-50 p-3 text-sm text-yellow-800">
          <p className="font-medium">Data sufficiency</p>
          <ul className="mt-1 list-disc list-inside text-xs space-y-1">
            {analytics.dataSufficiency.revenue.monthsAvailable < 6 && (
              <li>Revenue forecast: only {analytics.dataSufficiency.revenue.monthsAvailable} months of data (minimum 6 recommended)</li>
            )}
            {analytics.dataSufficiency.restockTraining.assessment === "insufficient" && (
              <li>
                Logistic regression: insufficient product-month observations ({analytics.dataSufficiency.restockTraining.productsWithHistory} products) for reliable restock probability
              </li>
            )}
            {analytics.metadata.notes?.map((note, i) => (
              <li key={i}>{note}</li>
            ))}
          </ul>
        </div>
      )}

      {/* KPI Cards */}
      {analytics && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-7">
          <MetricCard
            title="Total Sales Revenue"
            value={`Rs.${analytics.summary.revenue.series.reduce((a, b) => a + b.revenue, 0).toLocaleString()}`}
            subtitle="Historical period"
          />
          <MetricCard
            title="Total Completed Orders"
            value={analytics.summary.orders.series.reduce((a, b) => a + b.orders, 0).toLocaleString()}
            subtitle="Historical period"
          />
          <MetricCard
            title="Total Units Sold"
            value={analytics.summary.unitsSold.series.reduce((a, b) => a + b.unitsSold, 0).toLocaleString()}
            subtitle="Historical period"
          />
          <MetricCard
            title="Avg Order Value"
            value={`Rs.${(analytics.summary.revenue.series.reduce((a, b) => a + b.revenue, 0) / Math.max(1, analytics.summary.orders.series.reduce((a, b) => a + b.orders, 0))).toFixed(0)}`}
            subtitle="Historical period"
          />
          <MetricCard
            title="Predicted Next Month Revenue"
            value={`Rs.${revForecast[0]?.toLocaleString() || 0}`}
            subtitle={`Model: ${analytics.summary.revenue.modelEquation}`}
            colorClass="text-blue-700 border-blue-100"
          />
          <MetricCard
            title="Predicted Next Month Orders"
            value={ordForecast[0]?.toLocaleString() || 0}
            subtitle={`Model: ${analytics.summary.orders.modelEquation}`}
            colorClass="text-blue-700 border-blue-100"
          />
          <MetricCard
            title="Predicted Next Month Units"
            value={unitsForecast[0]?.toLocaleString() || 0}
            subtitle={`Model: ${analytics.summary.unitsSold.modelEquation}`}
            colorClass="text-blue-700 border-blue-100"
          />
        </div>
      )}

      {/* Model Evaluation Metrics */}
      {analytics && analytics.modelEvaluation && (
        <article className="rounded border bg-white p-4">
          <h2 className="text-sm font-semibold text-gray-800 mb-3">Model Evaluation</h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 text-sm">
            <div className="rounded border bg-gray-50 p-3">
              <p className="text-xs text-gray-500">Linear Regression (Revenue)</p>
              <p className="text-xs">MAE: {analytics.modelEvaluation.revenue.mae ?? "N/A"}</p>
              <p className="text-xs">RMSE: {analytics.modelEvaluation.revenue.rmse ?? "N/A"}</p>
              <p className="text-xs">MAPE: {analytics.modelEvaluation.revenue.mape ?? "N/A"}%</p>
              <p className="text-xs">R²: {analytics.summary.revenue.rSquared?.toFixed(3) ?? "N/A"}</p>
            </div>
            <div className="rounded border bg-gray-50 p-3">
              <p className="text-xs text-gray-500">Linear Regression (Orders)</p>
              <p className="text-xs">MAE: {analytics.modelEvaluation.orders.mae ?? "N/A"}</p>
              <p className="text-xs">RMSE: {analytics.modelEvaluation.orders.rmse ?? "N/A"}</p>
              <p className="text-xs">MAPE: {analytics.modelEvaluation.orders.mape ?? "N/A"}%</p>
              <p className="text-xs">R²: {analytics.summary.orders.rSquared?.toFixed(3) ?? "N/A"}</p>
            </div>
            <div className="rounded border bg-gray-50 p-3">
              <p className="text-xs text-gray-500">Linear Regression (Units Sold)</p>
              <p className="text-xs">MAE: {analytics.modelEvaluation.unitsSold.mae ?? "N/A"}</p>
              <p className="text-xs">RMSE: {analytics.modelEvaluation.unitsSold.rmse ?? "N/A"}</p>
              <p className="text-xs">MAPE: {analytics.modelEvaluation.unitsSold.mape ?? "N/A"}%</p>
              <p className="text-xs">R²: {analytics.summary.unitsSold.rSquared?.toFixed(3) ?? "N/A"}</p>
            </div>
          </div>
          <div className="mt-3 text-xs text-gray-500 space-y-1">
            <p>Data period: {analytics.period.dataPeriod.start} to {analytics.period.dataPeriod.end}</p>
            <p>Months of data: {dataMonths}</p>
            <p>Generated: {new Date(analytics.metadata.generatedAt).toLocaleString()}</p>
          </div>
        </article>
      )}

      {/* Trend Charts */}
      {analytics && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <TrendChart
            series={revSeries.map((s) => ({ label: s.month, value: s.revenue }))}
            forecast={revForecast}
            metricLabel="Revenue"
            modelEquation={analytics.summary.revenue.modelEquation}
          />
          <TrendChart
            series={ordSeries.map((s) => ({ label: s.month, value: s.orders }))}
            forecast={ordForecast}
            metricLabel="Orders"
            modelEquation={analytics.summary.orders.modelEquation}
          />
          <TrendChart
            series={unitsSeries.map((s) => ({ label: s.month, value: s.unitsSold }))}
            forecast={unitsForecast}
            metricLabel="Units Sold"
            modelEquation={analytics.summary.unitsSold.modelEquation}
          />
        </div>
      )}

      {product && selectedRestock && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <label className="text-sm font-medium text-gray-700">
              Product
              <select
                value={selectedId}
                onChange={(event) => setSelectedId(event.target.value)}
                className="mt-1 block min-w-56 rounded border bg-white px-3 py-2"
              >
                {products.map((item) => (
                  <option key={item._id} value={item._id}>
                    {item.brand} — {item.name}
                  </option>
                ))}
              </select>
            </label>
            <p className="text-xs text-gray-500">
              Models: linear regression (sales) · logistic regression (restock likelihood)
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <article className="rounded border bg-white p-4">
              <p className="text-sm text-gray-500">
                {formatMonthLabel(currentMonth)} sold to date
              </p>
              <p className="mt-1 text-2xl font-semibold text-gray-800">
                {product.currentMonthSales} <span className="text-sm font-normal">units</span>
              </p>
            </article>
            <article className="rounded border bg-white p-4">
              <p className="text-sm text-gray-500">
                {formatMonthLabel(nextMonthKey)} sales forecast
              </p>
              <p className="mt-1 text-2xl font-semibold text-blue-700">
                {nextMonthForecast} <span className="text-sm font-normal">units</span>
              </p>
            </article>
            <article className="rounded border bg-white p-4">
              <p className="text-sm text-gray-500">Available stock</p>
              <p className="mt-1 text-2xl font-semibold text-gray-800">
                {product.stock || 0} <span className="text-sm font-normal">units</span>
              </p>
            </article>
            <article className="rounded border bg-white p-4">
              <p className="text-sm text-gray-500">Restock likelihood</p>
              <p className="mt-1 text-2xl font-semibold text-amber-700">
                {Math.round(selectedRestock.probability * 100)}%
              </p>
            </article>
          </div>

          <article className="rounded border bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold text-gray-800">
                  {product.brand} — {product.name} sales trend
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  Last six complete months and 3-month linear regression forecast
                </p>
              </div>
              <div className="flex flex-wrap gap-4 text-xs text-gray-600">
                <span className="flex items-center gap-2">
                  <i className="h-0.5 w-5 bg-pink-700" /> Completed-month sales
                </span>
                <span className="flex items-center gap-2">
                  <i className="h-0.5 w-5 border-t-2 border-dashed border-blue-600" /> Forecast
                </span>
              </div>
            </div>
            <div className="mt-4">
              <SalesChart
                product={product}
                months={months}
                currentMonth={currentMonth}
              />
            </div>
          </article>

          <article className="overflow-hidden rounded border bg-white">
            <div className="p-4 sm:p-5">
              <h2 className="font-semibold text-gray-800">Restock planning</h2>
              <p className="mt-1 text-xs text-gray-500">
                Logistic regression estimates whether next-month demand during supplier
                lead time plus safety stock may exceed current stock.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Product</th>
                    <th className="px-4 py-3 font-medium">
                      {formatMonthLabel(currentMonth)} MTD sold
                    </th>
                    <th className="px-4 py-3 font-medium">
                      {formatMonthLabel(nextMonthKey)} forecast
                    </th>
                    <th className="px-4 py-3 font-medium">In stock</th>
                    <th className="px-4 py-3 font-medium">Restock probability</th>
                    <th className="px-4 py-3 font-medium">Suggested action</th>
                  </tr>
                </thead>
                <tbody>
                  {restockForecasts.map((forecast) => (
                    <tr key={forecast.product._id} className="border-t">
                      <td className="px-4 py-3 font-medium text-gray-800">
                        <span className="block">{forecast.product.name}</span>
                        <span className="text-xs font-normal text-gray-500">
                          {forecast.product.brand}
                        </span>
                      </td>
                      <td className="px-4 py-3">{forecast.product.currentMonthSales}</td>
                      <td className="px-4 py-3">{forecast.predictedUnits}</td>
                      <td className="px-4 py-3">{forecast.product.stock || 0}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div
                            role="progressbar"
                            aria-label={`${forecast.product.name} restock probability`}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={Math.round(forecast.probability * 100)}
                            className="h-2 w-20 overflow-hidden rounded-full bg-gray-100"
                          >
                            <div
                              className={`h-full rounded-full ${
                                forecast.needsRestock ? "bg-amber-500" : "bg-green-500"
                              }`}
                              style={{ width: `${forecast.probability * 100}%` }}
                            />
                          </div>
                          <span>{Math.round(forecast.probability * 100)}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {forecast.needsRestock ? (
                          <span className="font-medium text-amber-700">
                            Restock ~{forecast.recommendedUnits} units
                          </span>
                        ) : (
                          <span className="font-medium text-green-700">
                            Stock looks sufficient
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        </>
      )}

      {!product && !loadError && (
        <p className="rounded border bg-white p-6 text-center text-gray-500">
          {products.length === 0 ? "Loading live sales and inventory…" : "No products are available."}
        </p>
      )}

      <p className="text-xs text-gray-500">
        Forecasts are estimates based on a straight-line trend in completed-month
        sales. Storefront availability uses the same live product stock and does not
        expose admin sales forecasts.
      </p>
    </section>
  );
};

export default Forecasting;