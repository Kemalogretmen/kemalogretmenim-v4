// anatomy3d.js — Realistic Procedural 3D Human Character, Food Table & High-Fidelity Digestive Organs
// All code and identifiers in English; zero external assets; verified outward normals.

const Anatomy3D = (() => {
  const { Vec3, createSpline, clamp, lerp, smoothstep } = Math3D;

  function computeSmoothNormals(positions, indices) {
    const normals = new Float32Array(positions.length);
    for (let i = 0; i < indices.length; i += 3) {
      const i0 = indices[i] * 3;
      const i1 = indices[i + 1] * 3;
      const i2 = indices[i + 2] * 3;
      const ax = positions[i1] - positions[i0];
      const ay = positions[i1 + 1] - positions[i0 + 1];
      const az = positions[i1 + 2] - positions[i0 + 2];
      const bx = positions[i2] - positions[i0];
      const by = positions[i2 + 1] - positions[i0 + 1];
      const bz = positions[i2 + 2] - positions[i0 + 2];
      const nx = ay * bz - az * by;
      const ny = az * bx - ax * bz;
      const nz = ax * by - ay * bx;
      normals[i0] += nx; normals[i0 + 1] += ny; normals[i0 + 2] += nz;
      normals[i1] += nx; normals[i1 + 1] += ny; normals[i1 + 2] += nz;
      normals[i2] += nx; normals[i2 + 1] += ny; normals[i2 + 2] += nz;
    }
    for (let i = 0; i < normals.length; i += 3) {
      const l = Math.hypot(normals[i], normals[i + 1], normals[i + 2]);
      if (l > 1e-8) {
        normals[i] /= l;
        normals[i + 1] /= l;
        normals[i + 2] /= l;
      } else {
        normals[i + 1] = 1;
      }
    }
    return normals;
  }

  function mergeMeshes(meshList) {
    let totalVerts = 0;
    let totalIdx = 0;
    for (const m of meshList) {
      totalVerts += m.positions.length / 3;
      totalIdx += m.indices.length;
    }
    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    const uvs = new Float32Array(totalVerts * 2);
    const indices = new Uint32Array(totalIdx);
    let vOff = 0;
    let iOff = 0;
    for (const m of meshList) {
      const vc = m.positions.length / 3;
      positions.set(m.positions, vOff * 3);
      normals.set(m.normals, vOff * 3);
      uvs.set(m.uvs, vOff * 2);
      for (let i = 0; i < m.indices.length; i++) {
        indices[iOff + i] = m.indices[i] + vOff;
      }
      vOff += vc;
      iOff += m.indices.length;
    }
    return { positions, normals, uvs, indices };
  }

  // Smooth parallel-transport tube along 3D spline (outward-facing normals!)
  function buildSplineTube(spline, opts = {}) {
    const rings = opts.rings || 64;
    const radialSegs = opts.radialSegs || 20;
    const radiusFn = opts.radiusFn || (() => 0.12);
    const crossSectionFn = opts.crossSectionFn || ((angle, u, rx, ry) => [Math.cos(angle) * rx, Math.sin(angle) * ry]);
    const capStart = opts.capStart !== undefined ? opts.capStart : true;
    const capEnd = opts.capEnd !== undefined ? opts.capEnd : true;

    const positions = [];
    const uvs = [];
    const indices = [];

    const frames = [];
    let prevT = null;
    let normal = [1, 0, 0];

    for (let i = 0; i <= rings; i++) {
      const u = i / rings;
      const { pos, tangent } = spline.sampleAt(u);
      if (i === 0) {
        const upHint = Math.abs(tangent[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1];
        normal = Vec3.normalize(Vec3.cross(tangent, upHint));
      } else {
        const axis = Vec3.cross(prevT, tangent);
        const axisLen = Vec3.len(axis);
        if (axisLen > 1e-6) {
          const ax = Vec3.scale(axis, 1 / axisLen);
          const angle = Math.acos(clamp(Vec3.dot(prevT, tangent), -1, 1));
          const c = Math.cos(angle), s = Math.sin(angle);
          const dot = Vec3.dot(ax, normal);
          const cr = Vec3.cross(ax, normal);
          normal = Vec3.normalize([
            normal[0] * c + cr[0] * s + ax[0] * dot * (1 - c),
            normal[1] * c + cr[1] * s + ax[1] * dot * (1 - c),
            normal[2] * c + cr[2] * s + ax[2] * dot * (1 - c),
          ]);
        }
        const proj = Vec3.dot(normal, tangent);
        normal = Vec3.normalize(Vec3.sub(normal, Vec3.scale(tangent, proj)));
      }
      const binormal = Vec3.normalize(Vec3.cross(tangent, normal));
      frames.push({ pos, tangent, normal, binormal, u });
      prevT = tangent;
    }

    for (let i = 0; i <= rings; i++) {
      const f = frames[i];
      const rSpec = radiusFn(f.u);
      const rx = Array.isArray(rSpec) ? rSpec[0] : rSpec;
      const ry = Array.isArray(rSpec) ? rSpec[1] : rSpec;
      for (let j = 0; j <= radialSegs; j++) {
        const v = j / radialSegs;
        const angle = v * Math.PI * 2;
        const [lx, ly] = crossSectionFn(angle, f.u, rx, ry);
        positions.push(
          f.pos[0] + f.normal[0] * lx + f.binormal[0] * ly,
          f.pos[1] + f.normal[1] * lx + f.binormal[1] * ly,
          f.pos[2] + f.normal[2] * lx + f.binormal[2] * ly
        );
        uvs.push(f.u, v);
      }
    }

    const stride = radialSegs + 1;
    for (let i = 0; i < rings; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = i * stride + j;
        const b = (i + 1) * stride + j;
        const c = (i + 1) * stride + (j + 1);
        const d = i * stride + (j + 1);
        indices.push(a, d, b, b, d, c);
      }
    }

    if (capStart) {
      const centerIdx = positions.length / 3;
      const f0 = frames[0];
      positions.push(f0.pos[0], f0.pos[1], f0.pos[2]);
      uvs.push(0, 0.5);
      for (let j = 0; j < radialSegs; j++) {
        indices.push(centerIdx, j, j + 1);
      }
    }
    if (capEnd) {
      const centerIdx = positions.length / 3;
      const fn = frames[rings];
      positions.push(fn.pos[0], fn.pos[1], fn.pos[2]);
      uvs.push(1, 0.5);
      const base = rings * stride;
      for (let j = 0; j < radialSegs; j++) {
        indices.push(centerIdx, base + j + 1, base + j);
      }
    }

    const posArr = new Float32Array(positions);
    const idxArr = new Uint32Array(indices);
    return {
      positions: posArr,
      normals: computeSmoothNormals(posArr, idxArr),
      uvs: new Float32Array(uvs),
      indices: idxArr,
    };
  }

  // Sculpted UV sphere helper (outward-facing normals!)
  function buildSculptedSphere(opts = {}) {
    const latSegs = opts.latSegs || 26;
    const lonSegs = opts.lonSegs || 36;
    const center = opts.center || [0, 0, 0];
    const deformFn = opts.deformFn || ((nx, ny, nz) => [nx * 0.5, ny * 0.5, nz * 0.5]);

    const positions = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i <= latSegs; i++) {
      const v = i / latSegs;
      const phi = v * Math.PI;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      for (let j = 0; j <= lonSegs; j++) {
        const u = j / lonSegs;
        const theta = u * Math.PI * 2;
        const nx = sinP * Math.cos(theta);
        const ny = cosP;
        const nz = sinP * Math.sin(theta);
        const [dx, dy, dz] = deformFn(nx, ny, nz, u, v);
        positions.push(center[0] + dx, center[1] + dy, center[2] + dz);
        uvs.push(u, v);
      }
    }

    const stride = lonSegs + 1;
    for (let i = 0; i < latSegs; i++) {
      for (let j = 0; j < lonSegs; j++) {
        const a = i * stride + j;
        const b = (i + 1) * stride + j;
        const c = (i + 1) * stride + (j + 1);
        const d = i * stride + (j + 1);
        indices.push(a, d, b, b, d, c);
      }
    }

    const posArr = new Float32Array(positions);
    const idxArr = new Uint32Array(indices);
    return {
      positions: posArr,
      normals: computeSmoothNormals(posArr, idxArr),
      uvs: new Float32Array(uvs),
      indices: idxArr,
    };
  }

  // Lofted vertical profile ring mesh (ascending Y rings, outward-facing normals!)
  function buildProfileLoft(ringsData, radialSegs = 40, modFn = null, capBottom = true, capTop = true) {
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i < ringsData.length; i++) {
      const r = ringsData[i];
      const u = i / Math.max(1, ringsData.length - 1);
      for (let j = 0; j <= radialSegs; j++) {
        const v = j / radialSegs;
        const angle = v * Math.PI * 2;
        const ca = Math.cos(angle);
        const sa = Math.sin(angle);
        const rz = sa >= 0 ? r.rzF : r.rzB;
        let px = (r.cx || 0) + ca * r.rx;
        let py = r.y;
        let pz = (r.cz || 0) + sa * rz;
        if (modFn) {
          const m = modFn(px, py, pz, ca, sa, u, v);
          px = m[0]; py = m[1]; pz = m[2];
        }
        positions.push(px, py, pz);
        uvs.push(u, v);
      }
    }

    const stride = radialSegs + 1;
    for (let i = 0; i < ringsData.length - 1; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = i * stride + j;
        const b = (i + 1) * stride + j;
        const c = (i + 1) * stride + (j + 1);
        const d = i * stride + (j + 1);
        indices.push(a, b, d, b, c, d);
      }
    }

    if (capBottom) {
      const r0 = ringsData[0];
      const ci = positions.length / 3;
      positions.push(r0.cx || 0, r0.y, r0.cz || 0);
      uvs.push(0, 0.5);
      for (let j = 0; j < radialSegs; j++) indices.push(ci, j, j + 1);
    }
    if (capTop) {
      const rn = ringsData[ringsData.length - 1];
      const ci = positions.length / 3;
      const base = (ringsData.length - 1) * stride;
      positions.push(rn.cx || 0, rn.y, rn.cz || 0);
      uvs.push(1, 0.5);
      for (let j = 0; j < radialSegs; j++) indices.push(ci, base + j + 1, base + j);
    }

    const posArr = new Float32Array(positions);
    const idxArr = new Uint32Array(indices);
    return {
      positions: posArr,
      normals: computeSmoothNormals(posArr, idxArr),
      uvs: new Float32Array(uvs),
      indices: idxArr,
    };
  }

  // Smooth beveled box helper for table, butter, chair frame (outward-facing normals!)
  function buildBeveledBox(cx, cy, cz, hx, hy, hz, bevel = 0.04) {
    return buildSculptedSphere({
      latSegs: 14, lonSegs: 20,
      center: [cx, cy, cz],
      deformFn: (nx, ny, nz) => {
        const p = clamp(bevel * 4.5, 0.12, 0.45);
        const s = (v) => Math.sign(v) * Math.pow(Math.abs(v), p);
        return [s(nx) * hx, s(ny) * hy, s(nz) * hz];
      },
    });
  }

  function smoothProfile(rings, subdivisions) {
    const profile = [];
    const fields = ['rx', 'rzF', 'rzB', 'cz'];
    for (let i = 0; i < rings.length - 1; i++) {
      const a = rings[Math.max(0, i - 1)];
      const b = rings[i];
      const c = rings[i + 1];
      const d = rings[Math.min(i + 2, rings.length - 1)];
      for (let step = 0; step < subdivisions; step++) {
        const t = step / subdivisions;
        const ring = { y: lerp(b.y, c.y, t) };
        for (const key of fields) {
          const t2 = t * t;
          const t3 = t2 * t;
          const value = 0.5 * ((2 * b[key]) + (c[key] - a[key]) * t +
            (2 * a[key] - 5 * b[key] + 4 * c[key] - d[key]) * t2 +
            (-a[key] + 3 * b[key] - 3 * c[key] + d[key]) * t3);
          ring[key] = clamp(value, Math.min(b[key], c[key]), Math.max(b[key], c[key]));
        }
        profile.push(ring);
      }
    }
    profile.push(rings[rings.length - 1]);
    return profile;
  }

  // ==================== 1. REALISTIC HUMAN CHARACTER MODEL ====================
  function buildRealisticHuman(lite) {
    // A. Sculpted Upper Head & Cranium (forehead, brow ridge, cheekbones, eye sockets, nose, ears)
    const headBase = buildSculptedSphere({
      latSegs: lite ? 22 : 34, lonSegs: lite ? 32 : 44,
      center: [0.0, 3.50, 0.04],
      deformFn: (nx, ny, nz) => {
        let x = nx * 0.67;
        let y = ny * 0.88;
        let z = nz * 0.77;

        // Narrow temples & graceful facial taper toward cheeks/jaw
        if (ny < 0.05) {
          const jawT = clamp(-ny, 0, 1);
          x *= 1.0 - 0.16 * jawT;
          // Gently flatten bottom beneath upper lip so articulated jaw sits seamlessly!
          if (ny < -0.52 && nz > 0.1) {
            y = lerp(y, -0.46, smoothstep(-0.52, -0.82, ny) * smoothstep(0.05, 0.45, nz));
          }
        }
        // Subtle brow ridge
        if (nz > 0.55 && ny > 0.12 && ny < 0.34) {
          const b = Math.exp(-Math.pow((ny - 0.22) / 0.08, 2)) * smoothstep(0.55, 0.88, nz);
          z += 0.045 * b * (1.0 - 0.45 * Math.abs(nx));
        }
        // Eye socket hollows (around x = ±0.26, y = +0.06, z > 0.6)
        const eyeDistL = Math.hypot((nx - 0.36) * 1.4, (ny - 0.04) * 2.1);
        const eyeDistR = Math.hypot((nx + 0.36) * 1.4, (ny - 0.04) * 2.1);
        if (nz > 0.45) {
          const socket = Math.exp(-eyeDistL * eyeDistL * 6.0) + Math.exp(-eyeDistR * eyeDistR * 6.0);
          z -= 0.085 * socket * smoothstep(0.45, 0.78, nz);
        }
        // Sculpted human cheekbones
        if (nz > 0.30 && ny > -0.28 && ny < -0.02) {
          const cheekL = Math.exp(-Math.pow((nx - 0.56) / 0.25, 2) - Math.pow((ny + 0.14) / 0.14, 2));
          const cheekR = Math.exp(-Math.pow((nx + 0.56) / 0.25, 2) - Math.pow((ny + 0.14) / 0.14, 2));
          z += 0.045 * (cheekL + cheekR);
          x += Math.sign(nx) * 0.025 * (cheekL + cheekR);
        }
        // Sculpted nose bridge & tip
        if (nz > 0.62 && ny > -0.34 && ny < 0.16 && Math.abs(nx) < 0.24) {
          const nxFactor = Math.exp(-Math.pow(nx / 0.11, 2));
          const bridge = smoothstep(0.16, -0.18, ny) * smoothstep(-0.34, -0.16, ny);
          z += 0.17 * nxFactor * bridge;
          y -= 0.025 * nxFactor * Math.exp(-Math.pow((ny + 0.18) / 0.08, 2));
        }
        // Upper lip philtrum protrusion
        if (nz > 0.62 && ny > -0.56 && ny < -0.34 && Math.abs(nx) < 0.32) {
          const lip = Math.exp(-Math.pow((ny + 0.44) / 0.08, 2)) * Math.exp(-Math.pow(nx / 0.22, 2));
          z += 0.055 * lip;
        }
        // Cranial occiput (natural back-of-head fullness)
        if (nz < -0.25 && ny > -0.15) {
          z -= 0.07 * Math.exp(-Math.pow((ny - 0.15) / 0.45, 2)) * smoothstep(-0.25, -0.85, nz);
        }
        return [x, y, z];
      },
    });

    // Sculpted Left & Right Ears
    function buildEar(side) {
      return buildSculptedSphere({
        latSegs: 12, lonSegs: 16,
        center: [side * 0.67, 3.44, 0.02],
        deformFn: (nx, ny, nz) => {
          const curl = 1.0 + 0.12 * Math.sin(ny * 4.0);
          return [nx * 0.075 + side * 0.025 * Math.max(0, nz), ny * 0.175 * curl, nz * 0.115];
        },
      });
    }
    const headUpper = mergeMeshes([headBase, buildEar(1), buildEar(-1)]);

    // B. Articulated Lower Jaw & Chin (pivots downward cleanly for biting & chewing!)
    const jawLower = buildSculptedSphere({
      latSegs: 20, lonSegs: 28,
      center: [0.0, 2.86, 0.28],
      deformFn: (nx, ny, nz) => {
        let x = nx * 0.50;
        let y = ny * 0.34;
        let z = nz * 0.52;
        // Chin contour pointing slightly forward & rounded
        if (nz > 0.25 && ny < 0.0) {
          const chin = Math.exp(-Math.pow(nx / 0.35, 2)) * smoothstep(0.25, 0.9, nz) * smoothstep(0.0, -0.7, ny);
          z += 0.075 * chin;
          y -= 0.04 * chin;
        }
        // Taper width smoothly toward chin front
        if (nz > 0.0) x *= 1.0 - 0.26 * nz;
        return [x, y, z];
      },
    });

    // C. Realistic Eyes (Sclera, Irises), Eyebrows, Lips
    const eyesWhite = mergeMeshes([
      buildSculptedSphere({ latSegs: 12, lonSegs: 16, center: [-0.24, 3.53, 0.70], deformFn: (nx, ny, nz) => [nx * 0.088, ny * 0.068, nz * 0.068] }),
      buildSculptedSphere({ latSegs: 12, lonSegs: 16, center: [ 0.24, 3.53, 0.70], deformFn: (nx, ny, nz) => [nx * 0.088, ny * 0.068, nz * 0.068] }),
    ]);
    const eyesIris = mergeMeshes([
      buildSculptedSphere({ latSegs: 10, lonSegs: 14, center: [-0.24, 3.53, 0.752], deformFn: (nx, ny, nz) => [nx * 0.044, ny * 0.044, nz * 0.028] }),
      buildSculptedSphere({ latSegs: 10, lonSegs: 14, center: [ 0.24, 3.53, 0.752], deformFn: (nx, ny, nz) => [nx * 0.044, ny * 0.044, nz * 0.028] }),
    ]);
    const eyesPupil = mergeMeshes([-0.24, 0.24].map(x => buildSculptedSphere({
      latSegs: 8, lonSegs: 12, center: [x, 3.53, 0.774],
      deformFn: (nx, ny, nz) => [nx * 0.022, ny * 0.024, nz * 0.010],
    })));
    const eyebrows = mergeMeshes([
      buildSplineTube(createSpline([[-0.36, 3.66, 0.70], [-0.24, 3.70, 0.75], [-0.11, 3.67, 0.76]], 6), { rings: 12, radialSegs: 8, radiusFn: (u) => lerp(0.022, 0.028, Math.sin(u * Math.PI)) }),
      buildSplineTube(createSpline([[ 0.11, 3.67, 0.76], [ 0.24, 3.70, 0.75], [ 0.36, 3.66, 0.70]], 6), { rings: 12, radialSegs: 8, radiusFn: (u) => lerp(0.022, 0.028, Math.sin(u * Math.PI)) }),
    ]);
    const lipsUpper = buildSplineTube(createSpline([[-0.18, 3.01, 0.72], [0.0, 3.04, 0.81], [0.18, 3.01, 0.72]], 6), {
      rings: 14, radialSegs: 10,
      radiusFn: (u) => 0.024 + 0.016 * Math.sin(u * Math.PI),
    });
    const lipsLower = buildSplineTube(createSpline([[-0.16, 2.95, 0.71], [0.0, 2.93, 0.80], [0.16, 2.95, 0.71]], 6), {
      rings: 14, radialSegs: 10,
      radiusFn: (u) => 0.024 + 0.018 * Math.sin(u * Math.PI),
    });

    // D. Natural Sculpted Hair Volume (modern neat layered hairstyle!)
    const hairMain = buildSculptedSphere({
      latSegs: 26, lonSegs: 36,
      center: [0.0, 3.66, -0.02],
      deformFn: (nx, ny, nz) => {
        let x = nx * 0.73;
        let y = ny * 0.84;
        let z = nz * 0.83;
        // Cut back cleanly above forehead/face so eyes & face stay completely clear!
        if (nz > 0.28 && ny < 0.35) {
          const faceCut = smoothstep(0.28, 0.65, nz) * smoothstep(0.35, -0.10, ny);
          z = lerp(z, 0.12, faceCut * 0.85);
          x *= 1.0 - 0.18 * faceCut;
        }
        // Subtle natural hair waves on top & sides
        const wave = 1.0 + 0.032 * Math.sin(nx * 11.0 + ny * 6.0) * Math.cos(nz * 8.0);
        // Natural side sweep bang across forehead top
        if (nz > 0.45 && ny > 0.28 && ny < 0.72) {
          z += 0.065 * Math.sin(clamp((nx + 0.6) * 2.1, 0, Math.PI));
          y += 0.04;
        }
        // Trim below nape of neck
        if (ny < -0.58) {
          y = lerp(y, -0.55, smoothstep(-0.58, -0.95, ny));
        }
        return [x * wave, y, z * wave];
      },
    });

    // E. Realistic Neck & Clavicles (skin)
    const neckSkin = buildProfileLoft([
      { y: 1.72, rx: 0.92, rzF: 0.56, rzB: 0.52, cz: -0.02 },
      { y: 2.04, rx: 0.56, rzF: 0.46, rzB: 0.44, cz: -0.02 },
      { y: 2.38, rx: 0.42, rzF: 0.42, rzB: 0.42, cz: -0.01 },
      { y: 2.74, rx: 0.44, rzF: 0.45, rzB: 0.43, cz:  0.02 },
      { y: 2.98, rx: 0.48, rzF: 0.48, rzB: 0.45, cz:  0.03 },
    ], 32);

    // F. Fitted Anatomical Torso Shirt (realistic shoulders, pectoral/ribcage contour, waist & hip fit)
    const shirtBody = buildProfileLoft(smoothProfile([
      { y: -2.76, rx: 1.48, rzF: 0.76, rzB: 0.78, cz:  0.02 },
      { y: -2.10, rx: 1.38, rzF: 0.80, rzB: 0.74, cz:  0.05 },
      { y: -1.25, rx: 1.32, rzF: 0.80, rzB: 0.72, cz:  0.06 }, // waist
      { y: -0.30, rx: 1.44, rzF: 0.84, rzB: 0.74, cz:  0.06 }, // lower ribcage
      { y:  0.65, rx: 1.62, rzF: 0.86, rzB: 0.76, cz:  0.04 }, // chest
      { y:  1.28, rx: 1.84, rzF: 0.76, rzB: 0.70, cz:  0.01 }, // broad shoulders
      { y:  1.66, rx: 1.66, rzF: 0.64, rzB: 0.62, cz: -0.01 }, // upper trapezius slope
      { y:  1.92, rx: 0.82, rzF: 0.52, rzB: 0.50, cz: -0.01 }, // crew collar
    ], lite ? 2 : 4), lite ? 28 : 44, (px, py, pz, ca, sa) => {
      // Subtle natural sternum & chest definition + spine dip in back
      if (sa > 0.5 && py > 0.2 && py < 1.15) {
        const pec = Math.sin(clamp((py - 0.2) / 0.95, 0, 1) * Math.PI) * Math.abs(ca);
        pz += 0.055 * pec;
      }
      if (sa < -0.7) {
        pz += 0.04 * (1.0 - Math.abs(ca)); // Gentle spinal groove
      }
      return [px, py, pz];
    });

    // Rounded deltoid shoulder caps seamlessly joining arms to torso
    const shoulderL = buildSculptedSphere({ latSegs: 16, lonSegs: 20, center: [ 1.72, 1.36, -0.02], deformFn: (nx, ny, nz) => [nx * 0.44, ny * 0.44, nz * 0.42] });
    const shoulderR = buildSculptedSphere({ latSegs: 16, lonSegs: 20, center: [-1.72, 1.36, -0.02], deformFn: (nx, ny, nz) => [nx * 0.44, ny * 0.44, nz * 0.42] });
    const shirtTorso = mergeMeshes([shirtBody, shoulderL, shoulderR]);
    const collarPath = Array.from({ length: 25 }, (_, i) => {
      const angle = i * Math.PI / 12;
      return [0.81 * Math.cos(angle), 1.93 - 0.015 * Math.sin(angle), -0.01 + 0.52 * Math.sin(angle)];
    });
    const shirtCollar = buildSplineTube(createSpline(collarPath, 3), {
      rings: lite ? 32 : 58, radialSegs: 8, radiusFn: () => 0.035,
    });

    // G. Seated Pelvis & Upper Thighs (dark navy trousers seated naturally behind table)
    const pelvis = buildProfileLoft([
      { y: -3.62, rx: 1.46, rzF: 0.80, rzB: 0.84, cz:  0.04 },
      { y: -3.10, rx: 1.54, rzF: 0.86, rzB: 0.86, cz:  0.05 },
      { y: -2.68, rx: 1.48, rzF: 0.78, rzB: 0.78, cz:  0.03 },
    ], 36);
    const thighL = buildSplineTube(createSpline([[ 0.72, -3.22, 0.16], [ 0.76, -3.26, 0.95], [ 0.78, -3.32, 1.75]], 8), {
      rings: 18, radialSegs: 16, radiusFn: (u) => lerp(0.56, 0.44, u),
    });
    const thighR = buildSplineTube(createSpline([[-0.72, -3.22, 0.16], [-0.76, -3.26, 0.95], [-0.78, -3.32, 1.75]], 8), {
      rings: 18, radialSegs: 16, radiusFn: (u) => lerp(0.56, 0.44, u),
    });
    const pelvisLegs = mergeMeshes([pelvis, thighL, thighR]);

    // H. Canonical Articulated Limb Meshes (Y = 0..1, positioned per-frame via 2-bone IK!)
    // Upper arm (with natural bicep/tricep taper, Y = 0 shoulder -> Y = 1 elbow)
    const armSegmentGeo = buildProfileLoft([
      { y: 0.00, rx: 0.34, rzF: 0.34, rzB: 0.34 },
      { y: 0.18, rx: 0.36, rzF: 0.37, rzB: 0.35 },
      { y: 0.55, rx: 0.31, rzF: 0.33, rzB: 0.31 },
      { y: 0.88, rx: 0.26, rzF: 0.27, rzB: 0.26 },
      { y: 1.00, rx: 0.24, rzF: 0.24, rzB: 0.24 },
    ], 22);

    // Forearm (tapers smoothly from elbow to slim wrist)
    const forearmGeo = buildProfileLoft([
      { y: 0.00, rx: 0.25, rzF: 0.25, rzB: 0.25 },
      { y: 0.25, rx: 0.27, rzF: 0.26, rzB: 0.26 },
      { y: 0.65, rx: 0.20, rzF: 0.19, rzB: 0.19 },
      { y: 0.95, rx: 0.16, rzF: 0.14, rzB: 0.14 },
      { y: 1.00, rx: 0.15, rzF: 0.13, rzB: 0.13 },
    ], 20);

    // Sculpted Realistic Hand (palm + 4 curved fingers + opposable thumb!)
    const palm = buildSculptedSphere({
      latSegs: 12, lonSegs: 16,
      center: [0.0, 0.16, 0.0],
      deformFn: (nx, ny, nz) => [nx * 0.19, ny * 0.19, nz * 0.095],
    });
    const fingers = [];
    const fX = [-0.12, -0.04, 0.045, 0.125];
    const fLen = [0.23, 0.26, 0.24, 0.19];
    for (let i = 0; i < 4; i++) {
      fingers.push(buildSplineTube(createSpline([
        [fX[i], 0.30, 0.00],
        [fX[i], 0.30 + fLen[i] * 0.55, 0.05],
        [fX[i], 0.30 + fLen[i], 0.12],
      ], 5), { rings: 8, radialSegs: 8, radiusFn: (u) => lerp(0.036, 0.025, u) }));
    }
    const thumb = buildSplineTube(createSpline([
      [0.16, 0.10, 0.04],
      [0.24, 0.20, 0.11],
      [0.22, 0.30, 0.16],
    ], 5), { rings: 8, radialSegs: 8, radiusFn: (u) => lerp(0.044, 0.030, u) });
    const handGeo = mergeMeshes([palm, ...fingers, thumb]);

    return {
      headUpper,
      jawLower,
      eyesWhite,
      eyesIris,
      eyesPupil,
      eyebrows,
      lipsUpper,
      lipsLower,
      hairMain,
      neckSkin,
      shirtTorso,
      shirtCollar,
      pelvisLegs,
      armSegmentGeo,
      forearmGeo,
      handGeo,
    };
  }

  // ==================== 2. DINING TABLE & MACRONUTRIENT 3D FOOD PROPS ====================
  function buildDiningTableAndFoods() {
    const tableY = -1.18;
    const tableZ = 1.56;
    const tableTop = buildBeveledBox(0.0, tableY, tableZ, 2.38, 0.075, 0.68, 0.04);
    const legPositions = [
      [-2.12, tableZ - 0.48], [ 2.12, tableZ - 0.48],
      [-2.12, tableZ + 0.48], [ 2.12, tableZ + 0.48],
    ];
    const legs = legPositions.map(([lx, lz]) =>
      buildSplineTube(createSpline([[lx, tableY - 0.04, lz], [lx, -3.72, lz]], 4), {
        rings: 6, radialSegs: 12, radiusFn: (u) => lerp(0.075, 0.055, u),
      })
    );
    const tableMesh = mergeMeshes([tableTop, ...legs]);

    // White ceramic dining plate geometry (centered at origin)
    const plateGeo = buildProfileLoft([
      { y: 0.00, rx: 0.28, rzF: 0.28, rzB: 0.28 },
      { y: 0.02, rx: 0.34, rzF: 0.34, rzB: 0.34 },
      { y: 0.06, rx: 0.42, rzF: 0.42, rzB: 0.42 },
      { y: 0.07, rx: 0.41, rzF: 0.41, rzB: 0.41 },
      { y: 0.03, rx: 0.31, rzF: 0.31, rzB: 0.31 },
    ], 32);

    // Exact 3D table station coordinates (cleanly reachable by right arm IK!)
    const plateY = tableY + 0.075;
    const stations = {
      karbonhidrat: [-0.94, plateY, 1.48],
      protein:      [-0.08, plateY, 1.46],
      yag:          [ 0.76, plateY, 1.46],
      su_mineral:   [-1.66, plateY, 1.38],
      karma:        [-0.08, plateY, 1.46],
    };

    // Plate 1: KARBONHİDRAT — Artisan Crusty Bread Loaf + Two Fresh Slices!
    const [cx, cy, cz] = stations.karbonhidrat;
    const carbLoaf = buildSculptedSphere({
      latSegs: 16, lonSegs: 22,
      center: [cx - 0.04, cy + 0.14, cz - 0.03],
      deformFn: (nx, ny, nz) => {
        // Golden rustic loaf with diagonal scoring creases on top
        let y = ny < 0 ? ny * 0.07 : ny * 0.135;
        const score = ny > 0.25 ? 0.014 * Math.sin((nx * 5.0 + nz * 3.0) * Math.PI) : 0;
        return [nx * 0.27, y - score, nz * 0.16];
      },
    });
    const carbSlices = mergeMeshes([
      buildBeveledBox(cx + 0.16, cy + 0.09, cz + 0.10, 0.11, 0.075, 0.028, 0.05),
      buildBeveledBox(cx + 0.06, cy + 0.08, cz + 0.16, 0.11, 0.070, 0.028, 0.05),
    ]);

    // Plate 2: PROTEİN — Seared Grilled Steak Fillet + Halved Boiled Egg!
    const [px, py, pz] = stations.protein;
    const proteinSteak = buildSculptedSphere({
      latSegs: 16, lonSegs: 24,
      center: [px - 0.07, py + 0.10, pz + 0.02],
      deformFn: (nx, ny, nz) => {
        const organic = 1.0 + 0.12 * Math.sin(nx * 3.2 + nz * 2.4);
        return [nx * 0.24 * organic, ny * 0.068, nz * 0.18 * organic];
      },
    });
    const proteinEggWhite = buildSculptedSphere({
      latSegs: 14, lonSegs: 18,
      center: [px + 0.17, py + 0.085, pz - 0.04],
      deformFn: (nx, ny, nz) => [nx * 0.11, ny * 0.052, nz * 0.145],
    });
    const proteinEggYolk = buildSculptedSphere({
      latSegs: 12, lonSegs: 16,
      center: [px + 0.17, py + 0.125, pz - 0.02],
      deformFn: (nx, ny, nz) => [nx * 0.058, ny * 0.042, nz * 0.062],
    });

    // Plate 3: YAĞ (LİPİT) — Butter Block + Halved Green Avocado with Pit + Olive Oil Bowl!
    const [fx, fy, fz] = stations.yag;
    const fatButter = buildBeveledBox(fx - 0.12, fy + 0.11, fz + 0.09, 0.13, 0.068, 0.085, 0.04);
    const fatAvocadoSkin = buildSculptedSphere({
      latSegs: 14, lonSegs: 18,
      center: [fx + 0.13, fy + 0.09, fz - 0.03],
      deformFn: (nx, ny, nz) => {
        const pear = lerp(1.15, 0.72, clamp((nz + 1) * 0.5, 0, 1));
        return [nx * 0.135 * pear, ny < 0 ? ny * 0.075 : ny * 0.03, nz * 0.185];
      },
    });
    const fatAvocadoFlesh = buildSculptedSphere({
      latSegs: 12, lonSegs: 16,
      center: [fx + 0.13, fy + 0.105, fz - 0.03],
      deformFn: (nx, ny, nz) => {
        const pear = lerp(1.12, 0.72, clamp((nz + 1) * 0.5, 0, 1));
        return [nx * 0.115 * pear, ny * 0.032, nz * 0.16];
      },
    });
    const fatAvocadoPit = buildSculptedSphere({
      latSegs: 12, lonSegs: 14,
      center: [fx + 0.13, fy + 0.138, fz - 0.06],
      deformFn: (nx, ny, nz) => [nx * 0.058, ny * 0.048, nz * 0.068],
    });
    const fatOilPool = buildSculptedSphere({
      latSegs: 10, lonSegs: 16,
      center: [fx - 0.13, fy + 0.075, fz - 0.11],
      deformFn: (nx, ny, nz) => [nx * 0.11, ny * 0.025, nz * 0.11],
    });

    // Water Glass (Su, Vitamin & Mineral)
    const [wx, wy, wz] = stations.su_mineral;
    const waterGlass = buildProfileLoft([
      { y: wy,        rx: 0.125, rzF: 0.125, rzB: 0.125, cx: wx, cz: wz },
      { y: wy + 0.36, rx: 0.155, rzF: 0.155, rzB: 0.155, cx: wx, cz: wz },
    ], 24, null, true, false);
    const waterLiquid = buildProfileLoft([
      { y: wy + 0.02, rx: 0.112, rzF: 0.112, rzB: 0.112, cx: wx, cz: wz },
      { y: wy + 0.28, rx: 0.136, rzF: 0.136, rzB: 0.136, cx: wx, cz: wz },
    ], 24, null, true, true);

    // Hand-held small bite mesh (unit-centered at [0,0,0] for dynamic attachment to right hand!)
    const biteChunkGeo = buildBeveledBox(0, 0, 0, 0.10, 0.075, 0.09, 0.06);

    const foodPickNodes = [
      { id: 'karbonhidrat', pos: [cx, cy + 0.12, cz], r: 0.44 },
      { id: 'protein',      pos: [px, py + 0.12, pz], r: 0.44 },
      { id: 'yag',          pos: [fx, fy + 0.12, fz], r: 0.44 },
      { id: 'su_mineral',   pos: [wx, wy + 0.18, wz], r: 0.28 },
    ];

    return {
      tableMesh,
      plateGeo,
      stations,
      carbLoaf,
      carbSlices,
      proteinSteak,
      proteinEggWhite,
      proteinEggYolk,
      fatButter,
      fatAvocadoSkin,
      fatAvocadoFlesh,
      fatAvocadoPit,
      fatOilPool,
      waterGlass,
      waterLiquid,
      biteChunkGeo,
      foodPickNodes,
    };
  }

  // ==================== 3. HIGH-FIDELITY DIGESTIVE ORGANS ====================
  function buildOrganismScene({ lite = false } = {}) {
    const human = buildRealisticHuman(lite);
    const dining = buildDiningTableAndFoods();

    // 1. AĞIZ (Oral cavity, upper/lower teeth arches, pink muscular tongue, salivary glands)
    const mouthSplinePts = [
      [0.0, 2.94, 0.72],
      [0.0, 2.94, 0.50],
      [0.0, 2.91, 0.26],
      [0.0, 2.86, 0.04],
    ];
    const mouthCavity = buildSplineTube(createSpline(mouthSplinePts, 10), {
      rings: 22, radialSegs: 20,
      radiusFn: (u) => [lerp(0.22, 0.15, u), lerp(0.16, 0.13, u)],
      capStart: false, capEnd: false,
    });
    const tongue = buildSculptedSphere({
      latSegs: 16, lonSegs: 22,
      center: [0.0, 2.85, 0.42],
      deformFn: (nx, ny, nz) => [nx * 0.16, ny * 0.072, nz * 0.26],
    });
    const salivaryMesh = mergeMeshes([
      buildSculptedSphere({ latSegs: 14, lonSegs: 18, center: [ 0.44, 2.96, 0.14], deformFn: (nx, ny, nz) => { const l = 1 + 0.14 * Math.sin(nx * 7) * Math.cos(ny * 7); return [nx * 0.10 * l, ny * 0.15 * l, nz * 0.11 * l]; } }),
      buildSculptedSphere({ latSegs: 14, lonSegs: 18, center: [-0.44, 2.96, 0.14], deformFn: (nx, ny, nz) => { const l = 1 + 0.14 * Math.sin(nx * 7) * Math.cos(ny * 7); return [nx * 0.10 * l, ny * 0.15 * l, nz * 0.11 * l]; } }),
      buildSculptedSphere({ latSegs: 12, lonSegs: 16, center: [ 0.20, 2.71, 0.30], deformFn: (nx, ny, nz) => [nx * 0.095, ny * 0.075, nz * 0.11] }),
      buildSculptedSphere({ latSegs: 12, lonSegs: 16, center: [-0.20, 2.71, 0.30], deformFn: (nx, ny, nz) => [nx * 0.095, ny * 0.075, nz * 0.11] }),
    ]);

    function buildTeethArch(yPos) {
      const teethMeshes = [];
      const count = 8;
      for (let i = 0; i < count; i++) {
        const a = lerp(-0.92, 0.92, i / (count - 1));
        const tx = Math.sin(a) * 0.20;
        const tz = 0.46 + Math.cos(a) * 0.23;
        teethMeshes.push(buildSculptedSphere({
          latSegs: 8, lonSegs: 10,
          center: [tx, yPos, tz],
          deformFn: (nx, ny, nz) => [nx * 0.034, ny * 0.044, nz * 0.030],
        }));
      }
      return mergeMeshes(teethMeshes);
    }
    const teethUpper = buildTeethArch(3.00);
    const teethLower = buildTeethArch(2.86);
    const mouthMesh = mergeMeshes([mouthCavity, tongue]);

    // 2. YUTAK (Pharynx)
    const pharynxPts = [
      [0.0, 2.86, 0.04],
      [0.0, 2.66, -0.02],
      [0.0, 2.42, -0.06],
      [0.0, 2.18, -0.08],
    ];
    const pharynxMesh = buildSplineTube(createSpline(pharynxPts, 12), {
      rings: 22, radialSegs: 20,
      radiusFn: (u) => [lerp(0.155, 0.112, u), lerp(0.135, 0.108, u)],
    });

    // 3. YEMEK BORUSU (Esophagus)
    const esophagusPts = [
      [0.0,  2.18, -0.08],
      [0.0,  1.65, -0.09],
      [0.01, 1.15, -0.07],
      [0.04, 0.68, -0.03],
      [0.14, 0.30,  0.04],
    ];
    const esophagusMesh = buildSplineTube(createSpline(esophagusPts, 16), {
      rings: 60, radialSegs: 22,
      radiusFn: (u) => {
        const base = 0.102 + 0.012 * Math.sin(u * Math.PI);
        return [base, base * 0.94];
      },
    });

    // 4. MİDE (Anatomical J-shaped Stomach with Fundus, Greater/Lesser Curvature, Antrum & Pylorus)
    const stomachPts = [
      [0.14,  0.30, 0.04],
      [0.36,  0.26, 0.12],
      [0.64,  0.14, 0.22],
      [0.72, -0.14, 0.26],
      [0.48, -0.44, 0.24],
      [0.18, -0.48, 0.17],
      [0.00, -0.44, 0.11],
    ];
    const stomachMesh = buildSplineTube(createSpline(stomachPts, 16), {
      rings: lite ? 44 : 68, radialSegs: lite ? 18 : 30,
      radiusFn: (u) => {
        const swell = Math.sin(Math.pow(u, 0.82) * Math.PI);
        const r = 0.11 + 0.34 * Math.pow(swell, 1.12);
        return [r * 1.08, r * 0.88];
      },
      crossSectionFn: (angle, u, rx, ry) => {
        const rugae = 1 + 0.028 * Math.sin(angle * 6 + u * 14);
        const greaterBulge = Math.sin(u * Math.PI) * 0.11 * Math.max(0, Math.cos(angle));
        const fundusBulge = 0.12 * Math.pow(Math.max(0, -Math.sin(angle)), 2) *
          Math.exp(-Math.pow((u - 0.29) / 0.20, 2));
        return [(Math.cos(angle) * rx + greaterBulge) * rugae, (Math.sin(angle) * ry - fundusBulge) * rugae];
      },
    });

    // 5. KARACİĞER (High-fidelity two-lobed wedge liver with sharp inferior border & falciform groove)
    const liverRightLobe = buildSculptedSphere({
      latSegs: 28, lonSegs: 38,
      center: [-0.62, 0.18, 0.20],
      deformFn: (nx, ny, nz) => {
        let x = nx * 0.69;
        let y = ny * 0.47;
        let z = nz * 0.40;
        if (ny < 0) {
          y *= 0.70 + 0.40 * clamp(-nx, 0, 1);
          y += 0.25 * clamp(nx, 0, 1);
        }
        if (ny > 0) {
          y *= 1.09 - 0.16 * clamp(nx, 0, 1);
        }
        // Subtle anatomical falciform ligament notch near medial edge
        if (nx > 0.55 && nz > 0.25) {
          z -= 0.055 * Math.exp(-Math.pow((nx - 0.72) / 0.12, 2));
        }
        z -= 0.12 * nx * nx;
        return [x, y, z];
      },
    });
    const liverLeftLobe = buildSculptedSphere({
      latSegs: 20, lonSegs: 28,
      center: [-0.02, 0.36, 0.25],
      deformFn: (nx, ny, nz) => {
        let x = nx * 0.45;
        let y = ny * 0.24 * (1 - 0.36 * clamp(nx, 0, 1));
        let z = nz * 0.25;
        if (ny < 0) y += 0.08 * clamp(nx, 0, 1);
        return [x, y, z];
      },
    });
    const liverMesh = mergeMeshes([liverRightLobe, liverLeftLobe]);

    // 6. SAFRA KESESİ & SAFRA KANALI (Gallbladder + Hepatic & Common Bile Duct entering Duodenum)
    const gallbladderSac = buildSculptedSphere({
      latSegs: 18, lonSegs: 24,
      center: [-0.46, -0.18, 0.34],
      deformFn: (nx, ny, nz) => {
        const taper = lerp(1.18, 0.48, clamp((nx + 1) * 0.5, 0, 1));
        return [nx * 0.21, ny * 0.13 * taper, nz * 0.13 * taper];
      },
    });
    const bileDuctPts = [
      [-0.32, -0.18, 0.28],
      [-0.20, -0.26, 0.18],
      [-0.16, -0.44, 0.12],
      [-0.16, -0.66, 0.08],
    ];
    const bileDuctSpline = createSpline(bileDuctPts, 14);
    const bileDuctMesh = buildSplineTube(bileDuctSpline, { rings: 28, radialSegs: 12, radiusFn: () => 0.028 });
    const hepaticDuctMesh = buildSplineTube(createSpline([[-0.36, 0.06, 0.18], [-0.22, -0.14, 0.17], [-0.18, -0.32, 0.14]], 10), {
      rings: 18, radialSegs: 10, radiusFn: () => 0.024,
    });
    const gallbladderMesh = mergeMeshes([gallbladderSac, bileDuctMesh, hepaticDuctMesh]);

    // 7. PANKREAS & PANKREAS KANALI (Golden lobulated pancreas tucked under stomach -> Duodenum)
    const pancreasPts = [
      [-0.08, -0.72,  0.04],
      [ 0.12, -0.66,  0.02],
      [ 0.36, -0.60,  0.00],
      [ 0.62, -0.52, -0.02],
      [ 0.78, -0.44, -0.05],
    ];
    const pancreasBody = buildSplineTube(createSpline(pancreasPts, 14), {
      rings: 42, radialSegs: 18,
      radiusFn: (u) => [lerp(0.18, 0.065, Math.pow(u, 0.9)), lerp(0.14, 0.055, Math.pow(u, 0.9))],
      crossSectionFn: (angle, u, rx, ry) => {
        const lobule = 1 + 0.13 * Math.sin(u * 42) * Math.cos(angle * 4) + 0.08 * Math.sin(angle * 6 + u * 24);
        return [Math.cos(angle) * rx * lobule, Math.sin(angle) * ry * lobule];
      },
    });
    const pancreaticDuctPts = [
      [ 0.66, -0.50, 0.03],
      [ 0.36, -0.60, 0.06],
      [ 0.10, -0.67, 0.07],
      [-0.14, -0.68, 0.08],
    ];
    const pancreaticDuctSpline = createSpline(pancreaticDuctPts, 14);
    const pancreaticDuctMesh = buildSplineTube(pancreaticDuctSpline, { rings: 24, radialSegs: 10, radiusFn: () => 0.025 });
    const pancreasMesh = mergeMeshes([pancreasBody, pancreaticDuctMesh]);

    // 8. İNCE BAĞIRSAK (C-shaped Duodenum + Coiled Jejunum & Ileum)
    const ileocecalJunction = [-0.96, -2.38, 0.14];
    const smallIntestinePts = [
      [ 0.00, -0.44, 0.11],
      [-0.16, -0.54, 0.09],
      [-0.20, -0.72, 0.08],
      [-0.08, -0.92, 0.10],
      [ 0.24, -0.98, 0.14],
      [ 0.64, -1.10, 0.20],
      [ 0.68, -1.26, 0.28],
      [ 0.20, -1.24, 0.34],
      [-0.38, -1.16, 0.28],
      [-0.68, -1.28, 0.22],
      [-0.64, -1.46, 0.30],
      [-0.10, -1.44, 0.36],
      [ 0.48, -1.42, 0.30],
      [ 0.70, -1.58, 0.22],
      [ 0.52, -1.72, 0.34],
      [-0.08, -1.66, 0.38],
      [-0.62, -1.66, 0.28],
      [-0.68, -1.86, 0.22],
      [-0.24, -1.92, 0.36],
      [ 0.36, -1.86, 0.34],
      [ 0.68, -1.98, 0.24],
      [ 0.52, -2.16, 0.32],
      [ 0.00, -2.14, 0.36],
      [-0.48, -2.08, 0.30],
      [-0.64, -2.24, 0.22],
      [-0.22, -2.36, 0.26],
      [ 0.28, -2.34, 0.22],
      [-0.18, -2.28, 0.14],
      [-0.62, -2.26, 0.14],
      ileocecalJunction,
    ];
    const smallSpline = createSpline(smallIntestinePts, 12);
    const duodenumEndPoint = 4;
    const duodenumEnd = smallSpline.cumLen[duodenumEndPoint * 12] / smallSpline.length;
    function smallRadius(u) {
      return lerp(0.112, 0.094, u) * (1 + 0.06 * Math.sin(u * 140));
    }
    const duodenumMesh = buildSplineTube({ sampleAt: u => smallSpline.sampleAt(u * duodenumEnd) }, {
      rings: lite ? 18 : 30, radialSegs: lite ? 10 : 18, radiusFn: u => smallRadius(u * duodenumEnd), capEnd: false,
    });
    const smallIntestineMesh = buildSplineTube({ sampleAt: u => smallSpline.sampleAt(lerp(duodenumEnd, 1, u)) }, {
      rings: lite ? 136 : 210, radialSegs: lite ? 10 : 18,
      radiusFn: u => smallRadius(lerp(duodenumEnd, 1, u)), capStart: false,
    });

    // 9. KALIN BAĞIRSAK (Cecum + Appendix + Haustrated Colon)
    const largeIntestinePts = [
      ileocecalJunction,
      [-1.02, -2.02,  0.13],
      [-1.04, -1.52,  0.13],
      [-0.98, -1.04,  0.16],
      [-0.62, -0.88,  0.32],
      [ 0.00, -0.98,  0.38],
      [ 0.62, -0.86,  0.32],
      [ 0.98, -0.98,  0.16],
      [ 1.04, -1.50,  0.12],
      [ 1.00, -2.04,  0.12],
      [ 0.88, -2.42,  0.10],
      [ 0.48, -2.62,  0.08],
      [ 0.12, -2.64,  0.02],
      [ 0.00, -2.84, -0.02],
    ];
    const colonTube = buildSplineTube(createSpline(largeIntestinePts, 14), {
      rings: lite ? 105 : 150, radialSegs: lite ? 12 : 22,
      radiusFn: (u) => (0.155 + 0.036 * Math.abs(Math.sin(u * Math.PI * 26))) * lerp(1.08, 0.88, u),
      crossSectionFn: (angle, u, rx, ry) => {
        const taenia = 1 - 0.09 * Math.pow(Math.abs(Math.cos(angle * 1.5)), 4);
        return [Math.cos(angle) * rx * taenia, Math.sin(angle) * ry * taenia];
      },
    });
    const appendixMesh = buildSplineTube(createSpline([[-0.96, -2.44, 0.14], [-0.98, -2.62, 0.14], [-0.86, -2.74, 0.16], [-0.78, -2.70, 0.18]], 8), {
      rings: 18, radialSegs: 12, radiusFn: (u) => lerp(0.046, 0.026, u),
    });
    const largeIntestineMesh = mergeMeshes([colonTube, appendixMesh]);

    // 10. REKTUM & ANÜS
    const anusPts = [
      [0.00, -2.84, -0.02],
      [0.00, -3.02, -0.02],
      [0.00, -3.22, -0.02],
      [0.00, -3.40, -0.02],
    ];
    const anusMesh = buildSplineTube(createSpline(anusPts, 10), {
      rings: 24, radialSegs: 18,
      radiusFn: (u) => u < 0.65 ? lerp(0.135, 0.155, Math.sin((u / 0.65) * Math.PI)) : lerp(0.125, 0.072, (u - 0.65) / 0.35),
    });

    // ==================== MASTER CONTINUOUS FOOD BOLUS PATH ====================
    const bolusSegments = [
      { id: 'agiz',           pts: mouthSplinePts },
      { id: 'yutak',          pts: pharynxPts },
      { id: 'yemek_borusu',   pts: esophagusPts },
      { id: 'mide',           pts: stomachPts },
      { id: 'ince_bagirsak',  pts: smallIntestinePts },
      { id: 'kalin_bagirsak', pts: largeIntestinePts },
      { id: 'anus',           pts: anusPts },
    ];
    const masterPts = [];
    const segIndexRanges = [];
    for (let s = 0; s < bolusSegments.length; s++) {
      const seg = bolusSegments[s];
      const startPtIdx = masterPts.length === 0 ? 0 : masterPts.length - 1;
      for (let i = 0; i < seg.pts.length; i++) {
        if (s > 0 && i === 0) continue;
        masterPts.push(seg.pts[i]);
      }
      segIndexRanges.push({ id: seg.id, startPtIdx, endPtIdx: masterPts.length - 1 });
    }
    const masterSpline = createSpline(masterPts, 12);
    const samplesPerSeg = 12;
    const totalLen = masterSpline.length;
    const canalRanges = {};
    for (const r of segIndexRanges) {
      const s0 = r.startPtIdx * samplesPerSeg;
      const s1 = r.endPtIdx * samplesPerSeg;
      canalRanges[r.id] = {
        t0: masterSpline.cumLen[Math.min(s0, masterSpline.cumLen.length - 1)] / totalLen,
        t1: masterSpline.cumLen[Math.min(s1, masterSpline.cumLen.length - 1)] / totalLen,
      };
    }
    const duodSampleIdx = (segIndexRanges[4].startPtIdx + 2) * samplesPerSeg;
    const duodenumT = masterSpline.cumLen[Math.min(duodSampleIdx, masterSpline.cumLen.length - 1)] / totalLen;
    const duodenumEndT = masterSpline.cumLen[(segIndexRanges[4].startPtIdx + duodenumEndPoint) * samplesPerSeg] / totalLen;

    const pickNodes = [
      { id: 'agiz',           pos: [0.0, 2.92, 0.50],   r: 0.44 },
      { id: 'yutak',          pos: [0.0, 2.52, -0.02],  r: 0.34 },
      { id: 'yemek_borusu',   pos: [0.02, 1.55, -0.07], r: 0.28 },
      { id: 'yemek_borusu',   pos: [0.04, 0.90, -0.04], r: 0.28 },
      { id: 'karaciger',      pos: [-0.62, 0.20, 0.22], r: 0.58 },
      { id: 'karaciger',      pos: [-0.12, 0.36, 0.26], r: 0.36 },
      { id: 'karaciger',      pos: [-0.46, -0.18, 0.34], r: 0.26 },
      { id: 'mide',           pos: [0.56, 0.04, 0.24],  r: 0.46 },
      { id: 'mide',           pos: [0.34, -0.34, 0.22], r: 0.36 },
      { id: 'pankreas',       pos: [0.22, -0.64, 0.04], r: 0.28 },
      { id: 'pankreas',       pos: [0.56, -0.52, -0.01], r: 0.24 },
      { id: 'ince_bagirsak',  pos: [0.0, -1.66, 0.32],  r: 0.62 },
      { id: 'ince_bagirsak',  pos: [-0.36, -1.56, 0.30], r: 0.42 },
      { id: 'ince_bagirsak',  pos: [0.36, -1.70, 0.30], r: 0.42 },
      { id: 'kalin_bagirsak', pos: [-1.00, -1.62, 0.14], r: 0.32 },
      { id: 'kalin_bagirsak', pos: [0.0, -0.94, 0.36],  r: 0.30 },
      { id: 'kalin_bagirsak', pos: [1.00, -1.62, 0.12], r: 0.32 },
      { id: 'kalin_bagirsak', pos: [0.50, -2.56, 0.08], r: 0.28 },
      { id: 'anus',           pos: [0.0, -3.14, -0.02], r: 0.34 },
    ];

    const labelAnchors = {
      agiz:           [ 0.38,  2.96, 0.66],
      yutak:          [ 0.24,  2.54, 0.06],
      yemek_borusu:   [ 0.24,  1.32, 0.06],
      karaciger:      [-0.95,  0.34, 0.45],
      mide:           [ 0.92,  0.04, 0.38],
      pankreas:       [ 0.72, -0.60, 0.18],
      ince_bagirsak:  [ 0.00, -1.70, 0.56],
      kalin_bagirsak: [-1.18, -1.78, 0.26],
      anus:           [ 0.26, -3.22, 0.16],
    };

    const foodLabelAnchors = {
      karbonhidrat: [dining.stations.karbonhidrat[0], dining.stations.karbonhidrat[1] + 0.38, dining.stations.karbonhidrat[2]],
      protein:      [dining.stations.protein[0],      dining.stations.protein[1] + 0.38,      dining.stations.protein[2]],
      yag:          [dining.stations.yag[0],          dining.stations.yag[1] + 0.38,          dining.stations.yag[2]],
      su_mineral:   [dining.stations.su_mineral[0],   dining.stations.su_mineral[1] + 0.44,   dining.stations.su_mineral[2]],
    };

    return {
      human,
      dining,
      meshes: {
        agiz: mouthMesh,
        salivary: salivaryMesh,
        teethUpper,
        teethLower,
        yutak: pharynxMesh,
        yemek_borusu: esophagusMesh,
        mide: stomachMesh,
        karaciger: liverMesh,
        gallbladder: gallbladderMesh,
        pankreas: pancreasMesh,
        ince_bagirsak: smallIntestineMesh,
        duodenum: duodenumMesh,
        kalin_bagirsak: largeIntestineMesh,
        anus: anusMesh,
      },
      masterSpline,
      bileDuctSpline,
      pancreaticDuctSpline,
      canalRanges,
      duodenumT,
      duodenumEndT,
      pickNodes,
      labelAnchors,
      foodLabelAnchors,
    };
  }

  // ==================== SCENE 2: 3D VILLUS MICROSCOPE ====================
  function buildVillusScene({ lite = false } = {}) {
    const baseSlab = buildSculptedSphere({
      latSegs: lite ? 12 : 20, lonSegs: lite ? 22 : 32,
      center: [0, -1.40, 0],
      deformFn: (nx, ny, nz) => [nx * 3.1, ny * 0.14 - 0.15 * (nx * nx), nz * 2.3],
    });
    const villusList = [];
    const redCapillaries = [];
    const blueCapillaries = [];
    const lymphVessels = [];
    const heroCapillaryVilli = [];
    const absorptionPaths = [];
    const rows = lite ? 3 : 5, cols = lite ? 5 : 7;
    const heroRow = Math.floor(rows / 2);
    const heroColumn = Math.floor(cols / 2);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const fx = (c / (cols - 1) - 0.5) * 4.4 + ((r % 2) * 0.32 - 0.16);
        const fz = (r / (rows - 1) - 0.5) * 3.1;
        if (Math.hypot(fx * 0.8, fz) > 2.35) continue;
        const baseY = -0.96 - 0.04 * (fx * fx);
        const h = 1.48 + 0.24 * Math.sin(r * 2.1 + c * 1.7);
        const leanX = Math.sin(r * 1.3 + c * 2.2) * 0.14;
        const leanZ = Math.cos(r * 2.4 + c * 1.1) * 0.12;
        const vPts = [
          [fx, baseY, fz],
          [fx + leanX * 0.4, baseY + h * 0.45, fz + leanZ * 0.4],
          [fx + leanX * 0.85, baseY + h * 0.82, fz + leanZ * 0.85],
          [fx + leanX, baseY + h, fz + leanZ],
        ];
        const vMesh = buildSplineTube(createSpline(vPts, 8), {
          rings: lite ? 12 : 18, radialSegs: lite ? 9 : 14,
          radiusFn: (u) => u > 0.84 ? 0.22 * Math.sqrt(Math.max(0.02, 1 - Math.pow((u - 0.84) / 0.16, 2))) : lerp(0.27, 0.22, u),
        });
        if (r === heroRow && Math.abs(c - heroColumn) <= 1) {
          heroCapillaryVilli.push(vMesh);
          const capillaryTip = [fx + leanX * 0.9, baseY + h * 0.88, fz + leanZ * 0.9];
          const bloodBranch = [
            capillaryTip,
            [fx + 0.08 + leanX * 0.5, baseY + h * 0.52, fz - 0.06 + leanZ * 0.5],
            [fx + 0.10, -1.20, -0.26],
          ];
          const lymphBranch = [
            [fx - 0.01 + leanX * 0.76, baseY + h * 0.73, fz + 0.05 + leanZ * 0.75],
            [fx - 0.02 + leanX * 0.34, baseY + h * 0.31, fz + 0.10],
            [fx - 0.01, -1.14, 0.58],
          ];
          redCapillaries.push(buildSplineTube(createSpline([
            [fx - 0.11, -1.19, 0.20],
            [fx - 0.09 + leanX * 0.5, baseY + h * 0.55, fz - 0.02 + leanZ * 0.5],
            capillaryTip,
          ], 8), { rings: 16, radialSegs: 8, radiusFn: () => 0.036 }));
          blueCapillaries.push(buildSplineTube(createSpline(bloodBranch, 8), { rings: 16, radialSegs: 8, radiusFn: () => 0.036 }));
          lymphVessels.push(buildSplineTube(createSpline(lymphBranch, 8), {
            rings: 16, radialSegs: 8, radiusFn: u => lerp(0.035, 0.066, Math.min(u * 4, 1)),
          }));
          absorptionPaths.push({
            blood: createSpline([...bloodBranch, [2.8, -1.20, -0.26]], 12),
            lymph: createSpline([...lymphBranch, [-2.8, -1.14, 0.58]], 12),
          });
        } else {
          villusList.push(vMesh);
        }
      }
    }
    const addBaseVessel = (list, y, z, radius) => list.push(buildSplineTube(
      createSpline([[-2.8, y, z], [2.8, y, z]], 8),
      { rings: 4, radialSegs: 12, radiusFn: () => radius },
    ));
    addBaseVessel(redCapillaries, -1.19, 0.20, 0.088);
    addBaseVessel(blueCapillaries, -1.20, -0.26, 0.088);
    addBaseVessel(lymphVessels, -1.14, 0.58, 0.11);

    return {
      floorMesh: baseSlab,
      villiMesh: mergeMeshes(villusList),
      heroVilliMesh: mergeMeshes(heroCapillaryVilli),
      redCapillaryMesh: mergeMeshes(redCapillaries),
      blueCapillaryMesh: mergeMeshes(blueCapillaries),
      lymphMesh: mergeMeshes(lymphVessels),
      absorptionPaths,
    };
  }

  // ==================== PRIMITIVES FOR PARTICLES & MOLECULES ====================
  function buildUnitSphere(lat = 12, lon = 16) {
    return buildSculptedSphere({ latSegs: lat, lonSegs: lon, center: [0, 0, 0], deformFn: (nx, ny, nz) => [nx, ny, nz] });
  }

  function buildHexPrism() {
    const sides = 6, h = 0.45, r = 1.0;
    const positions = [0, h, 0, 0, -h, 0];
    const uvs = [0.5, 0.5, 0.5, 0.5];
    const indices = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      positions.push(x, h, z, x, -h, z);
      uvs.push(0.5 + x * 0.5, 0.5 + z * 0.5, 0.5 + x * 0.5, 0.5 + z * 0.5);
    }
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      const t0 = 2 + i * 2, b0 = t0 + 1, t1 = 2 + next * 2, b1 = t1 + 1;
      indices.push(0, t0, t1, 1, b1, b0, t0, b1, b0, t0, t1, b1);
    }
    const posArr = new Float32Array(positions);
    const idxArr = new Uint32Array(indices);
    return { positions: posArr, normals: computeSmoothNormals(posArr, idxArr), uvs: new Float32Array(uvs), indices: idxArr };
  }

  function buildRoundedCube() {
    return buildSculptedSphere({
      latSegs: 12, lonSegs: 16, center: [0, 0, 0],
      deformFn: (nx, ny, nz) => {
        const s = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.55);
        return [s(nx) * 0.95, s(ny) * 0.72, s(nz) * 0.95];
      },
    });
  }

  return {
    buildOrganismScene,
    buildVillusScene,
    buildUnitSphere,
    buildHexPrism,
    buildRoundedCube,
  };
})();
