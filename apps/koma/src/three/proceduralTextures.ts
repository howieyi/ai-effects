import * as THREE from "three";
import { DISC_R, RING_R } from "./constants.js";

/** 转盘顶面贴图：径向渐变 + 同心环 + 模特站位虚线圈 + 外圈刻度 + 六段刻度文字。 */
export function createDiscTexture(): THREE.CanvasTexture {
  const S = 2048;
  const canvas = document.createElement("canvas");
  canvas.width = S;
  canvas.height = S;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("2D context unavailable");
  const cx = S / 2;
  const R = S / 2;

  const grad = g.createRadialGradient(cx, cx, 0, cx, cx, R);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(0.7, "#fbfaf7");
  grad.addColorStop(1, "#efede8");
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);

  g.strokeStyle = "rgba(30,26,20,0.14)";
  g.lineWidth = 2;
  for (const r of [0.22, 0.45, 0.93]) {
    g.beginPath();
    g.arc(cx, cx, R * r, 0, Math.PI * 2);
    g.stroke();
  }
  // 模特站位圈（虚线）
  g.setLineDash([12, 16]);
  g.beginPath();
  g.arc(cx, cx, R * (RING_R / DISC_R), 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);

  // 外圈刻度
  for (let d = 0; d < 360; d += 2) {
    const long = d % 30 === 0;
    const mid = d % 10 === 0;
    const a = (d * Math.PI) / 180;
    const r0 = R * (long ? 0.862 : mid ? 0.893 : 0.908);
    const r1 = R * 0.93;
    g.strokeStyle = `rgba(30,26,20,${long ? 0.5 : mid ? 0.32 : 0.18})`;
    g.lineWidth = long ? 3 : 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r0, cx + Math.sin(a) * r0);
    g.lineTo(cx + Math.cos(a) * r1, cx + Math.sin(a) * r1);
    g.stroke();
  }

  // 刻度文字
  const labels = ["KOMA", "S01", "CHARACTER COUTURE", "THE CAST", "06 LOOKS", "KOMA"];
  g.font = '700 24px "Space Mono", monospace';
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "rgba(30,26,20,0.45)";
  labels.forEach((label, i) => {
    g.save();
    g.translate(cx, cx);
    g.rotate((i * Math.PI) / 3 + Math.PI / 6);
    g.fillText(label, 0, -R * 0.825);
    g.restore();
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
