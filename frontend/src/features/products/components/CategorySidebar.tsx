import { useMemo, useState } from "react";
import {
  Folder,
  FolderOpen,
  FolderPlus,
  FolderTree,
  LoaderCircle,
  PencilLine,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Category } from "@/lib/api-client";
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
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { CategoryFormValues } from "../hooks/useProductLogic";
import { categoryFormSchema } from "../schema";
import type { CategoryNode } from "../utils";
import { DeleteConfirmDialog } from "./DeleteConfirmDialog";

type CategorySidebarProps = {
  categories: Category[];
  categoryTree: CategoryNode[];
  selectedCategoryId?: string;
  onSelectCategory: (categoryId?: string) => void;
  onCreateCategory: (values: CategoryFormValues) => Promise<void>;
  onUpdateCategory: (
    categoryId: string,
    values: CategoryFormValues
  ) => Promise<void>;
  onDeleteCategory: (category: Category) => Promise<void>;
  isLoading?: boolean;
  isSaving?: boolean;
  isDeleting?: boolean;
  errorMessage?: string | null;
  canCreateCategory: boolean;
  canEditCategory: boolean;
  canDeleteCategory: boolean;
};

type CategoryDialogState = {
  open: boolean;
  mode: "create" | "edit";
  category: Category | null;
};

