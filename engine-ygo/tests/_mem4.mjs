const H = new Uint8Array(16 << 20); for (let i = 0; i < 2.4e6; i++) H[i] = (i & 255) || 1;
const V = new Int32Array(H.buffer);
const top8 = () => { let i = V.length - 8; while (i > 0 && (V[i] | V[i+1] | V[i+2] | V[i+3] | V[i+4] | V[i+5] | V[i+6] | V[i+7]) === 0) i -= 8; i += 7; while (i > 0 && V[i] === 0) i--; return (i + 1) * 4; };
let ZT = H.length;
const snapNew = () => { const t = top8(); ZT = t; return H.slice(0, t); };
const loadNew = m => { H.set(m); if (ZT > m.length) H.fill(0, m.length, ZT); ZT = m.length; };
let t = performance.now(); for (let k = 0; k < 300; k++) loadNew(snapNew()); console.log('new ms per snap+load', ((performance.now() - t) / 300).toFixed(2));
t = performance.now(); for (let k = 0; k < 300; k++) H.set(H.slice()); console.log('old ms per snap+load', ((performance.now() - t) / 300).toFixed(2));
