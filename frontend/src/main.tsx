import "@fontsource-variable/sofia-sans/index.css";
import "@fontsource-variable/sofia-sans-extra-condensed/index.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ApiError } from "./api/client";
import { App } from "./App";
import { startMotion } from "./motion";
import { startSounds } from "./sound";
import { startTheme } from "./theme";
import "@fontsource-variable/sofia-sans/wght-italic.css";
import "./styles.css";
import "./phone.css";
import "./phone-screens.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Asking again does not help if the server has already said no.
      retry: (failures, error) => failures < 1 && !(error instanceof ApiError && error.status < 500),
      refetchOnWindowFocus: false,
    },
  },
});

startTheme();
startMotion();
startSounds();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
