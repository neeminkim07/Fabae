export const messageImageUrl = (source?: string | null) => {
  if (!source) return undefined;
  if (/^(https?:|data:|blob:)/i.test(source)) return source;

  try {
    const apiUrl = new URL(import.meta.env.VITE_API_URL, window.location.origin);
    return new URL(source, apiUrl.origin).toString();
  } catch {
    return source;
  }
};
