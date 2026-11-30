import {
  sendViewingReminders
} from '../utils/reminders.js';

router.post('/test-reminders', async (req, res) => {
  try {
    await sendViewingReminders();

    res.status(200).json({
      success: true,
      message: 'Viewing reminders check completed'
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});