import 'dotenv/config';
import Fastify from 'fastify';

process.on('unhandledRejection', (err) => {
  console.log('FATAL unhandledRejection:', err);
  process.exit(1);
});
import cors from '@fastify/cors';
import commentRoutes from './routes/comments.js';
import statsRoutes from './routes/stats.js';

import fastifyCookie from '@fastify/cookie';
import fastifyStatic from '@fastify/static';
import admin from './routes/admin.js';

import pool from './db.js';
import migrate from './migrate.js';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

import subscribeRoutes from './routes/subscribe.js';
import cronRoutes from './routes/cron.js';
import contactRoutes from './routes/contact.js';

import rateLimit from '@fastify/rate-limit';
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Migrations first: they reshape existing tables, then schema.sql creates anything missing.
await migrate();
const schema = readFileSync(path.join(__dirname, 'schema.sql'), 'utf-8');
await pool.query(schema);

// Trust exactly one proxy hop (Railway's), so request.ip is the visitor's real IP
// and a client can't fake one with its own X-Forwarded-For header.
const app = Fastify({ trustProxy: 1 });

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:4321').split(',').map(o => o.trim());
app.register(cors, {
  origin: (origin, cb) => {
    // Unknown origins get no CORS headers (the browser blocks them) instead of a 500.
    cb(null, !origin || allowedOrigins.includes(origin));
  },
  credentials: true,
});

app.register(fastifyCookie);

// The admin panel at the bare domain (admin.katkronicles.com), so the address bar stays on "/".
// /admin still serves it too. admin.html calls the API with absolute /admin/... paths.
app.get('/', async (_request, reply) => {
  reply.header('Cache-Control', 'no-cache, no-store, must-revalidate');
  return reply.sendFile('admin.html');
});

app.register(fastifyStatic, {
  root: path.join(__dirname, 'public'),
  prefix: '/public/',
});

await app.register(rateLimit, {
  max: 60,
  timeWindow: 60000
});

app.setErrorHandler(async (error, request, reply) => {
  console.error('Fastify error on', request.method, request.url, '-', error.message, error.stack);
  reply.status(error.statusCode || 500).send({ error: error.message });
});

await app.register(commentRoutes, { prefix: '/comments' });
await app.register(statsRoutes, { prefix: '/stats' });
await app.register(admin, { prefix: '/admin' });
await app.register(subscribeRoutes, { prefix: '/subscribe' });
await app.register(cronRoutes, { prefix: '/cron' });
await app.register(contactRoutes, { prefix: '/contact' });

app.listen({ port: process.env.PORT || 3000, host: '0.0.0.0' }, (err, address) => {
  if (err) {
    console.error(err);
    process.exit(1);
  }
  console.log(`Server listening on ${address}`);
});
