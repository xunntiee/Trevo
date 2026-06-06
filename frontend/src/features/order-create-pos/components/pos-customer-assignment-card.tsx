import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Customer, WorkspaceMember } from "@/lib/api-client";

type PosCustomerAssignmentCardProps = {
  customerId: string;
  onCustomerChange: (value: string) => void;
  customers: Customer[];
  customersLoading?: boolean;
  paymentMethod: string;
  assignedMemberId: string;
  onAssignedMemberChange: (value: string) => void;
  members: WorkspaceMember[];
  membersLoading?: boolean;
  fieldErrors: Record<string, string>;
};

export function PosCustomerAssignmentCard({
  customerId,
  onCustomerChange,
  customers,
  customersLoading,
  paymentMethod,
  assignedMemberId,
  onAssignedMemberChange,
  members,
  membersLoading,
  fieldErrors,
}: PosCustomerAssignmentCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Khách hàng & Phụ trách</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-2">
          <Label>Khách hàng</Label>
          {customersLoading ? (
            <Skeleton className="h-9 w-full rounded-md" />
          ) : (
            <Select value={customerId} onValueChange={onCustomerChange}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="guest">Khách lẻ (không lưu thông tin)</SelectItem>
                {customers.map((customer) => (
                  <SelectItem key={customer.id} value={customer.id}>
                    {customer.name} {customer.phone ? `- ${customer.phone}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {paymentMethod === "gateway" ? (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              <p className="font-medium">Gateway POS sẽ mở QR SePay sau khi tạo đơn</p>
              <p className="mt-1">
                Trevo sẽ tạo đơn nội bộ trước, sau đó hiện mã QR và thông tin chuyển khoản SePay để
                khách quét ngay tại quầy.
              </p>
              <p className="mt-1">
                Khi callback về thành công, modal QR sẽ báo đã thanh toán và cho phép xem hoặc in
                hóa đơn.
              </p>
            </div>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label>Người phụ trách</Label>
          {membersLoading ? (
            <Skeleton className="h-9 w-full rounded-md" />
          ) : (
            <Select value={assignedMemberId} onValueChange={onAssignedMemberChange}>
              <SelectTrigger>
                <SelectValue placeholder="Chọn người phụ trách" />
              </SelectTrigger>
              <SelectContent>
                {members.map((member) => (
                  <SelectItem key={member.memberId} value={member.memberId}>
                    {member.name} ({member.role})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {fieldErrors.assignedMemberId ? (
            <p className="text-xs text-destructive">{fieldErrors.assignedMemberId}</p>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
