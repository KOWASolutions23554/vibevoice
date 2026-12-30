// Real refraction for the sliding glass lens: an SVG displacement map, sized to
// the element, bends whatever lies behind it along the edges.

const NS = "http://www.w3.org/2000/svg";
const EDGE = 13;
const STRENGTH = 26;

function displacementMap(width, height) {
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
      // Distance to the capsule's edge, and the direction pointing out of it.
      const ox = Math.max(Math.abs(px) - (halfW - halfH), 0);
      const oy = Math.abs(py);
      const length = Math.hypot(ox, oy);
      const depth = halfH - length;
      const bend = Math.max(0, 1 - depth / EDGE) ** 2;
      const i = (y * width + x) * 4;
      image.data[i] = 128 - Math.sign(px) * (ox / length) * bend * 127;
      image.data[i + 1] = 128 - Math.sign(py) * (oy / length) * bend * 127;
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
  const width = target.offsetWidth;
  const height = target.offsetHeight;
  const id = `lens-${width}x${height}`;
  if (!document.getElementById(id)) {
    const filter = element("filter", {
      id, x: 0, y: 0, width, height,
      filterUnits: "userSpaceOnUse",
      "color-interpolation-filters": "sRGB",
    });
    filter.append(
      element("feImage", { href: displacementMap(width, height), x: 0, y: 0, width, height, result: "map" }),
      element("feDisplacementMap", {
        in: "SourceGraphic", in2: "map", scale: STRENGTH, xChannelSelector: "R", yChannelSelector: "G",
      }),
    );
    svg.append(filter);
  }
  target.style.backdropFilter = `url(#${id}) saturate(1.5) brightness(1.04)`;
}
