import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";
import "./i18n";
import { router } from "./router";
import { unlockAudio } from "./audio";
import "./global.css";

// iOS only starts audio from inside a gesture, so warm up on the first tap anywhere.
document.addEventListener("click", unlockAudio, { once: true });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
