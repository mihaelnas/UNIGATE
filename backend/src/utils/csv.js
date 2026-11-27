
function escapeCSV(value) {
  if (value === null || value === undefined) {
    return "";
  }

  let text = String(value);

  // Protection contre les formules exécutables dans les tableurs.
  if (/^[\s]*[=+\-@]/.test(text)) {
    text = `'${text}`;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

export function createCSV(headers, rows) {
  const lines = [
    headers.map(escapeCSV).join(";"),
    ...rows.map((row) =>
      row.map(escapeCSV).join(";")
    ),
  ];

  return "\uFEFF" + lines.join("\r\n");
}
