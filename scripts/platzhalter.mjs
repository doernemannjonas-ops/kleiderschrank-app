// Zeichnet die Platzhalter: eine neutrale Figur und fünf
// Kleidungsstücke, jeweils als transparentes Bild in Leinwandgröße (1200 x 1800).
// Dazu ein Produktbild (4:5) pro Teil und die Ankerpunkte in anker.json.
// Aufruf: npm run platzhalter
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

// Nur die Figur gehört zur App, die Kleidung brauchen allein die Tests
const APP = new URL('../src/assets/platzhalter/', import.meta.url).pathname
const TESTS = new URL('../tests/platzhalter/', import.meta.url).pathname
const W = 1200
const H = 1800
const CX = W / 2

// --- Geometrie: Punkte [Abstand zur Mitte, y, 'c' = Ecke] --------------------

const right = (pts) => pts.map(([dx, y, c]) => [CX + dx, y, c])
const left = (pts) => pts.map(([dx, y, c]) => [CX - dx, y, c]).reverse()
// Punkte auf der Mittelachse nur einmal, sonst knickt die Kurve
const both = (pts) => [...right(pts), ...left(pts.filter(([dx]) => dx !== 0))]

function curve(pts, closed) {
  const n = pts.length
  const at = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))])
  const f = (v) => v.toFixed(1)
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    const c1 = p1[2]
      ? [p1[0] + (p2[0] - p1[0]) / 3, p1[1] + (p2[1] - p1[1]) / 3]
      : [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = p2[2]
      ? [p2[0] - (p2[0] - p1[0]) / 3, p2[1] - (p2[1] - p1[1]) / 3]
      : [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`
  }
  return closed ? d + 'Z' : d
}
const shape = (pts) => curve(pts, true)
const line = (pts) => curve(pts, false)

// --- Stoff: Grundfarbe, weiche Falten, feine Nähte, Körnung ------------------

const soft = (d, width, color, opacity) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-opacity="${opacity}" stroke-linecap="round"/>`
const seam = (d, color, width = 2.5, dash = '') =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" ${dash && `stroke-dasharray="${dash}"`}/>`
// Dieselbe Zeichnung auf beiden Körperseiten
const twice = (draw) => draw((dx, y) => [CX + dx, y]) + draw((dx, y) => [CX - dx, y])

function cloth({ paths, color, shade, light, folds = '', details = '', grain = 0.1 }) {
  const all = paths.join(' ')
  return `
  <defs>
    <clipPath id="clip"><path d="${all}"/></clipPath>
    <filter id="blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter>
    <filter id="edge" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="16"/></filter>
    <filter id="grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.55 0.75" numOctaves="2" seed="4"/>
      <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.05"/>
    </filter>
  </defs>
  <g clip-path="url(#clip)">
    <path d="${all}" fill="${color}"/>
    <g filter="url(#edge)"><path d="${all}" fill="none" stroke="${shade}" stroke-width="42" stroke-opacity=".55"/></g>
    <g filter="url(#blur)">${folds}</g>
    <rect width="${W}" height="${H}" filter="url(#grain)" opacity="${grain}"/>
    ${details}
    <path d="${all}" fill="none" stroke="${shade}" stroke-width="3" stroke-opacity=".6"/>
  </g>`
}

// --- Figur -------------------------------------------------------------------

const bodyHalf = [
  [42, 290], [44, 342], [78, 376], [146, 396], [192, 420], [196, 480], [172, 545], [160, 640],
  [142, 730], [150, 810], [170, 900], [170, 1000], [156, 1120], [137, 1240], [141, 1330],
  [126, 1460], [103, 1580], [108, 1640], [128, 1694], [116, 1722], [82, 1728], [64, 1712],
  [60, 1645], [64, 1580], [58, 1450], [50, 1330], [46, 1240], [32, 1120], [15, 995], [0, 938, 'c'],
]
const armHalf = [
  [140, 398], [192, 408], [228, 445], [243, 520], [252, 620], [267, 700], [290, 800], [312, 900],
  [321, 950], [338, 1000], [343, 1050], [330, 1096], [311, 1094], [298, 1050], [291, 1000],
  [285, 950], [262, 860], [233, 762], [213, 690], [196, 610], [180, 540], [140, 480],
]
const headHalf = [[0, 92], [44, 104], [70, 150], [72, 206], [56, 262], [26, 300], [0, 308]]

const figure = cloth({
  paths: [shape(both(bodyHalf)), shape(right(armHalf)), shape(left(armHalf)), shape(both(headHalf))],
  color: '#d6d2cc',
  shade: '#b5afa7',
  grain: 0.03,
  folds:
    soft(line([[CX - 40, 316], [CX, 328], [CX + 40, 316]]), 16, '#a8a29a', 0.4) +
    twice((p) =>
      soft(line([p(178, 500), p(177, 565), p(166, 650)]), 12, '#a39d95', 0.5) +
      soft(line([p(96, 960), p(92, 1100), p(88, 1220)]), 44, '#ebe8e4', 0.7) +
      soft(line([p(96, 1300), p(94, 1420), p(86, 1540)]), 32, '#ebe8e4', 0.6) +
      soft(line([p(62, 1236), p(92, 1262), p(124, 1236)]), 10, '#9a948c', 0.45) +
      soft(line([p(222, 520), p(240, 660), p(286, 860)]), 18, '#ebe8e4', 0.6)) +
    soft(line([[CX, 470], [CX, 700], [CX, 860]]), 12, '#a8a29a', 0.4),
})

// --- Hosen -------------------------------------------------------------------

const jeans = cloth({
  paths: [shape(both([
    [141, 742, 'c'], [160, 815], [184, 905], [185, 1000], [174, 1120], [160, 1240], [158, 1400],
    [153, 1560], [151, 1652, 'c'], [42, 1658, 'c'], [37, 1400], [28, 1240], [17, 1100], [5, 1000], [0, 966, 'c'],
  ]))],
  color: '#3a4861',
  shade: '#1d2536',
  folds: twice((p) =>
    soft(line([p(98, 900), p(102, 1080), p(96, 1250)]), 60, '#6f7f9c', 0.5) +
    soft(line([p(98, 1330), p(97, 1500), p(97, 1620)]), 36, '#66758f', 0.35) +
    soft(line([p(8, 965), p(70, 935), p(140, 925)]), 12, '#1d2536', 0.55) +
    soft(line([p(14, 1010), p(70, 985), p(120, 990)]), 10, '#1d2536', 0.4) +
    soft(line([p(44, 1235), p(90, 1262), p(150, 1240)]), 12, '#1d2536', 0.45) +
    soft(line([p(50, 1285), p(92, 1300), p(140, 1288)]), 9, '#1d2536', 0.35) +
    soft(line([p(48, 1590), p(96, 1606), p(146, 1584)]), 10, '#1d2536', 0.5)),
  details:
    seam(line([[CX - 148, 782], [CX, 792], [CX + 148, 782]]), '#1f283a', 3) +
    seam(line([[CX, 792], [CX, 966]]), '#1f283a', 3) +
    seam(line([[CX + 24, 794], [CX + 24, 890], [CX + 2, 930]]), '#8a97b0', 2, '7 5') +
    `<circle cx="${CX}" cy="766" r="7" fill="#9aa3b3"/>` +
    twice((p) =>
      seam(line([p(66, 790), p(84, 838), p(160, 852)]), '#1f283a', 3) +
      seam(line([p(60, 792), p(80, 846), p(158, 861)]), '#8a97b0', 2, '7 5') +
      seam(line([p(96, 746), p(97, 790)]), '#222c40', 11) +
      seam(line([p(44, 1632), p(150, 1626)]), '#8a97b0', 2, '7 5')),
})

const wide = cloth({
  paths: [shape(both([
    [141, 738, 'c'], [166, 810], [195, 900], [204, 1000], [208, 1200], [212, 1400], [216, 1668, 'c'],
    [22, 1674, 'c'], [20, 1400], [15, 1200], [6, 1060], [0, 984, 'c'],
  ]))],
  color: '#bdb19c',
  shade: '#857964',
  folds: twice((p) =>
    soft(line([p(70, 800), p(96, 1100), p(112, 1660)]), 12, '#857964', 0.5) +
    soft(line([p(86, 800), p(116, 1100), p(134, 1660)]), 20, '#dcd3c3', 0.75) +
    soft(line([p(112, 800), p(150, 1050), p(168, 1660)]), 12, '#857964', 0.32) +
    soft(line([p(34, 1100), p(46, 1400), p(50, 1660)]), 22, '#dcd3c3', 0.5) +
    soft(line([p(8, 990), p(60, 960), p(130, 962)]), 11, '#857964', 0.45) +
    soft(line([p(186, 1000), p(190, 1300), p(194, 1660)]), 14, '#857964', 0.4)),
  details:
    seam(line([[CX - 147, 782], [CX, 790], [CX + 147, 782]]), '#8f836d', 3) +
    seam(line([[CX, 790], [CX, 984]]), '#8f836d', 3) +
    twice((p) =>
      seam(line([p(66, 790), p(76, 880)]), '#8f836d', 3) +
      seam(line([p(94, 788), p(102, 860)]), '#8f836d', 3) +
      seam(line([p(134, 794), p(168, 900)]), '#8f836d', 3)),
})

// --- Oberteile ---------------------------------------------------------------

const teeSide = {
  over: [[178, 575, 'c'], [180, 680], [183, 780], [192, 870], [200, 940, 'c'], [0, 954]],
  tucked: [[178, 575, 'c'], [174, 660], [159, 718], [143, 748], [138, 800, 'c'], [0, 806]],
}
const tee = (fit) => cloth({
  paths: [shape(both([
    [0, 412], [38, 398], [64, 360, 'c'], [122, 378], [196, 402], [248, 446], [274, 540], [292, 646, 'c'],
    [194, 668, 'c'], ...teeSide[fit],
  ]))],
  color: '#fbfaf8',
  shade: '#bdb9b2',
  grain: 0.035,
  folds:
    twice((p) =>
      soft(line([p(180, 575), p(160, 535), p(148, 490)]), 11, '#c4c0b9', 0.6) +
      soft(line([p(178, 600), p(162, 640), p(156, 700)]), 10, '#c9c5be', 0.5) +
      soft(line([p(196, 440), p(208, 540), p(206, 640)]), 14, '#c4c0b9', 0.6) +
      (fit === 'over'
        ? soft(line([p(176, 780), p(136, 830), p(118, 900)]), 11, '#c9c5be', 0.5)
        : soft(line([p(138, 690), p(120, 726), p(112, 760)]), 11, '#bdb9b2', 0.7) +
          soft(line([p(70, 690), p(64, 724), p(60, 760)]), 11, '#bdb9b2', 0.6))) +
    soft(line([[CX + 40, 640], [CX + 34, 720], [CX + 42, 800]]), 10, '#d2cec8', 0.45),
  details:
    seam(line([[CX - 76, 372], [CX - 46, 414], [CX, 432], [CX + 46, 414], [CX + 76, 372]]), '#cbc7c0', 3) +
    twice((p) =>
      seam(line([p(186, 402), p(196, 480), p(180, 570)]), '#cbc7c0', 2.5) +
      seam(line([p(287, 628), p(195, 649)]), '#cbc7c0', 2)) +
    (fit === 'over' ? seam(line([[CX - 199, 922], [CX, 936], [CX + 199, 922]]), '#cbc7c0', 2) : ''),
})

const ribs = (from, to, y1, y2, step, color) => {
  let d = ''
  for (let x = from; x <= to; x += step) d += `M${x} ${y1}L${x} ${y2}`
  return seam(d, color, 2.5)
}
const knitSide = {
  over: [[190, 605, 'c'], [194, 700], [202, 800], [212, 890], [202, 968, 'c'], [0, 978]],
  tucked: [[190, 605, 'c'], [189, 675], [168, 726], [144, 750], [139, 800, 'c'], [0, 806]],
}
const knit = (fit) => cloth({
  paths: [shape(both([
    [0, 392], [36, 380], [58, 346, 'c'], [120, 370], [208, 398], [264, 450], [284, 540], [296, 640],
    [312, 740], [333, 850], [346, 948, 'c'], [268, 966, 'c'], [250, 872], [222, 780], [204, 696], ...knitSide[fit],
  ]))],
  color: '#4b5b50',
  shade: '#25302a',
  grain: 0.22,
  folds:
    twice((p) =>
      soft(line([p(192, 606), p(168, 556), p(156, 500)]), 14, '#25302a', 0.5) +
      soft(line([p(190, 636), p(172, 690), p(166, 760)]), 13, '#25302a', 0.4) +
      soft(line([p(212, 440), p(226, 560), p(222, 680)]), 16, '#25302a', 0.55) +
      soft(line([p(262, 520), p(274, 640), p(300, 800)]), 26, '#768779', 0.5) +
      soft(line([p(234, 760), p(270, 744), p(306, 756)]), 12, '#25302a', 0.55) +
      soft(line([p(246, 830), p(284, 812), p(320, 826)]), 10, '#25302a', 0.4) +
      soft(line([p(90, 440), p(110, 560), p(100, 640)]), 46, '#6d7e71', 0.4) +
      (fit === 'over'
        ? soft(line([p(196, 830), p(150, 872), p(132, 912)]), 13, '#25302a', 0.4)
        : soft(line([p(150, 690), p(126, 728), p(118, 764)]), 14, '#25302a', 0.65) +
          soft(line([p(76, 692), p(68, 726), p(64, 764)]), 14, '#25302a', 0.5))),
  details:
    seam(line([[CX - 72, 358], [CX - 46, 398], [CX, 418], [CX + 46, 398], [CX + 72, 358]]), '#2f3b34', 3) +
    twice((p) =>
      seam(line([p(196, 398), p(208, 500), p(192, 600)]), '#313d36', 3) +
      seam(line([p(338, 900), p(256, 918)]), '#2f3b34', 3)) +
    (fit === 'over'
      ? seam(line([[CX - 211, 914], [CX, 924], [CX + 211, 914]]), '#2f3b34', 3) + ribs(CX - 204, CX + 204, 924, 976, 12, '#3a483f')
      : ''),
})

// --- Jacke -------------------------------------------------------------------

const sleeveAndSide = [
  [226, 394], [282, 448], [303, 540], [314, 640], [330, 740], [351, 850], [366, 958, 'c'], [262, 982, 'c'],
  [243, 884], [216, 790], [204, 710], [198, 640, 'c'], [206, 740], [212, 850], [220, 960], [219, 1034, 'c'],
]
const jacketFolds = (p) =>
  soft(line([p(198, 642), p(174, 590), p(164, 530)]), 14, '#101113', 0.6) +
  soft(line([p(216, 440), p(232, 560), p(224, 690)]), 16, '#101113', 0.7) +
  soft(line([p(272, 520), p(286, 640), p(318, 820)]), 26, '#5b5d62', 0.6) +
  soft(line([p(236, 770), p(276, 752), p(318, 764)]), 12, '#101113', 0.6) +
  soft(line([p(250, 850), p(292, 832), p(336, 846)]), 10, '#101113', 0.5) +
  soft(line([p(150, 470), p(158, 640), p(160, 780)]), 34, '#54565b', 0.45)
const jacketSeams = (p) =>
  seam(line([p(212, 396), p(222, 520), p(200, 636)]), '#1a1b1d', 3) +
  seam(line([p(362, 926), p(258, 950)]), '#1a1b1d', 3)
const pocket = (p, x1, x2, y1, y2) =>
  seam(line([[...p(x1, y1), 'c'], [...p(x1 + 2, y2), 'c'], [...p(x2 + 3, y2 + 2), 'c'], [...p(x2, y1 - 2), 'c']]) + 'Z', '#17181a', 3)
const collar = (p, tip) =>
  `<path d="${shape([[...p(56, 336), 'c'], [...p(84, 356), 'c'], [...p(tip + 58, 434), 'c'], [...p(tip, 462), 'c'], [...p(22, 398), 'c']])}" fill="#3b3d41" stroke="#17181a" stroke-width="3"/>`

const jacketClosed = cloth({
  paths: [shape(both([[0, 396], [22, 384], [56, 336, 'c'], [130, 364], ...sleeveAndSide, [0, 1044]]))],
  color: '#36383c',
  shade: '#141517',
  grain: 0.24,
  folds: twice(jacketFolds) + soft(line([[CX + 30, 480], [CX + 30, 1030]]), 12, '#101113', 0.5),
  details:
    twice(jacketSeams) +
    twice((p) => pocket(p, 60, 158, 800, 930)) +
    pocket((dx, y) => [CX + dx, y], 62, 146, 545, 650) +
    seam(line([[CX + 22, 400], [CX + 22, 1044]]), '#17181a', 3) +
    twice((p) => collar(p, 30)) +
    [500, 610, 720, 830, 940].map((y) => `<circle cx="${CX}" cy="${y}" r="8" fill="#17181a" stroke="#6a6d73" stroke-width="2"/>`).join(''),
})

const openHalf = [[24, 372], [56, 334, 'c'], [130, 364], ...sleeveAndSide, [124, 1046, 'c'], [116, 860], [102, 680], [74, 500]]
const jacketOpen = cloth({
  paths: [shape(right(openHalf)), shape(left(openHalf))],
  color: '#36383c',
  shade: '#141517',
  grain: 0.24,
  folds: twice(jacketFolds),
  details:
    twice(jacketSeams) +
    twice((p) =>
      pocket(p, 132, 200, 800, 930) +
      seam(line([p(92, 500), p(120, 680), p(134, 860), p(142, 1044)]), '#17181a', 2.5) +
      collar(p, 66)),
})

// --- Ausgabe -----------------------------------------------------------------

const layers = {
  figur: figure,
  jeans,
  'weite-hose': wide,
  'tshirt-darueber': tee('over'),
  'tshirt-hose': tee('tucked'),
  'pullover-darueber': knit('over'),
  'pullover-hose': knit('tucked'),
  'jacke-offen': jacketOpen,
  'jacke-zu': jacketClosed,
}
const products = {
  jeans: 'jeans',
  'weite-hose': 'weite-hose',
  tshirt: 'tshirt-darueber',
  pullover: 'pullover-darueber',
  jacke: 'jacke-zu',
}

await mkdir(APP, { recursive: true })
await mkdir(TESTS, { recursive: true })
const browser = await chromium.launch()
const page = await browser.newPage()

// Rendert ein SVG als WebP und misst den sichtbaren Bereich.
const render = (svg, crop) =>
  page.evaluate(async ({ svg, W, H, crop }) => {
    const img = new Image()
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
    await img.decode()
    const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H })
    const ctx = canvas.getContext('2d')
    ctx.drawImage(img, 0, 0)
    const { data } = ctx.getImageData(0, 0, W, H)
    let [x0, y0, x1, y1] = [W, H, 0, 0]
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        if (data[(y * W + x) * 4 + 3] > 8) {
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
        }
    const box = { x0, y0, x1, y1 }
    let out = canvas
    if (crop) {
      const height = Math.max(y1 - y0, (x1 - x0) / 0.8) * 1.2
      const width = height * 0.8
      out = Object.assign(document.createElement('canvas'), { width: 640, height: 800 })
      out.getContext('2d').drawImage(canvas, (x0 + x1 - width) / 2, (y0 + y1 - height) / 2, width, height, 0, 0, 640, 800)
    }
    return { box, url: out.toDataURL('image/webp', 0.9) }
  }, { svg, W, H, crop })

const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body}</svg>`
const save = (name, url) => writeFile(`${name === 'figur' ? APP : TESTS}${name}.webp`, Buffer.from(url.split(',')[1], 'base64'))

const anchors = {}
for (const [name, body] of Object.entries(layers)) {
  const { box, url } = await render(svg(body), false)
  await save(name, url)
  anchors[name] = {
    x: +((box.x0 + box.x1) / 2 / W).toFixed(4),
    y: +((box.y0 + box.y1) / 2 / H).toFixed(4),
  }
}
for (const [name, source] of Object.entries(products)) {
  const { url } = await render(svg(layers[source]), true)
  await save(`produkt-${name}`, url)
}
await writeFile(`${TESTS}anker.json`, JSON.stringify(anchors, null, 2) + '\n')
await browser.close()
console.log(`${Object.keys(layers).length} Ebenen und ${Object.keys(products).length} Produktbilder gezeichnet.`)
