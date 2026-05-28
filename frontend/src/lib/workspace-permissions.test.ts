import { describe, expect, it } from "vitest";

import {
  countEnabledWorkspacePermissions,
  createEmptyWorkspacePermissionMatrix,
  hasWorkspacePermission,
  normalizeWorkspacePermissionMatrix,
} from "@/lib/workspace-permissions";

describe("workspace permissions helpers", () => {
  it("creates an empty permission matrix with no enabled actions", () => {
    const matrix = createEmptyWorkspacePermissionMatrix();

    expect(matrix.product.view).toBe(false);
    expect(matrix.customer.create).toBe(false);
    expect(countEnabledWorkspacePermissions(matrix)).toBe(0);
  });

  it("normalizes raw permissions and upgrades mutating actions to include view", () => {
    const matrix = normalizeWorkspacePermissionMatrix({
      product: {
        create: true,
      },
      customer: {
        view: true,
        update: true,
      },
      apiKey: "invalid-shape",
    });

    expect(matrix.product.view).toBe(true);
    expect(matrix.product.create).toBe(true);
    expect(matrix.product.update).toBe(false);
    expect(matrix.customer.view).toBe(true);
    expect(matrix.customer.update).toBe(true);
    expect(matrix.apiKey.view).toBe(false);
  });

  it("checks permissions defensively when access is missing", () => {
    const matrix = normalizeWorkspacePermissionMatrix({
      order: {
        view: true,
      },
    });

    expect(
      hasWorkspacePermission(
        {
          permissions: matrix,
        },
        "order",
        "view"
      )
    ).toBe(true);
    expect(hasWorkspacePermission(null, "order", "view")).toBe(false);
  });
});
