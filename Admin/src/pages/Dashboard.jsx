import React, { useEffect, useState } from "react";
import axios from "axios";
import { backendUrl, currency } from "../App";
import { toast } from "react-toastify";

const currencyFormat = (value) => `${currency} ${Number(value || 0).toFixed(2)}`;

const Dashboard = ({ token }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchStats = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const response = await axios.get(`${backendUrl}/api/order/dashboard`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data.success) {
        setData(response.data);
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    const intervalId = setInterval(fetchStats, 30000);
    return () => clearInterval(intervalId);
  }, [token]);

  const today = data?.today;
  const monthly = data?.monthly || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl sm:text-4xl font-bold text-gray-800 tracking-tight">
          Sales Dashboard
        </h1>
        <p className="text-gray-600">
          Today's sales, payment-method breakdown, and monthly totals.
        </p>
      </div>

      {loading && !data && <p className="text-gray-500">Loading…</p>}

      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white border rounded-lg p-5">
          <p className="text-sm text-gray-500">Today's Orders</p>
          <p className="text-3xl font-bold text-gray-800 mt-1">
            {today?.orders ?? 0}
          </p>
          <p className="text-sm text-gray-600 mt-1">
            {currencyFormat(today?.amount)}
          </p>
        </div>
        <div className="bg-white border rounded-lg p-5">
          <p className="text-sm text-gray-500">Total Sales (Today)</p>
          <p className="text-3xl font-bold text-pink-700 mt-1">
            {currencyFormat(today?.amount)}
          </p>
          <p className="text-sm text-gray-600 mt-1">
            {today?.orders ?? 0} order{(today?.orders ?? 0) !== 1 ? "s" : ""}
          </p>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-semibold text-gray-800 mb-3">
          Today's Sales by Payment Method
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Object.entries(today?.byMethod || {}).map(([method, info]) => (
            <div key={method} className="bg-white border rounded-lg p-4">
              <p className="text-sm font-medium text-gray-700">{method}</p>
              <p className="text-2xl font-bold text-gray-800 mt-1">
                {info.orders}
              </p>
              <p className="text-sm text-gray-600">{currencyFormat(info.amount)}</p>
            </div>
          ))}
          {Object.keys(today?.byMethod || {}).length === 0 && (
            <p className="text-gray-500">No sales today yet.</p>
          )}
        </div>
      </section>

      <section>
        <h2 className="text-xl font-semibold text-gray-800 mb-3">
          Monthly Sales
        </h2>
        <div className="bg-white border rounded-lg overflow-x-auto">
          <table className="w-full text-sm text-gray-600">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Month</th>
                <th className="px-4 py-3 text-left font-medium">Orders</th>
                <th className="px-4 py-3 text-left font-medium">Total Amount</th>
                <th className="px-4 py-3 text-left font-medium">By Method</th>
              </tr>
            </thead>
            <tbody>
              {monthly.map((m) => (
                <tr key={m.key} className="border-t">
                  <td className="px-4 py-3 font-medium text-gray-800">{m.key}</td>
                  <td className="px-4 py-3">{m.orders}</td>
                  <td className="px-4 py-3">{currencyFormat(m.amount)}</td>
                  <td className="px-4 py-3">
                    {Object.entries(m.byMethod || {})
                      .map(
                        ([method, info]) =>
                          `${method}: ${info.orders} (${currencyFormat(info.amount)})`
                      )
                      .join(", ") || "—"}
                  </td>
                </tr>
              ))}
              {monthly.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-gray-500">
                    No sales data yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

export default Dashboard;