import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "../src/App";
import { PrintDialog } from "../src/components/PrintDialog";
import { documentToPages, nativeAdapter } from "../src/editor/adapter";
import * as printing from "../src/editor/printing";

vi.mock("../src/editor/useWorkspaceRecovery", () => ({
  useWorkspaceRecovery: () => ({ ready: true, checkpoint: vi.fn().mockResolvedValue(undefined) }),
}));
vi.mock("../src/components/DocumentViewport", () => ({ DocumentViewport: () => null }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

it("shows both ends of a long print order and clears it when the range is invalid", () => {
  const pages = documentToPages({
    id: "large-print-source", name: "Large.pdf",
    pages: Array.from({ length: 20 }, () => ({ width: 300, height: 400 })),
  });
  render(<PrintDialog pages={pages} currentPageId={pages[0].id} onClose={vi.fn()} onPrint={vi.fn()}/>);
  expect(screen.getByRole("status")).not.toHaveTextContent("Print order");
  fireEvent.click(screen.getByLabelText("Reverse page order"));
  expect(screen.getByRole("status")).toHaveTextContent("20 pages selected. Print order: 20, 19, 18, 17, 16, 15, …, 2, 1.");
  fireEvent.change(screen.getByLabelText("Pages"), { target: { value: "range" } });
  fireEvent.change(screen.getByLabelText("Page range"), { target: { value: "21-" } });
  expect(screen.getByRole("status")).not.toHaveTextContent("Print order");
  expect(screen.getByRole("button", { name: "Choose printer…" })).toBeDisabled();
});

it("renders only the requested edited print page and discards an obsolete preview", async () => {
  const [first, last] = documentToPages({
    id: "preview-source", name: "Preview.pdf",
    pages: [{ width: 300, height: 400 }, { width: 300, height: 400 }],
  });
  const edited = { ...last, rotation: 90 as const, crop: { x: 10, y: 20, width: 250, height: 300 } };
  let finish!: (url: string) => void;
  const renderPrintPage = vi.fn()
    .mockImplementationOnce(() => new Promise<string>(resolve => { finish = resolve; }))
    .mockResolvedValueOnce("blob:current");
  const revoke = vi.fn();
  vi.stubGlobal("URL", class extends URL { static revokeObjectURL = revoke; });
  render(<PrintDialog pages={[first, edited]} currentPageId={first.id}
    adapter={{ ...nativeAdapter, renderPrintPage }} onClose={vi.fn()} onPrint={vi.fn()}/>);
  expect(renderPrintPage).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText("Reverse page order"));
  fireEvent.click(screen.getByRole("button", { name: "Preview pages" }));
  await act(async () => {});
  expect(renderPrintPage).toHaveBeenCalledWith(edited, 640);
  fireEvent.click(screen.getByRole("button", { name: "Next print page" }));
  expect(renderPrintPage).toHaveBeenCalledTimes(1);
  await act(async () => finish("blob:obsolete"));
  expect(await screen.findByRole("img", { name: "Print preview of page 1" })).toHaveAttribute("src", "blob:current");
  expect(renderPrintPage).toHaveBeenLastCalledWith(first, 640);
  expect(revoke).toHaveBeenCalledWith("blob:obsolete");
  fireEvent.click(screen.getByRole("button", { name: "Hide preview" }));
  expect(revoke).toHaveBeenCalledWith("blob:current");
});

it("keeps the print range and orientation available when Windows cancels the job", async () => {
  vi.stubGlobal("__TAURI_INTERNALS__", { invoke: vi.fn().mockResolvedValue(0), transformCallback: () => 0 });
  vi.spyOn(nativeAdapter, "openPdf").mockResolvedValue({
    id: "print-source", name: "Print source.pdf",
    pages: Array.from({ length: 5 }, () => ({ width: 300, height: 400 })),
  });
  vi.spyOn(nativeAdapter, "renderPage").mockResolvedValue("data:image/png;base64,AA");
  let cancel!: (printed: boolean) => void;
  const print = vi.spyOn(printing, "printPdf")
    .mockImplementationOnce(() => new Promise(resolve => { cancel = resolve; }))
    .mockResolvedValueOnce(true);

  render(<App initialDemo={false}/>);
  fireEvent.click(screen.getByRole("button", { name: "Open a PDF" }));
  await screen.findByRole("tab", { name: "Print source.pdf" });
  fireEvent.keyDown(window, { key: "p", ctrlKey: true });
  const button = () => screen.getByRole("button", { name: "Choose printer…" });
  fireEvent.change(screen.getByLabelText("Pages"), { target: { value: "range" } });
  fireEvent.change(screen.getByLabelText("Page range"), { target: { value: "2-" } });
  fireEvent.change(screen.getByLabelText("Page subset"), { target: { value: "odd" } });
  fireEvent.click(screen.getByLabelText("Reverse page order"));
  expect(screen.getByRole("status")).toHaveTextContent("Print order: 5, 3");
  fireEvent.change(screen.getByLabelText("Sizing"), { target: { value: "actual" } });
  fireEvent.change(screen.getByLabelText("Orientation"), { target: { value: "landscape" } });
  fireEvent.click(button());
  expect(screen.queryByRole("dialog", { name: "Print document" })).not.toBeInTheDocument();

  await act(async () => cancel(false));
  expect(await screen.findByRole("dialog", { name: "Print document" })).toBeVisible();
  expect(screen.getByLabelText("Page range")).toHaveValue("2-");
  expect(screen.getByLabelText("Page subset")).toHaveValue("odd");
  expect(screen.getByLabelText("Reverse page order")).toBeChecked();
  expect(screen.getByRole("status")).toHaveTextContent("Print order: 5, 3");
  expect(screen.getByLabelText("Orientation")).toHaveValue("landscape");
  expect(screen.getByLabelText("Sizing")).toHaveValue("actual");

  fireEvent.change(screen.getByLabelText("Sizing"), { target: { value: "fit" } });
  fireEvent.click(button());
  expect(await screen.findByText("Document sent to printer")).toBeVisible();
  expect(print).toHaveBeenLastCalledWith(
    [expect.objectContaining({ pageIndex: 4 }), expect.objectContaining({ pageIndex: 2 })],
    { scale: "fit", orientation: "landscape" },
  );
  expect(screen.queryByRole("dialog", { name: "Print document" })).not.toBeInTheDocument();
});

it("keeps failed print job settings available for retry and clears the error on the next attempt", async () => {
  vi.stubGlobal("__TAURI_INTERNALS__", { invoke: vi.fn().mockResolvedValue(0), transformCallback: () => 0 });
  vi.spyOn(nativeAdapter, "openPdf").mockResolvedValue({
    id: "print-job-source", name: "Job.pdf", pages: Array.from({ length: 5 }, () => ({ width: 300, height: 400 })),
  });
  vi.spyOn(nativeAdapter, "renderPage").mockResolvedValue("data:image/png;base64,AA");
  const print = vi.spyOn(printing, "printPdf")
    .mockRejectedValueOnce("The printer could not finish the document.")
    .mockResolvedValueOnce(false);
  render(<App initialDemo={false}/>);
  fireEvent.click(screen.getByRole("button", { name: "Open a PDF" }));
  await screen.findByRole("tab", { name: "Job.pdf" });
  fireEvent.click(screen.getByRole("button", { name: "Print" }));
  const dialog = within(screen.getByRole("dialog", { name: "Print document" }));
  fireEvent.change(dialog.getByLabelText("Pages"), { target: { value: "range" } });
  fireEvent.change(dialog.getByLabelText("Page range"), { target: { value: "2-" } });
  fireEvent.change(dialog.getByLabelText("Page subset"), { target: { value: "odd" } });
  fireEvent.click(dialog.getByLabelText("Reverse page order"));
  fireEvent.change(dialog.getByLabelText("Orientation"), { target: { value: "landscape" } });
  fireEvent.change(dialog.getByLabelText("Sizing"), { target: { value: "actual" } });
  fireEvent.click(dialog.getByRole("button", { name: "Choose printer…" }));
  expect(await dialog.findByRole("alert")).toHaveTextContent("Couldn’t print: The printer could not finish the document.");
  expect(screen.getByRole("dialog", { name: "Print document" })).toBeVisible();
  expect(dialog.getByLabelText("Page range")).toHaveValue("2-");
  expect(dialog.getByRole("status")).toHaveTextContent("Print order: 5, 3");
  expect(dialog.getByLabelText("Orientation")).toHaveValue("landscape");
  expect(dialog.getByLabelText("Sizing")).toHaveValue("actual");
  fireEvent.click(dialog.getByRole("button", { name: "Choose printer…" }));
  await screen.findByText("Printing cancelled");
  expect(dialog.queryByRole("alert")).toBeNull();
  expect(print).toHaveBeenCalledTimes(2);
  expect(print.mock.calls[1]).toEqual(print.mock.calls[0]);
  fireEvent.click(dialog.getByRole("button", { name: "Cancel" }));
  fireEvent.click(screen.getByRole("button", { name: "Print" }));
  const fresh = within(screen.getByRole("dialog", { name: "Print document" }));
  expect(fresh.queryByRole("alert")).toBeNull();
  expect(fresh.getByLabelText("Pages")).toHaveValue("all");
});

it.each(["native render", "image decode"])("retries a failed print preview after %s without changing the print settings", async (failure) => {
  const pages = documentToPages({
    id: "retry-print-preview", name: "Retry.pdf",
    pages: [{ width: 300, height: 400 }, { width: 300, height: 400 }],
  });
  const renderPrintPage = vi.fn().mockResolvedValue("blob:preview");
  if (failure === "native render") renderPrintPage.mockRejectedValueOnce(new Error("Could not render this print page."));
  const revoke = vi.fn();
  vi.stubGlobal("URL", class extends URL { static revokeObjectURL = revoke; });
  const onPrint = vi.fn();
  render(<PrintDialog pages={pages} currentPageId={pages[0].id}
    adapter={{ ...nativeAdapter, renderPrintPage }} onClose={vi.fn()} onPrint={onPrint}/>);
  fireEvent.click(screen.getByLabelText("Reverse page order"));
  fireEvent.change(screen.getByLabelText("Orientation"), { target: { value: "landscape" } });
  fireEvent.click(screen.getByRole("button", { name: "Preview pages" }));
  if (failure === "image decode") fireEvent.error(await screen.findByRole("img", { name: "Print preview of page 2" }));
  const retry = await screen.findByRole("button", { name: "Retry print preview" });
  expect(screen.getByRole("alert")).toBeVisible();
  expect(screen.queryByRole("img", { name: "Print preview of page 2" })).toBeNull();
  expect(screen.getByRole("button", { name: "Choose printer…" })).toBeEnabled();
  fireEvent.click(retry);
  expect(screen.getByRole("region", { name: "Print preview image" })).toHaveFocus();
  expect(await screen.findByRole("img", { name: "Print preview of page 2" })).toHaveAttribute("src", "blob:preview");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(renderPrintPage.mock.calls).toEqual([[pages[1], 640], [pages[1], 640]]);
  if (failure === "image decode") expect(revoke).toHaveBeenCalledWith("blob:preview");
  expect(screen.getByLabelText("Reverse page order")).toBeChecked();
  expect(screen.getByLabelText("Orientation")).toHaveValue("landscape");
  expect(onPrint).not.toHaveBeenCalled();
});

it("returns to the same print preview page when shown again or when a range is repaired", async () => {
  const pages = documentToPages({
    id: "retained-print-preview", name: "Retained.pdf",
    pages: Array.from({ length: 3 }, () => ({ width: 300, height: 400 })),
  });
  const renderPrintPage = vi.fn().mockResolvedValue("data:image/png;base64,AA");
  render(<PrintDialog pages={pages} currentPageId={pages[0].id}
    adapter={{ ...nativeAdapter, renderPrintPage }} onClose={vi.fn()} onPrint={vi.fn()}/>);
  fireEvent.click(screen.getByRole("button", { name: "Preview pages" }));
  await screen.findByRole("img", { name: "Print preview of page 1" });
  fireEvent.click(screen.getByRole("button", { name: "Next print page" }));
  await screen.findByRole("img", { name: "Print preview of page 2" });
  fireEvent.click(screen.getByRole("button", { name: "Hide preview" }));
  fireEvent.click(screen.getByRole("button", { name: "Preview pages" }));
  await screen.findByRole("img", { name: "Print preview of page 2" });
  fireEvent.change(screen.getByLabelText("Pages"), { target: { value: "range" } });
  fireEvent.change(screen.getByLabelText("Page range"), { target: { value: "2-3" } });
  await screen.findByRole("img", { name: "Print preview of page 2" });
  fireEvent.change(screen.getByLabelText("Page range"), { target: { value: "3" } });
  await screen.findByRole("img", { name: "Print preview of page 3" });
  expect(renderPrintPage).toHaveBeenLastCalledWith(pages[2], 640);
});
