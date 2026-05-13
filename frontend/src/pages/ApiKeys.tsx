import { ApiKeysManager } from "@/features/system/components/ApiKeysManager";

export default function ApiKeysPage() {
  return (
    <div className="space-y-4 py-4">
      <div>
        <h2 className="text-2xl font-semibold">API keys</h2>
        <p className="text-sm text-muted-foreground">
          Quản lý khóa truy cập cho tích hợp bên ngoài.
        </p>
      </div>
      <ApiKeysManager />
    </div>
  );
}
