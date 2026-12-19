// Centimetre-scale trim and body skins are baked by paint group. One draw call
// per finish, even for the vent slats, fasteners, ports and embossed lettering.
import * as THREE from 'three';

const tau = Math.PI * 2;
export const mix = (a, b, t) => a + (b - a) * t;
export const point = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
export const clip = t => Math.max(0, Math.min(1, t));

/** Slope-limited, C1 interpolant. Zero slope at extrema avoids wavy reflections. */
export function spline(knots) {
  const values = knots.map(row => row.slice(1));
  const z = knots.map(row => row[0]);
  const secant = (i, j) => (values[i+1][j] - values[i][j]) / (z[i+1]-z[i]);
  const m = values.map((row, i) => row.map((_, j) => {
    if (!i) return secant(0, j);
    if (i === values.length-1) return secant(i-1, j);
    const a = secant(i-1,j), b = secant(i,j);
    return a*b <= 0 ? 0 : 2*a*b/(a+b);
  }));
  return u => {
    let i = 0;
    while (i < z.length-2 && u > z[i+1]) i++;
    const h = z[i+1] - z[i], t = clip((u-z[i])/h), t2 = t*t, t3 = t2*t;
    return values[i].map((v,j) => (2*t3-3*t2+1)*v + (t3-2*t2+t)*h*m[i][j] +
      (3*t2-2*t3)*values[i+1][j] + (t3-t2)*h*m[i+1][j]);
  };
}

/** Collect indexed sub-surfaces without losing their distinct boundary normals. */
export function workshop(root) {
  const batches = new Map();
  const add = (material, geometry, pos = [0,0,0], rot = [0,0,0]) => {
    const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)).setPosition(...pos);
    geometry.applyMatrix4(matrix);
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    let b = batches.get(material);
    if (!b) {
      b = {p: [], n: [], i: []};
      batches.set(material, b);
    }
    const base = b.p.length/3;
    const p = geometry.attributes.position, n = geometry.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      b.p.push(p.getX(i), p.getY(i), p.getZ(i));
      b.n.push(n.getX(i), n.getY(i), n.getZ(i));
    }
    if (geometry.index) for (const k of geometry.index.array) b.i.push(k + base);
    else for (let i = 0; i < p.count; i++) b.i.push(i + base);
    geometry.dispose();
  };
  function mesh(mat, verts, idx) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts.flat(), 3));
    g.setIndex(idx);
    add(mat, g);
  }
  function surface(mat, cols, rows, sample) {
    const verts = [], idx = [];
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const k = verts.length;
        verts.push(sample(i/cols, j/rows, i, j));
        if (i<cols && j<rows) idx.push(k,k+1,k+cols+1, k+cols+1,k+1,k+cols+2);
      }
    }
    mesh(mat, verts, idx);
  }
  function face(mat, ...points) {
    const idx = [];
    for (let i=1; i<points.length-1; i++) idx.push(0,i,i+1);
    mesh(mat, points, idx);
  }
  function edge(mat, pts, r = .003, sides = 5) {
    const path = new THREE.CurvePath();
    const vecs = pts.map(p => new THREE.Vector3(...p));
    for (let i=1; i<pts.length; i++) path.add(new THREE.LineCurve3(vecs[i-1],vecs[i]));
    // For a short trim curve keep vertex spacing close to the control polygon.
    add(mat, new THREE.TubeGeometry(path, Math.max(1,Math.round((pts.length-1)*1.15)), r, sides, false));
  }
  function box(mat, size, p, rot) {
    add(mat, new THREE.BoxGeometry(...size),p,rot);
  }
  function ring(mat, radius, thickness, p, rot, segments=40) {
    add(mat,new THREE.TorusGeometry(radius,thickness,4,segments),p,rot);
  }
  function cylinder(mat, radius, depth, p, rot, segments=40, outer=radius) {
    add(mat,new THREE.CylinderGeometry(radius,outer,depth,segments),p,rot);
  }
  function lathe(mat, profile, pos, rot, segments=48) {
    add(mat,new THREE.LatheGeometry(profile.map(([r,h])=>new THREE.Vector2(r,h)),segments,0,tau),pos,rot);
  }
  function finish() {
    for (const [mat,b] of batches) {
      const geo = new THREE.BufferGeometry();
      geo.setIndex(b.i);
      geo.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));
      geo.setAttribute('normal',new THREE.Float32BufferAttribute(b.n,3));
      geo.computeBoundingSphere();
      const piece = new THREE.Mesh(geo,mat);
      piece.name = mat.name;
      piece.castShadow = piece.receiveShadow = !mat.isMeshBasicMaterial;
      root.add(piece);
    }
    batches.clear();
  }
  return {add,mesh,surface,face,edge,box,ring,cylinder,lathe,finish};
}
