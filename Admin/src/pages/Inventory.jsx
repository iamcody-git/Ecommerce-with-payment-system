import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { backendUrl, currency } from "../App";
import { toast } from "react-toastify";

const emptyAdjustment = { quantityChange: "", reason: "" };

const Inventory = ({ token }) => {
  const [products, setProducts] = useState([]);
  const [policy, setPolicy] = useState(null);
  const [adjustments, setAdjustments] = useState({});
  const [settings, setSettings] = useState({});
  const [movementProductId, setMovementProductId] = useState("");
  const [movements, setMovements] = useState([]);

  const authConfig = {
    headers: { Authorization: `Bearer ${token}` },
  };

  const fetchInventory = useCallback(async (silent = false) => {
    try {
      const response = await axios.get(
        `${backendUrl}/api/inventory/summary`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!response.data.success) {
        throw new Error(response.data.message || "Could not load inventory.");
      }

      setProducts(response.data.products);
      setPolicy(response.data.policy);
      setSettings((current) =>
        Object.fromEntries(
          response.data.products.map((product) => [
            product._id,
            current[product._id] || {
              leadTimeDays: product.leadTimeDays,
              safetyStock: product.safetyStock,
            },
          ])
        )
      );
    } catch (error) {
      if (!silent) {
        toast.error(error.response?.data?.message || error.message);
      }
    }
  }, [token]);

  useEffect(() => {
    fetchInventory();
    const intervalId = setInterval(() => fetchInventory(true), 15000);
    return () => clearInterval(intervalId);
  }, [fetchInventory]);

  const updateAdjustment = (productId, field, value) => {
    setAdjustments((current) => ({
      ...current,
      [productId]: {
        ...emptyAdjustment,
        ...current[productId],
        [field]: value,
      },
    }));
  };

  const submitAdjustment = async (productId) => {
    const adjustment = adjustments[productId] || emptyAdjustment;
    try {
      const response = await axios.post(
        `${backendUrl}/api/inventory/adjust`,
        {
          productId,
          quantityChange: Number(adjustment.quantityChange),
          reason: adjustment.reason,
        },
        authConfig
      );
      if (!response.data.success) {
        throw new Error(response.data.message || "Could not update stock.");
      }

      toast.success(response.data.message);
      setAdjustments((current) => ({
        ...current,
        [productId]: emptyAdjustment,
      }));
      await fetchInventory();
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    }
  };

  const saveSettings = async (productId) => {
    try {
      const response = await axios.post(
        `${backendUrl}/api/inventory/settings`,
        {
          productId,
          ...settings[productId],
        },
        authConfig
      );
      if (!response.data.success) {
        throw new Error(response.data.message || "Could not save reorder settings.");
      }

      toast.success(response.data.message);
      setSettings((current) => ({
        ...current,
        [productId]: {
          leadTimeDays: Number(settings[productId].leadTimeDays),
          safetyStock: Number(settings[productId].safetyStock),
        },
      }));
      await fetchInventory();
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    }
  };

  const toggleMovements = async (productId) => {
    if (movementProductId === productId) {
      setMovementProductId("");
      setMovements([]);
      return;
    }

    try {
      const response = await axios.get(
        `${backendUrl}/api/inventory/movements/${productId}`,
        authConfig
      );
      if (!response.data.success) {
        throw new Error(response.data.message || "Could not load movement history.");
      }
      setMovementProductId(productId);
      setMovements(response.data.movements);
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    }
  };

  const lowStockCount = products.filter(
    (product) => product.stock > 0 && product.reorderRecommended
  ).length;
  const outOfStockCount = products.filter((product) => product.stock === 0).length;
  const fastMovingCount = products.filter(
    (product) => product.movementSpeed === "Fast-moving"
  ).length;
  const slowMovingCount = products.filter(
    (product) => product.movementSpeed === "Slow-moving"
  ).length;

  return (
    <section className="space-y-5">
      <header>
        <h1 className="text-2xl font-semibold text-gray-800">Inventory Intelligence</h1>
        <p className="mt-1 text-sm text-gray-500">
          Reorder point = (average daily demand × supplier lead time) + safety stock.
          Sales are measured over the last {policy?.salesWindowDays || 10} days.
          Fast-moving means at least {policy?.fastMoverUnitsPerDay || 10} units/day;
          no sales in that period is slow-moving.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Low stock", lowStockCount, "text-amber-700"],
          ["Out of stock", outOfStockCount, "text-red-700"],
          ["Fast-moving", fastMovingCount, "text-green-700"],
          ["Slow-moving", slowMovingCount, "text-gray-700"],
        ].map(([label, count, color]) => (
          <div key={label} className="rounded border bg-white p-4">
            <p className="text-sm text-gray-500">{label}</p>
            <p className={`mt-1 text-2xl font-semibold ${color}`}>{count}</p>
          </div>
        ))}
      </div>

      {lowStockCount + outOfStockCount > 0 && (
        <div className="rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          Inventory alert: {outOfStockCount} product(s) are out of stock and{" "}
          {lowStockCount} are at or below their reorder point.
        </div>
      )}

      <div className="space-y-4">
        {products.map((product) => {
          const draft = settings[product._id] || {
            leadTimeDays: product.leadTimeDays,
            safetyStock: product.safetyStock,
          };
          const adjustment = adjustments[product._id] || emptyAdjustment;
          const statusClass =
            product.stock === 0
              ? "bg-red-100 text-red-700"
              : product.reorderRecommended
                ? "bg-amber-100 text-amber-800"
                : "bg-green-100 text-green-700";

          return (
            <article key={product._id} className="rounded border bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <img
                    src={product.image?.[0]}
                    alt={product.name}
                    className="h-14 w-14 rounded border object-cover"
                  />
                  <div className="min-w-0">
                    <h2 className="truncate font-medium text-gray-800">{product.name}</h2>
                    <p className="text-sm text-gray-500">
                      {currency} {product.price} · {product.brand} · {product.type}
                    </p>
                  </div>
                </div>
                <span className={`rounded px-2 py-1 text-xs font-semibold ${statusClass}`}>
                  {product.stock === 0
                    ? "Out of stock"
                    : product.reorderRecommended
                      ? "Reorder recommended"
                      : "In stock"}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
                <p>Available: <b>{product.stock}</b> unit(s)</p>
                <p>Sold in {policy?.salesWindowDays || 10} days: <b>{product.unitsSold}</b></p>
                <p>Average demand: <b>{product.averageDailyDemand.toFixed(2)}</b>/day</p>
                <p>Movement: <b>{product.movementSpeed}</b></p>
                <p>Reorder point: <b>{product.reorderPoint}</b> unit(s)</p>
                <p>Suggested order: <b>{product.recommendedReorderQuantity}</b> unit(s)</p>
              </div>

              <div className="mt-4 grid gap-4 border-t pt-4 lg:grid-cols-2">
                <form
                  className="space-y-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    submitAdjustment(product._id);
                  }}
                >
                  <p className="text-sm font-medium">Receive stock or correct count</p>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="number"
                      step="1"
                      value={adjustment.quantityChange}
                      onChange={(event) =>
                        updateAdjustment(product._id, "quantityChange", event.target.value)
                      }
                      placeholder="+ units or - correction"
                      aria-label={`Stock change for ${product.name}`}
                      className="w-44 rounded border px-2 py-2"
                      required
                    />
                    <input
                      type="text"
                      value={adjustment.reason}
                      onChange={(event) =>
                        updateAdjustment(product._id, "reason", event.target.value)
                      }
                      placeholder="Reason"
                      aria-label={`Stock change reason for ${product.name}`}
                      className="min-w-40 flex-1 rounded border px-2 py-2"
                      maxLength={200}
                      required
                    />
                    <button className="rounded bg-black px-4 py-2 text-white">
                      Save stock
                    </button>
                  </div>
                </form>

                <form
                  className="space-y-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    saveSettings(product._id);
                  }}
                >
                  <p className="text-sm font-medium">Reorder settings</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="text-xs text-gray-600">
                      Lead time (days)
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={draft.leadTimeDays}
                        onChange={(event) =>
                          setSettings((current) => ({
                            ...current,
                            [product._id]: {
                              ...draft,
                              leadTimeDays: event.target.value,
                            },
                          }))
                        }
                        className="mt-1 block w-24 rounded border px-2 py-2 text-sm"
                      />
                    </label>
                    <label className="text-xs text-gray-600">
                      Safety stock (units)
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={draft.safetyStock}
                        onChange={(event) =>
                          setSettings((current) => ({
                            ...current,
                            [product._id]: {
                              ...draft,
                              safetyStock: event.target.value,
                            },
                          }))
                        }
                        className="mt-1 block w-24 rounded border px-2 py-2 text-sm"
                      />
                    </label>
                    <button className="mt-4 rounded border px-4 py-2 hover:bg-gray-50">
                      Save settings
                    </button>
                  </div>
                </form>
              </div>

              <button
                type="button"
                onClick={() => toggleMovements(product._id)}
                className="mt-3 text-sm font-medium text-blue-700 underline"
              >
                {movementProductId === product._id
                  ? "Hide stock movement history"
                  : "View stock movement history"}
              </button>

              {movementProductId === product._id && (
                <div className="mt-3 overflow-x-auto">
                  {movements.length === 0 ? (
                    <p className="text-sm text-gray-500">No stock movements recorded.</p>
                  ) : (
                    <table className="w-full min-w-[520px] text-left text-xs">
                      <thead>
                        <tr className="border-b text-gray-500">
                          <th className="py-2">Date</th>
                          <th>Type</th>
                          <th>Change</th>
                          <th>Stock after</th>
                          <th>Reason</th>
                        </tr>
                      </thead>
                      <tbody>
                        {movements.map((movement) => (
                          <tr key={movement._id} className="border-b last:border-0">
                            <td className="py-2">
                              {new Date(movement.date).toLocaleString()}
                            </td>
                            <td className="capitalize">{movement.type}</td>
                            <td>{movement.quantityChange > 0 ? "+" : ""}{movement.quantityChange}</td>
                            <td>{movement.stockAfter}</td>
                            <td>{movement.reason}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {products.length === 0 && (
        <p className="rounded border bg-white p-6 text-center text-gray-500">
          No products are available for inventory tracking.
        </p>
      )}
    </section>
  );
};

export default Inventory;
