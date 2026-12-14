import * as THREE from "three";

/** 背景大字：先画字，再用半调网点填充（source-in） */
export function createHalftoneTextTexture(
  text: string,
  { color = "#e6e3dd", dots = true }: { color?: string; dots?: boolean } = {}
): THREE.CanvasTexture {
  const W = 2048;
  const H = 512;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D context unavailable");

  const font = (size: number) => `900 ${size}px "Unbounded", "Arial Black", sans-serif`;
  let size = 400;
  ctx.font = font(size);
  const scale = Math.min(
    (W * 0.98) / ctx.measureText(text).width,
    (H * 0.94) / (size * 0.72)
  );
  size *= scale;
  ctx.font = font(size);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = color;
  ctx.fillText(text, W / 2, (H + size * 0.72) / 2);

  if (dots) {
    const tile = document.createElement("canvas");
    tile.width = 9;
    tile.height = 9;
    const tileCtx = tile.getContext("2d");
    if (tileCtx) {
      tileCtx.fillStyle = color;
      tileCtx.beginPath();
      tileCtx.arc(4.5, 4.5, 2.1, 0, Math.PI * 2);
      tileCtx.fill();
      ctx.globalCompositeOperation = "source-in";
      ctx.fillStyle = ctx.createPattern(tile, "repeat") ?? color;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "source-over";
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** 脚底的柔和投影贴片，让模型和地面之间不生硬 */
export function createBlobTexture(): THREE.CanvasTexture {
  const S = 256;
  const canvas = document.createElement("canvas");
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D context unavailable");

  const grad = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grad.addColorStop(0, "rgba(20,16,12,0.55)");
  grad.addColorStop(0.45, "rgba(20,16,12,0.22)");
  grad.addColorStop(1, "rgba(20,16,12,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
