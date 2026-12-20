import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

// Po nowym wdrożeniu starsza karta może prosić o nieistniejący chunk JS — jednorazowo odśwież.
const RELOAD_KEY = "slodkolandia_chunk_reload_ts";
window.addEventListener("vite:preloadError", (event) => {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) || "0");
    if (Date.now() - last > 10_000) {
      sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
      event.preventDefault();
      window.location.reload();
    }
  } catch {
    // brak dostępu do sessionStorage — nie zapętlaj odświeżania
  }
});

createRoot(document.getElementById("root")!).render(<App />);