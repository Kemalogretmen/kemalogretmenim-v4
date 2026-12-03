// math3d.js — 3D Vector, Matrix, Spline, Raycasting & Two-Bone IK Solver

const Math3D = (() => {
  const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  const Vec3 = {
    create: (x = 0, y = 0, z = 0) => [x, y, z],
    clone: (a) => [a[0], a[1], a[2]],
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    scale: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    lerp: (a, b, t) => [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t,
    ],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ],
    len: (a) => Math.hypot(a[0], a[1], a[2]),
    dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
    normalize: (a) => {
      const l = Math.hypot(a[0], a[1], a[2]);
      return l > 1e-8 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0];
    },
  };

  const Mat4 = {
    identity: () => new Float32Array([
      1, 0, 0, 0,
      0, 1, 0, 0,
      0, 0, 1, 0,
      0, 0, 0, 1,
    ]),
    multiply: (a, b) => {
      const out = new Float32Array(16);
      for (let c = 0; c < 4; c++) {
        const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
        out[c * 4]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
        out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
        out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
        out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
      }
      return out;
    },
    perspective: (fovRad, aspect, near, far) => {
      const f = 1.0 / Math.tan(fovRad * 0.5);
      const nf = 1.0 / (near - far);
      const out = new Float32Array(16);
      out[0] = f / aspect;
      out[5] = f;
      out[10] = (far + near) * nf;
      out[11] = -1;
      out[14] = 2 * far * near * nf;
      return out;
    },
    lookAt: (eye, target, up) => {
      const z = Vec3.normalize(Vec3.sub(eye, target));
      const x = Vec3.normalize(Vec3.cross(up, z));
      const y = Vec3.cross(z, x);
      return new Float32Array([
        x[0], y[0], z[0], 0,
        x[1], y[1], z[1], 0,
        x[2], y[2], z[2], 0,
        -Vec3.dot(x, eye), -Vec3.dot(y, eye), -Vec3.dot(z, eye), 1,
      ]);
    },
    translate: (x, y, z) => new Float32Array([
      1, 0, 0, 0,
      0, 1, 0, 0,
      0, 0, 1, 0,
      x, y, z, 1,
    ]),
    scale: (x, y, z) => new Float32Array([
      x, 0, 0, 0,
      0, y, 0, 0,
      0, 0, z, 0,
      0, 0, 0, 1,
    ]),
    rotateX: (rad) => {
      const c = Math.cos(rad), s = Math.sin(rad);
      return new Float32Array([
        1, 0, 0, 0,
        0, c, s, 0,
        0, -s, c, 0,
        0, 0, 0, 1,
      ]);
    },
    rotateY: (rad) => {
      const c = Math.cos(rad), s = Math.sin(rad);
      return new Float32Array([
        c, 0, -s, 0,
        0, 1, 0, 0,
        s, 0, c, 0,
        0, 0, 0, 1,
      ]);
    },
    rotateZ: (rad) => {
      const c = Math.cos(rad), s = Math.sin(rad);
      return new Float32Array([
        c, s, 0, 0,
        -s, c, 0, 0,
        0, 0, 1, 0,
        0, 0, 0, 1,
      ]);
    },
    // Build a transform aligning canonical Y-axis [0..1] limb geometry from pA to pB
    fromSegment: (pA, pB, rx = 1, rz = 1) => {
      const dir = Vec3.sub(pB, pA);
      const len = Vec3.len(dir);
      if (len < 1e-6) return Mat4.translate(pA[0], pA[1], pA[2]);
      const yAxis = Vec3.scale(dir, 1 / len);
      const upHint = Math.abs(yAxis[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
      const xAxis = Vec3.normalize(Vec3.cross(yAxis, upHint));
      const zAxis = Vec3.normalize(Vec3.cross(xAxis, yAxis));
      return new Float32Array([
        xAxis[0] * rx,  xAxis[1] * rx,  xAxis[2] * rx,  0,
        yAxis[0] * len, yAxis[1] * len, yAxis[2] * len, 0,
        zAxis[0] * rz,  zAxis[1] * rz,  zAxis[2] * rz,  0,
        pA[0],          pA[1],          pA[2],          1,
      ]);
    },
    // Build an oriented frame at origin with basis vectors
    fromBasis: (origin, xAxis, yAxis, zAxis, scale = 1) => new Float32Array([
      xAxis[0] * scale, xAxis[1] * scale, xAxis[2] * scale, 0,
      yAxis[0] * scale, yAxis[1] * scale, yAxis[2] * scale, 0,
      zAxis[0] * scale, zAxis[1] * scale, zAxis[2] * scale, 0,
      origin[0],        origin[1],        origin[2],        1,
    ]),
    transformPoint: (m, p) => {
      const x = p[0], y = p[1], z = p[2];
      const w = m[3] * x + m[7] * y + m[11] * z + m[15];
      return [
        (m[0] * x + m[4] * y + m[8]  * z + m[12]) / (w || 1),
        (m[1] * x + m[5] * y + m[9]  * z + m[13]) / (w || 1),
        (m[2] * x + m[6] * y + m[10] * z + m[14]) / (w || 1),
        w,
      ];
    },
    normalMat3: (m) => {
      // Exact transpose(inverse(upper3x3(m))) in WebGL column-major order
      const c0 = [m[0], m[1], m[2]];
      const c1 = [m[4], m[5], m[6]];
      const c2 = [m[8], m[9], m[10]];
      const r0 = Vec3.cross(c1, c2);
      const r1 = Vec3.cross(c2, c0);
      const r2 = Vec3.cross(c0, c1);
      const det = Vec3.dot(c0, r0);
      if (Math.abs(det) < 1e-8) {
        return new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
      }
      const invDet = 1.0 / det;
      return new Float32Array([
        r0[0] * invDet, r0[1] * invDet, r0[2] * invDet,
        r1[0] * invDet, r1[1] * invDet, r1[2] * invDet,
        r2[0] * invDet, r2[1] * invDet, r2[2] * invDet,
      ]);
    },
  };

  // Analytical 2-Bone 3D Inverse Kinematics for realistic human arm articulation
  function solveTwoBoneIK(shoulder, target, upperLen, lowerLen, poleDir) {
    const toTarget = Vec3.sub(target, shoulder);
    const rawDist = Vec3.len(toTarget);
    const maxReach = (upperLen + lowerLen) * 0.992;
    const minReach = Math.abs(upperLen - lowerLen) + 0.08;
    const dist = clamp(rawDist, minReach, maxReach);
    const dir = rawDist > 1e-6 ? Vec3.scale(toTarget, 1 / rawDist) : [0, -1, 0];
    const clampedTarget = Vec3.add(shoulder, Vec3.scale(dir, dist));

    const cosA = clamp((upperLen * upperLen + dist * dist - lowerLen * lowerLen) / (2 * upperLen * dist), -1, 1);
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

    const poleProj = Vec3.dot(poleDir, dir);
    let bendAxis = Vec3.sub(poleDir, Vec3.scale(dir, poleProj));
    if (Vec3.len(bendAxis) < 1e-4) bendAxis = [0, -1, 0];
    bendAxis = Vec3.normalize(bendAxis);

    const elbow = Vec3.add(
      shoulder,
      Vec3.add(Vec3.scale(dir, upperLen * cosA), Vec3.scale(bendAxis, upperLen * sinA))
    );
    return { shoulder, elbow, wrist: clampedTarget };
  }

  // Catmull-Rom 3D Spline with uniform arc-length lookup
  function createSpline(points, samplesPerSegment = 18) {
    const n = points.length;
    if (n < 2) {
      return {
        points: points.slice(),
        length: 0,
        sampleAt: () => ({ pos: points[0] || [0, 0, 0], tangent: [0, -1, 0] }),
      };
    }

    function catmull(p0, p1, p2, p3, t) {
      const t2 = t * t;
      const t3 = t2 * t;
      return [
        0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
        0.5 * ((2 * p1[2]) + (-p0[2] + p2[2]) * t + (2 * p0[2] - 5 * p1[2] + 4 * p2[2] - p3[2]) * t2 + (-p0[2] + 3 * p1[2] - 3 * p2[2] + p3[2]) * t3),
      ];
    }

    const sampled = [];
    const cumLen = [0];
    let totalLen = 0;

    for (let i = 0; i < n - 1; i++) {
      const p0 = points[Math.max(0, i - 1)];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[Math.min(n - 1, i + 2)];
      const startJ = i === 0 ? 0 : 1;
      for (let j = startJ; j <= samplesPerSegment; j++) {
        const pt = catmull(p0, p1, p2, p3, j / samplesPerSegment);
        if (sampled.length > 0) {
          totalLen += Vec3.dist(sampled[sampled.length - 1], pt);
          cumLen.push(totalLen);
        }
        sampled.push(pt);
      }
    }

    function sampleAt(u) {
      const cu = clamp(u, 0, 1);
      const targetDist = cu * totalLen;
      let lo = 0, hi = cumLen.length - 1;
      while (lo < hi - 1) {
        const mid = (lo + hi) >> 1;
        if (cumLen[mid] <= targetDist) lo = mid;
        else hi = mid;
      }
      const segLen = cumLen[hi] - cumLen[lo];
      const frac = segLen > 1e-6 ? (targetDist - cumLen[lo]) / segLen : 0;
      const pos = Vec3.lerp(sampled[lo], sampled[hi], frac);
      const prev = sampled[Math.max(0, lo - 1)];
      const next = sampled[Math.min(sampled.length - 1, hi + 1)];
      const tangent = Vec3.normalize(Vec3.sub(next, prev));
      return { pos, tangent };
    }

    return { points: sampled, cumLen, length: totalLen, sampleAt };
  }

  function rayPointDist(rayOrigin, rayDir, pt) {
    const v = Vec3.sub(pt, rayOrigin);
    const t = Math.max(0, Vec3.dot(v, rayDir));
    const closest = Vec3.add(rayOrigin, Vec3.scale(rayDir, t));
    return { dist: Vec3.dist(closest, pt), t };
  }

  return { clamp, lerp, smoothstep, Vec3, Mat4, solveTwoBoneIK, createSpline, rayPointDist };
})();
