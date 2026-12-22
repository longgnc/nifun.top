import * as T from "three";
let samples, pending;
function path() {
  if (!pending)
    pending = fetch("/assets/festival/Hoops.ball")
      .then((r) => {
        if (!r.ok) throw Error("ball");
        return r.arrayBuffer();
      })
      .then((data) => (samples = new Int16Array(data)))
      .catch(() => {
        pending = null;
      });
}
export function basketball(root, body) {
  let ball, shadow;
  return (song, time) => {
    if (song?.id !== "Hoops" || time > 10.42) {
      if (ball) ball.visible = shadow.visible = false;
      return;
    }
    if (!samples) {
      path();
      return;
    }
    if (!ball) {
      const map = new T.TextureLoader().load("/assets/festival/basketball.jpg");
      map.colorSpace = T.SRGBColorSpace;
      ball = new T.Mesh(
        new T.SphereGeometry(0.124, 32, 20),
        new T.MeshStandardMaterial({ map, roughness: 0.79 }),
      );
      shadow = new T.Mesh(
        new T.CircleGeometry(0.12, 20),
        new T.MeshBasicMaterial({ transparent: true, depthWrite: false, color: 0x332016 }),
      );
      shadow.rotation.x = -Math.PI / 2;
      root.add(ball, shadow);
    }
    const frame = time * 30,
      i = Math.floor(frame) * 3;
    ball.visible = shadow.visible = i >= 0 && i + 5 < samples.length;
    if (!ball.visible) return;
    const value = (j) => T.MathUtils.lerp(samples[i + j], samples[i + j + 3], frame % 1) / 4096;
    ball.position.set(value(0) + body.position.x, value(1), value(2) + body.position.z);
    ball.rotation.set(time * 6, time * 1.8, -time * 3.2);
    shadow.position.set(ball.position.x, 0.019, ball.position.z);
    shadow.material.opacity = 0.27 / (1 + ball.position.y * 2);
  };
}
