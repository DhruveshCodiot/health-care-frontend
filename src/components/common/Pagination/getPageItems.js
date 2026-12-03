export const ELLIPSIS = '…';

/** Page list with ellipses, e.g. [1, '…', 4, 5, 6, '…', 12]. */
export const getPageItems = (page, totalPages, siblings = 1) => {
  if (totalPages <= 5 + siblings * 2) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const start = Math.max(2, page - siblings);
  const end = Math.min(totalPages - 1, page + siblings);
  const items = [1];
  if (start > 2) items.push(ELLIPSIS);
  for (let i = start; i <= end; i += 1) items.push(i);
  if (end < totalPages - 1) items.push(ELLIPSIS);
  items.push(totalPages);
  return items;
};
