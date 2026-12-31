// The same host is allowed by the form, image loader and document policy.
export const coverOrigin = 'https://images.unsplash.com';
export function approvedCover(url: string | undefined): url is string {
  if (!url || !url.startsWith(coverOrigin + '/') || url.length > 2048) return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.origin === coverOrigin &&
      /^\/(?:photo|premium_photo)-[\w-]+$/.test(parsed.pathname) &&
      !parsed.hash
    );
  } catch {
    return false;
  }
}
