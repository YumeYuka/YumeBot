import "./style.css";
import { createRoot } from "react-dom/client";
import App from "./App";
import { initializeTelegramMiniApp, submitVerification } from "./services/telegramMiniApp";
import { loginRequest, requestState } from "./domain/login";

const url = new URL(location.href);
const request = loginRequest(url, import.meta.env.VITE_LOGIN_URL);
if (new URLSearchParams(location.hash.slice(1)).has("ticket")) {
  history.replaceState(null, "", location.pathname + location.search);
}
const ready = initializeTelegramMiniApp();
let submitted = false;
if (ready && request?.payload) {
  try {
    submitted = submitVerification(request.payload);
  } catch {
    // Show a retry instruction. Only the bot can confirm admission.
  }
}
createRoot(document.getElementById("app")!).render(
  <App
    state={ready ? requestState(url) : undefined}
    href={ready ? request?.href : undefined}
    submitted={submitted}
  />,
);
