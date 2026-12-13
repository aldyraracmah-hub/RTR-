import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import App from "./App";
import AdminApp from "./admin/AdminApp";
import { SiteProvider } from "./data/SiteContext";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/admin/*" element={<AdminApp />} />
        <Route path="*" element={<SiteProvider><App /></SiteProvider>} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
