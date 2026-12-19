/** @param {import('../contracts.js').Page} input */
export function bounds({ page = 1, limit = 20 } = {}) {
  return { page, limit, offset: (page - 1) * limit };
}
/** @param {import('express').Response} res
 * @param {number} total */
export function reportPage(res, total) {
  const range = bounds(res.locals.pagination);
  res.set({
    "X-Page": String(range.page),
    "X-Page-Size": String(range.limit),
    "X-Total-Count": String(total),
  });
  return range;
}
