import fs from "node:fs";
import { MAPS } from "./module/maps.mjs";
const NS = "smoke-vice-and-a-slice";
for (let m of MAPS) {
  const walls = [],
    doors = [];
  const wall = (c, door = 0) =>
    walls.push({
      c,
      move: 20,
      sight: 20,
      light: 20,
      sound: 20,
      door,
      ds: door ? 1 : 0,
    });
  // Segmented room perimeters; each has an open, operable 200 px entrance.
  if (m.id === "insert-inn") {
    wall([100, 100, 3100, 100]);
    wall([100, 100, 100, 1500]);
    wall([100, 1500, 100, 1700], 1);
    wall([100, 1700, 100, 2300]);
    wall([3100, 100, 3100, 2300]);
    wall([100, 2300, 3100, 2300]);
    const divider = (x, y1, y2, g1, g2) => {
      wall([x, y1, x, g1]);
      wall([x, g1, x, g2], 1);
      wall([x, g2, x, y2]);
    };
    divider(2000, 100, 1500, 1150, 1350);
    wall([2000, 800, 2400, 800]);
    wall([2400, 800, 2600, 800], 1);
    wall([2600, 800, 3100, 800]);
    // South rooms open onto a shared 300 px circulation corridor.
    for (let x of [100, 900, 1500, 2000, 2500, 3100])
      if (x > 100 && x < 3100) wall([x, 1750, x, 2300]);
    for (let [x1, x2] of [
      [100, 900],
      [900, 1500],
      [1500, 2000],
      [2000, 2500],
      [2500, 3100],
    ]) {
      let mid = Math.floor((x1 + x2) / 2);
      wall([x1, 1750, mid - 100, 1750]);
      wall([mid - 100, 1750, mid + 100, 1750], 1);
      wall([mid + 100, 1750, x2, 1750]);
    }
  } else if (m.id === "bowl-movement") {
    wall([100, 100, 2700, 100]);
    wall([100, 100, 100, 1900]);
    wall([2700, 100, 2700, 1900]);
    for (let x of [700, 1300, 1900]) wall([x, 100, x, 1250]);
  } else if (m.id === "deuce-estate") {
    // Court fences have open gates on their south edges; tennis nets remain traversable.
    for (let x of [100, 1600]) {
      wall([x, 100, x + 1300, 100]);
      wall([x, 100, x, 1600]);
      wall([x + 1300, 100, x + 1300, 1600]);
      wall([x, 1600, x + 450, 1600]);
      wall([x + 750, 1600, x + 1300, 1600]);
      wall([x + 450, 1600, x + 750, 1600], 1);
    }
  }
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${m.width}" height="${m.height}" viewBox="0 0 ${m.width} ${m.height}"><defs><pattern id="grid" width="100" height="100" patternUnits="userSpaceOnUse"><path d="M100 0H0V100" fill="none" stroke="#ffffff0d"/></pattern></defs><rect width="100%" height="100%" fill="#162b2d"/>`;
  for (let [label, x, y, w, h] of m.rooms) {
    svg += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${m.id.includes("curse") ? "#2e6348" : "#284448"}" stroke="#b89b60" stroke-width="5"/><text x="${x + w / 2}" y="${y + 60}" font-family="sans-serif" font-size="32" text-anchor="middle" fill="#f0e4bd">${label.replaceAll("&", "&amp;")}</text>`;
    if (m.id === "bowl-movement" && label.startsWith("Lane"))
      svg += `<rect x="${x + 100}" y="${y + 110}" width="${w - 200}" height="${h - 140}" fill="#b8945b"/><path d="M${x + w / 2} ${y + 220}v${h - 300}" stroke="#e6c879" stroke-width="8" stroke-dasharray="12 18"/>`;
    if (m.id === "par-for-the-curse") {
      let n = Number(label[0]);
      svg += `<path d="M${x + 160} ${y + 720}L${x + 650} ${y + 720}L${x + 650} ${y + 250}" fill="none" stroke="#a1c78e" stroke-width="170"/><circle cx="${x + 650}" cy="${y + 250}" r="18" fill="#071c13"/><rect x="${x + 400}" y="${y + 450}" width="180" height="65" fill="#b99a62"/><text x="${x + 150}" y="${y + 750}" font-size="40" fill="white">T${n}</text>`;
      wall([x + 400, y + 450, x + 580, y + 450]);
      wall([x + 580, y + 450, x + 580, y + 515]);
      wall([x + 580, y + 515, x + 400, y + 515]);
      wall([x + 400, y + 515, x + 400, y + 450]);
    }
    if (label.startsWith("Court"))
      svg += `<rect x="${x + 100}" y="${y + 130}" width="${w - 200}" height="${h - 230}" fill="#46715f" stroke="white" stroke-width="8"/><path d="M${x + 100} ${y + h / 2}h${w - 200}" stroke="white" stroke-width="8"/>`;
    if (label === "Basketball court")
      svg += `<rect x="${x + 80}" y="${y + 140}" width="${w - 160}" height="${h - 240}" fill="#86674a" stroke="white" stroke-width="8"/><circle cx="${x + w / 2}" cy="${y + h / 2}" r="170" fill="none" stroke="white" stroke-width="8"/>`;
  }
  if (m.id==='insert-inn') {
    for(let row=0;row<2;row++)for(let col=0;col<6;col++){
      let x=250+col*270,y=220+row*440;
      svg+=`<g transform="translate(${x} ${y})"><rect width="130" height="180" rx="16" fill="#0d1d20" stroke="#ac8e4f" stroke-width="5"/><rect x="18" y="20" width="94" height="82" rx="8" fill="${['#417c76','#886044','#585385'][col%3]}"/><path d="M35 60h55M65 35v50" stroke="#e6ce91" stroke-width="5"/><circle cx="36" cy="135" r="12" fill="#cc7569"/><circle cx="86" cy="135" r="8" fill="#59c4af"/></g>`;
    }
    svg+='<rect x="700" y="1090" width="680" height="260" rx="55" fill="#896440" stroke="#1a1510" stroke-width="18"/><rect x="740" y="1125" width="600" height="190" rx="25" fill="#287b65"/><circle cx="1040" cy="1210" r="13" fill="#f2ead5"/>';
    for(let x of [2160,2640])for(let y of [230,500])svg+=`<rect x="${x}" y="${y}" width="260" height="150" rx="15" fill="#417e77" stroke="#e5d8ae" stroke-width="5"/><path d="M${x+130} ${y}v150" stroke="#f1e5b7" stroke-width="4"/>`;
    svg+='<rect x="2110" y="900" width="850" height="110" rx="12" fill="#9a7549"/><rect x="2780" y="920" width="120" height="65" fill="#183a3b"/>';
    for(let x of [2200,2720]){svg+=`<circle cx="${x}" cy="1280" r="95" fill="#ad8854"/>`;for(let dx of [-150,150])svg+=`<rect x="${x+dx-30}" y="1240" width="60" height="80" rx="10" fill="#805e4e"/>`;}
    svg+='<rect x="160" y="2080" width="650" height="110" fill="#96794e"/><rect x="280" y="2090" width="150" height="70" fill="#374d50"/><path d="M500 2095l80 60m-80 0l80-60" stroke="#b9beb2" stroke-width="10"/><rect x="1050" y="1920" width="260" height="180" rx="20" fill="#99784b"/><rect x="1580" y="2050" width="330" height="130" fill="#a28256"/><rect x="1770" y="2065" width="90" height="75" fill="#263c40"/><ellipse cx="2360" cy="2080" rx="50" ry="85" fill="#d9ded7"/><rect x="2070" y="2070" width="120" height="85" rx="20" fill="#d9ded7"/><circle cx="2250" cy="1920" r="100" fill="none" stroke="#91aaa0" stroke-dasharray="10 10" stroke-width="5"/>';
    for(let x of [2600,2820])for(let y of [1930,2120])svg+=`<rect x="${x}" y="${y}" width="150" height="120" fill="#927345" stroke="#c2a16a" stroke-width="8"/><path d="M${x} ${y}l150 120m-150 0l150-120" stroke="#c2a16a" stroke-width="6"/>`;
  }
  svg += '<rect width="100%" height="100%" fill="url(#grid)"/>';
  for (let w of walls)
    svg += `<path d="M${w.c[0]} ${w.c[1]}L${w.c[2]} ${w.c[3]}" stroke="${w.door ? "#51d9bd" : "#d3cbb1"}" stroke-width="${w.door ? 8 : 14}"/>`;
  svg += `<circle cx="${m.spawn[0] + 50}" cy="${m.spawn[1] + 50}" r="40" fill="#57bfa9"/><text x="${m.spawn[0] + 50}" y="${m.spawn[1] + 60}" text-anchor="middle" font-size="24">IN</text></svg>`;
  fs.writeFileSync(`assets/${m.id}.svg`, svg);
  const data = {
    name: m.name,
    width: m.width,
    height: m.height,
    padding: 0.05,
    grid: { type: 1, size: 100, distance: 5, units: "ft" },
    background: { src: `modules/${NS}/assets/${m.id}.svg` },
    tokenVision: false,
    globalLight: true,
    environment: { globalLight: { enabled: true } },
    navigation: true,
    walls,
    lights:
      m.id === "insert-inn"
        ? [
            {
              x: 900,
              y: 750,
              config: { dim: 18, bright: 8, color: "#55cfc0", alpha: 0.15 },
            },
          ]
        : [],
    notes: [],
    flags: {
      [NS]: {
        mapId: m.id,
        mapVersion: 1,
        anchor: m.anchor,
        entry: { x: m.spawn[0], y: m.spawn[1] },
        mapRules:
          "Physical scenery and activity props. Sporting outcomes use the labelled Character Play preset.",
      },
    },
  };
  fs.writeFileSync(
    `data/maps/${m.id}.json`,
    JSON.stringify(data, null, 2) + "\n",
  );
}
console.log("Generated five original maps with Foundry Scene data.");
