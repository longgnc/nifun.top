import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { burnish } from "./goldsmith.js";
const { sin, cos, PI } = Math;
// Origin at the centre of the seat. The hand rest and irons share this frame with the IK solver.
export function saddle(white) {
  const seat = new T.Group();
  seat.name = white ? "Cloud saddle" : "Mystic saddle";
  const batches = [[], [], [], []];
  function pad(m, x, y, z, w, h, d, tilt = 0) {
    const geo = new T.SphereGeometry(1, 28, 14);
    geo.scale(w, h, d).rotateX(tilt).translate(x, y, z);
    batches[m].push(geo);
  }
  function line(m, r, ...path) {
    const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)));
    batches[m].push(new T.TubeGeometry(curve, Math.max(12, 4 * path.length), r, 8, false));
  }
  const width = white ? 0.256 : 0.304;
  pad(0, 0, -0.194, 0, width, 0.213, 0.409);
  if (!white) {
    // The wing roots flank a recessed spine. Fill the hollow with a
    // contoured tree and girth, extending down between the shoulder blades.
    pad(0, 0, -0.345, -0.12, 0.244, 0.222, 0.34, -0.19);
    pad(1, 0, -0.307, -0.205, 0.262, 0.167, 0.267, -0.33);
    for (const side of [-1, 1]) {
      line(
        0,
        0.043,
        [side * 0.152, -0.118, -0.23],
        [side * 0.236, -0.328, -0.247],
        [side * 0.22, -0.56, -0.17],
        [side * 0.149, -0.72, -0.085],
      );
      line(
        2,
        0.009,
        [side * 0.19, -0.262, -0.369],
        [side * 0.229, -0.366, -0.28],
        [side * 0.202, -0.512, -0.201],
      );
    }
  }
  pad(1, 0, -0.107, 0, 0.233, 0.111, 0.338);
  pad(0, 0, 0.017, -0.269, 0.224, 0.085, 0.106, 0.33);
  pad(1, 0, 0.058, -0.266, 0.205, 0.07, 0.081, 0.33);
  pad(0, 0, 0.014, 0.326, 0.224, 0.109, 0.17, -0.6);
  pad(1, 0, 0.116, 0.43, 0.205, 0.06, 0.131, -0.18);
  line(2, 0.024, [-0.22, 0.142, 0.46], [0, 0.151, 0.46], [0.22, 0.142, 0.46]);
  // The cantle is the most visible part in third person.
  for (const side of [-1, 1]) {
    line(
      2,
      0.008,
      [0, 0.072, -0.345],
      [side * 0.092, 0.055, -0.332],
      [side * 0.153, 0.018, -0.305],
      [side * 0.14, -0.054, -0.349],
      [0, -0.126, -0.402],
    );
    line(
      2,
      0.006,
      [0, -0.055, -0.399],
      [side * 0.085, -0.096, -0.382],
      [side * 0.117, -0.155, -0.365],
      [side * 0.08, -0.195, -0.391],
      [side * 0.049, -0.161, -0.395],
    );
  }
  pad(2, 0, -0.056, -0.391, 0.052, 0.075, 0.019);
  pad(3, 0, -0.056, -0.406, 0.034, 0.053, 0.012);
  for (const side of [-1, 1]) {
    const x = (a) => side * a;
    line(2, 0.01, [x(0.2), 0.035, -0.27], [x(0.15), 0.112, -0.29], [0, 0.131, -0.287]);
    line(0, 0.041, [x(0.174), -0.126, 0.11], [x(0.195), 0.006, 0.308], [x(0.165), 0.127, 0.46]);
    line(2, 0.008, [x(0.19), -0.123, 0.075], [x(0.226), 0.016, 0.31], [x(0.19), 0.14, 0.466]);
    pad(2, x(0.222), 0.142, 0.46, 0.036, 0.04, 0.041);
    pad(3, x(0.246), 0.142, 0.46, 0.022, 0.028, 0.029);
    // Quilted side skirts, gilt scrolls and a pair of hanging stirrups.
    pad(1, x(width - 0.067), -0.204, -0.044, 0.063, 0.216, 0.273, 0.25);
    const edge = width - 0.006;
    line(
      2,
      0.009,
      [x(edge - 0.038), -0.12, -0.31],
      [x(edge), -0.275, -0.21],
      [x(edge - 0.016), -0.391, -0.085],
      [x(edge), -0.26, 0.101],
      [x(edge - 0.036), -0.12, 0.206],
    );
    pad(2, x(edge), -0.211, -0.12, 0.025, 0.08, 0.073);
    pad(0, x(edge + 0.012), -0.211, -0.12, 0.021, 0.065, 0.057);
    pad(3, x(edge + 0.024), -0.211, -0.12, 0.022, 0.048, 0.039);
    for (let j = 0; j < 6; j++) {
      const a = (j * PI) / 3;
      pad(2, x(edge + 0.022), -0.211 + 0.057 * sin(a), -0.12 + 0.057 * cos(a), 0.011, 0.011, 0.011);
    }
    line(0, 0.017, [x(0.184), -0.066, -0.04], [x(0.277), -0.19, 0.06], [x(0.325), -0.366, 0.156]);
    line(
      2,
      0.012,
      [x(0.325), -0.36, 0.156],
      [x(0.251), -0.447, 0.169],
      [x(0.259), -0.517, 0.19],
      [x(0.39), -0.517, 0.19],
      [x(0.399), -0.447, 0.169],
      [x(0.325), -0.36, 0.156],
    );
    pad(0, x(0.325), -0.518, 0.193, 0.092, 0.019, 0.061);
    for (let j = 0; j < 3; j++)
      line(
        1,
        0.007,
        [x(0.16), 0.03, -0.269],
        [x(0.24 + j * 0.015), -0.168, -0.32],
        [x(0.203 + j * 0.013), -0.345, -0.387],
      );
  }
  const colors = white
    ? [0x452a21, 0x9c3129, 0xedbc66, 0x57dcc0]
    : [0x301627, 0x742138, 0xeda746, 0x2fcad8];
  batches.forEach((pieces, i) => {
    const material = new T.MeshStandardMaterial({
      color: colors[i],
      metalness: i === 2 ? 0.51 : 0.09,
      roughness: [0.6, 0.82, 0.26, 0.15][i],
    });
    if (i === 2) burnish(material, 0.45);
    if (i === 3) {
      material.emissive.setHex(colors[i]);
      material.emissiveIntensity = 0.32;
    }
    const mesh = new T.Mesh(mergeGeometries(pieces), material);
    mesh.name = ["Leather", "Brocade", "Gilt", "Jade"][i];
    mesh.receiveShadow = true;
    seat.add(mesh);
  });
  return seat;
}
