"use client";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { REST_API_URL } from "@/providers/constants";
import { AlertCircle, CheckCircle2, Loader2, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";

type ApiStatus =
  | { state: "checking" }
  | { state: "online"; message: string }
  | { state: "offline"; message: string };

function getHealthUrl() {
  return `${REST_API_URL.replace(/\/$/, "")}/health`;
}

export function ApiConnectionStatus() {
  const [status, setStatus] = useState<ApiStatus>({ state: "checking" });

  useEffect(() => {
    let cancelled = false;

    async function check() {
      if (!cancelled) {
        setStatus((current) =>
          current.state === "online" ? current : { state: "checking" }
        );
      }

      try {
        const response = await fetch(getHealthUrl(), {
          method: "GET",
          credentials: "include",
        });

        if (!response.ok) {
          throw new Error(`API responded with ${response.status}`);
        }

        if (!cancelled) {
          setStatus({
            state: "online",
            message: "Connected to the API.",
          });
        }
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Failed to reach the API.";

        if (!cancelled) {
          setStatus({
            state: "offline",
            message,
          });
        }
      }
    }

    void check();
    const intervalId = window.setInterval(() => {
      void check();
    }, 15000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, []);

  if (status.state === "online") {
    return (
      <div className="flex items-center justify-end">
        <Badge variant="secondary" className="gap-2 px-3 py-1">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
          API online
        </Badge>
      </div>
    );
  }

  if (status.state === "checking") {
    return (
      <div className="flex items-center justify-end">
        <Badge variant="secondary" className="gap-2 px-3 py-1">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Checking API
        </Badge>
      </div>
    );
  }

  return (
    <Alert variant="destructive" className={cn("border-destructive/40")}>
      <WifiOff className="h-4 w-4" />
      <AlertTitle className="flex items-center gap-2">
        API unavailable
        <AlertCircle className="h-4 w-4" />
      </AlertTitle>
      <AlertDescription>
        <p>The admin panel could not connect to the API.</p>
        <p>{status.message}</p>
        <p>Expected endpoint: {getHealthUrl()}</p>
      </AlertDescription>
    </Alert>
  );
}

ApiConnectionStatus.displayName = "ApiConnectionStatus";
