import * as THREE from "three";
import type { VRM } from "@pixiv/three-vrm";

/**
 * 姿态在「角色空间」里定义：+X 是角色的左手边，+Y 向上，+Z 是正面。
 * 角度都是弧度，armL/armR 指向手臂应当指向的方向，elbow/knee 是关节弯曲量。
 */
export interface CharacterPose {
  armL?: [number, number, number];
  armR?: [number, number, number];
  elbowL?: number;
  elbowR?: number;
  wristL?: number;
  wristR?: number;
  fingerCurl?: number;
  legL?: [number, number, number];
  legR?: [number, number, number];
  kneeL?: number;
  kneeR?: number;
  spine?: [number, number, number];
  chest?: [number, number, number];
  neck?: [number, number, number];
  head?: [number, number, number];
}

export const DEFAULT_POSE: Required<CharacterPose> = {
  armL: [0.2, -0.97, 0.05],
  armR: [-0.2, -0.97, 0.05],
  elbowL: 0.2,
  elbowR: 0.2,
  wristL: 0.08,
  wristR: 0.08,
  fingerCurl: 0.22,
  legL: [0.05, -1, 0.0],
  legR: [-0.05, -1, 0.0],
  kneeL: 0.03,
  kneeR: 0.03,
  spine: [0.0, 0.0, 0.0],
  chest: [-0.02, 0.0, 0.0],
  neck: [0.02, 0.0, 0.0],
  head: [0.02, 0.0, 0.0],
};

const AX = new THREE.Vector3(1, 0, 0);
const NX = new THREE.Vector3(-1, 0, 0);
const DOWN = new THREE.Vector3(0, -1, 0);
const tmpV = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpBox = new THREE.Box3();

const FINGERS = ["Index", "Middle", "Ring", "Little"] as const;
const FINGER_SEGMENTS = ["Proximal", "Intermediate", "Distal"] as const;

const BONE_NAMES = [
  "hips",
  "spine",
  "chest",
  "upperChest",
  "neck",
  "head",
  "leftUpperArm",
  "rightUpperArm",
  "leftLowerArm",
  "rightLowerArm",
  "leftHand",
  "rightHand",
  "leftUpperLeg",
  "rightUpperLeg",
  "leftLowerLeg",
  "rightLowerLeg",
  "leftFoot",
  "rightFoot",
] as const;

type BoneName = (typeof BONE_NAMES)[number];

/**
 * VRoid 导出的模型默认是 T-pose，这里把她们/他们摆成放松的站姿，
 * 再叠加呼吸、重心晃动、眨眼、视线跟随等待机动作。
 */
export class VrmCharacter {
  readonly group: THREE.Group;
  readonly height: number;

  private readonly vrm: VRM;
  private readonly phase: number;
  private readonly bones = new Map<BoneName, THREE.Bone>();
  private readonly base = new Map<BoneName, THREE.Quaternion>();
  private toLocal!: (q: THREE.Quaternion) => THREE.Quaternion;

  private lookYaw = 0;
  private lookYawTarget = 0;
  private lookPitch = 0;
  private lookPitchTarget = 0;
  private nextBlink = 0;
  private blinkT = -1;
  private smile = 0;

  constructor(vrm: VRM, opts: { height: number; index: number; pose?: CharacterPose }) {
    this.vrm = vrm;
    this.phase = opts.index * 1.37;
    this.height = opts.height;

    this.group = new THREE.Group();
    this.group.add(vrm.scene);

    this.fitToHeight();
    this.buildPose(opts.pose);
    this.nextBlink = 1 + opts.index * 0.6;
  }

  /** 统一身高并让脚底落在 y=0 */
  private fitToHeight(): void {
    this.vrm.scene.updateMatrixWorld(true);
    tmpBox.setFromObject(this.vrm.scene);
    const raw = tmpBox.max.y - tmpBox.min.y || 1;
    const scale = this.height / raw;
    this.vrm.scene.scale.setScalar(scale);
    this.vrm.scene.position.y = -tmpBox.min.y * scale;
    this.group.updateMatrixWorld(true);
  }

  /** 头部中心（用于头像截图与热点定位） */
  getHeadCenter(target = new THREE.Vector3()): THREE.Vector3 {
    const head = this.vrm.humanoid?.getNormalizedBoneNode("head");
    if (!head) return target.set(0, this.height * 0.92, 0);
    head.getWorldPosition(target);
    target.y += this.height * 0.06;
    return target;
  }

  /** 头部骨骼高度占身高的比例，用于给每个模特单独定头像取景 */
  get headRatio(): number {
    return this.getHeadCenter().y / this.height;
  }

  setLookTarget(yaw: number, pitch: number): void {
    this.lookYawTarget = yaw;
    this.lookPitchTarget = pitch;
  }

