export type AiAssistantIntent =
  | "stock-risk"
  | "top-products"
  | "top-customers"
  | "summary"
  | "unsupported";

export function normalizeAssistantPrompt(prompt: string) {
  return prompt
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/đ/g, "d");
}

export function detectAssistantIntent(prompt: string): AiAssistantIntent {
  const normalized = normalizeAssistantPrompt(prompt);

  if (
    normalized.includes("ton kho")
    || normalized.includes("sap het")
    || normalized.includes("het hang")
  ) {
    return "stock-risk";
  }

  if (
    normalized.includes("san pham")
    && (
      normalized.includes("ban chay")
      || normalized.includes("top")
      || normalized.includes("ban nhieu")
    )
  ) {
    return "top-products";
  }

  if (
    normalized.includes("khach")
    && (
      normalized.includes("chi tieu")
      || normalized.includes("top")
      || normalized.includes("mua nhieu")
    )
  ) {
    return "top-customers";
  }

  if (
    normalized.includes("doanh thu")
    || normalized.includes("dong tien")
    || normalized.includes("chi phi")
    || normalized.includes("tom tat")
    || normalized.includes("don dang xu ly")
    || normalized.includes("don hang")
    || normalized.includes("khach moi")
  ) {
    return "summary";
  }

  return "unsupported";
}

