import * as T from 'three';
import { uniforms } from './model.js';

const lights = [
  {
    name: 'Дневной',
    top: [0.864, 0.825, 0.757],
    bottom: [0.91, 0.869, 0.799],
    tint: [1, 0.963, 0.934],
    key: [-0.6, 0.7, 0.5],
  },
  {
    name: 'Закат',
    top: [0.788, 0.524, 0.426],
    bottom: [1, 0.839, 0.671],
    tint: [1.36, 0.98, 0.69],
    key: [-0.86, 0.26, -0.23],
  },
  {
    name: 'Лунный',
    top: [0.116, 0.149, 0.22],
    bottom: [0.393, 0.45, 0.554],
    tint: [0.83, 1.04, 1.45],
    key: [0.71, 0.56, 0.47],
  },
];

const studio = new T.ShaderMaterial({
  uniforms: {
    top: { value: new T.Vector3() },
    bottom: { value: new T.Vector3() },
    aspect: { value: 1 },
  },
  depthWrite: false,
  depthTest: false,
  vertexShader: `varying vec2 vUv;
    void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}`,
  fragmentShader: `varying vec2 vUv;
    uniform vec3 top,bottom;
    uniform float aspect;
    float band(float x,float low,float high,float blur){
      return smoothstep(low-blur,low+blur,x)*(1.-smoothstep(high-blur,high+blur,x));
    }
    void main(){
      vec2 p=vec2((vUv.x-.5)*min(1.75,aspect),vUv.y);
      float windowX=p.x+.63*p.y;
      float sun=band(windowX,-.385,-.077,.087)+band(windowX,-.018,.53,.085);
      sun*=1.-.84*band(p.y-.193*p.x,.604,.666,.074);
      float floorLight=1.-smoothstep(.15,.55,p.y);
      vec3 color=mix(top,bottom,floorLight+.28*(1.-p.y));
      color+=sun*.078*bottom;
      color+=(.043-.095*length(p-vec2(-.15,.42)))*bottom;
      color+=.029*exp(-dot(p-vec2(0.,.55),p-vec2(0.,.55))*8.);
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      gl_FragColor=vec4(color+(grain-.5)*.021,1.);
    }`,
});

export function light(index) {
  const cur = lights[index];
  studio.uniforms.top.value.fromArray(cur.top);
  studio.uniforms.bottom.value.fromArray(cur.bottom);
  uniforms.tint.value.fromArray(cur.tint);
  uniforms.key.value.fromArray(cur.key).normalize();
  document.body.dataset.light = index;
  return cur.name;
}

// Bake the contact footprint once, including toes and the curled tail.
function footprint(cat) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  ctx.scale(102.4, 102.4);
  ctx.translate(5, 5);
  function shade(x, z, w, h, opacity) {
    ctx.save();
    ctx.translate(x, z);
    ctx.scale(w, h);
    const brush = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (const t of [0, 0.16, 0.34, 0.55, 0.72, 1]) {
      brush.addColorStop(t, `rgba(33,19,10,${opacity * (1 - t * t) ** 3})`);
    }
    ctx.fillStyle = brush;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  shade(1.16, -1.13, 3.8, 2.1, 0.265);
  shade(0.04, -0.48, 2.57, 2.99, 0.48);
  shade(0, -0.58, 1.43, 1.52, 0.83);
  for (const s of [-1, 1]) {
    shade(0.74 * s, 0.08, 0.54, 1.25, 0.78);
    shade(0.24 * s, 0.74, 0.57, 0.97, 0.55);
    shade(0.247 * s, 0.87, 0.342, 0.467, 0.98);
    shade(0.735 * s, 0.406, 0.337, 0.48, 0.96);
  }
  const pos = cat.children[0].geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    if (y < 0.09) shade(x, z, 0.103 + y * 1.44, 0.103 + y * 1.44, 0.17 * (1 - y / 0.09));
    if (y < 0.32 && x > 1.08) shade(x, z, 0.57, 0.57, 0.0105 * (1 - y / 0.32));
  }
  const ground = new T.Mesh(
    new T.PlaneGeometry(10, 10),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(canvas), transparent: true, depthWrite: false }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0.006;
  return ground;
}

export function addStudio(scene, cat) {
  const background = new T.Mesh(new T.PlaneGeometry(2, 2), studio);
  background.frustumCulled = false;
  background.renderOrder = -1;
  scene.add(background, footprint(cat));
  light(0);
  return studio.uniforms.aspect;
}
