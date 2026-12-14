// node tools/gt3/verify-glb.cjs arquivo.glb [outro.glb ...]
// Verificação da exportação estática do GT3 em glTF 2.0 sem compressão.
const { readFileSync } = require('node:fs');
const assert = require('node:assert/strict');

function matrix(node) {
  if (node.matrix) return node.matrix;
  const [x, y, z, w] = node.rotation ?? [0, 0, 0, 1];
  const [a, b, c] = node.scale ?? [1, 1, 1];
  return [
    a*(1-2*y*y-2*z*z), a*2*(x*y+w*z), a*2*(x*z-w*y), 0,
    b*2*(x*y-w*z), b*(1-2*x*x-2*z*z), b*2*(y*z+w*x), 0,
    c*2*(x*z+w*y), c*2*(y*z-w*x), c*(1-2*x*x-2*y*y), 0,
    ...(node.translation ?? [0, 0, 0]), 1
  ];
}

// Matrizes glTF armazenadas por coluna. Aplica os pais antes de medir a malha.
function compose(parent, local) {
  return local.map((_, i) => {
    const row = i % 4, col = i - row;
    return parent[row]*local[col] + parent[row+4]*local[col+1] +
           parent[row+8]*local[col+2] + parent[row+12]*local[col+3];
  });
}

function verify(file) {
  const bytes = readFileSync(file);
  const uint = offset => bytes.readUInt32LE(offset);
  assert(bytes.toString('ascii', 0, 4) === 'glTF' && uint(4) === 2 && uint(8) === bytes.length, 'Cabeçalho inválido');
  const bin = 20 + uint(12);
  assert(bin % 4 === 0 && uint(16) === 0x4e4f534a && uint(bin+4) === 0x004e4942, 'Blocos JSON/BIN inválidos');
  assert(bin + 8 + uint(bin) === bytes.length, 'Bloco BIN truncado ou excedente');
  const doc = JSON.parse(bytes.toString('utf8', 20, bin));
  assert(doc.asset.version === '2.0' && doc.buffers.length === 1 && doc.buffers[0].uri == null, 'Buffer externo ou versão incorreta');
  const size = doc.buffers[0].byteLength;
  assert(size <= uint(bin) && size + 3 >= uint(bin), 'Tamanho do buffer incoerente');
  assert(!doc.cameras?.length && !doc.extensions?.KHR_lights_punctual, 'Câmeras ou luzes incluídas');
  for (const img of doc.images ?? []) {
    assert(doc.bufferViews[img.bufferView] || img.uri?.startsWith('data:'), 'Imagem externa ou ausente');
  }
  for (const view of doc.bufferViews) {
    assert(view.buffer === 0 && (view.byteOffset ?? 0) >= 0 && view.byteLength > 0 &&
      (view.byteOffset ?? 0) + view.byteLength <= size, 'bufferView fora do arquivo');
  }
  const arrays = doc.accessors.map((acc, i) => {
    const view = doc.bufferViews[acc.bufferView];
    const width = {5120:1, 5121:1, 5122:2, 5123:2, 5125:4, 5126:4}[acc.componentType];
    const packed = width * {SCALAR:1, VEC2:2, VEC3:3, VEC4:4}[acc.type];
    const stride = view?.byteStride ?? packed, offset = acc.byteOffset ?? 0;
    assert(view && !acc.sparse && acc.count > 0 && stride >= packed && offset >= 0 &&
      offset + (acc.count-1)*stride + packed <= view.byteLength, 'Accessor inválido ou fora do bloco ' + i);
    const base = bin + 8 + (view.byteOffset ?? 0) + offset;
    return { ...acc, width, at: n => base + n*stride };
  });

  const lo = [Infinity, Infinity, Infinity], hi = lo.map(v => -v);
  const visited = new Set(), materials = new Set(), wheels = new Map();
  let triangles = 0, primitives = 0;
  function visit(id, parent) {
    const node = doc.nodes[id];
    assert(node && !visited.has(id), 'Nó inválido ou repetido ' + id);
    visited.add(id);
    const m = compose(parent, matrix(node));
    assert(m.length === 16 && m.every(Number.isFinite), 'Transformação inválida');
    if (/^Roda_[DT][ED]$/.test(node.name)) {
      assert(!wheels.has(node.name), 'Roda duplicada ' + node.name);
      wheels.set(node.name, m.slice(12, 15));
    }
    if (node.mesh != null) for (const p of doc.meshes[node.mesh].primitives) {
      const pos = arrays[p.attributes.POSITION];
      assert((p.mode ?? 4) === 4 && pos?.type === 'VEC3' && pos.componentType === 5126, 'Esperados triângulos com posições float');
      assert(Object.values(p.attributes).every(i => arrays[i]?.count === pos.count), 'Atributo de tamanho incorreto');
      assert(doc.materials[p.material], 'Material ausente');
      materials.add(p.material);
      const idx = arrays[p.indices];
      if (p.indices != null) assert(idx?.type === 'SCALAR' && [5121, 5123, 5125].includes(idx.componentType), 'Accessor de índices inválido');
      const count = idx?.count ?? pos.count;
      assert(count % 3 === 0, 'Contagem de índices inválida');
      triangles += count / 3;
      primitives++;
      for (let i = 0; i < count; i++) {
        const v = idx ? bytes.readUIntLE(idx.at(i), idx.width) : i;
        assert(v < pos.count, 'Índice fora da malha ' + node.name);
        const start = pos.at(v);
        const x = bytes.readFloatLE(start), y = bytes.readFloatLE(start+4), z = bytes.readFloatLE(start+8);
        for (let k = 0; k < 3; k++) {
          const value = m[k]*x + m[k+4]*y + m[k+8]*z + m[k+12];
          lo[k] = Math.min(lo[k], value);
          hi[k] = Math.max(hi[k], value);
        }
      }
    }
    for (const child of node.children ?? []) visit(child, m);
  }
  for (const root of doc.scenes[doc.scene ?? 0].nodes) visit(root, matrix({}));
  assert(wheels.size === 4, 'Esperadas Roda_DE, Roda_DD, Roda_TE e Roda_TD');
  for (const [name, [x, y, z]] of wheels) {
    assert((name.endsWith('E') ? x < 0 : x > 0) && (name[5] === 'D' ? z > 0 : z < 0) &&
      y > 0.25 && y < 0.45, 'Pivô ou orientação de roda incorreta em ' + name);
  }
  const [largura, altura, comprimento] = hi.map((v, i) => +(v - lo[i]).toFixed(4));
  assert(largura > 1.8 && largura < 2.5 && altura > 1.1 && altura < 1.6 && comprimento > 4.3 && comprimento < 5.1,
    'Dimensões inesperadas em metros ' + [largura, altura, comprimento].join(' × '));
  console.log(JSON.stringify({ arquivo: file, bytes: bytes.length, triangulos: triangles, primitivas: primitives,
    materiais: materials.size, rodas: wheels.size, metros: { largura, altura, comprimento, piso: +lo[1].toFixed(4) } }, null, 2));
}

const files = process.argv.slice(2);
assert(files.length, 'Informe pelo menos um caminho .glb');
for (const file of files) verify(file);
