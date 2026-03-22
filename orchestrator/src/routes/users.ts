import { Router, Request, Response } from 'express';
import { User } from '../models/User';
import { authMiddleware } from '../middleware/auth';

const router = Router();

router.use(authMiddleware);

function mapUser(u: { _id: any; name: string; email: string }) {
  return { id: u._id.toString(), name: u.name, email: u.email };
}

router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const { search } = req.query;
    const filter: Record<string, unknown> = {
      _id: { $ne: req.user!.userId },
    };

    if (search && typeof search === 'string' && search.trim()) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }

    const users = await User.find(filter).select('-password');
    res.json(users.map(mapUser));
  } catch (error) {
    console.error('[Users] List error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json(mapUser(user));
  } catch (error) {
    console.error('[Users] Get error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
