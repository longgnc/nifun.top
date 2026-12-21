import { passStops } from "./pass.js";
// Name, X, Z, camera yaw and pitch, optional sword-flight elevation in metres.
export const stops = [
  ["飞瀑潭", -50, -134, 0.195, 0.038],
  ["云上观澜", -3, -94, 0.541, -0.124, 52],
  ["山海全景", -115, 23, -0.49, -0.49, 91],
  ["灯市", -119, -134, Math.PI / 2, -0.084],
  ["栖云寺", 176, -214, 0, 0.08],
  ["青瓷巷", 65, -134, -Math.PI / 2, -0.09],
  ["归帆浦", 12, 258, 0, -0.08],
  ["花见坂", 194, 185, 0, -0.08],
  ["望海阁", -236, 45, 0, 0.06],
  ["枫桥街", -116, 148, Math.PI / 2, -0.09],
  ...passStops,
];
