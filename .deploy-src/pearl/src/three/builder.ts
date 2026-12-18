import * as THREE from "three";

type V2 = readonly [number, number];

const n = new THREE.Vector3();
const e1 = new THREE.Vector3();
const e2 = new THREE.Vector3();
const p = new THREE.Vector3();

/**
 * 把大量四边形拼成一个带 UV、顶点色和法线的几何体。
 * UV 以「米」为单位写入，由调用方按开间尺寸换算。
 */
export class MeshBuilder {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly uv: number[] = [];
  private readonly col: number[] = [];
  private readonly idx: number[] = [];
  private count = 0;

  private vertex(point: THREE.Vector3, normal: THREE.Vector3, u: number, v: number, color: THREE.Color) {
    this.pos.push(point.x, point.y, point.z);
    this.nor.push(normal.x, normal.y, normal.z);
    this.uv.push(u, v);
    this.col.push(color.r, color.g, color.b);
    return this.count++;
  }

  /** 四边形 p0→p1→p2→p3，从外侧看为逆时针；uv 以米为单位 */
  quad(
    p0: THREE.Vector3,
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    p3: THREE.Vector3,
    uv0: V2,
    uv1: V2,
    uv2: V2,
    uv3: V2,
    color: THREE.Color,
  ): void {
    e1.subVectors(p1, p0);
    e2.subVectors(p3, p0);
    n.crossVectors(e1, e2);
    // Tapered quads can terminate in a point. Use the surviving triangle for lighting.
    if (n.lengthSq() === 0) {
      e1.subVectors(p2, p1);
      e2.subVectors(p3, p1);
      n.crossVectors(e1, e2);
      if (n.lengthSq() === 0) return;
    }
    n.normalize();
    const i0 = this.vertex(p0, n, uv0[0], uv0[1], color);
    const i1 = this.vertex(p1, n, uv1[0], uv1[1], color);
    const i2 = this.vertex(p2, n, uv2[0], uv2[1], color);
    const i3 = this.vertex(p3, n, uv3[0], uv3[1], color);
    this.idx.push(i0, i1, i2, i0, i2, i3);
  }

  /**
   * 可绕 Y 旋转的盒子：四个立面 + 顶面。
   * uOff / vOff 用来错开每栋楼的窗格相位。
   */
  box(
    x: number,
    z: number,
    w: number,
    dep: number,
    h: number,
    rot: number,
    color: THREE.Color,
    y0 = 0,
    uOff = 0,
    vOff = 0,
  ): void {
    const hw = w / 2;
    const hd = dep / 2;
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    const pt = (lx: number, ly: number, lz: number) =>
      new THREE.Vector3(x + lx * cos + lz * sin, ly, z - lx * sin + lz * cos);
    const y1 = y0 + h;
    const face = (
      q0: THREE.Vector3,
      q1: THREE.Vector3,
      q2: THREE.Vector3,
      q3: THREE.Vector3,
      width: number,
    ) => {
      this.quad(
        q0,
        q1,
        q2,
        q3,
        [uOff, vOff],
        [uOff + width, vOff],
        [uOff + width, vOff + h],
        [uOff, vOff + h],
        color,
      );
    };
    face(pt(hw, y0, hd), pt(hw, y0, -hd), pt(hw, y1, -hd), pt(hw, y1, hd), dep);
    face(pt(-hw, y0, -hd), pt(-hw, y0, hd), pt(-hw, y1, hd), pt(-hw, y1, -hd), dep);
    face(pt(-hw, y0, hd), pt(hw, y0, hd), pt(hw, y1, hd), pt(-hw, y1, hd), w);
    face(pt(hw, y0, -hd), pt(-hw, y0, -hd), pt(-hw, y1, -hd), pt(hw, y1, -hd), w);
    // 顶面：UV 落在窗框上（没有窗灯）
    this.quad(
      pt(-hw, y1, hd),
      pt(hw, y1, hd),
      pt(hw, y1, -hd),
      pt(-hw, y1, -hd),
      [0, 0],
      [0, 0],
      [0, 0],
      [0, 0],
      color,
    );
  }

  /**
   * 放样：rows[i][j] 为第 i 层第 j 个点，各层点数相同，首尾列重合（用于接缝 UV）。
   * 顶点共享，build(true) 时得到平滑法线。
   */
  grid(
    rows: THREE.Vector3[][],
    color: THREE.Color,
    uv: (i: number, j: number, point: THREE.Vector3) => V2,
  ): void {
    const base = this.count;
    const cols = rows[0]?.length ?? 0;
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (!row) continue;
      for (let j = 0; j < cols; j++) {
        const point = row[j];
        if (!point) continue;
        const t = uv(i, j, point);
        this.vertex(point, up, t[0], t[1], color);
      }
    }
    for (let i = 0; i + 1 < rows.length; i++) {
      for (let j = 0; j + 1 < cols; j++) {
        const v00 = base + i * cols + j;
        const v01 = v00 + 1;
        const v10 = v00 + cols;
        const v11 = v10 + 1;
        this.idx.push(v01, v00, v10, v01, v10, v11);
      }
    }
  }

  /** 并入一个现成的几何体（会被变换、缩放 UV 并染成同一种颜色） */
  append(
    geometry: THREE.BufferGeometry,
    matrix: THREE.Matrix4,
    color: THREE.Color,
    uvScale: number,
  ): void {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const pos = g.getAttribute("position");
    const nrm = g.getAttribute("normal");
    const uvs = g.getAttribute("uv");
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(matrix);
    const base = this.count;
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(matrix);
      if (nrm) n.fromBufferAttribute(nrm, i).applyMatrix3(normalMatrix).normalize();
      else n.set(0, 1, 0);
      const u = uvs ? uvs.getX(i) * uvScale : 0;
      const v = uvs ? uvs.getY(i) * uvScale : 0;
      this.vertex(p, n, u, v, color);
    }
    for (let i = 0; i < pos.count; i++) this.idx.push(base + i);
    if (g !== geometry) g.dispose();
  }

  build(smooth = false): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    if (smooth) g.computeVertexNormals();
    return g;
  }
}
