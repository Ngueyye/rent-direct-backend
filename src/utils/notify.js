import Notification from '../models/notification.js';

export async function notifyUser(
  userId,
  type,
  message,
  dedupeKey = null,
  listingId = null
) {
  try {
    if (!userId) {
      throw new Error('Notification recipient is missing');
    }

    let notification;

    if (dedupeKey) {
      // Create once, even if the reminder job runs again.
      try {
        notification = await Notification.findOneAndUpdate(
          { dedupeKey },
          {
            $setOnInsert: {
              user: userId,
              type,
              message,
              listing: listingId,
              read: false,
              dedupeKey,
            },
          },
          {
            upsert: true,
            new: true,
            setDefaultsOnInsert: true,
          }
        );
      } catch (error) {
        // Another execution may have created it first.
        if (error.code === 11000) {
          notification = await Notification.findOne({
            dedupeKey,
          });
        } else {
          throw error;
        }
      }
    } else {
      notification = await Notification.create({
        user: userId,
        type,
        message,
        listing: listingId,
      });
    }

    console.log('Notification saved:', notification.message);

    return notification;
  } catch (error) {
    console.error('Notification error:', error.message);
    throw error;
  }
}