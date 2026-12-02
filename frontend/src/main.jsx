import React from "react";
import { createRoot } from "react-dom/client";
import PrivacyNotice, { isPrivacyNoticeUrl } from "./PrivacyNotice.jsx";
import App from "./App.jsx";
import "./styles.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {isPrivacyNoticeUrl() ? <PrivacyNotice /> : <App />}
  </React.StrictMode>,
);
