export function readWebOrigins(
  primary: string,
  additional: string | undefined,
): string[] {
  const origins = [
    primary,
    ...(additional?.trim() ? additional.split(',') : []),
  ].map((origin) => origin.trim());
  if (
    origins.length > 16 ||
    origins.some((origin) => {
      try {
        const parsed = new URL(origin);
        return (
          !['http:', 'https:'].includes(parsed.protocol) ||
          parsed.origin !== origin
        );
      } catch {
        return true;
      }
    })
  )
    throw new Error('INVALID_WEB_ORIGIN');
  return [...new Set(origins)];
}
