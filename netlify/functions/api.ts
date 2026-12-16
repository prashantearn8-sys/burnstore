import express from 'express';
import serverless from 'serverless-http';
import { createApiRouter } from '../../server/apiRouter';

const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '256kb' }));

const apiRouter = createApiRouter();
app.use('/api', apiRouter);
app.use('/.netlify/functions/api', apiRouter);
app.use('/', apiRouter);

export const handler = serverless(app);
