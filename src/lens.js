// Real refraction for the sliding glass lens: an SVG displacement map, sized to
// the element, bends whatever lies behind it along the edges.

const NS = "http://www.w3.org/2000/svg";
const EDGE = 13;
const STRENGTH = 26;

function displacementMap(width, height, radius) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  const image = context.createImageData(width, height);
  const halfW = width / 2;
  const halfH = height / 2;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const px = x + 0.5 - halfW;
      const py = y + 0.5 - halfH;
      // Distance to the rounded edge, and the direction pointing out of it.
      const qx = Math.abs(px) - (halfW - radius);
      const qy = Math.abs(py) - (halfH - radius);
      const ox = Math.max(qx, 0);
      const oy = Math.max(qy, 0);
      const length = Math.hypot(ox, oy);
      const depth = radius - length - Math.min(Math.max(qx, qy), 0);
      const bend = Math.max(0, 1 - depth / EDGE) ** 2;
      const nx = length ? ox / length : qx > qy ? 1 : 0;
      const ny = length ? oy / length : qx > qy ? 0 : 1;
      const i = (y * width + x) * 4;
      image.data[i] = 128 - Math.sign(px) * nx * bend * 127;
      image.data[i + 1] = 128 - Math.sign(py) * ny * bend * 127;
      image.data[i + 2] = 128;
      image.data[i + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

function element(name, attributes) {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attributes)) {
    node.setAttribute(key, value);
  }
  return node;
}

const svg = element("svg", { width: 0, height: 0, "aria-hidden": "true" });
svg.style.position = "absolute";
document.body.append(svg);

export function applyLens(target) {
  const width = Math.round(target.offsetWidth);
  const height = Math.round(target.offsetHeight);
  const id = `lens-${width}x${height}`;
  if (!document.getElementById(id)) {
    const radius = Math.min(height / 2, parseFloat(getComputedStyle(target).borderRadius));
    const filter = element("filter", {
      id, x: 0, y: 0, width, height,
      filterUnits: "userSpaceOnUse",
      "color-interpolation-filters": "sRGB",
    });
    filter.append(
      element("feImage", { href: displacementMap(width, height, radius), x: 0, y: 0, width, height, result: "map" }),
      element("feDisplacementMap", {
        in: "SourceGraphic", in2: "map", scale: STRENGTH, xChannelSelector: "R", yChannelSelector: "G",
      }),
    );
    svg.append(filter);
  }
  target.style.backdropFilter = `url(#${id}) saturate(1.5) brightness(1.04)`;
}
