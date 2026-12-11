import 'dotenv/config';
import express from 'express';
import { fileURLToPath } from 'node:url';
import { createXAvatarApp } from './xAvatar.mjs';

const app = createXAvatarApp({
  token: process.env.X_BEARER_TOKEN,
  dailyLimit: Number(process.env.X_AVATAR_LOOKUPS_PER_DAY),
});
app.use(express.static(fileURLToPath(new URL('../dist/', import.meta.url))));
const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`DINO.RUN listening on port ${port}`));
