import React, { useEffect, useState } from "react";
import "./index.css";
import Navbar from "./components/Navbar";
import Sidebar from "./components/Sidebar";
import { Routes, Route } from "react-router-dom";
import Add from "./pages/Add";
import List from "./pages/List";
import Order from "./pages/Order";
import Login from "./components/Login";
import Inventory from "./pages/Inventory";
import Forecasting from "./pages/Forecasting";
import { ToastContainer } from "react-toastify";
import { assets as frontendAssets } from "../../Frontend/src/assets/assets";
import axios from "axios";

export const backendUrl = (
  import.meta.env.DEV ? "" : import.meta.env.VITE_BACKEND_URL || ""
).replace(/\/+$/, "");

export const currency = "Rs.";

const App = () => {
  const [token, setToken] = useState(localStorage.getItem("token") || "");


  useEffect(() => {
    localStorage.setItem("token", token);
  }, [token]);

  useEffect(() => {
    const interceptorId = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401 && localStorage.getItem("token")) {
          setToken("");
        }

        return Promise.reject(error);
      }
    );

    return () => axios.interceptors.response.eject(interceptorId);
  }, []);

  return (
    <div className="bg-gray-50 min-h-screen">
      <ToastContainer />
      {token === "" ? (
        <Login setToken={setToken} backendUrl={backendUrl} />
      ) : (
        <>
          <Navbar setToken={setToken} />
          <hr />
          <div className="flex w-full">
            <Sidebar />
            <div className="w-[70%] mx-auto ml-[max(5vw,25px)] my-8 text-gray-600 text-base">
              <Routes>
                <Route
                  path="/"
                  element={
                    <div className="flex flex-col gap-6 h-full">
                      <div className="flex flex-col gap-3">
                        <h1 className="text-4xl sm:text-5xl font-bold text-gray-800 tracking-tight">
                          Welcome to Admin Portal
                        </h1>
                        <p className="text-gray-600">
                          Use the sidebar to manage products, inventory, and
                          customer orders.
                        </p>
                      </div>

                      <div className="w-full h-[70vh] overflow-hidden">
                        <img
                          src={frontendAssets.banner2}
                          alt="Admin portal hero"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    </div>
                  }
                />
                <Route path="/add" element={<Add token={token} />} />
                <Route path="/list" element={<List token={token} />} />
                <Route path="/orders" element={<Order token={token} />} />
                <Route path="/inventory" element={<Inventory token={token} />} />
                <Route
                  path="/forecasting"
                  element={<Forecasting token={token} backendUrl={backendUrl} />}
                />
              </Routes>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default App;
