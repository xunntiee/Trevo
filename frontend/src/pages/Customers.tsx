import { useDeferredValue, useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ContactRound,
  Edit3,
  Eye,
  Mail,
  Phone,
  Plus,
  Search,
  Trash2,
  UsersRound,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useApiContext } from "@/hooks/use-api-context";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
import {
  createCustomer,
  deleteCustomer,
  getApiErrorMessage,
  listCustomers,
  type Customer,
  updateCustomer,
} from "@/lib/api-client";
import { customerFormSchema } from "@/lib/form-schemas";

function CustomersSkeleton() {
  return (
    <div className="space-y-4 py-4">
      <Skeleton className="h-36 rounded-3xl" />
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={`customer-stat-${index}`} className="h-28 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-28 rounded-2xl" />
      <Skeleton className="h-[420px] rounded-2xl" />
    </div>
  );
}

function getFieldErrors(error: { issues: Array<{ path: PropertyKey[]; message: string }> }) {
  const nextErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !nextErrors[key]) {
      nextErrors[key] = issue.message;
    }
  }
  return nextErrors;
}

export default function CustomersPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { context, isPending } = useApiContext();
  const { can, isPending: accessPending } = useWorkspaceAccess();
  const canViewCustomers = can("customer", "view");
  const canCreateCustomers = can("customer", "create");
  const canEditCustomers = can("customer", "update");
  const canDeleteCustomers = can("customer", "delete");

  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [deletingCustomer, setDeletingCustomer] = useState<Customer | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const deferredSearch = useDeferredValue(search);

  const [name, setName] = useState("");
  const [customerCode, setCustomerCode] = useState("");
  const [customerType, setCustomerType] = useState<"retail" | "wholesale" | "distributor" | "company">("retail");
  const [status, setStatus] = useState<"active" | "blocked" | "archived">("active");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [taxCode, setTaxCode] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [sourceChannel, setSourceChannel] = useState("");
  const [preferredPaymentMethod, setPreferredPaymentMethod] = useState("");
  const [paymentTermsDays, setPaymentTermsDays] = useState("");
  const [creditLimit, setCreditLimit] = useState("");
  const [currentDebt, setCurrentDebt] = useState("");
  const [loyaltyTier, setLoyaltyTier] = useState("");
  const [loyaltyPoints, setLoyaltyPoints] = useState("");

  useEffect(() => {
    setPage(1);
  }, [deferredSearch]);

  const customersQuery = useQuery({
    queryKey: ["customers", context?.organizationId, page, limit, deferredSearch],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listCustomers(context, {
        page,
        limit,
        search: deferredSearch || undefined,
      });
    },
    enabled: Boolean(context && canViewCustomers),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return createCustomer(context, {
        name: name.trim(),
        customerCode: customerCode.trim() || undefined,
        customerType,
        status,
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        address: address.trim() || undefined,
        notes: notes.trim() || undefined,
        companyName: companyName.trim() || undefined,
        taxCode: taxCode.trim() || undefined,
        contactPerson: contactPerson.trim() || undefined,
        avatarUrl: avatarUrl.trim() || undefined,
        sourceChannel: sourceChannel.trim() || undefined,
        preferredPaymentMethod: preferredPaymentMethod.trim() || undefined,
        paymentTermsDays: paymentTermsDays ? Number(paymentTermsDays) : undefined,
        creditLimit: creditLimit ? Number(creditLimit) : undefined,
        currentDebt: currentDebt ? Number(currentDebt) : undefined,
        loyaltyTier: loyaltyTier.trim() || undefined,
        loyaltyPoints: loyaltyPoints ? Number(loyaltyPoints) : undefined,
      });
    },
    onSuccess: async () => {
      toast.success("Customer created");
      setIsDialogOpen(false);
      setFieldErrors({});
      await queryClient.invalidateQueries({ queryKey: ["customers", context?.organizationId] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!context || !editingCustomer) {
        throw new Error("Missing workspace context");
      }
      return updateCustomer(context, editingCustomer.id, {
        name: name.trim(),
        customerCode: customerCode.trim() || null,
        customerType,
        status,
        phone: phone.trim() || null,
        email: email.trim() || null,
        address: address.trim() || null,
        notes: notes.trim() || null,
        companyName: companyName.trim() || null,
        taxCode: taxCode.trim() || null,
        contactPerson: contactPerson.trim() || null,
        avatarUrl: avatarUrl.trim() || null,
        sourceChannel: sourceChannel.trim() || null,
        preferredPaymentMethod: preferredPaymentMethod.trim() || null,
        paymentTermsDays: paymentTermsDays ? Number(paymentTermsDays) : null,
        creditLimit: creditLimit ? Number(creditLimit) : null,
        currentDebt: currentDebt ? Number(currentDebt) : null,
        loyaltyTier: loyaltyTier.trim() || null,
        loyaltyPoints: loyaltyPoints ? Number(loyaltyPoints) : null,
      });
    },
    onSuccess: async () => {
      toast.success("Customer updated");
      setIsDialogOpen(false);
      setFieldErrors({});
      await queryClient.invalidateQueries({ queryKey: ["customers", context?.organizationId] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (customerId: string) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return deleteCustomer(context, customerId);
    },
    onSuccess: async () => {
      toast.success("Customer deleted");
      setDeletingCustomer(null);
      await queryClient.invalidateQueries({ queryKey: ["customers", context?.organizationId] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const customers = customersQuery.data?.data ?? [];
  const pagination = customersQuery.data?.pagination;
  const customersWithPhone = useMemo(
    () => customers.filter((customer) => Boolean(customer.phone)).length,
    [customers],
  );
  const customersWithEmail = useMemo(
    () => customers.filter((customer) => Boolean(customer.email)).length,
    [customers],
  );

  const resetForm = () => {
    setName("");
    setCustomerCode("");
    setCustomerType("retail");
    setStatus("active");
    setPhone("");
    setEmail("");
    setAddress("");
    setNotes("");
    setCompanyName("");
    setTaxCode("");
    setContactPerson("");
    setAvatarUrl("");
    setSourceChannel("");
    setPreferredPaymentMethod("");
    setPaymentTermsDays("");
    setCreditLimit("");
    setCurrentDebt("");
    setLoyaltyTier("");
    setLoyaltyPoints("");
    setFieldErrors({});
  };

  const openCreateDialog = () => {
    setEditingCustomer(null);
    resetForm();
    setIsDialogOpen(true);
  };

  const openEditDialog = (customer: Customer) => {
    setEditingCustomer(customer);
    setName(customer.name);
    setCustomerCode(customer.customerCode ?? "");
    setCustomerType(customer.customerType);
    setStatus(customer.status);
    setPhone(customer.phone ?? "");
    setEmail(customer.email ?? "");
    setAddress(customer.address ?? "");
    setNotes(customer.notes ?? "");
    setCompanyName(customer.companyName ?? "");
    setTaxCode(customer.taxCode ?? "");
    setContactPerson(customer.contactPerson ?? "");
    setAvatarUrl(customer.avatarUrl ?? "");
    setSourceChannel(customer.sourceChannel ?? "");
    setPreferredPaymentMethod(customer.preferredPaymentMethod ?? "");
    setPaymentTermsDays(
      customer.paymentTermsDays != null ? `${customer.paymentTermsDays}` : ""
    );
    setCreditLimit(customer.creditLimit ? `${customer.creditLimit}` : "");
    setCurrentDebt(customer.currentDebt ? `${customer.currentDebt}` : "");
    setLoyaltyTier(customer.loyaltyTier ?? "");
    setLoyaltyPoints(customer.loyaltyPoints ? `${customer.loyaltyPoints}` : "");
    setFieldErrors({});
    setIsDialogOpen(true);
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const parsed = customerFormSchema.safeParse({
      name,
      customerCode,
      customerType,
      status,
      phone,
      email,
      address,
      notes,
      companyName,
      taxCode,
      contactPerson,
      avatarUrl,
      sourceChannel,
      preferredPaymentMethod,
      paymentTermsDays: paymentTermsDays ? Number(paymentTermsDays) : null,
      creditLimit: creditLimit ? Number(creditLimit) : null,
      currentDebt: currentDebt ? Number(currentDebt) : null,
      loyaltyTier,
      loyaltyPoints: loyaltyPoints ? Number(loyaltyPoints) : null,
    });

    if (!parsed.success) {
      setFieldErrors(getFieldErrors(parsed.error));
      return;
    }

    setFieldErrors({});

    if (editingCustomer) {
      updateMutation.mutate();
      return;
    }

    createMutation.mutate();
  };

  if (isPending || accessPending || customersQuery.isLoading) {
    return <CustomersSkeleton />;
  }

  if (!context) {
    return (
      <StatePanel
        tone="danger"
        title="Missing workspace context"
        message="Select an organization before managing customer data."
        className="mt-4"
      />
    );
  }

  if (!canViewCustomers) {
    return (
      <StatePanel
        tone="danger"
        title="Khong co quyen xem khach hang"
        message="Role hien tai chua duoc cap quyen xem customer module."
        className="mt-4"
      />
    );
  }

  return (
    <div className="space-y-4 py-4">
      <PageHeader
        eyebrow="Business"
        title="Customer relationships"
        description="Keep contact data clean so order ownership, delivery information, and CRM history remain reliable during live demos."
        actions={
          <Button onClick={openCreateDialog} disabled={!canCreateCustomers}>
            <Plus className="mr-2 size-4" />
            Add customer
          </Button>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard
          icon={UsersRound}
          label="Total customers"
          value={String(pagination?.total ?? customers.length)}
          hint="Contacts available for sales and delivery flows"
        />
        <MetricCard
          icon={Phone}
          label="With phone"
          value={String(customersWithPhone)}
          hint="Ready for delivery coordination"
        />
        <MetricCard
          icon={Mail}
          label="With email"
          value={String(customersWithEmail)}
          hint="Can receive richer follow-up and invoicing"
        />
      </div>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardContent className="p-5">
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_200px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by name, phone, email, or address"
                className="pl-9"
              />
            </div>
            <div className="rounded-2xl border border-border/70 bg-muted/15 px-4 py-3 text-sm text-muted-foreground">
              Refine the list first, then jump into customer detail for order history.
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Customer list</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {customersQuery.isError ? (
            <StatePanel tone="danger" message={getApiErrorMessage(customersQuery.error)} />
          ) : customers.length === 0 ? (
            <EmptyState
              icon={ContactRound}
              title={deferredSearch ? "No matching customers" : "No customers yet"}
              description={
                deferredSearch
                  ? "Try widening the search term or clear it to bring the full customer list back."
                  : "Create the first customer so POS orders, assignments, and recent order views feel complete."
              }
              action={
                deferredSearch ? (
                  <Button variant="outline" onClick={() => setSearch("")}>
                    Clear search
                  </Button>
                ) : (
                  <Button onClick={openCreateDialog} disabled={!canCreateCustomers}>
                    <Plus className="mr-2 size-4" />
                    Create customer
                  </Button>
                )
              }
            />
          ) : (
            <>
              <div className="overflow-hidden rounded-2xl border border-border/70">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Customer</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Address</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {customers.map((customer) => (
                      <TableRow key={customer.id}>
                        <TableCell>
                          <div className="space-y-1">
                            <p className="font-medium">{customer.name}</p>
                            <p className="text-sm text-muted-foreground">
                              {customer.customerCode ? `${customer.customerCode} • ` : ""}
                              {customer.companyName || customer.notes || "No internal note"}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>{customer.phone ?? "-"}</TableCell>
                        <TableCell>{customer.email ?? "-"}</TableCell>
                        <TableCell className="max-w-[240px] truncate" title={customer.address ?? "-"}>
                          {customer.address ?? "-"}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Customer detail"
                              onClick={() => navigate(`/customers/${customer.id}`)}
                            >
                              <Eye className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Edit customer"
                              onClick={() => openEditDialog(customer)}
                              disabled={!canEditCustomers}
                            >
                              <Edit3 className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive"
                              title="Delete customer"
                              onClick={() => setDeletingCustomer(customer)}
                              disabled={!canDeleteCustomers}
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">
                  Showing {customers.length} of {pagination?.total ?? customers.length} customers
                </p>

                <div className="flex items-center gap-2">
                  <Label htmlFor="customer-limit" className="text-xs text-muted-foreground">
                    Rows
                  </Label>
                  <Select
                    value={String(limit)}
                    onValueChange={(value) => {
                      setLimit(Number.parseInt(value, 10));
                      setPage(1);
                    }}
                  >
                    <SelectTrigger id="customer-limit" className="w-[84px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10</SelectItem>
                      <SelectItem value="20">20</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                    </SelectContent>
                  </Select>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
                  >
                    Previous
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    Page {pagination?.page ?? page} / {pagination?.totalPages ?? 1}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page >= (pagination?.totalPages ?? 1)}
                    onClick={() => setPage((prev) => prev + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={isDialogOpen}
        onOpenChange={(open) => {
          setIsDialogOpen(open);
          if (!open) {
            setFieldErrors({});
          }
        }}
      >
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingCustomer ? "Edit customer" : "Create customer"}</DialogTitle>
            <DialogDescription>
              Keep contact information structured so order history, assignments, and delivery flow stay credible.
            </DialogDescription>
          </DialogHeader>

          <form className="space-y-4" onSubmit={onSubmit}>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="customer-code">Customer code</Label>
                <Input
                  id="customer-code"
                  value={customerCode}
                  onChange={(event) => setCustomerCode(event.target.value)}
                  placeholder="Internal customer code"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-avatar-url">Avatar URL</Label>
                <Input
                  id="customer-avatar-url"
                  value={avatarUrl}
                  onChange={(event) => setAvatarUrl(event.target.value)}
                  placeholder="https://example.com/customer.png"
                />
                {fieldErrors.avatarUrl ? <p className="text-xs text-destructive">{fieldErrors.avatarUrl}</p> : null}
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="customer-name">Customer name</Label>
                <Input
                  id="customer-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  placeholder="Enter the customer or business name"
                />
                {fieldErrors.name ? <p className="text-xs text-destructive">{fieldErrors.name}</p> : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-type">Customer type</Label>
                <Select value={customerType} onValueChange={(value) => setCustomerType(value as typeof customerType)}>
                  <SelectTrigger id="customer-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="retail">Retail</SelectItem>
                    <SelectItem value="wholesale">Wholesale</SelectItem>
                    <SelectItem value="distributor">Distributor</SelectItem>
                    <SelectItem value="company">Company</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-status">Status</Label>
                <Select value={status} onValueChange={(value) => setStatus(value as typeof status)}>
                  <SelectTrigger id="customer-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="blocked">Blocked</SelectItem>
                    <SelectItem value="archived">Archived</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-phone">Phone</Label>
                <Input
                  id="customer-phone"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="Primary contact phone"
                />
                {fieldErrors.phone ? <p className="text-xs text-destructive">{fieldErrors.phone}</p> : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-email">Email</Label>
                <Input
                  id="customer-email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Primary contact email"
                />
                {fieldErrors.email ? <p className="text-xs text-destructive">{fieldErrors.email}</p> : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-company-name">Company name</Label>
                <Input
                  id="customer-company-name"
                  value={companyName}
                  onChange={(event) => setCompanyName(event.target.value)}
                  placeholder="Optional company account"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-contact-person">Contact person</Label>
                <Input
                  id="customer-contact-person"
                  value={contactPerson}
                  onChange={(event) => setContactPerson(event.target.value)}
                  placeholder="Primary buyer or contact"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-tax-code">Tax code</Label>
                <Input
                  id="customer-tax-code"
                  value={taxCode}
                  onChange={(event) => setTaxCode(event.target.value)}
                  placeholder="Company tax code"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-source-channel">Source channel</Label>
                <Input
                  id="customer-source-channel"
                  value={sourceChannel}
                  onChange={(event) => setSourceChannel(event.target.value)}
                  placeholder="Walk-in, Facebook, referral..."
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="customer-address">Address</Label>
                <Input
                  id="customer-address"
                  value={address}
                  onChange={(event) => setAddress(event.target.value)}
                  placeholder="Billing or delivery address"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-payment-method">Preferred payment method</Label>
                <Input
                  id="customer-payment-method"
                  value={preferredPaymentMethod}
                  onChange={(event) => setPreferredPaymentMethod(event.target.value)}
                  placeholder="Cash, transfer, card..."
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-payment-terms">Payment terms (days)</Label>
                <Input
                  id="customer-payment-terms"
                  type="number"
                  min={0}
                  value={paymentTermsDays}
                  onChange={(event) => setPaymentTermsDays(event.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-credit-limit">Credit limit</Label>
                <Input
                  id="customer-credit-limit"
                  type="number"
                  min={0}
                  value={creditLimit}
                  onChange={(event) => setCreditLimit(event.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-current-debt">Current debt</Label>
                <Input
                  id="customer-current-debt"
                  type="number"
                  min={0}
                  value={currentDebt}
                  onChange={(event) => setCurrentDebt(event.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-loyalty-tier">Loyalty tier</Label>
                <Input
                  id="customer-loyalty-tier"
                  value={loyaltyTier}
                  onChange={(event) => setLoyaltyTier(event.target.value)}
                  placeholder="Silver, Gold..."
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-loyalty-points">Loyalty points</Label>
                <Input
                  id="customer-loyalty-points"
                  type="number"
                  min={0}
                  value={loyaltyPoints}
                  onChange={(event) => setLoyaltyPoints(event.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="customer-notes">Internal notes</Label>
                <Textarea
                  id="customer-notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Sales notes, preferences, or delivery reminders"
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  createMutation.isPending ||
                  updateMutation.isPending ||
                  (editingCustomer ? !canEditCustomers : !canCreateCustomers)
                }
              >
                {createMutation.isPending || updateMutation.isPending ? "Saving..." : "Save customer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deletingCustomer)} onOpenChange={(open) => !open && setDeletingCustomer(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete customer</DialogTitle>
            <DialogDescription>
              Remove "{deletingCustomer?.name}" from the active CRM list. Past orders remain preserved for reporting and demo traceability.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingCustomer(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => deletingCustomer && deleteMutation.mutate(deletingCustomer.id)}
              disabled={deleteMutation.isPending || !canDeleteCustomers}
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete customer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof UsersRound;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="text-2xl font-semibold tracking-tight">{value}</p>
          </div>
          <div className="rounded-2xl border border-border/70 bg-muted/20 p-3">
            <Icon className="size-5 text-muted-foreground" />
          </div>
        </div>
        <p className="mt-4 text-sm leading-6 text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}
