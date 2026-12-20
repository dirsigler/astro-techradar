export function getSiteBase(): string {
  return (import.meta.env?.BASE_URL ?? '/').replace(/\/+$/, '');
}

export function getBaseUrl(basePath: string): string {
  return `${getSiteBase()}${basePath}/`;
}

export function getSegmentSlug(entryId: string): string {
  return entryId.replace(/\/index$/, '').replace(/^index$/, entryId);
}

export function getTechSegmentSlug(entryId: string): string {
  const slashIndex = entryId.lastIndexOf('/');
  return slashIndex === -1 ? '' : entryId.slice(0, slashIndex);
}
