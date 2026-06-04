import { forwardRef, type ChangeEvent, type InputHTMLAttributes } from "react";
import { Input } from "@/components/ui/input";

type IntegerInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "onChange" | "value" | "inputMode" | "pattern"
> & {
  value: number | "";
  /**
   * onChange nhận về number nguyên (integer) hoặc undefined nếu input rỗng.
   * Cho phép sau đó setState `(v) => setValue(v ?? 0)`.
   */
  onChange: (next: number | undefined) => void;
  /** Cho phép âm hay không. Default false → chỉ accept >= 0. */
  allowNegative?: boolean;
  /** Optional clamp min/max. */
  min?: number;
  max?: number;
};

/**
 * Input cho integer thuần — chặn:
 *   - chữ cái (a, b, ...)
 *   - decimal (0.5)
 *   - scientific (1e10)
 *   - âm (nếu allowNegative=false)
 *
 * Khác với `<Input type="number" />` của HTML: browser type=number cho phép
 * gõ "e", "+", "-", "."; chỉ reject khi blur. Ở đây strip ngay lúc gõ.
 *
 * Dùng inputMode="numeric" cho mobile keyboard chỉ hiện chữ số.
 */
export const IntegerInput = forwardRef<HTMLInputElement, IntegerInputProps>(
  function IntegerInput(
    { value, onChange, allowNegative = false, min, max, ...rest },
    ref
  ) {
    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
      const raw = event.target.value;

      if (raw === "") {
        onChange(undefined);
        return;
      }

      // Strip mọi ký tự không phải chữ số (và optional dấu trừ ở đầu).
      const allowedPattern = allowNegative ? /^-?\d*$/ : /^\d*$/;
      if (!allowedPattern.test(raw)) {
        // User cố gõ ký tự không hợp lệ → ignore (giữ value cũ).
        return;
      }

      // Cho phép "-" trung gian khi user đang gõ "-123" — chưa parse được.
      if (raw === "-") {
        return;
      }

      const parsed = Number.parseInt(raw, 10);
      if (Number.isNaN(parsed)) {
        return;
      }

      // Clamp min/max sau parse.
      let next = parsed;
      if (typeof min === "number" && next < min) next = min;
      if (typeof max === "number" && next > max) next = max;
      onChange(next);
    };

    return (
      <Input
        ref={ref}
        {...rest}
        type="text"
        inputMode="numeric"
        pattern={allowNegative ? "-?[0-9]*" : "[0-9]*"}
        value={value === "" || value === undefined ? "" : String(value)}
        onChange={handleChange}
      />
    );
  }
);
