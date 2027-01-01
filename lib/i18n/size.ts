/** A file size ("1.5 MB") with its figure as the reader's language writes it. English stays as given. */
export function localSize(size: string, language: string, locale: string): string {
  return language === 'en' ? size : size.replace(/^[\d.]+/, n => Number(n).toLocaleString(locale))
}
