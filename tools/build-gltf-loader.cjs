// Adapta os módulos oficiais do Three.js r149 ao carregamento local por script.
const fs = require('node:fs');
const path = require('node:path');
const dir = path.join(__dirname, '../js/vendor');
function adapt(name, exports) {
  return fs.readFileSync(path.join(dir, name + '.source.js'), 'utf8')
    .replace(/import\s*\{([\s\S]*?)\}\s*from 'three';/, 'const {$1} = THREE;')
    .replace(/import \{ toTrianglesDrawMode \} from '[^']+';/, 'const {toTrianglesDrawMode} = THREE.ProtonGeometryUtils;')
    .replace(/export\s*\{([\s\S]*?)\};\s*$/, exports)
    .replace(/^export (?=function )/gm, '');
}
const notice = '/*\n' + fs.readFileSync(path.join(dir, 'THREE-GLTF-LICENSE.txt'), 'utf8') + '\n*/\n// Gerado por tools/build-gltf-loader.cjs.\n';
fs.writeFileSync(path.join(dir, 'gltf-loader.js'), notice + '(function(){\n' + adapt('BufferGeometryUtils', 'THREE.ProtonGeometryUtils = {mergeBufferGeometries, mergeVertices, toTrianglesDrawMode};') + '\n})();\n(function(){\n' + adapt('GLTFLoader', 'THREE.GLTFLoader = GLTFLoader;') + '\n})();\n');
