import { useEffect } from "react";

/**
 * Cảnh báo khi user rời trang lúc form đang dirty (chưa save).
 *
 * - Browser tab close / reload: trigger `beforeunload` → native confirm dialog
 *   của browser ("Changes you made may not be saved").
 * - React Router navigation: Browser KHÔNG fire beforeunload cho SPA route change.
 *   Để chặn router navigate, cần dùng `useBlocker` riêng — phức tạp hơn, có thể
 *   thêm sau. Hook này giải quyết 80% case (close tab, reload, navigate ra ngoài).
 *
 * @param isDirty Form đang có thay đổi chưa lưu hay chưa.
 *
 * @example
 *   const [form, setForm] = useState(initialValues);
 *   const isDirty = JSON.stringify(form) !== JSON.stringify(initialValues);
 *   useUnsavedChangesWarning(isDirty);
 */
export function useUnsavedChangesWarning(isDirty: boolean) {
  useEffect(() => {
    if (!isDirty) return;

    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Modern browsers ignore custom message — chỉ show generic confirm.
      // Set returnValue để trigger native dialog (legacy compat).
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);
}
