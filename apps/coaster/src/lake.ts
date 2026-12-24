import * as T from 'three'
import { Water } from 'three/examples/jsm/objects/Water.js'
import type { Destination } from './destinations'

// Only release the outgoing landscape. Track, car, reflection target and
// shadow maps stay alive across switches.
function release(root: T.Scene) {
  const resources = new Set<{ dispose(): void }>()
  root.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return
    if (obj instanceof T.InstancedMesh) resources.add(obj)
    resources.add(obj.geometry)
    for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) {
      resources.add(mat)
      for (const prop of Object.values(mat)) if (prop instanceof T.Texture) resources.add(prop)
      if (mat instanceof T.ShaderMaterial)
        for (const { value } of Object.values(mat.uniforms))
          if (value instanceof T.Texture) resources.add(value)
    }
  })
  root.removeFromParent()
  for (const item of resources) item.dispose()
}

export function lake(scene: T.Scene, renderer: T.WebGLRenderer) {
  const sun = new T.Vector3(-0.55, 0.38, -0.72).normalize()
  const key = new T.DirectionalLight(0xffe0b2, 3.05)
  key.position.copy(sun).multiplyScalar(480)
  key.castShadow = true
  Object.assign(key.shadow.camera, { left: -260, right: 260, top: 180, bottom: -180, near: 10, far: 830 })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.mapSize.set(4096, 4096)
  key.shadow.bias = -0.00012
  key.shadow.normalBias = 0.055
  const ambient = new T.HemisphereLight(0xe4f4ff, 0x80979e, 1.65)
  scene.add(key, ambient)
  const fog = new T.FogExp2(0xc6ddea, 0.00068)
  scene.fog = fog
  const noise = new T.DataTexture(
    Uint8Array.from({ length: 256 ** 2 }, () => Math.random() * 256),
    256,
    256,
    T.RedFormat,
  )
  noise.wrapS = noise.wrapT = T.RepeatWrapping
  noise.magFilter = noise.minFilter = T.LinearFilter
  noise.needsUpdate = true
  const sky = new T.Mesh(
    new T.SphereGeometry(3900, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        noiseTex: { value: noise },
        sun: { value: sun },
        horizon: { value: new T.Color() },
        zenith: { value: new T.Color() },
        threshold: { value: 0.51 },
      },
      vertexShader: `varying vec3 ray;
    void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
      fragmentShader: `varying vec3 ray;
    uniform sampler2D noiseTex; uniform vec3 sun,horizon,zenith; uniform float threshold;
    float fbm(vec2 p){
      float v=0.,a=.52;
      for(int i=0;i<7;i++){
        v+=texture2D(noiseTex,p).r*a;
        p=mat2(1.65,1.28,-1.28,1.65)*p;a*=.51;
      }
      return v;
    }
    void main(){
      vec3 d=normalize(ray);
      float h=max(0.,d.y),s=max(0.,dot(d,sun));
      vec3 c=mix(horizon,zenith,1.-exp(-h*3.8));
      c+=vec3(.9,.63,.35)*pow(s,9.)*.44;
      vec2 uv=d.xz/(.07+h)*vec2(.012,.023)+.4;
      float n=fbm(uv);
      float cloud=smoothstep(threshold,threshold+.18,n)*smoothstep(.03,.27,h);
      c=mix(c,mix(vec3(.69,.76,.84),vec3(1.2,1.12,1.),smoothstep(.52,.7,n)),cloud);
      c+=vec3(1.,.77,.38)*(pow(s,120.)*.7+pow(s,1600.)*1.5+smoothstep(.99993,.99998,s)*3.);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
    }),
  )
  sky.renderOrder = 10
  scene.add(sky)

  const cube = new T.WebGLCubeRenderTarget(256, {
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  })
  const capture = new T.CubeCamera(0.1, 4800, cube)
  capture.position.y = 60
  scene.background = new T.Color(0x39737a)

  scene.environment = cube.texture
  const buffer = new Uint8Array(256 * 256 * 4)
  for (let i = 0; i < buffer.length; i += 4) {
    buffer[i] = 128 + Math.random() * 64 - 32
    buffer[i + 1] = 128 + Math.random() * 64 - 32
    buffer[i + 2] = buffer[i + 3] = 255
  }
  const normals = new T.DataTexture(buffer, 256, 256)
  normals.wrapS = normals.wrapT = T.RepeatWrapping
  normals.generateMipmaps = true
  normals.magFilter = T.LinearFilter
  normals.minFilter = T.LinearMipMapLinearFilter
  normals.needsUpdate = true
  const water = new Water(new T.PlaneGeometry(2500, 2500), {
    textureWidth: 768,
    textureHeight: 512,
    waterNormals: normals,
    sunDirection: sun,
    sunColor: 0xffedc3,
    waterColor: 0x007b86,
    distortionScale: 1.9,
    fog: true,
  })
  water.material.uniforms.size!.value = 3.2
  water.material.fragmentShader = water.material.fragmentShader.replace(
    'float rf0 = 0.02;',
    'float rf0 = 0.115;',
  )
  water.rotation.x = -Math.PI / 2
  scene.add(water)
  let terrain: T.Scene | undefined
  function setDestination(place: Destination) {
    const next = new T.Scene()
    place.build(next)
    if (terrain) release(terrain)
    terrain = next
    fog.color.setHex(place.fog)
    fog.density = place.density
    const u = sky.material.uniforms
    u.horizon!.value.setHex(place.horizon)
    u.zenith!.value.setHex(place.zenith)
    u.threshold!.value = place.clouds
    key.color.setHex(place.sun)
    key.intensity = place.power
    ambient.color.setHex(place.ambient)
    water.material.uniforms.waterColor!.value.setHex(place.water)
    water.material.uniforms.sunColor!.value.setHex(place.sun)
    // Capture scenery without the rider or recursive lake reflections.
    const light = new T.DirectionalLight(key.color, key.intensity)
    light.position.copy(key.position)
    const fill = ambient.clone()
    next.fog = fog
    next.background = scene.background
    next.add(sky, light, fill)
    capture.update(renderer, next)
    next.remove(light, fill)
    scene.add(sky, next)
    renderer.shadowMap.needsUpdate = true
  }
  return { clock: water.material.uniforms.time!, setDestination }
}
