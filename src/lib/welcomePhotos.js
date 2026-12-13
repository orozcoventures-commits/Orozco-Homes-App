import { supabase } from './supabase';

// Photos in the Welcome Package (migration 069). Files live in the public
// "welcome-photos" bucket and open by direct link — they are marketing photos
// shown on the public /welcome page. Only admins can upload or list them.
// Each photo is resized in the browser (longest side 1800 px, JPEG) so the
// package loads and prints quickly.

export const WELCOME_PHOTO_BUCKET = 'welcome-photos';
export const WELCOME_PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp';
const MAX_SIDE = 1800;
const MAX_BYTES = 10 * 1024 * 1024;

async function shrink(file) {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
    return blob ? { blob, type: 'image/jpeg', ext: 'jpg' } : null;
  } catch {
    return null;
  }
}

// Returns { url } or { error }.
export async function uploadWelcomePhoto(file) {
  if (!file) return { error: 'Choose a photo first.' };
  if (!WELCOME_PHOTO_ACCEPT.split(',').includes(file.type)) {
    return { error: `${file.name}: photos must be JPG, PNG or WEBP. (iPhone photos: share or export them as JPG.)` };
  }
  const small = await shrink(file);
  const body = small?.blob ?? file;
  if (body.size > MAX_BYTES) return { error: `${file.name} is larger than 10 MB.` };
  const ext = small?.ext ?? ((file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg');
  const path = `${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(WELCOME_PHOTO_BUCKET)
    .upload(path, body, { contentType: small?.type ?? file.type, upsert: false });
  if (error) {
    return { error: /bucket not found/i.test(error.message) ? 'Photo upload is not set up yet — run migration 069 in Supabase first.' : `Upload failed: ${error.message}` };
  }
  return { url: supabase.storage.from(WELCOME_PHOTO_BUCKET).getPublicUrl(path).data.publicUrl };
}
