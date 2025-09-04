import type { PDFDocumentProxy } from 'pdfjs-dist'
import { renderThumbnail } from './thumbs'

export type ThumbJob = {
  id: string
  priority: number
  doc: PDFDocumentProxy
  pageIndex: number
  rotate: 0 | 90 | 180 | 270
  cacheKeyPrefix?: string
  resolve: (url: string) => void
  reject: (err: unknown) => void
}

class MinHeap<T extends { priority: number }> {
  private a: T[] = []
  push(x: T) { this.a.push(x); this.bubbleUp(this.a.length - 1) }
  pop(): T | undefined {
    if (this.a.length === 0) return undefined
    const top = this.a[0]
    const last = this.a.pop()!
    if (this.a.length) { this.a[0] = last; this.bubbleDown(0) }
    return top
  }
  private bubbleUp(i: number) {
    while (i > 0) {
      const p = ((i - 1) >> 1)
      if (this.a[p].priority <= this.a[i].priority) break
      ;[this.a[p], this.a[i]] = [this.a[i], this.a[p]]
      i = p
    }
  }
  private bubbleDown(i: number) {
    const n = this.a.length
    while (true) {
      let l = i * 2 + 1, r = l + 1, s = i
      if (l < n && this.a[l].priority < this.a[s].priority) s = l
      if (r < n && this.a[r].priority < this.a[s].priority) s = r
      if (s === i) break
      ;[this.a[s], this.a[i]] = [this.a[i], this.a[s]]
      i = s
    }
  }
  get size() { return this.a.length }
}

type Running = { id: string; controller: AbortController }

class ThumbSchedulerImpl {
  private heap = new MinHeap<ThumbJob>()
  private running: Running[] = []
  private maxConcurrent = 3
  private scheduled = false

  setConcurrency(n: number) { this.maxConcurrent = Math.max(1, Math.min(6, n)) }

  enqueue(job: Omit<ThumbJob, 'resolve' | 'reject'>): Promise<string> {
    return new Promise((resolve, reject) => {
      this.heap.push({ ...job, resolve, reject })
      this.schedule()
    })
  }

  cancel(id: string) {
    // Cancel running
    const r = this.running.find(x => x.id === id)
    if (r) r.controller.abort()
    // Rebuild heap without the job id (simple filter since heap doesn't support remove)
    const items: ThumbJob[] = []
    while (this.heap.size) {
      const j = this.heap.pop()!
      if (j.id !== id) items.push(j)
    }
    items.forEach(j => this.heap.push(j))
  }

  private schedule() {
    if (this.scheduled) return
    this.scheduled = true
    queueMicrotask(() => { this.scheduled = false; this.drain() })
  }

  private async drain() {
    while (this.running.length < this.maxConcurrent && this.heap.size) {
      const job = this.heap.pop()!
      const controller = new AbortController()
      this.running.push({ id: job.id, controller })
      ;(async () => {
        try {
          const url = await renderThumbnail({
            doc: job.doc,
            pageIndex: job.pageIndex,
            rotate: job.rotate,
            cacheKeyPrefix: job.cacheKeyPrefix,
            signal: controller.signal,
          })
          job.resolve(url)
        } catch (e) {
          job.reject(e)
        } finally {
          this.running = this.running.filter(r => r.id !== job.id)
          this.schedule()
        }
      })()
    }
  }
}

export const ThumbScheduler = new ThumbSchedulerImpl()

// Helper for priority calculation
export function calcPriority(base: number, distance: number, visible: boolean, selected: boolean): number {
  // Lower numbers run first
  let p = base
  if (selected) p -= 50
  if (visible) p -= 30
  p += distance * 2 // farther is lower priority
  return p
}
