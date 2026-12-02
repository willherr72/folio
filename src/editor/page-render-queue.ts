const priorityRanks = { thumbnail: 0, prefetch: 1, selected: 2 } as const;
export type PageImagePriority = keyof typeof priorityRanks;

interface RenderJob {
  priority: PageImagePriority;
  run(): Promise<string>;
  resolve(url: string): void;
  reject(error: unknown): void;
}

export interface PageRenderTicket {
  request: Promise<string>;
  setPriority(priority: PageImagePriority): void;
  cancelQueued(): void;
}

/** Shares native render capacity across ordinary pages and composed previews. */
export class PageRenderQueue {
  private readonly pending = new Set<RenderJob>();
  private active = 0;
  private backgroundActive = false;

  enqueue(run: () => Promise<string>, priority: PageImagePriority): PageRenderTicket {
    let resolve!: RenderJob['resolve'], reject!: RenderJob['reject'];
    const request = new Promise<string>((yes, no) => { resolve = yes; reject = no; });
    const job = { priority, run, resolve, reject };
    this.pending.add(job);
    this.pump();
    return {
      request,
      setPriority: next => {
        if (!this.pending.has(job) || next === job.priority) return;
        job.priority = next;
        this.pump();
      },
      cancelQueued: () => {
        if (this.pending.delete(job)) job.reject(new Error('Page render no longer needed'));
      },
    };
  }

  private pump(): void {
    while (this.active < 2) {
      let job: RenderJob | undefined;
      for (const candidate of this.pending) {
        if (!job || priorityRanks[candidate.priority] > priorityRanks[job.priority]) job = candidate;
        if (job.priority === 'selected') break;
      }
      if (!job) return;
      // Keep one slot accessible to selected pages even during a thumbnail burst.
      const background = job.priority !== 'selected';
      if (background && this.backgroundActive) return;
      this.pending.delete(job);
      this.active++;
      if (background) this.backgroundActive = true;
      // Submit native work while the requesting preview still owns its source.
      let rendered: Promise<string>;
      try { rendered = job.run(); } catch (error) { rendered = Promise.reject(error); }
      void Promise.resolve(rendered).then(job.resolve, job.reject).finally(() => {
        this.active--;
        if (background) this.backgroundActive = false;
        this.pump();
      });
    }
  }
}

export const pageRenderQueue = new PageRenderQueue();
