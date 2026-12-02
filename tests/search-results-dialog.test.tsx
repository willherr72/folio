import {cleanup, fireEvent, render, screen, within} from "@testing-library/react";
import {afterEach, expect, it, vi} from "vitest";
import {SearchResultsDialog} from "../src/components/SearchResultsDialog";
import type {SearchMatch} from "../src/editor/search";
import type {PagePlan} from "../src/editor/types";

afterEach(cleanup);

it("bounds the displayed pages and filters the complete result list", () => {
  const pages: PagePlan[] = Array.from({length: 200}, (_, pageIndex) => ({
    id: String(pageIndex), sourceId: "source", pageIndex,
    width: 600, height: 800, rotation: 0, overlays: [],
    pageLabel: pageIndex >= 198 ? "Appendix" : undefined,
  }));
  const matches: SearchMatch[] = pages.map(({id}) => ({id, pageId: id, rects: []}));
  const onChoose = vi.fn();
  render(<SearchResultsDialog pages={pages} matches={matches} activePageId="149"
    searching={true} incomplete={false} onChoose={onChoose} onClose={vi.fn()}/>);

  const list = within(screen.getByRole("list", {name:"Pages with matches"}));
  expect(list.getAllByRole("button")).toHaveLength(16);
  expect(list.getByRole("button", {name:"Page 150 1 match"})).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("status")).toHaveTextContent("Find is still searching.");

  fireEvent.click(screen.getByRole("button", {name:"Next results"}));
  expect(list.getByRole("button", {name:"Page 161 1 match"})).toHaveFocus();
  const filter = screen.getByRole("searchbox", {name:"Filter by page number or label"});
  fireEvent.change(filter, {target:{value:"200"}});
  expect(list.getAllByRole("button")).toHaveLength(1);
  expect(list.getByRole("button", {name:/Page 200/})).toBeInTheDocument();
  fireEvent.change(filter, {target:{value:"appendix"}});
  expect(list.getAllByRole("button")).toHaveLength(2);
  fireEvent.click(list.getByRole("button", {name:/Page 199/}));
  expect(onChoose).toHaveBeenCalledWith(198);
});
