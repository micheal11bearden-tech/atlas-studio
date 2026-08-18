import type { SegmentIdentity } from "./segment";

export interface EncodeJob {
	job_id: string;
	identity: SegmentIdentity;
	segment_id: string;
	priority: number;
	abort: AbortController;
}

export interface JobInfo {
	job_id: string;
	segment_id: string;
	priority: number;
}

export class JobQueue {
	private queue: EncodeJob[] = [];
	private waiter: ((job: EncodeJob) => void) | null = null;

	push(job: EncodeJob): void {
		const pos = this.queue.findIndex((j) => j.priority < job.priority);
		if (pos === -1) {
			this.queue.push(job);
		} else {
			this.queue.splice(pos, 0, job);
		}

		if (this.waiter) {
			const resolve = this.waiter;
			this.waiter = null;
			const next = this.queue.shift()!;
			resolve(next);
		}
	}

	pop(): Promise<EncodeJob> {
		const next = this.queue.shift();
		if (next) return Promise.resolve(next);

		return new Promise<EncodeJob>((resolve) => {
			this.waiter = resolve;
		});
	}

	cancel(jobId: string): boolean {
		const idx = this.queue.findIndex((j) => j.job_id === jobId);
		if (idx === -1) return false;
		const [job] = this.queue.splice(idx, 1);
		job.abort.abort();
		return true;
	}

	cancelSegment(segmentId: string): void {
		this.queue = this.queue.filter((j) => {
			if (j.segment_id === segmentId) {
				j.abort.abort();
				return false;
			}
			return true;
		});
	}

	pending(): JobInfo[] {
		return this.queue.map((j) => ({
			job_id: j.job_id,
			segment_id: j.segment_id,
			priority: j.priority,
		}));
	}

	len(): number {
		return this.queue.length;
	}
}
