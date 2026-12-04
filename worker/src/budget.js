// One named object coordinates a conservative UTC daily cap across Worker isolates.
// Store only a date and aggregate count: no IPs, questions, or challenge tokens.
export class AIBudget {
  constructor(state, env) { this.state = state; this.env = env; }

  async fetch() {
    const configured = Number(this.env.AI_DAILY_LIMIT || 200);
    if (!Number.isSafeInteger(configured) || configured < 1 || configured > 10000) {
      return new Response('Invalid budget configuration', { status: 503 });
    }
    const day = new Date().toISOString().slice(0, 10);
    const allowed = await this.state.storage.transaction(async (tx) => {
      const previous = await tx.get('daily');
      const count = previous?.day === day ? previous.count : 0;
      if (count >= configured) return false;
      await tx.put('daily', { day, count: count + 1 });
      return true;
    });
    return new Response(null, { status: allowed ? 204 : 429 });
  }
}
