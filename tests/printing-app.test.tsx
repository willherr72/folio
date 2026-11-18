import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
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
