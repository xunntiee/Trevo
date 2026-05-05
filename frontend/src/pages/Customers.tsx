import { useDeferredValue, useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Edit3, Eye, Plus, Search, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useApiContext } from "@/hooks/use-api-context";
import {
  createCustomer,
  deleteCustomer,
  getApiErrorMessage,
  listCustomers,
  type Customer,
  updateCustomer,
} from "@/lib/api-client";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function CustomersPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { context, isPending } = useApiContext();

  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [deletingCustomer, setDeletingCustomer] = useState<Customer | null>(null);

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const deferredSearch = useDeferredValue(search);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");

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
    enabled: Boolean(context),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return createCustomer(context, {
        name: name.trim(),
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        address: address.trim() || undefined,
        notes: notes.trim() || undefined,
      });
    },
    onSuccess: async () => {
      toast.success("Customer created");
      setIsDialogOpen(false);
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
        phone: phone.trim() || null,
        email: email.trim() || null,
        address: address.trim() || null,
        notes: notes.trim() || null,
      });
    },
    onSuccess: async () => {
      toast.success("Customer updated");
      setIsDialogOpen(false);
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

  const resetForm = () => {
    setName("");
    setPhone("");
    setEmail("");
    setAddress("");
    setNotes("");
  };

  const openCreateDialog = () => {
    setEditingCustomer(null);
    resetForm();
    setIsDialogOpen(true);
  };

  const openEditDialog = (customer: Customer) => {
    setEditingCustomer(customer);
    setName(customer.name);
    setPhone(customer.phone ?? "");
    setEmail(customer.email ?? "");
    setAddress(customer.address ?? "");
    setNotes(customer.notes ?? "");
    setIsDialogOpen(true);
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (name.trim().length < 2) {
      toast.error("Name must be at least 2 characters");
      return;
    }

    if (editingCustomer) {
      updateMutation.mutate();
      return;
    }

    createMutation.mutate();
  };

  if (isPending) {
    return <p className="text-sm text-muted-foreground">Loading workspace context...</p>;
  }

  if (!context) {
    return (
      <div className="rounded-xl border border-border bg-card p-6">
        <p className="text-sm text-destructive">
          Missing workspace context. Please select an organization first.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 py-4">
      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">Khach hang</CardTitle>
              <p className="text-sm text-muted-foreground">Quan ly va theo doi thong tin khach</p>
            </div>
            <Button onClick={openCreateDialog}>
              <Plus className="mr-1 size-4" />
              Them khach hang
            </Button>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tim theo ten, sdt, email, dia chi..."
              className="pl-9"
            />
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {customersQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading customers...</p>
          ) : customersQuery.isError ? (
            <p className="text-sm text-destructive">{getApiErrorMessage(customersQuery.error)}</p>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Address</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(customersQuery.data?.data ?? []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="h-20 text-center text-muted-foreground">
                        No customers yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    (customersQuery.data?.data ?? []).map((customer) => (
                      <TableRow key={customer.id}>
                        <TableCell className="font-medium">{customer.name}</TableCell>
                        <TableCell>{customer.phone ?? "-"}</TableCell>
                        <TableCell>{customer.email ?? "-"}</TableCell>
                        <TableCell>{customer.address ?? "-"}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Chi tiet"
                              onClick={() => navigate(`/customers/${customer.id}`)}
                            >
                              <Eye className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Sua"
                              onClick={() => openEditDialog(customer)}
                            >
                              <Edit3 className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive"
                              title="Xoa"
                              onClick={() => setDeletingCustomer(customer)}
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">
                  Tong {customersQuery.data?.pagination.total ?? 0} khach hang
                </p>

                <div className="flex items-center gap-2">
                  <Label htmlFor="customer-limit" className="text-xs text-muted-foreground">
                    So dong
                  </Label>
                  <Select
                    value={String(limit)}
                    onValueChange={(value) => {
                      setLimit(Number.parseInt(value, 10));
                      setPage(1);
                    }}
                  >
                    <SelectTrigger id="customer-limit" className="w-[80px]">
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
                    Truoc
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    Trang {customersQuery.data?.pagination.page ?? page} / {customersQuery.data?.pagination.totalPages ?? 1}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page >= (customersQuery.data?.pagination.totalPages ?? 1)}
                    onClick={() => setPage((prev) => prev + 1)}
                  >
                    Sau
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingCustomer ? "Edit customer" : "Create customer"}</DialogTitle>
            <DialogDescription>
              Fill in customer contact info for order and CRM management.
            </DialogDescription>
          </DialogHeader>

          <form className="space-y-3" onSubmit={onSubmit}>
            <div className="space-y-2">
              <Label htmlFor="customer-name">Name</Label>
              <Input
                id="customer-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="customer-phone">Phone</Label>
                <Input
                  id="customer-phone"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-email">Email</Label>
                <Input
                  id="customer-email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="customer-address">Address</Label>
              <Input
                id="customer-address"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="customer-notes">Notes</Label>
              <Input
                id="customer-notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </div>

            <DialogFooter>
              <Button
                type="submit"
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                {createMutation.isPending || updateMutation.isPending ? "Saving..." : "Save"}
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
              Confirm delete customer "{deletingCustomer?.name}".
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingCustomer(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => deletingCustomer && deleteMutation.mutate(deletingCustomer.id)}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
