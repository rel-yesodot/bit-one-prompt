import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from '../models/User';
import { Account } from '../models/Account';
import { Request } from '../models/Request';

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/apollo1';

const SEED_USERS = [
  { name: 'Alice Cohen', email: 'alice@apollo.com' },
  { name: 'Bob Levy', email: 'bob@apollo.com' },
  { name: 'Charlie Gold', email: 'charlie@apollo.com' },
  { name: 'Diana Pearl', email: 'diana@apollo.com' },
  { name: 'Eve Silver', email: 'eve@apollo.com' },
];

const DEFAULT_PASSWORD = 'password123';

export async function seedDatabase(): Promise<void> {
  console.log('[Seed] Starting database seed...');

  const hashedPassword = await bcrypt.hash(DEFAULT_PASSWORD, 10);

  const usersToInsert = SEED_USERS.map((u) => ({
    ...u,
    password: hashedPassword,
  }));

  try {
    await User.insertMany(usersToInsert, { ordered: false });
    console.log('[Seed] Users created');
  } catch (error: any) {
    if (error.code === 11000 || error.writeErrors) {
      console.log('[Seed] Some users already exist, skipping duplicates');
    } else {
      throw error;
    }
  }

  const allUsers = await User.find({});
  const accountsToInsert = allUsers
    .map((user) => ({
      userId: user._id,
      balance: 1000,
      type: 'personal' as const,
    }));

  try {
    await Account.insertMany(accountsToInsert, { ordered: false });
    console.log('[Seed] Accounts created');
  } catch (error: any) {
    if (error.code === 11000 || error.writeErrors) {
      console.log('[Seed] Some accounts already exist, skipping duplicates');
    } else {
      throw error;
    }
  }

  // Create sample pending requests
  if (allUsers.length >= 2) {
    const requestsToInsert = [
      {
        senderId: allUsers[0]._id,
        receiverId: allUsers[1]._id,
        amount: 100,
        status: 'PENDING',
        note: 'Lunch money',
      },
      {
        senderId: allUsers[2]?._id || allUsers[1]._id,
        receiverId: allUsers[0]._id,
        amount: 50,
        status: 'PENDING',
        note: 'Coffee',
      },
    ];

    try {
      await Request.insertMany(requestsToInsert, { ordered: false });
      console.log('[Seed] Sample requests created');
    } catch (error: any) {
      console.log('[Seed] Sample requests may already exist');
    }
  }

  console.log('[Seed] Database seed complete');
}

// Run standalone
if (require.main === module) {
  (async () => {
    await mongoose.connect(MONGO_URI);
    console.log('[Seed] Connected to MongoDB');
    await seedDatabase();
    await mongoose.disconnect();
    console.log('[Seed] Disconnected from MongoDB');
    process.exit(0);
  })().catch((err) => {
    console.error('[Seed] Error:', err);
    process.exit(1);
  });
}
