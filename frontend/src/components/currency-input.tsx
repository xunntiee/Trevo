import { forwardRef, type ChangeEvent, type InputHTMLAttributes } from "react";
import { Input } from "@/components/ui/input";

type CurrencyInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "onChange" | "value" | "inputMode" | "pattern"
> & {
  value: number | "";
  /**
   * onChange nhận về number nguyên (whole VND) hoặc undefined nếu input rỗng.
   */
  onChange: (next: number | undefined) => void;
  min?: number;
  max?: number;
};

/**
 * Format number → "1.234.567" theo locale Việt (dấu chấm phân nhóm hàng nghìn).
 */
function formatVN(value: number): string {
  return value.toLocaleString("vi-VN");
}

/**
 * Input cho money VND với realtime format có dấu chấm phân nhóm.
 *
 * Lúc user gõ:
 *   - "5" → hiển thị "5"
 *   - "5950" → hiển thị "5.950"
 *   - "595000" → hiển thị "595.000"
 *
 * Chấp nhận paste có chứa dấu chấm/space/comma — strip về digits rồi format lại.
 *
 * Khác `<IntegerInput>`: tự format separator. Phù hợp cho sale price, cost,
 * discount, shipping fee, promotion limits — fields tiền lớn nhiều số 0.
 */
export const CurrencyInput = forwardRef<HTMLInputElement, CurrencyInputProps>(
  function CurrencyInput({ value, onChange, min, max, ...rest }, ref) {
    const displayValue =
      value === "" || value === undefined ? "" : formatVN(value);

    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
      const raw = event.target.value;

      if (raw === "") {
        onChange(undefined);
        return;
      }

      // Strip mọi ký tự không phải digit (dấu chấm/space/comma đều bị bỏ).
      const digits = raw.replace(/\D/g, "");
      if (digits === "") {
        onChange(undefined);
        return;
      }

      const parsed = Number.parseInt(digits, 10);
      if (Number.isNaN(parsed)) {
        return;
      }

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
        value={displayValue}
        onChange={handleChange}
      />
    );
  }
);
