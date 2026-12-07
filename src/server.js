import dns from 'node:dns';

// Work around Windows DNS SRV resolution issues and IPv6 connect timeouts
dns.setServers(['8.8.8.8', '8.8.4.4']);
dns.setDefaultResultOrder('ipv4first');

import 'dotenv/config';
import app from './app.js';
import connectDB from './config/db.js';
import { startReminderJob } from './utils/reminder.js';

const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => {
    console.log('MongoDB connected successfully');

    // Start automated viewing reminders
    startReminderJob();

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error('Database connection failed:', error);
    process.exit(1);
  });