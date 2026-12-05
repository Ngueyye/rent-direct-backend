import multer from 'multer';

const ALLOWED = ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-matroska'];

export const videoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED.includes(file.mimetype)) return cb(null, true);
    cb(new Error('Only MP4, MOV or WebM video is allowed'));
  },
}).single('video');