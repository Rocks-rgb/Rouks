import { Agent, AgentNamespace } from "agents";
export class ChatAgent extends Agent<Env> {
  async onMessage(message: string) {
    // 1. حفظ السياق في SQLite (Durable Object)
    // 2. استدعاء أداة البحث أو التحقق إذا لزم الأمر
    // 3. إرجاع الرد
    return `تم استلام: ${message}`;
  }
  }
