import mongoose from 'mongoose';
import Message from '../models/message.js';

const bad = (res, code, message) =>
  res.status(code).json({ status: 'error', message });

export const sendMessage = async (req, res) => {
  try {
    const { sender, receiver, listing_id, text } = req.body;
    const senderId = req.user?._id ?? sender;

    if (!mongoose.isValidObjectId(senderId) || !mongoose.isValidObjectId(receiver)) {
      return bad(res, 400, 'sender and receiver must be valid ids');
    }
    if (listing_id && !mongoose.isValidObjectId(listing_id)) {
      return bad(res, 400, 'listing_id is not valid');
    }
    if (!text || !text.trim()) {
      return bad(res, 400, 'text is required');
    }
    if (String(senderId) === String(receiver)) {
      return bad(res, 400, 'You cannot message yourself');
    }

    const message = await Message.create({
      sender: senderId,
      receiver,
      listing: listing_id,
      text,
    });

    res.status(201).json({
      status: 'success',
      data: {
        message_id: message._id,
        sender: message.sender,
        receiver: message.receiver,
        text: message.text,
        created_at: message.createdAt,
      },
    });
  } catch (err) {
    bad(res, 500, err.message);
  }
};

export const getConversation = async (req, res) => {
  try {
    const me = req.user?._id ?? req.query.me;
    const other = req.query.with;

    if (!mongoose.isValidObjectId(me) || !mongoose.isValidObjectId(other)) {
      return bad(res, 400, 'me and with must be valid ids');
    }

    const messages = await Message.find({
      $or: [
        { sender: me, receiver: other },
        { sender: other, receiver: me },
      ],
    }).sort('createdAt');

    await Message.updateMany(
      { sender: other, receiver: me, read: false },
      { read: true }
    );

    res.status(200).json({
      status: 'success',
      data: messages.map((m) => ({
        message_id: m._id,
        sender: m.sender,
        receiver: m.receiver,
        text: m.text,
        read: m.read,
        created_at: m.createdAt,
      })),
    });
  } catch (err) {
    bad(res, 500, err.message);
  }
};