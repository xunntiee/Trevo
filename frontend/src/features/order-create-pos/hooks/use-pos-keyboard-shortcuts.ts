import { useEffect } from "react";

type UsePosKeyboardShortcutsInput = {
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onClearSearch: () => void;
  onSubmit: () => void;
};

export function usePosKeyboardShortcuts({
  searchInputRef,
  onClearSearch,
  onSubmit,
}: UsePosKeyboardShortcutsInput) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextInput =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;

      if (e.key === "F2") {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }

      if (e.key === "Escape" && target === searchInputRef.current) {
        e.preventDefault();
        onClearSearch();
        return;
      }

      if (e.ctrlKey && e.key === "Enter" && !isTextInput) {
        e.preventDefault();
        onSubmit();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClearSearch, onSubmit, searchInputRef]);
}
