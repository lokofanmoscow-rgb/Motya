import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import vertexShader from './coat.glsl';
import fragmentShader from './coat-frag.glsl';
import eyeFragment from './eye.glsl';

export const uniforms = {
  portrait: { value: null },
  time: { value: 0 },
  happy: { value: 0 },
  blink: { value: 0 },
  key: { value: new T.Vector3(-0.6, 0.7, 0.5).normalize() },
  tint: { value: new T.Vector3(1, 0.95, 0.89) },
};

async function modelData() {
  if (OFFLINE) return require('../docs/motya.bin');
  const response = await fetch('./motya.bin');
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return new Uint8Array(await response.arrayBuffer());
}

function attribute(geometry, name, data, size) {
  geometry.setAttribute(name, new T.BufferAttribute(data, size));
}

function unpack(model) {
  const view = new DataView(model.buffer, model.byteOffset);
  let at = 0;
  function read(method, bytes) {
    const value = view[method](at, true);
    at += bytes;
    return value;
  }
  return (whiskers = false) => {
    if (whiskers) {
      const paths = [];
      while (at < view.byteLength) {
        const points = Array.from(
          { length: 4 },
          () => new T.Vector3(...Array.from({ length: 3 }, () => read('getInt16', 2) / 7000)),
        );
        paths.push(new T.CubicBezierCurve3(...points));
      }
      return paths;
    }
    const count = read('getUint32', 4),
      faces = read('getUint32', 4);
    const geo = new T.BufferGeometry();
    const points = new Float32Array(count * 3),
      flow = new Float32Array(count * 3);
    const shade = new Float32Array(count * 2),
      indices = new Uint16Array(faces * 3);
    for (let i = 0; i < points.length; i++) points[i] = read('getInt16', 2) / 7000;
    for (let i = 0; i < count; i++) {
      for (let j = 0; j < 3; j++) flow[i * 3 + j] = read('getInt8', 1) / 660;
      for (let j = 0; j < 2; j++) shade[i * 2 + j] = read('getInt8', 1) / 127;
    }
    for (let i = 0; i < indices.length; i++) indices[i] = read('getUint16', 2);
    geo.setIndex(new T.BufferAttribute(indices, 1));
    attribute(geo, 'position', points, 3);
    attribute(geo, 'flow', flow, 3);
    attribute(geo, 'shade', shade, 2);
    geo.computeVertexNormals();
    return geo;
  };
}

// Sample the Blender groom by surface area. Each hair is a tapered camera-facing triangle.
function fur(mesh, density) {
  let seed = 94;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  }
  const index = mesh.index.array,
    base = mesh.attributes;
  const a = new T.Vector3(),
    b = a.clone(),
    c = a.clone();
  const counts = new Uint32Array(index.length / 3);
  let total = 0;
  for (let i = 0; i < index.length; i += 3) {
    a.fromBufferAttribute(base.position, index[i]);
    b.fromBufferAttribute(base.position, index[i + 1]);
    c.fromBufferAttribute(base.position, index[i + 2]);
    const area = b.sub(a).cross(c.sub(a)).length() * 0.5;
    total += counts[i / 3] = Math.floor(area * density + random());
  }
  const geo = new T.BufferGeometry();
  const { position, normal, shade, flow } = base;
  const pos = new Float32Array(total * 9),
    norm = new Float32Array(total * 9);
  const dir = new Float32Array(total * 9),
    params = new Float32Array(total * 9);
  const colors = new Float32Array(total * 6);
  let k = 0;
  const radius = 0.49 / Math.sqrt(density);
  for (let i = 0; i < index.length; i += 3) {
    const A = index[i],
      B = index[i + 1],
      C = index[i + 2];
    for (let h = 0; h < counts[i / 3]; h++, k++) {
      let u = random(),
        v = random();
      if (u + v > 1) {
        u = 1 - u;
        v = 1 - v;
      }
      const mix = (attr, j) => {
        const { array, itemSize: s } = attr;
        return array[A * s + j] * u + array[B * s + j] * v + array[C * s + j] * (1 - u - v);
      };
      const size = 0.63 + random() * 0.56 + (random() > 0.975 ? 0.35 : 0);
      const light = random(),
        width = radius * (0.54 + random() * 0.75);
      const jitter = Math.hypot(mix(flow, 0), mix(flow, 1), mix(flow, 2)) * 0.41;
      for (let j = 0; j < 3; j++) {
        const p = mix(position, j),
          n = mix(normal, j),
          d = mix(flow, j) * size + jitter * (random() - 0.5);
        for (let l = k * 9 + j; l < k * 9 + 9; l += 3) {
          pos[l] = p;
          norm[l] = n;
          dir[l] = d;
        }
      }
      for (let j = 0; j < 3; j++) {
        const l = k * 9 + j * 3;
        params[l] = j === 0 ? -width : j === 1 ? width : 0;
        params[l + 1] = j === 2 ? 1 : 0;
        params[l + 2] = light;
        colors[k * 6 + j * 2] = mix(shade, 0);
        colors[k * 6 + j * 2 + 1] = mix(shade, 1);
      }
    }
  }
  attribute(geo, 'position', pos, 3);
  attribute(geo, 'normal', norm, 3);
  attribute(geo, 'flow', dir, 3);
  attribute(geo, 'strand', params, 3);
  attribute(geo, 'shade', colors, 2);
  return geo;
}

