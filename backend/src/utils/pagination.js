export function validatePagination(
  query = {},
  { defaultLimit = 50, maxLimit = 100 } = {}
) {
  function parse(value, fallback, minimum, maximum, field) {
    if (value === undefined || value === "") return fallback;

    if (
      !/^\d+$/.test(String(value)) ||
      !Number.isSafeInteger(Number(value))
    ) {
      throw Object.assign(
        new Error(`Paramètre ${field} invalide.`),
        { statusCode: 400 }
      );
    }

    const result = Number(value);

    if (result < minimum || result > maximum) {
      throw Object.assign(
        new Error(`Paramètre ${field} hors limites.`),
        { statusCode: 400 }
      );
    }

    return result;
  }

  return {
    limit: parse(query.limit, defaultLimit, 1, maxLimit, "limit"),
    offset: parse(
      query.offset,
      0,
      0,
      Number.MAX_SAFE_INTEGER,
      "offset"
    )
  };
}
