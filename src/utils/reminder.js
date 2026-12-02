
import cron from 'node-cron';

import Booking from '../models/booking.model.js';



import { notifyUser } from './notify.js';

const ONE_HOUR = 60 * 60 * 1000;

export async function sendViewingReminder() {
  console.log('Checking confirmed viewing reminder...');

  try {
    const now = new Date();

    const reminderWindows = [
      {
        type: 'viewing_reminder_24h',
        flag: 'reminder24Sent',
        lower: new Date(now.getTime() + 2 * ONE_HOUR),
        upper: new Date(now.getTime() + 24 * ONE_HOUR),
        label: '24-hour',
      },
      {
        type: 'viewing_reminder_2h',
        flag: 'reminder2Sent',
        lower: now,
        upper: new Date(now.getTime() + 2 * ONE_HOUR),
        label: '2-hour',
      },
    ];

    for (const window of reminderWindows) {
      const bookings = await Booking.find({
        status: 'confirmed',
        [window.flag]: false,
        startTime: {
          $gt: window.lower,
          $lte: window.upper,
        },
      });

      for (const booking of bookings) {
        try {
          // Atomically claim the reminder to prevent duplicate processing.
          const claimedBooking = await Booking.findOneAndUpdate(
            {
              _id: booking._id,
              status: 'confirmed',
              [window.flag]: false,
              startTime: {
                $gt: window.lower,
                $lte: window.upper,
              },
            },
            {
              $set: {
                [window.flag]: true,
              },
            },
            {
              new: true,
            }
          );

          if (!claimedBooking) {
            continue;
          }

          const viewingTime = new Date(
            claimedBooking.startTime
          ).toLocaleString('en-NG', {
            timeZone: 'Africa/Lagos',
            dateStyle: 'medium',
            timeStyle: 'short',
          });

          const message = `Reminder: Your property viewing is scheduled for ${viewingTime}.`;

          // Notify tenant
          await notifyUser(
            claimedBooking.tenant,
            window.type,
            message,
            `${claimedBooking._id}_${window.flag}_tenant`,
            claimedBooking.listing
          );

          // Notify landlord
          await notifyUser(
            claimedBooking.landlord,
            window.type,
            message,
            `${claimedBooking._id}_${window.flag}_landlord`,
            claimedBooking.listing
          );

          console.log(
            `${window.label} reminder sent for booking ${claimedBooking._id}`
          );

        } catch (error) {
          console.error(
            `Failed to process booking ${booking._id}:`,
            error.message
          );

          // Release the claim so the next scheduled run can retry.
          await Booking.updateOne(
            {
              _id: booking._id,
              [window.flag]: true,
            },
            {
              $set: {
                [window.flag]: false,
              },
            }
          ).catch((resetError) => {
            console.error(
              'Failed to reset reminder flag:',
              resetError.message
            );
          });
        }
      }
    }

    console.log('Viewing reminder check completed.');

  } catch (error) {
    console.error(
      'Viewing reminder job failed:',
      error.message
    );
  }
}

// Cron job configuration
let reminderTask = null;

export function startReminderJob() {
  if (reminderTask) {
    console.log('Viewing reminder job is already running.');
    return reminderTask;
  }

  reminderTask = cron.schedule(
    '*/15 * * * *',
    () => {
      sendViewingReminder().catch((error) => {
        console.error('Reminder scheduler error:', error.message);
      });
    },
    {
      timezone: 'Africa/Lagos',
    }
  );

  console.log(
    'Viewing reminder job started. Runs every 15 minutes.'
  );

  return reminderTask;
}
