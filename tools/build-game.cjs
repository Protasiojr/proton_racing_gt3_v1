const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const imageNames = [
  'Asset - Circuito de Interlagos Top-down.png',
  'Porsche GT3 RS - Branco.png',
  'Porsche GT3 RS - Verde.png',
  'Porsche GT3 RS - Azul.png',
  'Porsche GT3 RS - Vermelho.png',
  'Porsche GT3 RS - Preto.png',
  'Porsche GT3 RS - Laranja.png',
  'Porsche GT3 RS - Roxo.png',
  'Porsche GT3 RS - Ciano.png',
  'Porsche GT3 RS - Rosa.png',
  'Porsche GT3 RS - Monster Energy.png',
  'Porsche GT3 RS - Red Bull.png',
  'Porsche GT3 RS - Amarelo Escuro.png'
];

const files = Object.fromEntries(imageNames.map(name => [
  name,
  name.startsWith('Asset -') ? `assets/pista/${name}` : `assets/carros/${name}`
]));
for (const name of fs.readdirSync(path.join(root, 'assets/veiculos_apoio'))) {
  if (name.toLowerCase().endsWith('.png')) files['apoio/' + name] = 'assets/veiculos_apoio/' + name;
}
for (const name of ['curva_direita_01.png', 'curva_esquerda_01.png', 'reta_01.png', 'retorno_360_01.png']) {
  files[`pista/pecas/${name}`] = `assets/pista/pecas/${name}`;
}
files['pista/track-aligned.json'] = 'assets/pista/track-aligned.json';
files['pista/proton-park-route.json'] = 'assets/pista/proton-park-route.json';
files['pitstop/bastao-pitstop-preto-sem-luzes-vertical.png']='assets/pitstop/bastao-pitstop-preto-sem-luzes-vertical.png';
files['pitstop/bastao-pitstop-preto-vertical.png']='assets/pitstop/bastao-pitstop-preto-vertical.png';
files['proton_park_v4.svg'] = 'assets/pista/proton_park_v4.svg';
files['pneus/Pneu Proton GT3 Aro Dourado - Topdown.png'] = 'assets/pneus/Pneu Proton GT3 Aro Dourado - Topdown.png';
files['pista/cone-laranja-branco-isometrico.png'] = 'assets/pista/cone-laranja-branco-isometrico.png';
files['pista/cone-preto-amarelo-isometrico.png'] = 'assets/pista/cone-preto-amarelo-isometrico.png';

for (const name of ['drone-branco-helices-alta-velocidade.gif', 'drone-preto-helices-alta-velocidade.gif']) files['drones/' + name] = 'assets/drones/' + name;

files['modelos/porsche-redbull.glb']='assets/carros/porsche-redbull-uv/porsche-911-gt3-redbull.glb';
files['modelos/porsche-redbull-preview.png']='assets/carros/porsche-redbull-uv/porsche-redbull-preview.png';
const embedded = {};
for (const [key, file] of Object.entries(files)) {
  const mime = file.endsWith('.glb') ? 'model/gltf-binary' : file.endsWith('.json') ? 'application/json' : file.endsWith('.svg') ? 'image/svg+xml' : file.endsWith('.gif') ? 'image/gif' : 'image/png';
  embedded[key] = `data:${mime};base64,${fs.readFileSync(path.join(root, file)).toString('base64')}`;
}

let html = read('index.html');
const iconFont = file => `data:font/${file.endsWith('.woff2') ? 'woff2' : 'woff'};base64,${fs.readFileSync(path.join(root, 'css/vendor/fonts', file)).toString('base64')}`;
const iconsCss = read('css/vendor/bootstrap-icons.min.css')
  .replace(/url\("fonts\/bootstrap-icons\.woff2\?[^\"]+"\)/, `url("${iconFont('bootstrap-icons.woff2')}")`)
  .replace(/url\("fonts\/bootstrap-icons\.woff\?[^\"]+"\)/, `url("${iconFont('bootstrap-icons.woff')}")`);
html = html.replace('<link rel="stylesheet" href="./css/vendor/bootstrap.min.css">', () => `<style>${read('css/vendor/bootstrap.min.css')}</style>`);
html = html.replace('<link rel="stylesheet" href="./css/vendor/bootstrap-icons.min.css">', () => `<style>${iconsCss}</style>`);
html = html.replace('<link rel="stylesheet" href="./css/style.css">', `<style>${read('css/style.css')}</style>`);
html = html.replace(/<script id="asset-map">[\s\S]*?<\/script>/, `<script>const ASSETS=${JSON.stringify(embedded)};</script>`);
html = html.replace('<script src="./js/three.min.js"></script>', () => `<script>${read('js/three.min.js').replaceAll('</script', '<\\/script')}</script>`);
html = html.replace('<script src="./js/vendor/bootstrap.bundle.min.js"></script>', () => `<script>${read('js/vendor/bootstrap.bundle.min.js').replaceAll('</script', '<\\/script')}</script>`);
html = html.replace('<script src="./js/race-control.js"></script>', () => `<script>${read('js/race-control.js').replaceAll('</script', '<\\/script')}</script>`);
html = html.replace('<script src="./js/vehicle-damage.js"></script>', () => `<script>${read('js/vehicle-damage.js').replaceAll('</script', '<\\/script')}</script>`);
html = html.replace('<script src="./js/tyre-system.js"></script>', () => `<script>${read('js/tyre-system.js').replaceAll('</script', '<\\/script')}</script>`);
html = html.replace('<script src="./js/drone-system.js"></script>', () => `<script>${read('js/drone-system.js').replaceAll('</script', '<\\/script')}</script>`);
html = html.replace('<script src="./js/race-audio.js"></script>', () => `<script>${read('js/race-audio.js').replaceAll('</script', '<\\/script')}</script>`);
html = html.replace('<script src="./js/track-walls.js"></script>', () => `<script>${read('js/track-walls.js')}</script>`);
for(const file of ['js/vendor/gltf-loader.js','js/car-models.js'])html=html.replace('<script src="./'+file+'"></script>',()=>'<script>'+read(file).replaceAll('</script','<\\/script')+'</script>');
html = html.replace('<script src="./js/rain-effects.js"></script>', () => `<script>${read('js/rain-effects.js').replaceAll('</script', '<\\/script')}</script>`);
html = html.replace('<script src="./js/game.js"></script>', () => `<script>${read('js/game.js').replaceAll('</script', '<\\/script')}</script>`);
html = html.replace('src="./assets/pista/proton_park_v4.svg"', () => `src="${embedded['proton_park_v4.svg']}"`);

const external = html.match(/<(?:script|img|link)\b[^>]*?\s(?:src|href)=["'](?!data:)([^"']+)/i);
if (external) throw Error('Recurso não incorporado ao HTML independente — ' + external[1]);
const output = path.join(root, 'interlagos_gt_racing.html');
fs.writeFileSync(output, html);
console.log(`HTML offline gerado: ${(fs.statSync(output).size / 1024 / 1024).toFixed(1)} MB`);