export function CategorySidebar({
  categories,
  categoryTree,
  selectedCategoryId,
  onSelectCategory,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
  isLoading = false,
  isSaving = false,
  isDeleting = false,
  errorMessage,
  canCreateCategory,
  canEditCategory,
  canDeleteCategory,
}: CategorySidebarProps) {
  const [dialogState, setDialogState] = useState<CategoryDialogState>({
    open: false,
    mode: "create",
    category: null,
  });
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [parentCategoryId, setParentCategoryId] = useState<string>("none");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const selectedCategoryName = useMemo(
    () =>
      selectedCategoryId
        ? categories.find((category) => category.id === selectedCategoryId)?.name ?? null
        : null,
    [categories, selectedCategoryId]
  );

  function openCreateDialog() {
    setDialogState({ open: true, mode: "create", category: null });
    setName("");
    setDescription("");
    setParentCategoryId(selectedCategoryId ?? "none");
    setFieldErrors({});
  }

  function openEditDialog(categoryId: string) {
    const category = categories.find((item) => item.id === categoryId);
    if (!category) {
      return;
    }

    setDialogState({ open: true, mode: "edit", category });
    setName(category.name);
    setDescription(category.description ?? "");
    setParentCategoryId(category.parentCategoryId ?? "none");
    setFieldErrors({});
  }

  async function handleSubmit() {
    const parsed = categoryFormSchema.safeParse({
      name,
      description: description.trim() || null,
      parentCategoryId: parentCategoryId === "none" ? null : parentCategoryId,
      editingCategoryId:
        dialogState.mode === "edit" ? dialogState.category?.id ?? null : null,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (typeof key === "string" && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }
    setFieldErrors({});

    const payload: CategoryFormValues = {
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      parentCategoryId: parsed.data.parentCategoryId ?? null,
    };

    try {
      if (dialogState.mode === "edit" && dialogState.category) {
        await onUpdateCategory(dialogState.category.id, payload);
      } else {
        await onCreateCategory(payload);
      }
      setDialogState((current) => ({ ...current, open: false }));
      setFieldErrors({});
    } catch {
      return;
    }
  }

  async function handleDeleteCategory() {
    if (!deletingCategory) {
      return;
    }

    try {
      await onDeleteCategory(deletingCategory);
      setDeletingCategory(null);
    } catch {
      return;
    }
  }

  return (
    <>
      <Card className="h-fit overflow-hidden border-border/70">
        <CardHeader className="border-b border-border/60 pb-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">Categories</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                {selectedCategoryName
                  ? `Filtered by ${selectedCategoryName}`
                  : "Browse and maintain your product taxonomy"}
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={openCreateDialog} disabled={!canCreateCategory}>
              <FolderPlus className="mr-2 size-4" />
              New
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-2 p-3">
          <button
            type="button"
            onClick={() => onSelectCategory(undefined)}
            className={cn(
              "flex w-full items-center gap-2 rounded-lg border border-transparent px-3 py-2 text-left text-sm transition-colors hover:bg-accent",
              !selectedCategoryId && "border-border bg-accent font-medium"
            )}
          >
            <FolderTree className="size-4" />
            <span>All products</span>
          </button>

          {isLoading ? (
            <CategorySidebarSkeleton />
          ) : errorMessage ? (
            <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">
              {errorMessage}
            </div>
          ) : categoryTree.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/70 bg-muted/20 p-5 text-center">
              <FolderTree className="mx-auto size-9 text-muted-foreground" />
              <h3 className="mt-3 text-sm font-medium">No categories yet</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Create the first category to keep the catalog organized.
              </p>
              <Button className="mt-4" size="sm" onClick={openCreateDialog} disabled={!canCreateCategory}>
                <FolderPlus className="mr-2 size-4" />
                Create category
              </Button>
            </div>
          ) : (
            <div className="space-y-1">
              {categoryTree.map((node) => (
                <CategoryTreeItem
                  key={node.id}
                  node={node}
                  selectedCategoryId={selectedCategoryId}
                  onSelectCategory={onSelectCategory}
                  onEditCategory={openEditDialog}
                  onDeleteCategory={(categoryId) => {
                    const category = categories.find((item) => item.id === categoryId);
                    if (category) {
                      setDeletingCategory(category);
                    }
                  }}
                  canEditCategory={canEditCategory}
                  canDeleteCategory={canDeleteCategory}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={dialogState.open}
        onOpenChange={(open) => {
          setDialogState((current) => ({ ...current, open }));
          if (!open) {
            setFieldErrors({});
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {dialogState.mode === "edit" ? "Edit category" : "Create category"}
            </DialogTitle>
            <DialogDescription>
              Use clean, stable category names so products stay easy to browse and filter.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="category-name">Name</Label>
              <Input
                id="category-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Example: Accessories"
              />
              {fieldErrors.name ? (
                <p className="text-xs text-destructive">{fieldErrors.name}</p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="category-parent">Parent category</Label>
              <Select value={parentCategoryId} onValueChange={setParentCategoryId}>
                <SelectTrigger id="category-parent">
                  <SelectValue placeholder="Select parent category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Root category</SelectItem>
                  {categories
                    .filter((category) => category.id !== dialogState.category?.id)
                    .map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldErrors.parentCategoryId ? (
                <p className="text-xs text-destructive">{fieldErrors.parentCategoryId}</p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="category-description">Description</Label>
              <Input
                id="category-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Short optional description"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setDialogState((current) => ({ ...current, open: false }));
                setFieldErrors({});
              }}
            >
              Cancel
            </Button>
            <Button
              disabled={
                isSaving ||
                (dialogState.mode === "create" ? !canCreateCategory : !canEditCategory)
              }
              onClick={() => void handleSubmit()}
            >
              {isSaving ? (
                <>
                  <LoaderCircle className="mr-2 size-4 animate-spin" />
                  Saving...
                </>
              ) : dialogState.mode === "edit" ? (
                "Save category"
              ) : (
                "Create category"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DeleteConfirmDialog
        open={Boolean(deletingCategory)}
        onOpenChange={(open) => {
          if (!open) {
            setDeletingCategory(null);
          }
        }}
        entityLabel="category"
        entityName={deletingCategory?.name ?? ""}
        description="This permanently removes the category. Trevo already blocks this action if active products or child categories still depend on it."
        confirmActionLabel="Delete category"
        isPending={isDeleting}
        onConfirm={handleDeleteCategory}
      />
    </>
  );
}

function CategorySidebarSkeleton() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={`category-skeleton-${index}`}
          className="flex items-center gap-3 rounded-lg px-2 py-2"
        >
          <Skeleton className="size-4 rounded-sm" />
          <Skeleton className="h-4 flex-1" />
        </div>
      ))}
    </div>
  );
}

function CategoryTreeItem({
  node,
  selectedCategoryId,
  onSelectCategory,
  onEditCategory,
  onDeleteCategory,
  canEditCategory,
  canDeleteCategory,
  level = 0,
}: {
  node: CategoryNode;
  selectedCategoryId?: string;
  onSelectCategory: (categoryId?: string) => void;
  onEditCategory: (categoryId: string) => void;
  onDeleteCategory: (categoryId: string) => void;
  canEditCategory: boolean;
  canDeleteCategory: boolean;
  level?: number;
}) {
  const hasChildren = node.children.length > 0;
  const Icon = hasChildren ? FolderOpen : Folder;

  return (
    <div>
      <div
        className={cn(
          "group flex items-center gap-2 rounded-lg border border-transparent px-3 py-2 text-sm transition-colors hover:bg-accent",
          selectedCategoryId === node.id && "border-border bg-accent font-medium"
        )}
        style={{ paddingLeft: `${12 + level * 16}px` }}
      >
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
          onClick={() => onSelectCategory(node.id)}
          title={node.name}
        >
          <Icon className="size-4 shrink-0" />
          <span className="truncate">{node.name}</span>
        </button>

        {canEditCategory || canDeleteCategory ? (
          <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
            {canEditCategory ? (
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-8"
                onClick={() => onEditCategory(node.id)}
              >
                <PencilLine className="size-4" />
              </Button>
            ) : null}
            {canDeleteCategory ? (
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-8 text-destructive hover:text-destructive"
                onClick={() => onDeleteCategory(node.id)}
              >
                <Trash2 className="size-4" />
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {node.children.map((child) => (
        <CategoryTreeItem
          key={child.id}
          node={child}
          selectedCategoryId={selectedCategoryId}
          onSelectCategory={onSelectCategory}
          onEditCategory={onEditCategory}
          onDeleteCategory={onDeleteCategory}
          canEditCategory={canEditCategory}
          canDeleteCategory={canDeleteCategory}
          level={level + 1}
        />
      ))}
    </div>
  );
}
