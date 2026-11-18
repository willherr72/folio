import { invoke } from "@tauri-apps/api/core";
import { selectPages } from "./page-selection";
import type { PagePlan } from "./types";
export interface PrintOptions { scale: "fit" | "actual"; orientation: "portrait" | "landscape" }
export const printPdf = (pages:PagePlan[],options:PrintOptions) => invoke<boolean>("print_pdf",{request:{pages},options});
export type PrintPageSubset = "all" | "odd" | "even";

export function selectPrintPages(
  pages: PagePlan[],
  mode: "all" | "current" | "range",
  currentPageId: string | null,
  range: string,
  { subset = "all", reverse = false }: { subset?: PrintPageSubset; reverse?: boolean } = {},
): PagePlan[] {
  let selected = selectPages(pages, mode, currentPageId, range);
  if (subset !== "all") {
    // The filter refers to workspace page numbers, even for reordered or duplicated source pages.
    const parity = subset === "odd" ? 0 : 1;
    const matching = new Set(pages.filter((_, index) => index % 2 === parity));
    selected = selected.filter(page => matching.has(page));
    if (!selected.length) throw new Error(`The selection contains no ${subset}-numbered pages.`);
  }
  return reverse ? [...selected].reverse() : selected;
}
