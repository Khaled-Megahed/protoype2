import { evaluateArenaSubmission } from './judgeEngine.js';

/**
 * Bounded FIFO queue for isolated Online Judge evaluations.
 * Prevents concurrent fork/CPU exhaustion from anonymous guest traffic.
 */
export class JudgeQueue {
  constructor({ maxQueueDepth = 20, evaluator = evaluateArenaSubmission } = {}) {
    this.maxQueueDepth = maxQueueDepth;
    this.evaluator = evaluator;
    this.queue = [];
    this.running = false;
  }

  enqueue(job) {
    if (this.queue.length >= this.maxQueueDepth) {
      return Promise.resolve({
        ok: false,
        status: 503,
        errorCode: 'JUDGE_QUEUE_FULL',
        message: 'Judge queue is currently full. Please retry in a few seconds.',
      });
    }

    return new Promise((resolve) => {
      this.queue.push({ job, resolve });
      this._drain();
    });
  }

  getDepth() {
    return this.queue.length + (this.running ? 1 : 0);
  }

  async _drain() {
    if (this.running) return;
    const item = this.queue.shift();
    if (!item) return;

    this.running = true;
    try {
      const result = await this.evaluator(item.job);
      item.resolve({ ok: true, result });
    } catch (err) {
      item.resolve({
        ok: true,
        result: {
          verdict: 'IE',
          passedCount: 0,
          totalCount: 0,
          runtimeMs: 0,
          executionIsolation: 'unavailable',
          productionIsolated: false,
          message: err?.message || 'Internal judge error.',
        },
      });
    } finally {
      this.running = false;
      this._drain();
    }
  }
}
