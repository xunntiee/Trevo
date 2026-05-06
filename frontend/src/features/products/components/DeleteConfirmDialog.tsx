import { useEffect, useState } from "react";
import {
  AlertTriangle,
  LoaderCircle,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type DeleteConfirmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entityLabel: string;
  entityName: string;
  description: string;
  confirmActionLabel: string;
  isPending?: boolean;
  onConfirm: () => Promise<void> | void;
};

export function DeleteConfirmDialog({
  open,
  onOpenChange,
  entityLabel,
  entityName,
  description,
  confirmActionLabel,
  isPending = false,
  onConfirm,
}: DeleteConfirmDialogProps) {
  const [confirmValue, setConfirmValue] = useState("");

  useEffect(() => {
    if (!open) {
      setConfirmValue("");
    }
  }, [open]);

  const isMatch = confirmValue.trim() === entityName;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="size-4 text-destructive" />
            Delete {entityLabel}
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-sm">
            <p className="text-muted-foreground">
              Type the exact {entityLabel} name to confirm this action.
            </p>
            <p className="mt-1 font-medium text-foreground">{entityName}</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirm-delete-input">Confirmation</Label>
            <Input
              id="confirm-delete-input"
              value={confirmValue}
              onChange={(event) => setConfirmValue(event.target.value)}
              placeholder={`Type "${entityName}"`}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={!isMatch || isPending}
            onClick={() => void onConfirm()}
          >
            {isPending ? (
              <>
                <LoaderCircle className="mr-2 size-4 animate-spin" />
                Working...
              </>
            ) : (
              confirmActionLabel
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

