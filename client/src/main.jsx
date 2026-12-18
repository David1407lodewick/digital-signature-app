import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import { KeySessionProvider } from "./context/KeySession.jsx";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <KeySessionProvider>
        <App />
      </KeySessionProvider>
    </BrowserRouter>
  </React.StrictMode>
);
