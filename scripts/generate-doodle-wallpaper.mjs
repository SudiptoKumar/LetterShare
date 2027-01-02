import { readFileSync, writeFileSync } from "node:fs";

const source = readFileSync("public/doodle-wallpaper.svg", "utf8");
const motifs = [...new Set(
  [...source.matchAll(/<g transform="translate\([^"]+\)">(.*?)<\/g>/g)].map((m) => m[1]),
)];
if (motifs.length < 24) throw new Error(`Expected at least 24 doodle motifs, found ${motifs.length}`);

const scales = [0.64, 0.72, 0.60, 0.76, 0.68, 0.70];
const rotations = [-12, 8, 0, 14, -7, 10];
const cells = [];
for (let row = 0; row < 6; row += 1) {
  for (let col = 0; col < 6; col += 1) {
    const i = row * 6 + col;
    const cx = 40 + col * 80;
    const cy = 40 + row * 80;
    const scale = scales[(i + row) % scales.length];
    const flip = (row + col) % 3 === 1 ? -scale : scale;
    const rotate = rotations[(i * 2 + row) % rotations.length];
    const motif = motifs[(i * 7 + row * 5) % motifs.length];
    cells.push(
      `<g transform="translate(${cx} ${cy}) rotate(${rotate}) scale(${flip.toFixed(2)} ${scale.toFixed(2)}) translate(-32 -32)">${motif}</g>`,
    );
  }
}

const variants = [
  ["public/doodle-wallpaper.svg", "#a5232c", "0.10"],
  ["public/doodle-wallpaper-dark.svg", "#e8c9a0", "0.09"],
  ["public/footer-doodle-wallpaper.svg", "#f3e2c2", "0.30"],
];
for (const [file, color, opacity] of variants) {
  const body = cells.join("").replaceAll("#a5232c", color);
  writeFileSync(
    file,
    `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="0 0 480 480"><g fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}">${body}</g></svg>\n`,
  );
}
console.log(`Wrote clean 6x6 doodle grid: ${cells.length} motifs, 80px cells, no fillers`);
