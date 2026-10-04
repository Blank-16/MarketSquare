"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { useEffect, useState, type ReactNode } from "react";
import { useAuthStore } from "@/hooks/useAuthStore";
import { api } from "@/lib/api";
import { ToastContainer } from "@/components/ToastContainer";

export function Providers({ children }: { children: ReactNode }) {
  const markSessionReady = useAuthStore((state) => state.markSessionReady);
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
          },
        },
      }),
  );

  useEffect(() => {
    void api.restoreSession().finally(markSessionReady);
  }, [markSessionReady]);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="data-theme" defaultTheme="system" enableSystem>
        {children}
        <ToastContainer />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
