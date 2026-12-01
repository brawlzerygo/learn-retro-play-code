import path from 'node:path';
const mod = await import(path.resolve('ocgcore/dist/index.js'));
const lib = await mod.default({ sync: true }); const M = lib[mod.OcgCoreInternal].module;
console.log(Object.keys(M).filter(k => /sbrk|heap|stack|malloc|Memory|HEAP/i.test(k)).join(' '));
const H = M.HEAPU8; let last = H.length - 1; while (last > 0 && H[last] === 0) last--; console.log('heap', H.length, 'last nonzero', last);
