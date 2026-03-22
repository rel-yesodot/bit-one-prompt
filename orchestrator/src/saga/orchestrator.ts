import { Channel } from 'amqplib';
import { Server as SocketIOServer } from 'socket.io';
import { v4 as uuidv4 } from 'uuid';
import { SagaState, ISagaState } from '../models/SagaState';
import { Request } from '../models/Request';
import { Account } from '../models/Account';
import {
  DEBIT_COMMAND,
  CREDIT_COMMAND,
  REFUND_COMMAND,
  DEBIT_SUCCESS,
  DEBIT_FAILED,
  CREDIT_SUCCESS,
  CREDIT_FAILED,
  REFUND_SUCCESS,
  REFUND_FAILED,
  CommandResult,
} from './commands';

const SAGA_TIMEOUT_MS = 10_000;

export class SagaOrchestrator {
  private channel: Channel;
  private io: SocketIOServer;
  private timeouts: Map<string, NodeJS.Timeout> = new Map();

  constructor(channel: Channel, io: SocketIOServer) {
    this.channel = channel;
    this.io = io;
  }

  private emitProgress(sagaId: string, step: string, status: string, message: string): void {
    this.io.emit('saga:progress', { sagaId, step, status, message });
  }

  private clearSagaTimeout(sagaId: string): void {
    const timeout = this.timeouts.get(sagaId);
    if (timeout) {
      clearTimeout(timeout);
      this.timeouts.delete(sagaId);
    }
  }

  private startSagaTimeout(sagaId: string, stepDescription: string): void {
    this.clearSagaTimeout(sagaId);
    const timeout = setTimeout(() => {
      this.handleTimeout(sagaId, stepDescription);
    }, SAGA_TIMEOUT_MS);
    this.timeouts.set(sagaId, timeout);
  }

  private async handleTimeout(sagaId: string, stepDescription: string): Promise<void> {
    console.error(`[Saga] Timeout for saga ${sagaId} at step: ${stepDescription}`);
    this.timeouts.delete(sagaId);

    const saga = await SagaState.findOne({ sagaId });
    if (!saga) return;

    // Only compensate if we're still waiting for a result
    if (saga.currentStep === 'DEBIT_PENDING') {
      saga.currentStep = 'FAILED';
      saga.history.push({
        step: 'DEBIT_PENDING',
        status: 'TIMEOUT',
        timestamp: new Date(),
        error: `Timeout waiting for ${stepDescription}`,
      });
      await saga.save();

      await Request.findByIdAndUpdate(saga.requestId, { status: 'FAILED' });
      this.emitProgress(sagaId, 'FAILED', 'error', `Timeout: ${stepDescription}`);
    } else if (saga.currentStep === 'CREDIT_PENDING') {
      // Debit was done but credit timed out — compensate
      saga.currentStep = 'COMPENSATING';
      saga.history.push({
        step: 'CREDIT_PENDING',
        status: 'TIMEOUT',
        timestamp: new Date(),
        error: `Timeout waiting for ${stepDescription}`,
      });
      await saga.save();

      await Request.findByIdAndUpdate(saga.requestId, { status: 'COMPENSATING' });

      const senderAccount = await Account.findOne({ userId: saga.senderId });
      if (senderAccount) {
        this.publishCommand(REFUND_COMMAND, {
          sagaId,
          accountId: senderAccount._id.toString(),
          amount: saga.amount,
        });
      }

      this.emitProgress(sagaId, 'COMPENSATING', 'warning', `Timeout: ${stepDescription}, initiating refund`);
      this.startSagaTimeout(sagaId, 'refund result');
    }
  }

  private publishCommand(queue: string, payload: object): void {
    this.channel.sendToQueue(queue, Buffer.from(JSON.stringify(payload)), {
      persistent: true,
    });
  }

  async startSaga(requestId: string): Promise<ISagaState> {
    const request = await Request.findById(requestId);
    if (!request) throw new Error('Request not found');

    const sagaId = uuidv4();

    const saga = await SagaState.create({
      sagaId,
      requestId: request._id,
      currentStep: 'INITIATED',
      senderId: request.senderId,
      receiverId: request.receiverId,
      amount: request.amount,
      history: [{ step: 'INITIATED', status: 'started', timestamp: new Date() }],
    });

    request.status = 'PROCESSING';
    request.sagaId = sagaId;
    await request.save();

    const senderAccount = await Account.findOne({ userId: request.senderId });
    if (!senderAccount) {
      saga.currentStep = 'FAILED';
      saga.history.push({
        step: 'INITIATED',
        status: 'error',
        timestamp: new Date(),
        error: 'Sender account not found',
      });
      await saga.save();
      request.status = 'FAILED';
      await request.save();
      this.emitProgress(sagaId, 'FAILED', 'error', 'Sender account not found');
      throw new Error('Sender account not found');
    }

    saga.currentStep = 'DEBIT_PENDING';
    saga.history.push({ step: 'DEBIT_PENDING', status: 'pending', timestamp: new Date() });
    await saga.save();

    this.publishCommand(DEBIT_COMMAND, {
      sagaId,
      accountId: senderAccount._id.toString(),
      amount: request.amount,
    });

    this.emitProgress(sagaId, 'DEBIT_PENDING', 'info', 'Debit command sent');
    this.startSagaTimeout(sagaId, 'debit result');

    return saga;
  }

