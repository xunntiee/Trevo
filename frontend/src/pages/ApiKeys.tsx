import { ApiKeysManager } from "@/features/system/components/ApiKeysManager";
import { PageBreadcrumb } from "@/components/page-breadcrumb";
import { PageHeader } from "@/components/page-header";

export default function ApiKeysPage() {
  return (
    <div className="space-y-4 py-4">
      <PageBreadcrumb
        items={[
          { label: "Quản trị", to: "/settings/organization" },
          { label: "Khóa API" },
        ]}
      />
      <PageHeader
        eyebrow="Quản trị"
        title="Khóa API"
        description="Quản lý khóa truy cập cho các tích hợp bên ngoài."
      />
      <ApiKeysManager
        title="Danh sách khóa API"
        description="Các khóa API hiện tại được cấp quyền để tương tác với dữ liệu của không gian làm việc này."
      />
    </div>
  );
}
