/**
 * Format a Unix timestamp (ms) as a relative time string.
 * e.g. "2 minutes ago", "just now"
 */
export function formatRelativeTime(timestampMs: number): string {
  const diffMs = Date.now() - timestampMs;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffSec < 10) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHour < 24) return `${diffHour}h ago`;
  return `${diffDay}d ago`;
}

/**
 * Truncate a string to maxLen characters, appending "…" if truncated.
 */
export function truncate(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen) + "…";
}

/**
 * Returns a CSS class string for the clip type badge.
 */
export function clipTypeBadgeClass(type: string): string {
  switch (type) {
    case "url":        return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200";
    case "email":      return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200";
    case "code":       return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200";
    case "image_path": return "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200";
    default:           return "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300";
  }
}

/**
 * Debounce a function call by `delay` ms.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function debounce<T extends (...args: any[]) => void>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout>;
  return (...args: Parameters<T>) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}
