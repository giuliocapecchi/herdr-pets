// A sprite grid as horizontal runs of one colour, so the mod draws a few dozen native blocks per
// frame instead of one per pixel. Herdr mods can't write image files, so sprites are drawn natively.
export function toRuns(grid) {
  const runs = [];
  grid.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      if (!c) { x++; continue; }
      let w = 1;
      while (x + w < row.length && row[x + w] === c) w++;
      runs.push({ x, y, w, c });
      x += w;
    }
  });
  return runs;
}
