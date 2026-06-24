import sharp from 'sharp';

/** Tiny blurred WebP for services gallery blur-up placeholders (~2–8 KB). */
export async function generateGalleryThumbnail(buffer: Buffer): Promise<Buffer> {
  return sharp(buffer, { animated: false })
    .rotate()
    .resize(48, 48, { fit: 'cover' })
    .blur(6)
    .webp({ quality: 45 })
    .toBuffer();
}
