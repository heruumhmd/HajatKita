"use client";

import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { logger } from "@/lib/logger";

const GUEST_ENTERED_KEY = "HAJAT_GUEST_ENTERED_WORKSPACE";

export interface UIModalContextValue {
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  isProfileModalOpen: boolean;
  setIsProfileModalOpen: (open: boolean) => void;
  isTourOpen: boolean;
  setIsTourOpen: (open: boolean) => void;
  guestEnteredWorkspace: boolean;
  setGuestEnteredWorkspace: (entered: boolean) => void;
}

const UIModalContext = createContext<UIModalContextValue | null>(null);

export function UIModalProvider({ children }: { children: React.ReactNode }) {
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isTourOpen, setIsTourOpen] = useState(false);
  const [guestEnteredWorkspace, setGuestEnteredWorkspaceState] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return sessionStorage.getItem(GUEST_ENTERED_KEY) === "true";
    } catch (err) {
      logger.warn("Could not read guestEnteredWorkspace from sessionStorage", err);
      return false;
    }
  });

  const setGuestEnteredWorkspace = useCallback((entered: boolean) => {
    setGuestEnteredWorkspaceState(entered);
    if (typeof window === "undefined") return;
    try {
      if (entered) {
        sessionStorage.setItem(GUEST_ENTERED_KEY, "true");
      } else {
        sessionStorage.removeItem(GUEST_ENTERED_KEY);
      }
    } catch (err) {
      logger.warn("Could not persist guestEnteredWorkspace to sessionStorage", err);
    }
  }, []);

  const value = useMemo<UIModalContextValue>(
    () => ({
      isAuthModalOpen,
      setIsAuthModalOpen,
      isProfileModalOpen,
      setIsProfileModalOpen,
      isTourOpen,
      setIsTourOpen,
      guestEnteredWorkspace,
      setGuestEnteredWorkspace,
    }),
    [
      isAuthModalOpen,
      isProfileModalOpen,
      isTourOpen,
      guestEnteredWorkspace,
      setGuestEnteredWorkspace,
    ]
  );

  return <UIModalContext.Provider value={value}>{children}</UIModalContext.Provider>;
}

export function useUIModals(): UIModalContextValue {
  const ctx = useContext(UIModalContext);
  if (!ctx) {
    throw new Error("useUIModals must be used within a UIModalProvider");
  }
  return ctx;
}
