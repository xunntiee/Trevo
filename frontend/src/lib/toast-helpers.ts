import { toast } from "sonner";

/**
 * Helpers around `sonner` toast với dedup logic.
 *
 * Vấn đề: rapid duplicate errors (vd 3 retry network fail liên tiếp) → 3 toast
 * cùng nội dung stack lên → spam UI.
 *
 * Giải pháp: dùng `id` của sonner làm dedup key. Cùng `id` đang sống = update
 * existing thay vì create new toast. Hash message + variant → id.
 *
 * Cách dùng (thay vì `toast.error(message)`):
 *   showError("Không tạo được đơn hàng.")
 *   showSuccess("Đã lưu thay đổi.")
 *
 * Bạn cũng có thể truyền explicit id để dedup theo "intent" thay vì "message":
 *   showError("Lỗi A", { id: "save-form" })
 *   showError("Lỗi B", { id: "save-form" })  // replace lỗi A
 */

function hashString(value: string): string {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return String(hash);
}

type ToastOptions = {
  /**
   * Override id để dedup theo intent (vd "save-form"). Mặc định = hash(message).
   */
  id?: string;
  description?: string;
};

export function showError(message: string, opts: ToastOptions = {}) {
  return toast.error(message, {
    id: opts.id ?? `err:${hashString(message)}`,
    description: opts.description,
  });
}

export function showSuccess(message: string, opts: ToastOptions = {}) {
  return toast.success(message, {
    id: opts.id ?? `ok:${hashString(message)}`,
    description: opts.description,
  });
}

export function showInfo(message: string, opts: ToastOptions = {}) {
  return toast(message, {
    id: opts.id ?? `info:${hashString(message)}`,
    description: opts.description,
  });
}

export function showWarning(message: string, opts: ToastOptions = {}) {
  return toast.warning(message, {
    id: opts.id ?? `warn:${hashString(message)}`,
    description: opts.description,
  });
}

/**
 * Re-export `toast` raw cho các case cần custom (promise toast, async dismiss, etc.)
 */
export { toast };
