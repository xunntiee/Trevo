type AssistantPageContext = {
  label: string;
  suggestions: string[];
};

const defaultContext: AssistantPageContext = {
  label: "Toàn hệ thống",
  suggestions: [
    "Tóm tắt hoạt động hôm nay",
    "Doanh thu tuần này thế nào?",
    "Sản phẩm nào sắp hết hàng?",
  ],
};

const pageContexts: Array<{
  matches: (pathname: string) => boolean;
  context: AssistantPageContext;
}> = [
  {
    matches: (pathname) => pathname === "/",
    context: {
      label: "Tổng quan",
      suggestions: [
        "Tóm tắt hoạt động hôm nay",
        "Doanh thu tuần này thế nào?",
        "Khách hàng nào chi tiêu nhiều nhất tháng này?",
      ],
    },
  },
  {
    matches: (pathname) => pathname.startsWith("/products"),
    context: {
      label: "Sản phẩm",
      suggestions: [
        "Top 5 sản phẩm bán chạy tháng này",
        "Sản phẩm nào sắp hết hàng?",
        "Tóm tắt doanh thu 30 ngày gần đây",
      ],
    },
  },
  {
    matches: (pathname) => pathname.startsWith("/stocks"),
    context: {
      label: "Kho hàng",
      suggestions: [
        "Sản phẩm nào sắp hết hàng?",
        "Top sản phẩm bán chạy tuần này",
        "Tóm tắt hoạt động hôm nay",
      ],
    },
  },
  {
    matches: (pathname) => pathname.startsWith("/orders"),
    context: {
      label: "Đơn hàng",
      suggestions: [
        "Có bao nhiêu đơn đang xử lý hôm nay?",
        "Tóm tắt đơn hàng tuần này",
        "Doanh thu hôm nay bao nhiêu?",
      ],
    },
  },
  {
    matches: (pathname) => pathname.startsWith("/customers"),
    context: {
      label: "Khách hàng",
      suggestions: [
        "Khách hàng nào chi tiêu nhiều nhất tháng này?",
        "Có bao nhiêu khách mới tuần này?",
        "Tóm tắt doanh thu tháng này",
      ],
    },
  },
  {
    matches: (pathname) => pathname.startsWith("/cashflow"),
    context: {
      label: "Dòng tiền",
      suggestions: [
        "Tóm tắt dòng tiền tháng này",
        "Chi phí tuần này là bao nhiêu?",
        "Doanh thu hôm nay bao nhiêu?",
      ],
    },
  },
];

export function getAssistantPageContext(pathname: string) {
  return pageContexts.find((entry) => entry.matches(pathname))?.context ?? defaultContext;
}

