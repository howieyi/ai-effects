import * as THREE from "three";
import {TOWERS, TOWER_IDS, type TowerId} from "../data/towers";
import type {Sky} from "./sky";
import type {createDistrict} from "./district";

// Only the urban core casts shadows. Interior sets are separate and never
// become part of this shadow map, even while their floor is being toured.
export function daylight(renderer:THREE.WebGLRenderer,scene:THREE.Scene,sky:Sky,
    district:ReturnType<typeof createDistrict>,city:THREE.Group,buildings:THREE.Group,pearl:THREE.Group,landmarks:THREE.Group){
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  const sun=sky.sun;
  sun.castShadow=true;
  sun.target.position.set(260,145,380);
  const shadow=sun.shadow;
  const res=window.innerWidth<900?2048:4096;
  shadow.mapSize.set(res,res);
  Object.assign(shadow.camera,{left:-1560,right:1560,bottom:-1560,top:1560,near:150,far:4600});
  shadow.camera.updateProjectionMatrix();
  shadow.bias=-0.00013;
  shadow.normalBias=0.48;
  shadow.radius=2;
  shadow.autoUpdate=false;
  shadow.needsUpdate=true;
  function shade(obj:THREE.Object3D,cast:boolean) {
    obj.traverse(node=>{
      if(!(node instanceof THREE.Mesh) || !(node.material instanceof THREE.MeshStandardMaterial))return;
      node.receiveShadow=true;
      node.castShadow=cast && (!node.material.transparent || node.name==="curtain");
    });
  }
  shade(city,false);
  shade(buildings,true);
  shade(pearl,true);
  shade(landmarks,true);
  shade(district.plazas,true);
  const probes=TOWER_IDS.map(id=>{
    const group=district.models[id].group;
    shade(group,true);
    return createProbe(group,id);
  });
  let lastShadow=-1, visible="";
  return {
    update(time:number,goal:number,inside:boolean,isolated:boolean){
      const mask=probes.map(p=>Number(p.group.visible)).join("")+Number(isolated);
      if(mask!==visible || Math.abs(lastShadow-time)>0.065 || (time===goal&&lastShadow!==time)){
        shadow.needsUpdate=true;
        lastShadow=time;
        visible=mask;
      }
      shadow.intensity=0.88*(1-THREE.MathUtils.smoothstep(time,0.42,0.86));
      for(const p of probes) p.strength.value=isolated?0:Math.max(0,1-3*Math.abs(time-p.time));
      // Reuse local environment captures between frames. Stagger the six-face
      // renders and never capture a room, an isolated view or a partial sunset.
      if(inside || isolated || time!==goal || shadow.needsUpdate) return;
      const probe=probes.find(p=>p.time!==goal);
      if(!probe)return;
      const flags=probes.map(p=>p.group.visible);
      probes.forEach(p=>{p.group.visible=p!==probe;});
      sky.follow(probe.camera);
      try{
        probe.camera.update(renderer,scene);
        probe.time=goal;
      }finally{
        probes.forEach((p,i)=>{p.group.visible=flags[i]!;});
      }
    },
    dispose(){
      shadow.dispose();
      for(const p of probes)p.camera.renderTarget.dispose();
    }
  };
}

function createProbe(group:THREE.Group,id:TowerId){
  const target=new THREE.WebGLCubeRenderTarget(window.innerWidth<900?128:256,{
    generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,type:THREE.HalfFloatType
  });
  const camera=new THREE.CubeCamera(2,18000,target);
  const tower=TOWERS[id];
  camera.position.set(tower.x,175,tower.z);
  const strength={value:0};
  const glass=group.getObjectByName("curtain");
  if(glass instanceof THREE.Mesh && glass.material instanceof THREE.MeshStandardMaterial){
    const mat=glass.material;
    mat.onBeforeCompile=shader=>{
      shader.uniforms.uDistrict={value:target.texture};
      shader.uniforms.uReflection=strength;
      shader.uniforms.uCenter={value:camera.position};
      shader.fragmentShader=`
        uniform samplerCube uDistrict;
        uniform float uReflection;
        uniform vec3 uCenter;
      `+shader.fragmentShader.replace("#include <opaque_fragment>",`
        vec3 eyeRay = normalize(-vViewPosition);
        vec3 reflected = inverseTransformDirection(reflect(eyeRay,normal), viewMatrix);
        vec3 world = cameraPosition + inverseTransformDirection(eyeRay,viewMatrix)*length(vViewPosition);
        // Approximate parallax against a cylinder enclosing the neighbouring blocks.
        vec3 offset = world - uCenter;
        vec3 sampleRay = reflected + offset * (max(0.25,length(reflected.xz))/370.0);
        vec3 cityLight = textureCube(uDistrict, sampleRay, 0.75).rgb;
        float fresnel = pow(1.0-clamp(dot(normal,-eyeRay),0.0,1.0),3.0);
        float weight = uReflection * (0.27 + 0.37*fresnel);
        outgoingLight = mix(outgoingLight, min(cityLight,vec3(2.8))*vec3(0.7,0.88,0.96)+totalEmissiveRadiance, weight);
        #include <opaque_fragment>
      `);
    };
  }
  return {group,camera,strength,time:-1};
}
