import { Router, Request, Response } from 'express';
import { Account } from '../models/Account';
import { authMiddleware } from '../middleware/auth';

const router = Router();

router.use(authMiddleware);

router.get('/me', async (req: Request, res: Response): Promise<void> => {
  try {
    const account = await Account.findOne({ userId: req.user!.userId });
    if (!account) {
      res.status(404).json({ error: 'Account not found' });
      return;
    }
    res.json(account);
  } catch (error) {
    console.error('[Accounts] Me error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const account = await Account.findOne({ userId: req.params.id });
    if (!account) {
      res.status(404).json({ error: 'Account not found' });
      return;
    }
    res.json(account);
  } catch (error) {
    console.error('[Accounts] Get error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
