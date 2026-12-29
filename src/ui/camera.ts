/*
 * One photo from the phone's camera, small enough for yard signal.
 *
 *   const b = await cameraPhoto();     the camera, then the photo (never answers when it is closed without one)
 *   const b = await smallPhoto(file);  a photo from the screen's own input
 *
 * JPEG, 1280 px on its long side at most (docs/spec/04-screens-store-data.md: "The photo (JPEG ≤ 1280 px)"). A file
 * the phone cannot draw goes as it is. The input stays on the page until it answers: one held by nothing can be
 * thrown away while the camera is in front, and the photo with it.
 */
const SIDE = 1280, QUALITY = 0.82;
let input: HTMLInputElement | null = null;

export async function smallPhoto(f: Blob): Promise<Blob> {
  try {
    const pic = await createImageBitmap(f), k = Math.min(1, SIDE / Math.max(pic.width, pic.height));
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(pic.width * k)); cv.height = Math.max(1, Math.round(pic.height * k));
    const g = cv.getContext('2d');
    if (!g) return f;
    g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
    g.drawImage(pic, 0, 0, cv.width, cv.height);
    pic.close();
    return await new Promise((ok) => cv.toBlob((b) => ok(b || f), 'image/jpeg', QUALITY));
  } catch (_e) { return f; }
}

export function cameraPhoto(): Promise<Blob> {
  if (input) input.remove();
  const el = document.createElement('input');
  input = el;
  el.type = 'file'; el.accept = 'image/*'; el.hidden = true; el.setAttribute('capture', 'environment');
  document.body.appendChild(el);
  return new Promise((ok) => {
    el.onchange = () => {
      const f = el.files && el.files[0];
      el.remove(); if (input === el) input = null;
      if (f) void smallPhoto(f).then(ok);
    };
    el.click();
  });
}
