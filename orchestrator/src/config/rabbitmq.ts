import amqplib, { Channel } from 'amqplib';

const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost:5672';

const QUEUES = [
  'DEBIT_COMMAND',
  'CREDIT_COMMAND',
  'REFUND_COMMAND',
  'DEBIT_RESULT',
  'CREDIT_RESULT',
  'REFUND_RESULT',
] as const;

let channel: Channel | null = null;

export async function connectRabbitMQ(retries = 10, delay = 3000): Promise<Channel> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      console.log(`[RabbitMQ] Connection attempt ${attempt}/${retries}...`);
      const conn = await amqplib.connect(RABBITMQ_URL);
      const ch = await conn.createChannel();

      for (const queue of QUEUES) {
        await ch.assertQueue(queue, { durable: true });
      }

      console.log('[RabbitMQ] Connected and queues asserted');

      conn.on('error', (err: Error) => {
        console.error('[RabbitMQ] Connection error:', err.message);
      });

      conn.on('close', () => {
        console.warn('[RabbitMQ] Connection closed');
        channel = null;
      });

      channel = ch;
      return ch;
    } catch (error) {
      console.warn(`[RabbitMQ] Attempt ${attempt} failed:`, (error as Error).message);
      if (attempt === retries) {
        throw new Error(`[RabbitMQ] Failed to connect after ${retries} attempts`);
      }
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw new Error('[RabbitMQ] Unreachable');
}

export function getChannel(): Channel {
  if (!channel) {
    throw new Error('[RabbitMQ] Channel not initialized. Call connectRabbitMQ() first.');
  }
  return channel;
}
