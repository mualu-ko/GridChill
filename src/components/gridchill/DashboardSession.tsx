import { createContext, useContext, useState, type ReactNode } from "react";
import type { UIMessage } from "ai";
import type { CommodityId } from "@/lib/sim";
import type { LocationId } from "@/lib/weather";

export type GuideMessage = UIMessage & { screenLabel: string };
export interface GuideThread {
  id: string;
  title: string;
  messages: GuideMessage[];
  pending: boolean;
  error: string | null;
}

function useSessionState() {
  const [portal, setPortal] = useState<"operator" | "vpp">("operator");
  const [loc, setLoc] = useState<LocationId>("naivasha");
  const [commodityId, setCommodityId] = useState<CommodityId>("cut_roses");
  const [stress, setStress] = useState(false);
  const [hubRoomCount, setHubRoomCount] = useState(10);
  const [hubRoomInput, setHubRoomInput] = useState("10");
  const [presetId, setPresetId] = useState("custom");
  const [threads, setThreads] = useState<GuideThread[]>([]);
  return {
    portal,
    setPortal,
    loc,
    setLoc,
    commodityId,
    setCommodityId,
    stress,
    setStress,
    hubRoomCount,
    setHubRoomCount,
    hubRoomInput,
    setHubRoomInput,
    presetId,
    setPresetId,
    threads,
    setThreads,
  };
}

const SessionContext = createContext<ReturnType<typeof useSessionState> | null>(null);

/** In-memory only: survives chat navigation but is cleared on page reload. */
export function DashboardSessionProvider({ children }: { children: ReactNode }) {
  const session = useSessionState();
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}

export function useDashboardSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("Dashboard session provider missing");
  return session;
}
