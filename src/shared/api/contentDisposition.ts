/**
 * The file name in a Content-Disposition header, or undefined when there is none. Reads the
 * RFC 5987 form (`filename*=UTF-8''...`) first, then the plain quoted or bare `filename=`.
 * Path separators are stripped so a server value can never point outside the download folder.
 */
export function filenameFromContentDisposition(header: string | null): string | undefined {
  if (!header) return undefined;

  const extended = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(header);
  let raw: string | undefined;
  if (extended?.[1]) {
    try {
      raw = decodeURIComponent(extended[1].trim());
    } catch {
      raw = undefined;
    }
  }
  if (raw === undefined) {
    const plain = /filename\s*=\s*(?:"([^"]*)"|([^;]+))/i.exec(header);
    raw = (plain?.[1] ?? plain?.[2])?.trim();
  }

  const name = raw?.split(/[/\\]/).pop()?.trim();
  return name ? name : undefined;
}
