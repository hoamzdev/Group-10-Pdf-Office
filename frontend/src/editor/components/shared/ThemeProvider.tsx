import { ReactNode } from "react";
import { MantineProvider } from "@mantine/core";
import { useIsomorphicEffect } from "@mantine/hooks";
import {
  mantineTheme,
  appCssVariablesResolver,
} from "@editor/theme/mantineTheme";
import { ToastProvider } from "@editor/components/toast";
import ToastRenderer from "@editor/components/toast/ToastRenderer";
import { ToastPortalBinder } from "@editor/components/toast";

import "@editor/tokens/tokens.css";
import "@editor/theme/index.css";

interface ThemeProviderProps {
  children: ReactNode;
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  useIsomorphicEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", "dark");
    root.setAttribute("data-app-theme", "custom");
    root.setAttribute("data-accent", "default");
  }, []);

  return (
    <MantineProvider
      theme={mantineTheme}
      cssVariablesResolver={appCssVariablesResolver}
      defaultColorScheme="dark"
      forceColorScheme="dark"
    >
      <ToastProvider>
        <ToastPortalBinder />
        {children}
        <ToastRenderer />
      </ToastProvider>
    </MantineProvider>
  );
}
