import { v2 as cloudinary } from 'cloudinary';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export const uploadAny = (buffer, folder = 'rentdirect', resource_type = 'auto') =>
  new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream({ folder, resource_type }, (err, result) => (err ? reject(err) : resolve(result)))
      .end(buffer);
  });

export const uploadBuffer = (buffer, folder = 'rentdirect') => uploadAny(buffer, folder, 'image');