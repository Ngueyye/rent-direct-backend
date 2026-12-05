import Verification from '../models/verification.model.js';

export const submitVerification = async (req, res) => {
  try {
    const govId = req.files?.gov_id?.[0];
    const proof = req.files?.ownership_proof?.[0];

    if (!govId || !proof) {
      return res.status(400).json({
        status: 'error',
        message: 'Both gov_id and ownership_proof files are required',
      });
    }

    const record = await Verification.create({
      landlord: req.user?._id,
      gov_id: { name: govId.originalname, size: govId.size },
      ownership_proof: { name: proof.originalname, size: proof.size },
    });

    res.status(201).json({
      status: 'success',
      data: {
        verification_id: record._id,
        verification_status: record.status,
        gov_id: record.gov_id,
        ownership_proof: record.ownership_proof,
      },
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
};