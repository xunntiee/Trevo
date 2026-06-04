import { forwardRef, useCallback, type ComponentPropsWithoutRef } from "react";
import { DialogContent } from "@/components/ui/dialog";

type SafeDialogContentProps = ComponentPropsWithoutRef<typeof DialogContent> & {
  /**
   * Khi true, click outside hoặc Escape sẽ confirm trước khi đóng.
   * Khi false (default), modal đóng bình thường.
   */
  isDirty?: boolean;
  /**
   * Message confirm khi user attempt close form dirty.
   */
  confirmMessage?: string;
};

/**
 * Drop-in replacement cho `<DialogContent>` với guard chống mất data khi user
 * lỡ click backdrop hoặc press Escape lúc form đang dirty.
 *
 * Khi `isDirty=true`:
 *   - Click ngoài modal → native confirm "Bỏ thay đổi và đóng?"
 *   - Press Escape → same confirm
 *   - X button + DialogClose buttons vẫn đóng bình thường (user intent rõ ràng)
 *
 * Khi `isDirty=false`: hoạt động giống DialogContent gốc.
 *
 * @example
 *   <Dialog open={open} onOpenChange={setOpen}>
 *     <SafeDialogContent isDirty={hasChanges}>
 *       <form>...</form>
 *     </SafeDialogContent>
 *   </Dialog>
 */
export const SafeDialogContent = forwardRef<
  React.ElementRef<typeof DialogContent>,
  SafeDialogContentProps
>(function SafeDialogContent(
  {
    isDirty = false,
    confirmMessage = "Bạn có thay đổi chưa lưu. Bỏ thay đổi và đóng?",
    onPointerDownOutside,
    onEscapeKeyDown,
    ...rest
  },
  ref
) {
  const guardClose = useCallback(
    (event: Event) => {
      if (isDirty && !window.confirm(confirmMessage)) {
        event.preventDefault();
      }
    },
    [isDirty, confirmMessage]
  );

  return (
    <DialogContent
      ref={ref}
      onPointerDownOutside={(event) => {
        guardClose(event);
        onPointerDownOutside?.(event);
      }}
      onEscapeKeyDown={(event) => {
        guardClose(event);
        onEscapeKeyDown?.(event);
      }}
      {...rest}
    />
  );
});