  private buildPose(pose?: CharacterPose): void {
    const humanoid = this.vrm.humanoid;
    const p: Required<CharacterPose> = { ...DEFAULT_POSE, ...(pose ?? {}) };

    for (const name of BONE_NAMES) {
      const node = humanoid?.getNormalizedBoneNode(name) as THREE.Bone | null;
      if (node) this.bones.set(name, node);
    }

    // VRM0 模型本体朝 -Z，骨骼局部坐标与角色空间差一个绕 Y 的 180°，这里统一换算成局部旋转。
    const root = humanoid?.normalizedHumanBonesRoot;
    if (!root) return;
    root.updateWorldMatrix(true, false);
    const rigQ = root.getWorldQuaternion(new THREE.Quaternion());
    const rigQInv = rigQ.clone().invert();
    const toLocal = (q: THREE.Quaternion) =>
      q.premultiply(rigQInv).multiply(rigQ);
    const euler = (x: number, y: number, z: number) =>
      toLocal(tmpQ.setFromEuler(tmpE.set(x, y, z)));
    const aim = (from: THREE.Vector3, to: [number, number, number]) =>
      toLocal(tmpQ.setFromUnitVectors(from, tmpV.set(...to).normalize()));

    const set = (name: BoneName, quat: THREE.Quaternion) => {
      const node = this.bones.get(name);
      if (node) node.quaternion.copy(quat);
    };

    set("spine", euler(...p.spine));
    set("chest", euler(...p.chest));
    set("neck", euler(...p.neck));
    set("head", euler(...p.head));

    // 手臂：从 T-pose 的水平方向转到自然下垂
    set("leftUpperArm", aim(AX, p.armL));
    set("rightUpperArm", aim(NX, p.armR));
    // 前臂向前微屈
    set("leftLowerArm", euler(0, -p.elbowL, 0));
    set("rightLowerArm", euler(0, p.elbowR, 0));
    set("leftHand", euler(0, 0, -p.wristL));
    set("rightHand", euler(0, 0, p.wristR));

    // 手指放松
    for (const side of ["left", "right"] as const) {
      const sign = side === "left" ? -1 : 1;
      FINGERS.forEach((finger, fi) => {
        FINGER_SEGMENTS.forEach((segment, si) => {
          const node = humanoid?.getNormalizedBoneNode(
            `${side}${finger}${segment}`
          );
          if (node) {
            node.quaternion.copy(
              euler(
                0,
                0,
                sign *
                  p.fingerCurl *
                  (1 + fi * 0.12) *
                  (si === 0 ? 1 : 1.25)
              )
            );
          }
        });
      });
      // 拇指保持原样：参考实现取的是 VRM0 的 `ThumbIntermediate`，
      // 而 three-vrm 的规范化骨骼只暴露 VRM1 命名，取不到该骨骼，所以拇指不参与摆姿。
    }

    // 腿：微微开立，膝盖放松
    set("leftUpperLeg", aim(DOWN, p.legL));
    set("rightUpperLeg", aim(DOWN, p.legR));
    set("leftLowerLeg", euler(p.kneeL, 0, 0));
    set("rightLowerLeg", euler(p.kneeR, 0, 0));
    set("leftFoot", euler(-p.kneeL * 0.6, 0, 0));
    set("rightFoot", euler(-p.kneeR * 0.6, 0, 0));

    // 记录基准，叠加待机动作时从这里出发
    for (const [name, node] of this.bones) {
      this.base.set(name, node.quaternion.clone());
    }
    this.toLocal = toLocal;
  }

  private rot(name: BoneName, dx = 0, dy = 0, dz = 0): void {
    const node = this.bones.get(name);
    const base = this.base.get(name);
    if (!node || !base) return;
    node.quaternion.copy(base).multiply(
      this.toLocal(tmpQ.setFromEuler(tmpE.set(dx, dy, dz)))
    );
  }

  update(time: number, dt: number): void {
    const breath = Math.sin(time * 1.45 + this.phase);
    const sway = Math.sin(time * 0.55 + this.phase * 1.3);
    const nod = Math.sin(time * 0.8 + this.phase * 2.1);
    const k = Math.min(1, dt * 4);

    this.lookYaw += (this.lookYawTarget - this.lookYaw) * k;
    this.lookPitch += (this.lookPitchTarget - this.lookPitch) * k;

    this.rot("spine", 0, sway * 0.01, -sway * 0.008);
    this.rot("chest", -breath * 0.012, sway * 0.014, -sway * 0.01);
    this.rot("neck", -nod * 0.012 + this.lookPitch * 0.35, this.lookYaw * 0.3, 0);
    this.rot(
      "head",
      this.lookPitch * 0.65 - breath * 0.006,
      this.lookYaw * 0.7 + nod * 0.025,
      sway * 0.012
    );

    const leftArm = this.bones.get("leftUpperArm");
    const leftBase = this.base.get("leftUpperArm");
    if (leftArm && leftBase) {
      leftArm.quaternion
        .copy(leftBase)
        .multiply(
          this.toLocal(tmpQ.setFromEuler(tmpE.set(sway * 0.014, 0, breath * 0.01)))
        );
    }
    const rightArm = this.bones.get("rightUpperArm");
    const rightBase = this.base.get("rightUpperArm");
    if (rightArm && rightBase) {
      rightArm.quaternion
        .copy(rightBase)
        .multiply(
          this.toLocal(tmpQ.setFromEuler(tmpE.set(-sway * 0.014, 0, -breath * 0.01)))
        );
    }

    // 眨眼
    const em = this.vrm.expressionManager;
    if (em) {
      if (this.blinkT < 0 && time > this.nextBlink) {
        this.blinkT = 0;
        this.nextBlink = time + 2.6 + Math.random() * 3.4;
      }
      let blink = 0;
      if (this.blinkT >= 0) {
        this.blinkT += dt;
        blink = Math.sin(Math.min(1, this.blinkT / 0.17) * Math.PI);
        if (this.blinkT > 0.17) this.blinkT = -1;
      }
      em.setValue("blink", blink);
      em.setValue("happy", this.smile);
    }

    this.vrm.update(dt);
  }
}
