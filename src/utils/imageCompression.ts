/**
 * Kompres file gambar ke format JPEG base64 terkompresi agar ringan di Firestore (< 450 KB).
 */
export async function compressImageToBase64(
  file: File,
  maxDimension = 900,
  initialQuality = 0.78
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('File harus berupa gambar (JPG, PNG, WebP).');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal membaca file gambar.'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Gambar tidak valid atau rusak.'));
    image.src = dataUrl;
  });

  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  if (width > maxDimension || height > maxDimension) {
    if (width >= height) {
      height = Math.round((height * maxDimension) / width);
      width = maxDimension;
    } else {
      width = Math.round((width * maxDimension) / height);
      height = maxDimension;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser tidak mendukung pemrosesan gambar.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  let quality = initialQuality;
  let compressed = canvas.toDataURL('image/jpeg', quality);

  // Turunkan kualitas secara bertahap jika melebihi batas aman Firestore (~450 KB string)
  while (compressed.length > 450_000 && quality > 0.3) {
    quality -= 0.1;
    compressed = canvas.toDataURL('image/jpeg', quality);
  }

  // Jika masih besar, perkecil dimensi canvas sekali lagi
  if (compressed.length > 450_000) {
    const scale = 0.7;
    const smallCanvas = document.createElement('canvas');
    smallCanvas.width = Math.max(1, Math.round(canvas.width * scale));
    smallCanvas.height = Math.max(1, Math.round(canvas.height * scale));
    const sCtx = smallCanvas.getContext('2d');
    if (sCtx) {
      sCtx.fillStyle = '#FFFFFF';
      sCtx.fillRect(0, 0, smallCanvas.width, smallCanvas.height);
      sCtx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
      compressed = smallCanvas.toDataURL('image/jpeg', 0.65);
    }
  }

  if (compressed.length > 580_000) {
    throw new Error('Ukuran gambar masih terlalu besar. Silakan pilih gambar lain.');
  }

  return compressed;
}
