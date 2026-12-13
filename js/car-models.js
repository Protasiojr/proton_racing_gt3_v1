/* Modelo GLB do jogador. A equipe e a física continuam sob controle de game.js. */
function createPlayerCarModel({scene, length, renderer}) {
  const root = new THREE.Group();
  root.name = 'Porsche Red Bull 3D';
  root.visible = false;
  scene.add(root);
  let ready = false, pending;
  const ambient = new THREE.HemisphereLight(0xe0edff, 0x5c6351, 1.35);
  const sun = new THREE.DirectionalLight(0xfff5df, 2.2);
  sun.position.set(-100, 180, -150);
  scene.add(ambient, sun, sun.target);
  // Uma única luz e um mapa local, sem redesenhar sombras quando o carro está parado.
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  sun.shadow.autoUpdate = false;
  const mapSize = Math.min(renderer.capabilities.maxTextureSize, window.innerWidth <= 700 ? 512 : 1024);
  sun.shadow.mapSize.set(mapSize, mapSize);
  const extent = length * 1.7;
  Object.assign(sun.shadow.camera, {left:-extent, right:extent, top:extent, bottom:-extent, near:1, far:320});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -.00012;
  sun.shadow.normalBias = .025;
  const receiver = new THREE.Mesh(new THREE.PlaneGeometry(extent * 2, extent * 2),
    new THREE.ShadowMaterial({opacity:.4, depthTest:true, depthWrite:false}));
  receiver.name = 'Sombra dinâmica do Porsche';
  receiver.rotation.x = -Math.PI / 2;
  receiver.receiveShadow = true;
  receiver.visible = false;
  scene.add(receiver);
  let previous = [];
  const load = () => pending ||= new THREE.GLTFLoader().loadAsync(ASSETS['modelos/porsche-redbull.glb']).then(gltf => {
    const model = gltf.scene;
    const casters = [];
    // r149 amostra a cor no canal UV0. O GLB do Blender usa UV1 para a pintura.
    // Copiar somente nas peças pintadas preserva o UV original das demais peças.
    model.traverse(mesh => {
      if (mesh.isMesh) {
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        // Vidros transparentes não devem projetar um bloco opaco sobre o asfalto.
        if (!mesh.isSkinnedMesh && materials.every(m => !m.transparent && !m.alphaTest)) casters.push(mesh);
        mesh.castShadow = false;
        mesh.receiveShadow = true;
      }
      if (!mesh.isMesh || !mesh.material.map) return;
      const association = gltf.parser.associations.get(mesh.material);
      const definition = gltf.parser.json.materials[association?.materials];
      const channel = definition?.pbrMetallicRoughness?.baseColorTexture?.texCoord || 0;
      if (channel === 1 && mesh.geometry.attributes.uv2) {
        mesh.geometry = mesh.geometry.clone();
        mesh.geometry.setAttribute('uv', mesh.geometry.attributes.uv2);
      }
    });
    model.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3()), center = bounds.getCenter(new THREE.Vector3());
    if (!size.z || !size.y) throw Error('Dimensões inválidas no Porsche Red Bull');
    const scale = length / size.z;
    model.position.set(-center.x, -bounds.min.y, -center.z);
    const normalized = new THREE.Group();
    normalized.scale.setScalar(scale);
    normalized.add(model);
    root.add(normalized);
    root.updateMatrixWorld(true);
    // O GLB é estático. Una as posições das peças opacas para projetar a silhueta em uma chamada.
    const count = casters.reduce((n, mesh) => n + (mesh.geometry.index?.count || mesh.geometry.attributes.position.count), 0);
    const positions = new Float32Array(count * 3), point = new THREE.Vector3();
    let cursor = 0;
    for (const mesh of casters) {
      const {index, attributes} = mesh.geometry;
      for (let i = 0, n = index?.count || attributes.position.count; i < n; i++) {
        point.fromBufferAttribute(attributes.position, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
        positions[cursor++] = point.x; positions[cursor++] = point.y; positions[cursor++] = point.z;
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.computeBoundingSphere();
    const caster = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({colorWrite:false, depthWrite:false}));
    caster.name = 'Silhueta opaca para sombra';
    caster.castShadow = true;
    root.add(caster);
    ready = true;
    return root;
  });
  return {
    root, load, sun, receiver,
    get ready() { return ready; },
    pose(car, selected, night, environment = {}) {
      root.visible = selected && ready;
      sun.castShadow = root.visible;
      receiver.visible = root.visible;
      if (!root.visible) {
        previous = [];
        sun.shadow.needsUpdate = false;
        renderer.shadowMap.needsUpdate = false;
      }
      if (!root.visible) return;
      root.position.set(car.x, .65, car.z);
      root.rotation.y = car.angle;
      const darkness = environment.nightAmount ?? (night ? 1 : 0);
      const direction = environment.direction || {x:-.5547, y:-.83205};
      const lengthFactor = environment.shadowLength || 1;
      const height = 100 / lengthFactor;
      sun.target.position.set(car.x, 0, car.z);
      sun.position.set(car.x + direction.x * 105, height, car.z + direction.y * 105);
      receiver.position.set(car.x, .12, car.z);
      const cloudy = environment.weather === 'cloudy', rain = environment.weather === 'rain';
      receiver.material.opacity = (rain ? .20 : cloudy ? .27 : .42) * (1 - .7 * darkness);
      ambient.intensity = 1.35 - .8 * darkness;
      sun.intensity = (2.2 - 1.5 * darkness) * (rain ? .65 : cloudy ? .8 : 1);
      const next = [car.x, car.z, car.angle, direction.x, direction.y, height];
      if (next.some((value, i) => previous[i] === undefined || Math.abs(value - previous[i]) > .00001)) {
        sun.shadow.needsUpdate = true;
        renderer.shadowMap.needsUpdate = true;
        previous = next;
      }
    }
  };
}
