"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from "lucide-react";

export type ToastVariant = "success" | "info" | "warning" | "error";

export interface ToastItem {
  id: string;
  variant: ToastVariant;
  title: string;
  message?: string;
}

export interface DialogRequest {
  id: string;
  kind: "confirm" | "alert" | "prompt";
  variant?: "success" | "info" | "warning" | "error" | "question";
  title: string;
  text?: string;
  confirmButtonText: string;
  cancelButtonText?: string;
  isDestructive?: boolean;
  inputValue?: string;
  inputPlaceholder?: string;
  inputValidator?: (value: string) => string | null;
  resolve: (value: boolean | string | null) => void;
}

interface FeedbackBridge {
  pushToast: (toast: Omit<ToastItem, "id">) => void;
  pushDialog: (dialog: Omit<DialogRequest, "id">) => void;
}

let activeBridge: FeedbackBridge | null = null;
let pendingCounter = 0;

function stripEmojiPrefix(input: string): string {
  return input
    .replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/gu, "")
    .trim();
}

export function emitToast(variant: ToastVariant, title: string, message?: string): void {
  const cleanTitle = stripEmojiPrefix(title) || title;
  const cleanMessage = message ? stripEmojiPrefix(message) || message : undefined;
  if (activeBridge) {
    activeBridge.pushToast({ variant, title: cleanTitle, message: cleanMessage });
  }
}

export function emitDialog(dialog: Omit<DialogRequest, "id">): void {
  if (activeBridge) {
    activeBridge.pushDialog({
      ...dialog,
      title: stripEmojiPrefix(dialog.title) || dialog.title,
    });
  } else {
    if (dialog.kind === "confirm") {
      dialog.resolve(false);
    } else if (dialog.kind === "prompt") {
      dialog.resolve(null);
    } else {
      dialog.resolve(true);
    }
  }
}

const TOAST_STYLES: Record<ToastVariant, { container: string; icon: React.ReactNode }> = {
  success: {
    container: "border-emerald-200 bg-white text-[#1C1917]",
    icon: <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />,
  },
  info: {
    container: "border-[#D5CBB8] bg-white text-[#1C1917]",
    icon: <Info className="h-4 w-4 shrink-0 text-[#1E3A5F]" aria-hidden="true" />,
  },
  warning: {
    container: "border-amber-200 bg-white text-[#1C1917]",
    icon: <TriangleAlert className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />,
  },
  error: {
    container: "border-red-200 bg-white text-[#1C1917]",
    icon: <AlertCircle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />,
  },
};

