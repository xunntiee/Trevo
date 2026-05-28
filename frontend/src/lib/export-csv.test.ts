import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildExportFilename, exportToCsv } from "@/lib/export-csv";

describe("export-csv helpers", () => {
  let createObjectUrlSpy: ReturnType<typeof vi.spyOn>;
  let revokeObjectUrlSpy: ReturnType<typeof vi.spyOn>;
  let createElementSpy: ReturnType<typeof vi.spyOn>;
  let anchorClickSpy: ReturnType<typeof vi.spyOn>;
  let capturedBlob: Blob | undefined;
  let capturedAnchor: HTMLAnchorElement | null;

  beforeEach(() => {
    capturedBlob = undefined;
    capturedAnchor = null;
    anchorClickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    createObjectUrlSpy = vi
      .spyOn(URL, "createObjectURL")
      .mockImplementation((blob: Blob | MediaSource) => {
        capturedBlob = blob as Blob;
        return "blob:trevo";
      });
    revokeObjectUrlSpy = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});

    const originalCreateElement = document.createElement.bind(document);
    createElementSpy = vi
      .spyOn(document, "createElement")
      .mockImplementation(((tagName: string, options?: ElementCreationOptions) => {
        const element = originalCreateElement(tagName, options);
        if (tagName === "a") {
          capturedAnchor = element as HTMLAnchorElement;
        }
        return element;
      }) as typeof document.createElement);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  it("exports RFC 4180-compatible CSV with UTF-8 BOM", async () => {
    exportToCsv(
      "products",
      [
        {
          name: "Tra sua",
          note: 'Size "L", them tran chau',
        },
      ],
      [
        { header: "Ten", value: (row) => row.name },
        { header: "Ghi chu", value: (row) => row.note },
      ]
    );

    expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
    expect(createElementSpy).toHaveBeenCalledWith("a");
    expect(anchorClickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith("blob:trevo");
    expect(capturedAnchor?.download).toBe("products.csv");
    expect(capturedBlob).toBeDefined();

    const csvBytes = new Uint8Array((await capturedBlob?.arrayBuffer()) ?? new ArrayBuffer(0));
    expect(Array.from(csvBytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);

    const csvText = new TextDecoder("utf-8").decode(csvBytes.slice(3));
    expect(csvText).toBe('Ten,Ghi chu\r\nTra sua,"Size ""L"", them tran chau"');
  });

  it("builds a timestamped export filename", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-28T14:32:00"));

    expect(buildExportFilename("orders")).toBe("orders-2026-05-28_1432.csv");
  });
});
