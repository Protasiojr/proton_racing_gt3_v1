import 'bootstrap/dist/css/bootstrap.min.css';
import * as THREE from 'three';
import { Client } from '@colyseus/sdk';
import { ROOM_NAME, READY_MESSAGE } from '../shared/protocol.js';

const status = document.querySelector('#status');
const ready = document.querySelector('#ready');
const connect = document.querySelector('#connect');
const players = document.querySelector('#players');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#20252b');
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
camera.position.set(0, 8, 12);
camera.lookAt(0, 0, 0);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const host = document.querySelector('#scene');
host.append(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xffffff, 0x303030, 3));
const models = [];
const geometry = new THREE.BoxGeometry(1, 0.5, 2);
const materials = [false, true].map(value => new THREE.MeshStandardMaterial({ color: value ? 0x36cb84 : 0xe3a438 }));
function resize() {
  const width = host.clientWidth;
  renderer.setSize(width, 300);
  camera.aspect = width / 300;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();
let room;
function renderPlayers() {
  players.replaceChildren();
  models.forEach(model => scene.remove(model));
  models.length = 0;
  room.state.players.forEach((player, id) => {
    const item = document.createElement('li');
    item.className = 'list-group-item';
    item.textContent = `${player.name}${id === room.sessionId ? ' (você)' : ''} · ${player.ready ? 'Pronto' : 'Aguardando'}`;
    players.append(item);
    const car = new THREE.Mesh(geometry, materials[Number(player.ready)]);
    car.position.x = (models.length - (room.state.players.size - 1) / 2) * 1.5;
    models.push(car);
    scene.add(car);
  });
  ready.textContent = room.state.players.get(room.sessionId)?.ready ? 'Ainda não estou pronto' : 'Estou pronto';
}
document.querySelector('#join').addEventListener('submit', async event => {
  event.preventDefault();
  connect.disabled = true;
  status.textContent = 'Conectando…';
  try {
    const endpoint = import.meta.env.VITE_SERVER_URL || `http://${location.hostname}:2567`;
    room = await new Client(endpoint).joinOrCreate(ROOM_NAME, { name: document.querySelector('#name').value });
    status.textContent = `Sala: ${room.roomId}`;
    ready.disabled = false;
    room.onStateChange(renderPlayers);
    room.onLeave(() => {
      status.textContent = 'Desconectado. Entre novamente para continuar.';
      ready.disabled = true;
      connect.disabled = false;
      players.replaceChildren();
      models.forEach(model => scene.remove(model));
      models.length = 0;
      room = undefined;
    });
  } catch (error) {
    status.textContent = `Não foi possível conectar: ${error.message}`;
    connect.disabled = false;
  }
});
ready.addEventListener('click', () => {
  if (room) room.send(READY_MESSAGE, !room.state.players.get(room.sessionId)?.ready);
});
renderer.setAnimationLoop(() => renderer.render(scene, camera));
