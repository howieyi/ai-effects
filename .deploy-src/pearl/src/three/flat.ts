import * as THREE from "three";

/** 点是否在多边形内（平面坐标 [x0, z0, x1, z1, …]） */
export function inside(point: readonly [number, number], ring: readonly number[]): boolean {
  let hit = false;
  const n = ring.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = ring[i * 2]!;
    const zi = ring[i * 2 + 1]!;
    const xj = ring[j * 2]!;
    const zj = ring[j * 2 + 1]!;
    if (zi > point[1] !== zj > point[1] && point[0] < ((xj - xi) * (point[1] - zi)) / (zj - zi) + xi) hit = !hit;
  }
  return hit;
}

/** 多边形面积（带符号） */
export function signedArea(ring: readonly number[]): number {
  let sum = 0;
  const n = ring.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    sum += ring[i * 2]! * ring[j * 2 + 1]! - ring[j * 2]! * ring[i * 2 + 1]!;
  }
  return sum / 2;
}

/**
 * 水平面片：地面铺装、道路、绿地、水面和屋顶。
 * 法线一律朝上，UV 取世界坐标（乘以 uvScale），顶点色由调用方给出。
 */
export class FlatBuilder {
  private readonly pos: number[] = [];
  private readonly col: number[] = [];
  private readonly uv: number[] = [];
  private readonly idx: number[] = [];
  private count = 0;
  /** 每米多少个贴图周期 */
  uvScale = 1;

  private vertex(x: number, z: number, y: number, c: THREE.Color): number {
    this.pos.push(x, y, z);
    this.col.push(c.r, c.g, c.b);
    this.uv.push(x * this.uvScale, z * this.uvScale);
    return this.count++;
  }

  tri(ax: number, az: number, bx: number, bz: number, cx: number, cz: number, y: number, c: THREE.Color): void {
    if ((bz - az) * (cx - ax) - (bx - ax) * (cz - az) < 0) {
      [bx, bz, cx, cz] = [cx, cz, bx, bz];
    }
    this.idx.push(this.vertex(ax, az, y, c), this.vertex(bx, bz, y, c), this.vertex(cx, cz, y, c));
  }

  quad(
    ax: number,
    az: number,
    bx: number,
    bz: number,
    cx: number,
    cz: number,
    dx: number,
    dz: number,
    y: number,
    c: THREE.Color,
  ): void {
    this.tri(ax, az, bx, bz, cx, cz, y, c);
    this.tri(ax, az, cx, cz, dx, dz, y, c);
  }

  /** 简单多边形（可凹），用耳切法三角化 */
  polygon(ring: readonly number[], y: number, c: THREE.Color): void {
    const contour: THREE.Vector2[] = [];
    for (let i = 0; i < ring.length; i += 2) contour.push(new THREE.Vector2(ring[i]!, ring[i + 1]!));
    for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(contour, [])) {
      const p = contour[a!]!;
      const q = contour[b!]!;
      const r = contour[d!]!;
      this.tri(p.x, p.y, q.x, q.y, r.x, r.y, y, c);
    }
  }

  /** 沿折线铺一条等宽带，转折处斜接 */
  ribbon(line: readonly number[], width: number, y: number, c: THREE.Color): void {
    const n = line.length / 2;
    if (n < 2) return;
    const half = width / 2;
    const left: number[] = [];
    const right: number[] = [];
    for (let i = 0; i < n; i++) {
      const px = line[i * 2]!;
      const pz = line[i * 2 + 1]!;
      let tx = 0;
      let tz = 0;
      let scale = 1;
      const prev = i > 0 ? [px - line[i * 2 - 2]!, pz - line[i * 2 - 1]!] : null;
      const next = i < n - 1 ? [line[i * 2 + 2]! - px, line[i * 2 + 3]! - pz] : null;
      const pl = prev ? Math.hypot(prev[0]!, prev[1]!) : 0;
      const nl = next ? Math.hypot(next[0]!, next[1]!) : 0;
      if (pl > 0) {
        tx += prev![0]! / pl;
        tz += prev![1]! / pl;
      }
      if (nl > 0) {
        tx += next![0]! / nl;
        tz += next![1]! / nl;
      }
      const len = Math.hypot(tx, tz);
      if (len < 1e-6) {
        tx = 1;
        tz = 0;
      } else {
        tx /= len;
        tz /= len;
        if (pl > 0 && nl > 0) scale = 1 / Math.max(0.5, (tx * prev![0]! + tz * prev![1]!) / pl);
      }
      left.push(px - tz * half * scale, pz + tx * half * scale);
      right.push(px + tz * half * scale, pz - tx * half * scale);
    }
    for (let i = 0; i + 1 < n; i++) {
      this.quad(
        left[i * 2]!,
        left[i * 2 + 1]!,
        right[i * 2]!,
        right[i * 2 + 1]!,
        right[i * 2 + 2]!,
        right[i * 2 + 3]!,
        left[i * 2 + 2]!,
        left[i * 2 + 3]!,
        y,
        c,
      );
    }
  }

  /** 沿折线的虚线（车道线） */
  dashes(line: readonly number[], dash: number, gap: number, width: number, y: number, c: THREE.Color): void {
    const period = dash + gap;
    const half = width / 2;
    // 下一条虚线在本段内的起点；为负表示它从上一段延伸过来
    let phase = gap / 2;
    for (let i = 0; i + 1 < line.length / 2; i++) {
      const ax = line[i * 2]!;
      const az = line[i * 2 + 1]!;
      const dx = line[i * 2 + 2]! - ax;
      const dz = line[i * 2 + 3]! - az;
      const len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      const ux = dx / len;
      const uz = dz / len;
      let s = phase;
      for (; s < len; s += period) {
        const from = Math.max(0, s);
        const to = Math.min(len, s + dash);
        if (to - from < 0.5) continue;
        const sx = ax + ux * from;
        const sz = az + uz * from;
        const ex = ax + ux * to;
        const ez = az + uz * to;
        this.quad(
          sx - uz * half,
          sz + ux * half,
          sx + uz * half,
          sz - ux * half,
          ex + uz * half,
          ez - ux * half,
          ex - uz * half,
          ez + ux * half,
          y,
          c,
        );
      }
      phase = s - len;
    }
  }

  get empty(): boolean {
    return this.count === 0;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    const normals = new Float32Array(this.pos.length);
    for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
    g.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
    g.setIndex(this.idx);
    return g;
  }
}
