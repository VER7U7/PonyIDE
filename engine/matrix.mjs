export function fillGrid(grid, x_s, y_s, x_e, y_e, value) {
  if (!grid || grid.length === 0) return grid;

  const startY = Math.max(0, Math.min(y_s, y_e));
  const endY = Math.min(grid.length - 1, Math.max(y_s, y_e));

  for (let y = startY; y <= endY; y++) {
    const row = grid[y];
    if (!Array.isArray(row)) continue;

    const startX = Math.max(0, Math.min(x_s, x_e));
    const endX = Math.min(row.length - 1, Math.max(x_s, x_e));

    for (let x = startX; x <= endX; x++) {
      row[x] = value;
    }
  }

  return grid;
}

export function fillGridCallback(grid, x_s, y_s, x_e, y_e, callback) {
  if (!grid || grid.length === 0) return grid;

  const startY = Math.max(0, Math.min(y_s, y_e));
  const endY = Math.min(grid.length - 1, Math.max(y_s, y_e));

  for (let y = startY; y <= endY; y++) {
    const row = grid[y];
    if (!Array.isArray(row)) continue;

    const startX = Math.max(0, Math.min(x_s, x_e));
    const endX = Math.min(row.length - 1, Math.max(x_s, x_e));

    for (let x = startX; x <= endX; x++) {
        callback(row[x])
    }
  }

  return grid;
}
