import * as T from "three";

// 将细分圆筒展开成一圈外翻的薄水幕，边缘的水舌随重力落回液面。
export function splash() {
  const geometry = new T.CylinderGeometry(1, 1, 1, 192, 12, true);
  const material = new T.ShaderMaterial({
    uniforms: { age: { value: 0 }, tint: { value: new T.Color() } },
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    vertexShader: `
      uniform float age;
      varying vec3 world;
      varying float height;
      void main(){
        float a=uv.x*6.283185;
        float h=uv.y;
        float teeth=.5+.5*sin(19.*a+2.*sin(a*7.)+age*3.);
        float rim=.48+.17*cos(9.*a)+.5*pow(teeth,4.)+.14*sin(37.*a);
        float r=.69+age*1.65+h*h*(.15+age)+.033*cos(a*21.+4.*h);
        vec3 p=vec3(sin(a)*r,h*rim*max(0.,age*(6.8-12.*age)),cos(a)*r*.78);
        world=(modelMatrix*vec4(p,1.)).xyz;
        height=h;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: `
      uniform float age;
      uniform vec3 tint;
      varying vec3 world;
      varying float height;
      void main(){
        vec3 n=normalize(cross(dFdx(world),dFdy(world)));
        float fresnel=pow(1.-abs(n.z),2.);
        float sparkle=pow(abs(dot(n,normalize(vec3(.3,.85,.38)))),8.);
        float edge=smoothstep(.925,1.,height);
        vec3 color=mix(tint,vec3(1.),.32+.68*max(edge,sparkle)+fresnel);
        gl_FragColor=vec4(color,(.24+.51*edge+.42*fresnel+.24*sparkle)*smoothstep(0.,.4,height)*(1.-smoothstep(.33,.56,age)));
      }`,
  });
  const mesh = new T.Mesh(geometry, material);
  return {
    mesh,
    update(age: number, x: number, s: number, color: T.Color) {
      mesh.visible = age > 0 && age < 0.56;
      if (!mesh.visible) return;
      mesh.scale.setScalar(s);
      mesh.position.set(x, -1.01, 0);
      material.uniforms.age!.value = age;
      material.uniforms.tint!.value.copy(color).convertSRGBToLinear();
    },
  };
}
