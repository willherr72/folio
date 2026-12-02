interface ExportJobApi<Request, Progress, Result> {
 register(): Promise<string>;
 cancel(jobId: string): Promise<boolean>;
 start(jobId: string, request: Request, onProgress: (event: Progress) => void): Promise<Result | null>;
}

export function startExportJob<Request, Progress extends {jobId: string}, Result>(
 api: ExportJobApi<Request, Progress, Result>, request: Request, onProgress: (event: Progress) => void,
) {
 let jobId: string | undefined;
 let cancelledBeforeStart = false;
 let cancellationAccepted = false;
 let finished = false;
 let cancellation: Promise<boolean> | undefined;
 const result = (async () => {
  try {
   jobId = await api.register();
   if (cancelledBeforeStart) {
    await api.cancel(jobId);
    return null;
   }
   return await api.start(jobId, request, event => {
    if (!finished && !cancellationAccepted && event.jobId === jobId) onProgress(event);
   });
  } finally {
   finished = true;
   if (jobId) await api.cancel(jobId).catch(() => {});
  }
 })();

 return {result, cancel: async () => {
  if (finished) return false;
  if (cancellationAccepted || cancelledBeforeStart) return true;
  if (cancellation) return cancellation;
  const id = jobId;
  if (!id) {
   cancelledBeforeStart = true;
   return true;
  }
  cancellation = (async () => {
   cancellationAccepted = await api.cancel(id);
   return cancellationAccepted;
  })();
  try { return await cancellation; }
  finally { cancellation = undefined; }
 }};
}