export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isCameraRoute = pathname === "/camera" || pathname?.startsWith("/camera/");
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [dialogQueue, setDialogQueue] = useState<DialogRequest[]>([]);
  const [promptValue, setPromptValue] = useState("");
  const [promptError, setPromptError] = useState<string | null>(null);
  const pausedIdsRef = useRef<Set<string>>(new Set());
  const toastTimersRef = useRef<Map<string, number>>(new Map());
  const dialogTitleId = useId();
  const dialogDescId = useId();
  const promptInputId = useId();
  const lastFocusedRef = useRef<HTMLElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const activeDialog = dialogQueue[0] ?? null;

  const clearToastTimer = useCallback((id: string) => {
    const existing = toastTimersRef.current.get(id);
    if (existing !== undefined) {
      window.clearTimeout(existing);
      toastTimersRef.current.delete(id);
    }
  }, []);

  const scheduleToastDismiss = useCallback(
    (id: string, delayMs: number) => {
      clearToastTimer(id);
      const timerId = window.setTimeout(() => {
        toastTimersRef.current.delete(id);
        if (!pausedIdsRef.current.has(id)) {
          setToasts((prev) => prev.filter((item) => item.id !== id));
        }
      }, delayMs);
      toastTimersRef.current.set(id, timerId);
    },
    [clearToastTimer]
  );

  useEffect(() => {
    const timersMap = toastTimersRef.current;
    activeBridge = {
      pushToast: (toast) => {
        const id = `toast-${++pendingCounter}-${Date.now()}`;
        setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
        scheduleToastDismiss(id, 3600);
      },
      pushDialog: (req) => {
        const id = `dlg-${++pendingCounter}-${Date.now()}`;
        setDialogQueue((prev) => [...prev, { ...req, id }]);
      },
    };
    return () => {
      activeBridge = null;
      timersMap.forEach((timerId) => window.clearTimeout(timerId));
      timersMap.clear();
    };
  }, [scheduleToastDismiss]);

  useEffect(() => {
    if (!activeDialog) return;
    lastFocusedRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setPromptValue(activeDialog.inputValue ?? "");
    setPromptError(null);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = window.setTimeout(() => {
      const container = dialogRef.current;
      if (!container) return;
      const firstInput = container.querySelector<HTMLElement>("input, button[data-autofocus], button");
      firstInput?.focus();
    }, 0);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setDialogQueue((prev) => prev.slice(1));
        activeDialog.resolve(
          activeDialog.kind === "confirm" ? false : activeDialog.kind === "prompt" ? null : true
        );
        return;
      }

      if (event.key === "Tab" && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => el.offsetParent !== null);
        if (focusable.length === 0) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
      lastFocusedRef.current?.focus();
    };
  }, [activeDialog]);

  function dismissToast(id: string) {
    clearToastTimer(id);
    pausedIdsRef.current.delete(id);
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }

  function closeDialog(result: boolean | string | null) {
    if (!activeDialog) return;
    const current = activeDialog;
    setDialogQueue((prev) => prev.slice(1));
    current.resolve(result);
  }

  function handleConfirmClick() {
    if (!activeDialog) return;
    if (activeDialog.kind === "prompt") {
      const error = activeDialog.inputValidator
        ? activeDialog.inputValidator(promptValue)
        : !promptValue.trim()
        ? "Harap isi bidang ini."
        : null;
      if (error) {
        setPromptError(error);
        return;
      }
      closeDialog(promptValue.trim());
      return;
    }
    closeDialog(true);
  }

  return (
    <>
      {children}

      {/* Accessible Toast Stack */}
      <div
        className={`pointer-events-none fixed z-[90] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2 no-print ${
          isCameraRoute
            ? "top-16 right-4 sm:right-6"
            : "bottom-20 md:bottom-6 right-4 sm:right-6"
        }`}
        aria-live="polite"
        aria-relevant="additions text"
      >
        {toasts.map((toast) => {
          const style = TOAST_STYLES[toast.variant];
          return (
            <div
              key={toast.id}
              role={toast.variant === "error" ? "alert" : "status"}
              onMouseEnter={() => {
                pausedIdsRef.current.add(toast.id);
                clearToastTimer(toast.id);
              }}
              onMouseLeave={() => {
                pausedIdsRef.current.delete(toast.id);
                scheduleToastDismiss(toast.id, 1800);
              }}
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-3.5 py-3 shadow-editorial-md animate-fade-in ${style.container}`}
            >
              <span className="mt-0.5">{style.icon}</span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#1C1917]">{toast.title}</p>
                {toast.message ? (
                  <p className="mt-0.5 text-xs leading-relaxed text-[#57534E]">{toast.message}</p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#57534E] transition-colors hover:bg-[#F3EFE8] hover:text-[#1C1917]"
                aria-label="Tutup notifikasi"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Accessible Confirm / Alert / Prompt Dialog */}
      {activeDialog ? (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#1C1917]/50 p-4 backdrop-blur-sm no-print"
          role="presentation"
          onClick={() => {
            if (activeDialog.kind !== "alert") {
              closeDialog(activeDialog.kind === "confirm" ? false : null);
            }
          }}
        >
          <div
            ref={dialogRef}
            role={activeDialog.kind === "confirm" ? "alertdialog" : "dialog"}
            aria-modal="true"
            aria-labelledby={dialogTitleId}
            aria-describedby={activeDialog.text ? dialogDescId : undefined}
            className="w-full max-w-md rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-6 shadow-editorial-lg"
            onClick={(event) => event.stopPropagation()}
          >
            <h2
              id={dialogTitleId}
              className="font-serif text-lg font-bold tracking-tight text-[#1C1917]"
            >
              {activeDialog.title}
            </h2>
            {activeDialog.text ? (
              <p id={dialogDescId} className="mt-2 text-sm leading-relaxed text-[#57534E]">
                {activeDialog.text}
              </p>
            ) : null}

            {activeDialog.kind === "prompt" ? (
              <div className="mt-4">
                <label htmlFor={promptInputId} className="sr-only">
                  {activeDialog.title}
                </label>
                <input
                  id={promptInputId}
                  type="text"
                  value={promptValue}
                  placeholder={activeDialog.inputPlaceholder || "Ketik di sini..."}
                  onChange={(event) => {
                    setPromptValue(event.target.value);
                    if (promptError) setPromptError(null);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      handleConfirmClick();
                    }
                  }}
                  className="w-full rounded-xl border border-[#D5CBB8] bg-white px-3.5 py-2.5 text-base text-[#1C1917] placeholder:text-[#78716C] focus:border-[#8C3B2B] focus:outline-none sm:text-sm"
                />
                {promptError ? (
                  <p className="mt-1.5 text-xs font-medium text-red-700" role="alert">
                    {promptError}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              {activeDialog.kind !== "alert" ? (
                <button
                  type="button"
                  onClick={() => closeDialog(activeDialog.kind === "confirm" ? false : null)}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#D5CBB8] bg-white px-4 py-2 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#F3EFE8]"
                >
                  {activeDialog.cancelButtonText || "Batal"}
                </button>
              ) : null}
              <button
                type="button"
                data-autofocus={activeDialog.kind !== "prompt" ? "true" : undefined}
                onClick={handleConfirmClick}
                className={`inline-flex min-h-[44px] items-center justify-center rounded-xl px-5 py-2 text-sm font-semibold text-white transition-colors ${
                  activeDialog.isDestructive
                    ? "bg-red-700 hover:bg-red-800"
                    : "bg-[#8C3B2B] hover:bg-[#732F22]"
                }`}
              >
                {activeDialog.confirmButtonText}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
