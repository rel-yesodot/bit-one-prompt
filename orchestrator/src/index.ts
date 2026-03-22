import express from 'express';
import http from 'http';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { Server as SocketIOServer } from 'socket.io';

import { connectDB } from './config/db';
import { connectRabbitMQ } from './config/rabbitmq';
import { User } from './models/User';
import { SagaOrchestrator } from './saga/orchestrator';
import { handleDebitCommand, handleCreditCommand, handleRefundCommand } from './saga/handlers';
import {
  DEBIT_COMMAND,
  CREDIT_COMMAND,
  REFUND_COMMAND,
  DEBIT_RESULT,
  CREDIT_RESULT,
  REFUND_RESULT,
} from './saga/commands';
import { seedDatabase } from './services/seed';

import authRoutes from './routes/auth';
import userRoutes from './routes/users';
import accountRoutes from './routes/accounts';
import requestRoutes, { setOrchestrator } from './routes/requests';

const PORT = process.env.PORT || 4000;

async function main(): Promise<void> {
  // Connect to MongoDB
  await connectDB();

  // Connect to RabbitMQ
  const channel = await connectRabbitMQ();

  // Express setup
  const app = express();
  const allowedOrigins = ['http://localhost:3000', 'http://localhost:3001'];
  app.use(cors({ origin: allowedOrigins, credentials: true }));
  app.use(express.json());
  app.use(cookieParser());

  // HTTP + Socket.IO
  const server = http.createServer(app);
  const io = new SocketIOServer(server, {
    cors: {
      origin: allowedOrigins,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    console.log(`[Socket.IO] Client connected: ${socket.id}`);
    socket.on('disconnect', () => {
      console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
    });
  });

  // Initialize Saga Orchestrator
  const orchestrator = new SagaOrchestrator(channel, io);
  setOrchestrator(orchestrator);

  // Mount routes
  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/accounts', accountRoutes);
  app.use('/api/requests', requestRoutes);

  // Health check
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // Account service consumers (command handlers)
  channel.consume(DEBIT_COMMAND, async (msg) => {
    if (msg) await handleDebitCommand(channel, msg);
  });

  channel.consume(CREDIT_COMMAND, async (msg) => {
    if (msg) await handleCreditCommand(channel, msg);
  });

  channel.consume(REFUND_COMMAND, async (msg) => {
    if (msg) await handleRefundCommand(channel, msg);
  });

  // Orchestrator result listeners
  channel.consume(DEBIT_RESULT, async (msg) => {
    if (msg) {
      const result = JSON.parse(msg.content.toString());
      await orchestrator.handleDebitResult(result);
      channel.ack(msg);
    }
  });

  channel.consume(CREDIT_RESULT, async (msg) => {
    if (msg) {
      const result = JSON.parse(msg.content.toString());
      await orchestrator.handleCreditResult(result);
      channel.ack(msg);
    }
  });

  channel.consume(REFUND_RESULT, async (msg) => {
    if (msg) {
      const result = JSON.parse(msg.content.toString());
      await orchestrator.handleRefundResult(result);
      channel.ack(msg);
    }
  });

  // Seed DB if empty
  const userCount = await User.countDocuments();
  if (userCount === 0) {
    console.log('[Server] Empty database detected, running seed...');
    await seedDatabase();
  }

  // Start server
  server.listen(PORT, () => {
    console.log(`[Server] Apollo1 Orchestrator running on port ${PORT}`);
  });
}

main().catch((error) => {
  console.error('[Server] Fatal error:', error);
  process.exit(1);
});
