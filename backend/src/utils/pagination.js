function parsePagination(queryParams = {}, defaultLimit = 10) {
  const rawPage = Number(queryParams.page);
  const rawLimit = Number(queryParams.limit);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit =
    Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : defaultLimit;
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

function paginatedResponse(items, total, page, limit) {
  const totalCount = Number(total || 0);
  const totalPages = Math.max(1, Math.ceil(totalCount / limit));
  return {
    items,
    pagination: {
      page,
      limit,
      total: totalCount,
      totalPages,
    },
  };
}

module.exports = { parsePagination, paginatedResponse };
