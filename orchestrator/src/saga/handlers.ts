import { Channel, ConsumeMessage } from 'amqplib';
import { Account } from '../models/Account';
import {
  DEBIT_RESULT,
  CREDIT_RESULT,
  REFUND_RESULT,
  DEBIT_SUCCESS,
  DEBIT_FAILED,
  CREDIT_SUCCESS,
  CREDIT_FAILED,
  REFUND_SUCCESS,
  REFUND_FAILED,
} from './commands';

// Track processed saga steps for idempotency
const processedCommands = new Set<string>();

function makeIdempotencyKey(sagaId: string, command: string): string {
  return `${sagaId}:${command}`;
}

function publishResult(channel: Channel, queue: string, payload: object): void {
  channel.sendToQueue(queue, Buffer.from(JSON.stringify(payload)), {
    persistent: true,
  });
}

export async function handleDebitCommand(channel: Channel, msg: ConsumeMessage): Promise<void> {
  const data = JSON.parse(msg.content.toString());
  const { sagaId, accountId, amount } = data;

  const idempotencyKey = makeIdempotencyKey(sagaId, 'DEBIT');
  if (processedCommands.has(idempotencyKey)) {
    console.warn(`[Handler] Duplicate debit command for saga ${sagaId}, skipping`);
    channel.ack(msg);
    return;
  }

  try {
    const account = await Account.findById(accountId);
    if (!account) {
      publishResult(channel, DEBIT_RESULT, {
        sagaId,
        type: DEBIT_FAILED,
        success: false,
        error: 'Sender account not found',
      });
      processedCommands.add(idempotencyKey);
      channel.ack(msg);
      return;
    }

    if (account.isFrozen) {
      publishResult(channel, DEBIT_RESULT, {
        sagaId,
        type: DEBIT_FAILED,
        success: false,
        error: 'Sender account is frozen',
      });
      processedCommands.add(idempotencyKey);
      channel.ack(msg);
      return;
    }

    if (account.balance < amount) {
      publishResult(channel, DEBIT_RESULT, {
        sagaId,
        type: DEBIT_FAILED,
        success: false,
        error: 'Insufficient balance',
      });
      processedCommands.add(idempotencyKey);
      channel.ack(msg);
      return;
    }

    account.balance -= amount;
    await account.save();

    console.log(`[Handler] Debited ${amount} from account ${accountId} (saga: ${sagaId})`);
    publishResult(channel, DEBIT_RESULT, {
      sagaId,
      type: DEBIT_SUCCESS,
      success: true,
    });
    processedCommands.add(idempotencyKey);
    channel.ack(msg);
  } catch (error) {
    console.error(`[Handler] Debit error for saga ${sagaId}:`, error);
    publishResult(channel, DEBIT_RESULT, {
      sagaId,
      type: DEBIT_FAILED,
      success: false,
      error: (error as Error).message,
    });
    processedCommands.add(idempotencyKey);
    channel.ack(msg);
  }
}

export async function handleCreditCommand(channel: Channel, msg: ConsumeMessage): Promise<void> {
  const data = JSON.parse(msg.content.toString());
  const { sagaId, accountId, amount } = data;

  const idempotencyKey = makeIdempotencyKey(sagaId, 'CREDIT');
  if (processedCommands.has(idempotencyKey)) {
    console.warn(`[Handler] Duplicate credit command for saga ${sagaId}, skipping`);
    channel.ack(msg);
    return;
  }

  try {
    const account = await Account.findById(accountId);
    if (!account) {
      publishResult(channel, CREDIT_RESULT, {
        sagaId,
        type: CREDIT_FAILED,
        success: false,
        error: 'Receiver account not found',
      });
      processedCommands.add(idempotencyKey);
      channel.ack(msg);
      return;
    }

    if (account.isFrozen) {
      publishResult(channel, CREDIT_RESULT, {
        sagaId,
        type: CREDIT_FAILED,
        success: false,
        error: 'Receiver account is frozen',
      });
      processedCommands.add(idempotencyKey);
      channel.ack(msg);
      return;
    }

    account.balance += amount;
    await account.save();

    console.log(`[Handler] Credited ${amount} to account ${accountId} (saga: ${sagaId})`);
    publishResult(channel, CREDIT_RESULT, {
      sagaId,
      type: CREDIT_SUCCESS,
      success: true,
    });
    processedCommands.add(idempotencyKey);
    channel.ack(msg);
  } catch (error) {
    console.error(`[Handler] Credit error for saga ${sagaId}:`, error);
    publishResult(channel, CREDIT_RESULT, {
      sagaId,
      type: CREDIT_FAILED,
      success: false,
      error: (error as Error).message,
    });
    processedCommands.add(idempotencyKey);
    channel.ack(msg);
  }
}

export async function handleRefundCommand(channel: Channel, msg: ConsumeMessage): Promise<void> {
  const data = JSON.parse(msg.content.toString());
  const { sagaId, accountId, amount } = data;

  const idempotencyKey = makeIdempotencyKey(sagaId, 'REFUND');
  if (processedCommands.has(idempotencyKey)) {
    console.warn(`[Handler] Duplicate refund command for saga ${sagaId}, skipping`);
    channel.ack(msg);
    return;
  }

  try {
    const account = await Account.findById(accountId);
    if (!account) {
      publishResult(channel, REFUND_RESULT, {
        sagaId,
        type: REFUND_FAILED,
        success: false,
        error: 'Account not found for refund',
      });
      processedCommands.add(idempotencyKey);
      channel.ack(msg);
      return;
    }

    account.balance += amount;
    await account.save();

    console.log(`[Handler] Refunded ${amount} to account ${accountId} (saga: ${sagaId})`);
    publishResult(channel, REFUND_RESULT, {
      sagaId,
      type: REFUND_SUCCESS,
      success: true,
    });
    processedCommands.add(idempotencyKey);
    channel.ack(msg);
  } catch (error) {
    console.error(`[Handler] Refund error for saga ${sagaId}:`, error);
    publishResult(channel, REFUND_RESULT, {
      sagaId,
      type: REFUND_FAILED,
      success: false,
      error: (error as Error).message,
    });
    processedCommands.add(idempotencyKey);
    channel.ack(msg);
  }
}
