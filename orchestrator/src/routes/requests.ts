import { Router, Request as ExpressRequest, Response } from 'express';
import { Request as TransferRequest } from '../models/Request';
import { authMiddleware } from '../middleware/auth';
import { createRequestSchema } from '../validators/schemas';
import { SagaOrchestrator } from '../saga/orchestrator';

let sagaOrchestrator: SagaOrchestrator;

export function setOrchestrator(orchestrator: SagaOrchestrator): void {
  sagaOrchestrator = orchestrator;
}

const router = Router();

router.use(authMiddleware);

function mapRequest(r: any) {
  return {
    id: r._id.toString(),
    sender: r.senderId ? { id: r.senderId._id?.toString() ?? r.senderId.toString(), name: r.senderId.name ?? 'Unknown' } : null,
    receiver: r.receiverId ? { id: r.receiverId._id?.toString() ?? r.receiverId.toString(), name: r.receiverId.name ?? 'Unknown' } : null,
    amount: r.amount,
    status: r.status,
    note: r.note,
    sagaId: r.sagaId,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

router.get('/', async (req: ExpressRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const requests = await TransferRequest.find({
      $or: [{ senderId: userId }, { receiverId: userId }],
    })
      .sort({ createdAt: -1 })
      .populate('senderId', 'name email')
      .populate('receiverId', 'name email');

    res.json(requests.map(mapRequest));
  } catch (error) {
    console.error('[Requests] List error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/', async (req: ExpressRequest, res: Response): Promise<void> => {
  try {
    const { error, value } = createRequestSchema.validate(req.body);
    if (error) {
      res.status(400).json({ error: error.details[0].message });
      return;
    }

    const { receiverId, amount, note } = value;
    const senderId = req.user!.userId;

    if (senderId === receiverId) {
      res.status(400).json({ error: 'Cannot send money to yourself' });
      return;
    }

    const request = await TransferRequest.create({
      senderId,
      receiverId,
      amount,
      note,
      status: 'PENDING',
    });

    const populated = await request.populate([
      { path: 'senderId', select: 'name email' },
      { path: 'receiverId', select: 'name email' },
    ]);

    res.status(201).json(mapRequest(populated));
  } catch (error) {
    console.error('[Requests] Create error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:id/approve', async (req: ExpressRequest, res: Response): Promise<void> => {
  try {
    const requestId = req.params.id as string;
    const request = await TransferRequest.findById(requestId);

    if (!request) {
      res.status(404).json({ error: 'Request not found' });
      return;
    }

    if (request.status !== 'PENDING') {
      res.status(400).json({ error: `Request is already ${request.status}` });
      return;
    }

    if (!sagaOrchestrator) {
      res.status(503).json({ error: 'Saga orchestrator not initialized' });
      return;
    }

    const saga = await sagaOrchestrator.startSaga(requestId);

    res.json({
      message: 'Transfer initiated',
      sagaId: saga.sagaId,
      requestId: request._id,
    });
  } catch (error) {
    console.error('[Requests] Approve error:', error);
    res.status(500).json({ error: (error as Error).message || 'Internal server error' });
  }
});

export default router;
