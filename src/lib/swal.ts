import { emitDialog, emitToast } from "@/components/ui/feedback-provider";

export function showToastSuccess(title: string, message?: string): void {
  emitToast("success", title, message);
}

export function showToastInfo(title: string, message?: string): void {
  emitToast("info", title, message);
}

export function showToastWarning(title: string, message?: string): void {
  emitToast("warning", title, message);
}

export function showToastError(title: string, message?: string): void {
  emitToast("error", title, message);
}

export function showConfirmDialog(options: {
  title: string;
  text?: string;
  confirmButtonText?: string;
  cancelButtonText?: string;
  isDestructive?: boolean;
  icon?: "warning" | "question" | "info";
}): Promise<boolean> {
  const isDestructive = options.isDestructive ?? true;
  return new Promise<boolean>((resolve) => {
    emitDialog({
      kind: "confirm",
      variant: options.icon || (isDestructive ? "warning" : "question"),
      title: options.title,
      text: options.text,
      isDestructive,
      confirmButtonText:
        options.confirmButtonText || (isDestructive ? "Ya, Hapus" : "Ya, Lanjutkan"),
      cancelButtonText: options.cancelButtonText || "Batal",
      resolve: (value) => resolve(Boolean(value)),
    });
  });
}

export function showSuccessAlert(title: string, text?: string): Promise<void> {
  return new Promise<void>((resolve) => {
    emitDialog({
      kind: "alert",
      variant: "success",
      title,
      text,
      confirmButtonText: "Selesai",
      resolve: () => resolve(),
    });
  });
}

export function showErrorAlert(title: string, text?: string): Promise<void> {
  return new Promise<void>((resolve) => {
    emitDialog({
      kind: "alert",
      variant: "error",
      title,
      text,
      isDestructive: true,
      confirmButtonText: "Tutup",
      resolve: () => resolve(),
    });
  });
}

export function showPromptDialog(options: {
  title: string;
  text?: string;
  inputPlaceholder?: string;
  inputValue?: string;
  confirmButtonText?: string;
  cancelButtonText?: string;
  inputValidator?: (value: string) => string | null;
}): Promise<string | null> {
  return new Promise<string | null>((resolve) => {
    emitDialog({
      kind: "prompt",
      title: options.title,
      text: options.text,
      inputValue: options.inputValue,
      inputPlaceholder: options.inputPlaceholder,
      inputValidator: options.inputValidator,
      confirmButtonText: options.confirmButtonText || "Simpan",
      cancelButtonText: options.cancelButtonText || "Batal",
      resolve: (value) => resolve(typeof value === "string" ? value : null),
    });
  });
}