function skin(geometry, defines = {}) {
  return new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      defines,
      side: T.DoubleSide,
    }),
  );
}

export async function cat(mobile) {
  const url = OFFLINE ? require('../docs/fur.webp') : './fur.webp';
  const [data, texture] = await Promise.all([modelData(), new T.TextureLoader().loadAsync(url)]);
  uniforms.portrait.value = texture;
  const read = unpack(data),
    mesh = read();
  const group = new T.Group();
  group.add(
    skin(mesh),
    skin(read(), { NOSE: 1 }),
    skin(fur(mesh, mobile ? 6700 : 13000), { STRAND: 1 }),
  );
  group.add(vibrissae(read(true)));
  const head = new T.Group();
  const scale = new T.Group();
  scale.scale.set(0.907, 0.946, 0.92);
  scale.position.set(0, 3.54 * 0.054, 0.46 * 0.08);
  group.add(scale);
  head.position.set(0, 3.223, 0.46);
  head.rotation.order = 'YXZ';
  head.rotation.y = T.MathUtils.degToRad(23);
  head.rotation.z = T.MathUtils.degToRad(-4);
  scale.add(head);
  for (const s of [-1, 1]) {
    const eye = new T.Mesh(
      new T.SphereGeometry(0.154, 64, 40),
      new T.ShaderMaterial({
        vertexShader: `varying vec3 local;
        varying vec3 vNormal;
        void main(){
          local=normal;
          vNormal=normalMatrix*normal;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
        fragmentShader: eyeFragment,
        uniforms: { ...uniforms, side: { value: s } },
      }),
    );
    eye.position.set(s * 0.268, 0.054, 0.474);
    eye.rotation.y = 0.118 * s;
    head.add(eye);
  }
  return group;
}

function vibrissae(paths) {
  const tubes = paths.map((path, i) => {
    const g = new T.TubeGeometry(path, 28, 0.0023, 5, false);
    const { position, uv } = g.attributes;
    const color = new Float32Array(position.count * 3);
    const center = new T.Vector3(),
      p = center.clone();
    const brow = i % 17 >= 13;
    for (let j = 0; j < position.count; j++) {
      const t = uv.getX(j);
      path.getPointAt(t, center);
      p.fromBufferAttribute(position, j).lerp(center, 0.77 * t + (brow ? 0.1 : 0));
      position.setXYZ(j, p.x, p.y, p.z);
      const c =
        (brow ? 0.17 : i % 4 === 0 ? 0.88 : i % 3 === 0 ? 0.37 : 0.16) * (0.65 + 0.35 * Math.sin(4 * t));
      color.set([c, c * 0.974, c * 0.92], 3 * j);
    }
    attribute(g, 'color', color, 3);
    return g;
  });
  return new T.Mesh(
    mergeGeometries(tubes),
    new T.ShaderMaterial({
      vertexColors: true,
      vertexShader: `varying vec3 c;void main(){c=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}`,
    }),
  );
}