  async handleDebitResult(result: CommandResult): Promise<void> {
    const { sagaId } = result;
    this.clearSagaTimeout(sagaId);

    const saga = await SagaState.findOne({ sagaId });
    if (!saga) {
      console.warn(`[Saga] No saga found for sagaId: ${sagaId}`);
      return;
    }

    // Idempotency: only process if we're in the expected step
    if (saga.currentStep !== 'DEBIT_PENDING') {
      console.warn(`[Saga] Ignoring debit result for ${sagaId}, current step: ${saga.currentStep}`);
      return;
    }

    if (result.success) {
      saga.currentStep = 'DEBIT_DONE';
      saga.history.push({ step: 'DEBIT_DONE', status: 'success', timestamp: new Date() });
      await saga.save();

      this.emitProgress(sagaId, 'DEBIT_DONE', 'success', 'Debit successful');

      // Proceed to credit
      const receiverAccount = await Account.findOne({ userId: saga.receiverId });
      if (!receiverAccount) {
        // No receiver account — compensate
        saga.currentStep = 'COMPENSATING';
        saga.history.push({
          step: 'CREDIT_PENDING',
          status: 'error',
          timestamp: new Date(),
          error: 'Receiver account not found',
        });
        await saga.save();
        await Request.findByIdAndUpdate(saga.requestId, { status: 'COMPENSATING' });

        const senderAccount = await Account.findOne({ userId: saga.senderId });
        if (senderAccount) {
          this.publishCommand(REFUND_COMMAND, {
            sagaId,
            accountId: senderAccount._id.toString(),
            amount: saga.amount,
          });
        }

        this.emitProgress(sagaId, 'COMPENSATING', 'warning', 'Receiver account not found, refunding');
        this.startSagaTimeout(sagaId, 'refund result');
        return;
      }

      saga.currentStep = 'CREDIT_PENDING';
      saga.history.push({ step: 'CREDIT_PENDING', status: 'pending', timestamp: new Date() });
      await saga.save();

      this.publishCommand(CREDIT_COMMAND, {
        sagaId,
        accountId: receiverAccount._id.toString(),
        amount: saga.amount,
      });

      this.emitProgress(sagaId, 'CREDIT_PENDING', 'info', 'Credit command sent');
      this.startSagaTimeout(sagaId, 'credit result');
    } else {
      saga.currentStep = 'FAILED';
      saga.history.push({
        step: 'DEBIT_PENDING',
        status: 'failed',
        timestamp: new Date(),
        error: result.error,
      });
      await saga.save();

      await Request.findByIdAndUpdate(saga.requestId, { status: 'FAILED' });
      this.emitProgress(sagaId, 'FAILED', 'error', result.error || 'Debit failed');
    }
  }

  async handleCreditResult(result: CommandResult): Promise<void> {
    const { sagaId } = result;
    this.clearSagaTimeout(sagaId);

    const saga = await SagaState.findOne({ sagaId });
    if (!saga) {
      console.warn(`[Saga] No saga found for sagaId: ${sagaId}`);
      return;
    }

    if (saga.currentStep !== 'CREDIT_PENDING') {
      console.warn(`[Saga] Ignoring credit result for ${sagaId}, current step: ${saga.currentStep}`);
      return;
    }

    if (result.success) {
      saga.currentStep = 'COMPLETED';
      saga.history.push({ step: 'COMPLETED', status: 'success', timestamp: new Date() });
      await saga.save();

      await Request.findByIdAndUpdate(saga.requestId, { status: 'COMPLETED' });
      this.emitProgress(sagaId, 'COMPLETED', 'success', 'Transfer completed successfully');
    } else {
      // Credit failed — compensate by refunding the debit
      saga.currentStep = 'COMPENSATING';
      saga.history.push({
        step: 'CREDIT_PENDING',
        status: 'failed',
        timestamp: new Date(),
        error: result.error,
      });
      await saga.save();

      await Request.findByIdAndUpdate(saga.requestId, { status: 'COMPENSATING' });

      const senderAccount = await Account.findOne({ userId: saga.senderId });
      if (senderAccount) {
        this.publishCommand(REFUND_COMMAND, {
          sagaId,
          accountId: senderAccount._id.toString(),
          amount: saga.amount,
        });
      }

      this.emitProgress(sagaId, 'COMPENSATING', 'warning', result.error || 'Credit failed, initiating refund');
      this.startSagaTimeout(sagaId, 'refund result');
    }
  }

  async handleRefundResult(result: CommandResult): Promise<void> {
    const { sagaId } = result;
    this.clearSagaTimeout(sagaId);

    const saga = await SagaState.findOne({ sagaId });
    if (!saga) {
      console.warn(`[Saga] No saga found for sagaId: ${sagaId}`);
      return;
    }

    if (saga.currentStep !== 'COMPENSATING') {
      console.warn(`[Saga] Ignoring refund result for ${sagaId}, current step: ${saga.currentStep}`);
      return;
    }

    if (result.success) {
      saga.currentStep = 'COMPENSATED';
      saga.history.push({ step: 'COMPENSATED', status: 'success', timestamp: new Date() });
      await saga.save();

      await Request.findByIdAndUpdate(saga.requestId, { status: 'FAILED' });
      this.emitProgress(sagaId, 'COMPENSATED', 'info', 'Refund completed, transfer failed');
    } else {
      // Critical: refund failed — manual intervention needed
      console.error(`[Saga] CRITICAL: Refund failed for saga ${sagaId}:`, result.error);
      saga.history.push({
        step: 'COMPENSATING',
        status: 'critical_failure',
        timestamp: new Date(),
        error: result.error,
      });
      await saga.save();

      await Request.findByIdAndUpdate(saga.requestId, { status: 'FAILED' });
      this.emitProgress(sagaId, 'FAILED', 'error', 'Critical: Refund failed, manual intervention required');
    }
  }
}
