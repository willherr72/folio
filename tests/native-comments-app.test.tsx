import {act,cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
import {App} from "../src/App";
import {nativeAdapter} from "../src/editor/adapter";
import type {DocumentViewportProps} from "../src/components/DocumentViewport";
import type {DocumentInfo,NativeComment} from "../src/editor/types";
vi.mock("../src/components/DocumentViewport",()=>({DocumentViewport:({pages,nativeNotes,onMoveNativeComment,onAddComment}:DocumentViewportProps)=><><div data-testid="sources">{pages.map(p=>p.sourceId).join(",")}</div><button onClick={()=>{const page=pages[1],comment=nativeNotes?.get(page.sourceId)?.[0];if(comment)void onMoveNativeComment?.(page,comment,{x:80,y:100}).catch(()=>{});}}>Move native note</button><button onClick={()=>onAddComment?.(pages[1].id,{x:80,y:100})}>Click page for comment</button></>}));
const note:NativeComment={pageIndex:1,annotationIndex:2,text:"Original sticky note",author:"Reviewer",subject:"Check",bounds:{x:30,y:40,width:18,height:18},reason:null};
const info:DocumentInfo={id:"source",name:"Comments.pdf",pages:[{width:300,height:400},{width:300,height:400,overlays:[{id:"overlay",type:"comment",x:80,y:90,text:"Overlay note",color:"#ffcc00"}]}]};
beforeEach(()=>{
 localStorage.clear();vi.spyOn(nativeAdapter,"openPdf").mockResolvedValue(info);
 vi.spyOn(nativeAdapter,"renderPage").mockResolvedValue("data:image/png;base64,");vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"renderPagePlan").mockResolvedValue("data:image/png;base64,");
 vi.spyOn(nativeAdapter,"exportPdf").mockResolvedValue("saved.pdf");vi.spyOn(nativeAdapter,"closeDocument").mockResolvedValue();
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"listNativeComments").mockImplementation(async id=>[{...note,text:id==="edited"?"Changed note":note.text}]);
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"editNativeComment").mockResolvedValue({...info,id:"edited"});
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"deleteNativeComment").mockResolvedValue({...info,id:"deleted"});
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"nativeCommentPositionRange").mockResolvedValue({minX:0,minY:0,maxX:280,maxY:380});
});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
async function open(){const view=render(<App initialDemo={false}/>);fireEvent.click(screen.getByRole("button",{name:"Open a PDF"}));await screen.findByRole("button",{name:"Page 2: Original sticky note"});return view;}
it("finds a subject-only edit in Review and restores the old subject with Undo",async()=>{
 const subject="Engineering review";
 vi.mocked(nativeAdapter.listNativeComments!).mockImplementation(async id=>[{...note,subject:id==="edited"?subject:note.subject}]);
 await open();
 const name="Page 2: Original sticky note";
 fireEvent.click(screen.getByRole("button",{name}));
 fireEvent.change(screen.getByRole("textbox",{name:"Subject (optional)"}),{target:{value:subject}});
 fireEvent.click(screen.getByRole("button",{name:"Apply comment"}));
 await waitFor(()=>expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
 expect(nativeAdapter.editNativeComment).toHaveBeenCalledWith("source",{pageIndex:1,annotationIndex:2,expectedText:note.text,text:note.text,subject});
 const filter=screen.getByRole("textbox",{name:"Filter review"});
 fireEvent.change(filter,{target:{value:"engineering"}});
 expect(await screen.findByRole("button",{name})).toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"Undo"}));
 expect(await screen.findByText("No matching review items.")).toBeInTheDocument();
 fireEvent.change(filter,{target:{value:note.subject}});
 expect(await screen.findByRole("button",{name})).toBeInTheDocument();
});
it("posts a native comment as one undo step and preserves the draft on failure",async()=>{
 const created:NativeComment={...note,annotationIndex:4,text:"A new thread",author:"New reviewer",subject:"Révision 日本語",canReply:true};
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"createNativeComment")
  .mockRejectedValueOnce(new Error("Could not post")).mockResolvedValue({...info,id:"created"});
 vi.mocked(nativeAdapter.listNativeComments!).mockImplementation(async id=>id==="created"?[note,created]:[note]);
 await open();
 fireEvent.click(screen.getByRole("button",{name:"New PDF comment"}));
 fireEvent.click(screen.getByRole("button",{name:"Click page for comment"}));
 const dialog=await screen.findByRole("dialog",{name:"New PDF comment"});
 expect(dialog).toBeInTheDocument();
 expect(screen.getByRole("button",{name:"Post comment"})).toBeDisabled();
 fireEvent.change(screen.getByRole("textbox",{name:"Comment text"}),{target:{value:created.text}});
 fireEvent.change(screen.getByRole("textbox",{name:"Author (optional)"}),{target:{value:created.author}});
 const subject=screen.getByRole("textbox",{name:"Subject (optional)"});
 fireEvent.change(subject,{target:{value:"é".repeat(2049)}});
 expect(screen.getByRole("button",{name:"Post comment"})).toBeDisabled();
 fireEvent.change(subject,{target:{value:`  ${created.subject}  `}});
 fireEvent.click(screen.getByRole("button",{name:"Post comment"}));
 expect(await screen.findByRole("alert")).toHaveTextContent("Could not post");
 expect(screen.getByRole("textbox",{name:"Comment text"})).toHaveValue(created.text);
 expect(subject).toHaveValue(`  ${created.subject}  `);
 fireEvent.click(screen.getByRole("button",{name:"Post comment"}));
 const saved=await screen.findByRole("button",{name:"Page 2: A new thread"});
 expect(screen.getByTestId("sources")).toHaveTextContent("created,created");
 expect(nativeAdapter.createNativeComment).toHaveBeenCalledWith("source",{
  pageIndex:1,position:{x:80,y:100},text:created.text,author:created.author,subject:created.subject,
 });
 fireEvent.click(saved);
 expect(screen.getByRole("button",{name:"Reply"})).toBeEnabled();
 fireEvent.click(screen.getByRole("button",{name:"Close"}));
 fireEvent.click(screen.getByRole("button",{name:"Undo"}));
 await waitFor(()=>expect(screen.queryByRole("button",{name:"Page 2: A new thread"})).not.toBeInTheDocument());
 expect(screen.getByTestId("sources")).toHaveTextContent("source,source");
});
it("posts an upright note inside a rotated crop and refuses outward numeric changes",async()=>{
 const create=vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"createNativeComment").mockResolvedValue({...info,id:"created"});
 vi.mocked(nativeAdapter.nativeCommentPositionRange!).mockResolvedValueOnce({minX:20,minY:45,maxX:70,maxY:110});
 await open();
 fireEvent.click(screen.getByRole("button",{name:"Next page"}));
 fireEvent.click(screen.getByRole("button",{name:"Rotate"}));
 fireEvent.click(screen.getByRole("button",{name:"Crop page…"}));
 for(const [side,value] of Object.entries({Left:290,Top:20,Right:25,Bottom:210})){
  fireEvent.change(screen.getByLabelText(`${side} margin (pt)`),{target:{value:String(value)}});
 }
 fireEvent.click(screen.getByRole("button",{name:"Preview crop"}));
 fireEvent.load(await screen.findByAltText("Cropped page preview"));
 const apply=screen.getByRole("button",{name:"Apply crop"});
 await waitFor(()=>expect(apply).toBeEnabled());
 fireEvent.click(apply);
 fireEvent.click(screen.getByRole("button",{name:"New PDF comment"}));
 fireEvent.click(screen.getByRole("button",{name:"Click page for comment"}));
 await screen.findByRole("dialog",{name:"New PDF comment"});
 expect(nativeAdapter.nativeCommentPositionRange).toHaveBeenCalledWith("source",{pageIndex:1,rotation:90,visibleBounds:{x:20,y:25,width:70,height:85}});
 const x=screen.getByRole("spinbutton",{name:"PDF page X (pt)"});
 const y=screen.getByRole("spinbutton",{name:"PDF page Y (pt)"});
 expect(x).toHaveValue(70);
 expect(y).toHaveValue(100);
 fireEvent.change(screen.getByRole("textbox",{name:"Comment text"}),{target:{value:"Review the edge"}});
 const post=screen.getByRole("button",{name:"Post comment"});
 fireEvent.change(x,{target:{value:"71"}});
 expect(post).toBeDisabled();
 expect(create).not.toHaveBeenCalled();
 fireEvent.change(x,{target:{value:"70"}});
 fireEvent.click(post);
 await waitFor(()=>expect(screen.queryByRole("dialog",{name:"New PDF comment"})).not.toBeInTheDocument());
 expect(create).toHaveBeenCalledOnce();
 expect(create).toHaveBeenCalledWith("source",{
  pageIndex:1,rotation:90,position:{x:70,y:100},text:"Review the edge",visibleBounds:{x:20,y:25,width:70,height:85},
 });
});
it("edits a native underline note through Review without offering icon controls",async()=>{
 const underline:NativeComment={...note,annotationIndex:4,markup:"underline",text:"Double check the total",onPage:false};
 vi.mocked(nativeAdapter.listNativeComments!).mockResolvedValue([note,underline]);
 await open();
 const result=screen.getByRole("button",{name:"Page 2: Double check the total"});
 expect(result).toHaveTextContent("Underline");
 fireEvent.click(result);
 expect(screen.getByRole("dialog",{name:"Underline note"})).toBeInTheDocument();
 expect(screen.queryByRole("spinbutton",{name:"Left (pt)"})).not.toBeInTheDocument();
 expect(screen.queryByLabelText("Comment color")).not.toBeInTheDocument();
 expect(screen.getByRole("button",{name:"Delete underline"})).toBeEnabled();
 fireEvent.change(screen.getByRole("textbox",{name:"Comment text"}),{target:{value:"Checked total"}});
 fireEvent.click(screen.getByRole("button",{name:"Apply comment"}));
 await waitFor(()=>expect(nativeAdapter.editNativeComment).toHaveBeenCalledWith("source",{pageIndex:1,annotationIndex:4,expectedText:underline.text,text:"Checked total"}));
});
it("opens a filtered reply directly and returns focus to its result",async()=>{
 const reply={...note,annotationIndex:3,replyTo:note.annotationIndex,text:"Shipping is included",author:"Second reviewer"};
 vi.mocked(nativeAdapter.listNativeComments!).mockResolvedValue([note,reply]);
 await open();
 const filter=screen.getByRole("textbox",{name:"Filter review"});
 fireEvent.change(filter,{target:{value:"shipping"}});
 const result=screen.getByRole("button",{name:"Page 2: Shipping is included"});
 result.focus();fireEvent.click(result);
 expect(await screen.findByRole("textbox",{name:"Comment text"})).toHaveValue(reply.text);
 expect(screen.getByRole("button",{name:"View original comment"})).toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"Close"}));
 await waitFor(()=>expect(result).toHaveFocus());
 expect(filter).toHaveValue("shipping");
});
it("reads a saved reply from the thread without overwriting a comment draft",async()=>{
 const reply={...note,annotationIndex:3,replyTo:note.annotationIndex,text:"Follow-up",author:"Second reviewer",reason:"Comment replies and review states cannot be edited yet."};
 vi.mocked(nativeAdapter.listNativeComments!).mockResolvedValue([note,reply]);
 await open();const original=screen.getByRole("button",{name:"Page 2: Original sticky note"});original.focus();fireEvent.click(original);
 expect(screen.getByRole("region",{name:"Comment thread"})).toHaveTextContent("Follow-up");
 const link=screen.getByRole("button",{name:"View reply by Second reviewer"});
 fireEvent.change(screen.getByRole("textbox",{name:"Comment text"}),{target:{value:"My unsaved change"}});
 expect(link).toBeDisabled();
 fireEvent.click(screen.getByRole("button",{name:"Discard changes"}));
 expect(screen.getByRole("textbox",{name:"Comment text"})).toHaveValue(note.text);
 expect(screen.getByRole("textbox",{name:"Comment text"})).toHaveFocus();
 fireEvent.click(link);
 expect(await screen.findByRole("textbox",{name:"Comment text"})).toHaveValue("Follow-up");
 expect(screen.getByRole("textbox",{name:"Comment text"})).toHaveAttribute("readonly");
 expect(screen.getByRole("textbox",{name:"Comment text"})).toHaveFocus();
 fireEvent.click(screen.getByRole("button",{name:"Close"}));
 await waitFor(()=>expect(original).toHaveFocus());
 expect(nativeAdapter.editNativeComment).not.toHaveBeenCalled();
});
it("applies a threaded comment edit and keeps its replies available",async()=>{
 const reply={...note,annotationIndex:3,replyTo:note.annotationIndex,text:"Follow-up",author:"Second reviewer"};
 vi.mocked(nativeAdapter.listNativeComments!).mockImplementation(async id=>[
  id==="edited"?{...note,text:"Corrected original"}:note,reply,
 ]);
 await open();
 fireEvent.click(screen.getByRole("button",{name:"Page 2: Original sticky note"}));
 fireEvent.change(screen.getByRole("textbox",{name:"Comment text"}),{target:{value:"Corrected original"}});
 fireEvent.click(screen.getByRole("button",{name:"Apply comment"}));
 await waitFor(()=>expect(screen.getByTestId("sources")).toHaveTextContent("edited,edited"));
 expect(screen.getByRole("textbox",{name:"Comment text"})).toHaveValue("Corrected original");
 fireEvent.click(await screen.findByRole("button",{name:"View reply by Second reviewer"}));
 expect(screen.getByRole("textbox",{name:"Comment text"})).toHaveValue("Follow-up");
 fireEvent.click(screen.getByRole("button",{name:"View original comment"}));
 expect(screen.getByRole("textbox",{name:"Comment text"})).toHaveValue("Corrected original");
 fireEvent.click(screen.getByRole("button",{name:"Close"}));
 fireEvent.click(screen.getByRole("button",{name:"Undo"}));
 expect(await screen.findByRole("button",{name:"Page 2: Original sticky note"})).toBeInTheDocument();
});
it("keeps the thread open after posting and removes the reply in one Undo step",async()=>{
 const parent={...note,canReply:true};
 const posted={...note,annotationIndex:3,replyTo:2,text:"Approved café",author:"Reviewer",reason:"Saved reply"};
 vi.mocked(nativeAdapter.listNativeComments!).mockImplementation(async id=>id==="replied"?[parent,posted]:[parent]);
 const reply=vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"replyNativeComment").mockResolvedValue({...info,id:"replied"});
 await open();fireEvent.click(screen.getByRole("button",{name:"Page 2: Original sticky note"}));
 fireEvent.click(screen.getByRole("button",{name:"Reply"}));
 fireEvent.change(screen.getByRole("textbox",{name:"Reply text"}),{target:{value:"Approved café"}});
 fireEvent.change(screen.getByRole("textbox",{name:"Reply author (optional)"}),{target:{value:"Reviewer"}});
 fireEvent.click(screen.getByRole("button",{name:"Post reply"}));
 expect(await screen.findByRole("region",{name:"Comment thread"})).toHaveTextContent("Approved café");
 expect(screen.getByRole("button",{name:"Delete comment"})).toBeDisabled();
 expect(reply).toHaveBeenCalledWith("source",{pageIndex:1,annotationIndex:2,expectedText:note.text,text:"Approved café",author:"Reviewer"});
 expect(screen.getByTestId("sources")).toHaveTextContent("replied,replied");
 fireEvent.click(screen.getByRole("button",{name:"Close"}));
 fireEvent.click(screen.getByRole("button",{name:"Undo"}));
 expect(screen.getByTestId("sources")).toHaveTextContent("source,source");
 await waitFor(()=>expect(screen.getByRole("button",{name:"Page 2: Original sticky note"})).not.toHaveTextContent("1 reply"));
});
it("lists native notes alongside overlays and edits shared source pages in one undo step",async()=>{
 await open();expect(screen.getByRole("button",{name:"Page 2: Overlay note"})).toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"Page 2: Original sticky note"}));expect(await screen.findByRole("dialog",{name:"PDF comment"})).toHaveTextContent("Reviewer");
 fireEvent.change(screen.getByRole("textbox",{name:"Comment text"}),{target:{value:"Changed note"}});fireEvent.click(screen.getByRole("button",{name:"Apply comment"}));
 await waitFor(()=>expect(screen.queryByRole("dialog")).not.toBeInTheDocument());expect(screen.getByTestId("sources")).toHaveTextContent("edited,edited");
 expect(nativeAdapter.editNativeComment).toHaveBeenCalledWith("source",{pageIndex:1,annotationIndex:2,expectedText:note.text,text:"Changed note"});
 await screen.findByRole("button",{name:"Page 2: Changed note"});fireEvent.click(screen.getByRole("button",{name:"Undo"}));await screen.findByRole("button",{name:"Page 2: Original sticky note"});
 expect(screen.getByTestId("sources")).toHaveTextContent("source,source");fireEvent.click(screen.getByRole("button",{name:"Redo"}));fireEvent.click(screen.getByRole("button",{name:"Save a copy"}));
 await waitFor(()=>expect(nativeAdapter.exportPdf).toHaveBeenCalled());const pages=vi.mocked(nativeAdapter.exportPdf).mock.calls[0][0];expect(pages.map(p=>p.sourceId)).toEqual(["edited","edited"]);expect(pages[1].overlays[0].id).toBe("overlay");
});
it("keeps unsupported notes readable and preserves a failed edit draft",async()=>{
 vi.mocked(nativeAdapter.listNativeComments!).mockResolvedValue([{...note,reason:"This comment is locked."}]);await open();fireEvent.click(screen.getByRole("button",{name:"Page 2: Original sticky note"}));
 expect(await screen.findByRole("textbox",{name:"Comment text"})).toHaveAttribute("readonly");expect(screen.getByText("This comment is locked.")).toBeInTheDocument();expect(screen.getByRole("button",{name:"Apply comment"})).toBeDisabled();
});
it("shows native failure without changing the source and releases a late candidate on unmount",async()=>{
 vi.mocked(nativeAdapter.editNativeComment!).mockRejectedValueOnce(new Error("Cannot preserve comment"));const view=await open();fireEvent.click(screen.getByRole("button",{name:"Page 2: Original sticky note"}));
 fireEvent.change(screen.getByRole("textbox",{name:"Comment text"}),{target:{value:"Changed note"}});fireEvent.click(screen.getByRole("button",{name:"Apply comment"}));
 expect(await screen.findByRole("alert")).toHaveTextContent("Cannot preserve comment");expect(screen.getByRole("textbox",{name:"Comment text"})).toHaveValue("Changed note");expect(screen.getByTestId("sources")).toHaveTextContent("source,source");
 let finish!:(result:DocumentInfo)=>void;vi.mocked(nativeAdapter.editNativeComment!).mockReturnValue(new Promise(resolve=>{finish=resolve;}));fireEvent.click(screen.getByRole("button",{name:"Apply comment"}));view.unmount();await act(async()=>finish({...info,id:"late"}));await waitFor(()=>expect(nativeAdapter.closeDocument).toHaveBeenCalledWith("late"));
});
it("shows loading failures instead of silently claiming there are no comments",async()=>{
 vi.mocked(nativeAdapter.listNativeComments!).mockRejectedValue(new Error("Malformed comment metadata"));render(<App initialDemo={false}/>);fireEvent.click(screen.getByRole("button",{name:"Open a PDF"}));expect(await screen.findByText(/Malformed comment metadata/)).toBeInTheDocument();
});
it("deletes all shared-source placements in one undo step and preserves overlay notes",async()=>{
 vi.mocked(nativeAdapter.listNativeComments!).mockImplementation(async id=>id==="deleted"?[]:[note]);await open();fireEvent.click(screen.getByRole("button",{name:"Page 2: Original sticky note"}));fireEvent.click(screen.getByRole("button",{name:"Delete comment"}));
 await waitFor(()=>expect(screen.queryByRole("dialog")).not.toBeInTheDocument());expect(nativeAdapter.deleteNativeComment).toHaveBeenCalledWith("source",{pageIndex:1,annotationIndex:2,expectedText:note.text});expect(screen.getByTestId("sources")).toHaveTextContent("deleted,deleted");expect(screen.getByRole("button",{name:"Page 2: Overlay note"})).toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"Undo"}));await screen.findByRole("button",{name:"Page 2: Original sticky note"});expect(screen.getByTestId("sources")).toHaveTextContent("source,source");fireEvent.click(screen.getByRole("button",{name:"Redo"}));await waitFor(()=>expect(screen.queryByRole("button",{name:"Page 2: Original sticky note"})).not.toBeInTheDocument());
});
it("keeps the original source after deletion failure and releases a late deletion result",async()=>{
 vi.mocked(nativeAdapter.deleteNativeComment!).mockRejectedValueOnce(new Error("Popup is shared"));const view=await open();fireEvent.click(screen.getByRole("button",{name:"Page 2: Original sticky note"}));fireEvent.click(screen.getByRole("button",{name:"Delete comment"}));expect(await screen.findByRole("alert")).toHaveTextContent("Popup is shared");expect(screen.getByTestId("sources")).toHaveTextContent("source,source");
 let finish!:(result:DocumentInfo)=>void;vi.mocked(nativeAdapter.deleteNativeComment!).mockReturnValue(new Promise(resolve=>{finish=resolve;}));fireEvent.click(screen.getByRole("button",{name:"Delete comment"}));view.unmount();await act(async()=>finish({...info,id:"late-deletion"}));await waitFor(()=>expect(nativeAdapter.closeDocument).toHaveBeenCalledWith("late-deletion"));
});

it("moves a note from the page without opening a dialog and undoes all shared pages together",async()=>{
 await open();fireEvent.click(screen.getByRole("button",{name:"Move native note"}));await waitFor(()=>expect(screen.getByTestId("sources")).toHaveTextContent("edited,edited"));
 expect(nativeAdapter.editNativeComment).toHaveBeenCalledWith("source",{pageIndex:1,annotationIndex:2,expectedText:note.text,text:note.text,position:{x:80,y:100}});expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"Undo"}));expect(screen.getByTestId("sources")).toHaveTextContent("source,source");expect(screen.getByRole("button",{name:"Undo"})).toBeDisabled();
});
it("releases an unused late page-movement source when the app unmounts",async()=>{
 let finish!:(result:DocumentInfo)=>void;vi.mocked(nativeAdapter.editNativeComment!).mockReturnValue(new Promise(resolve=>{finish=resolve;}));const view=await open();fireEvent.click(screen.getByRole("button",{name:"Move native note"}));await waitFor(()=>expect(nativeAdapter.editNativeComment).toHaveBeenCalledOnce());view.unmount();await act(async()=>finish({...info,id:"late-move"}));await waitFor(()=>expect(nativeAdapter.closeDocument).toHaveBeenCalledWith("late-move"));
});
