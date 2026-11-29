<template>
  <div
    ref="container"
    class="car3d"
  >
    <div
      v-if="hovered"
      class="car3d-tooltip"
    >
      {{ hovered }}
    </div>
    <div class="car3d-hint">
      {{ hint }}
    </div>
  </div>
</template>

<script setup lang="ts">
// Voiture 3D : on la fait pivoter à la souris et on clique sur un panneau.
// Le composant ne connaît pas les devis : il reçoit l'état de chaque zone et émet la zone cliquée.
// Modèle : "Generic Sedan Car" par Márcio Meireles (CC-BY-4.0), optimisé dans public/models/generic-sedan.glb
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  Box3,
  BoxGeometry,
  Color,
  DirectionalLight,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Raycaster,
  Scene,
  ShadowMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { CarZone } from '@/features/lineItems/presentation/utils/carBodyPartZones';

export interface CarZoneState {
  label: string;
  added: boolean;
  color?: string;
  total?: number;
  details?: string;
}

const props = defineProps<{
  zones: Partial<Record<CarZone, CarZoneState>>;
  disabled?: boolean;
  hint: string;
}>();
const emit = defineEmits<{ (e: 'select', zone: CarZone): void }>();

const container = ref<HTMLDivElement>();
const hovered = ref('');

const MODEL_URL = `${import.meta.env.BASE_URL}models/generic-sedan.glb`;

const COLORS = {
  idle: new Color('#e9ecf1'),
  hover: new Color('#8d93a3'),
};

// Nom des objets du modèle -> zone. "l" = côté gauche de la voiture (+X), l'avant est en +Z.
const MODEL_ZONES: Record<string, CarZone> = {
  hood: 'hood',
  trunk: 'trunk',
  'unibody-roof': 'roof',
  'bumper-front': 'bumper-front',
  'bumper-rear': 'bumper-rear',
  'door-front-l': 'door-front-left',
  'door-front-r': 'door-front-right',
  'door-rear-l': 'door-rear-left',
  'door-rear-r': 'door-rear-right',
  'fender-front-l': 'fender-left',
  'fender-front-r': 'fender-right',
  'unibody-quarter-l': 'quarter-left',
  'unibody-quarter-r': 'quarter-right',
  'side-mirror-l': 'mirror-left',
  'side-mirror-r': 'mirror-right',
};

let renderer: WebGLRenderer | undefined;
let scene: Scene | undefined;
let camera: PerspectiveCamera | undefined;
let controls: OrbitControls | undefined;
let resizeObserver: ResizeObserver | undefined;
let frame = 0;
let disposed = false;
let hoveredZone: CarZone | undefined;
const meshes = new Map<CarZone, Mesh>();
const raycaster = new Raycaster();
const pointer = new Vector2();
let downAt: { x: number; y: number } | undefined;

const isSelectable = (zone: CarZone) => !!props.zones[zone];

const applyColors = () => {
  meshes.forEach((mesh, zone) => {
    const material = mesh.material as MeshPhysicalMaterial;
    const state = props.zones[zone];
    const added = state?.added ? new Color(state.color ?? '#1fa463') : undefined;
    const active = added ?? (zone === hoveredZone && state && !props.disabled ? COLORS.hover : undefined);
    material.color.copy(active ?? COLORS.idle);
    // L'émission uniformise la teinte quelle que soit l'orientation du panneau par rapport à la lumière
    if (active) material.emissive.copy(active);
    else material.emissive.set('#000000');
    material.emissiveIntensity = 0.55;
  });
  syncBadges();
};

// Pastilles HTML (total d'impacts) posées au-dessus des panneaux ajoutés, repositionnées à chaque image
const badges = new Map<CarZone, { el: HTMLDivElement; visible: boolean }>();
const anchor = new Vector3();
const toCamera = new Vector3();
let badgeTick = 0;

const syncBadges = () => {
  badges.forEach((badge, zone) => {
    if (!props.zones[zone]?.total) {
      badge.el.remove();
      badges.delete(zone);
    }
  });
  meshes.forEach((_mesh, zone) => {
    const state = props.zones[zone];
    if (!state?.added || !state.total) return;
    let badge = badges.get(zone);
    if (!badge) {
      const el = document.createElement('div');
      el.className = 'car3d-badge';
      container.value?.append(el);
      badge = { el, visible: true };
      badges.set(zone, badge);
    }
    badge.el.textContent = String(state.total);
    badge.el.style.background = '#fff';
    badge.el.style.color = state.color ?? '#1fa463';
    badge.el.style.borderColor = state.color ?? '#1fa463';
  });
};

const updateBadges = () => {
  if (!renderer || !camera || !scene || !badges.size) return;
  const { clientWidth, clientHeight } = renderer.domElement;
  const checkOcclusion = badgeTick++ % 8 === 0;
  badges.forEach((badge, zone) => {
    const mesh = meshes.get(zone);
    if (!mesh) return;
    new Box3().setFromObject(mesh).getCenter(anchor);
    if (checkOcclusion) {
      // Le panneau doit être le premier objet touché depuis la caméra, sinon il est caché
      toCamera.copy(anchor).sub(camera!.position).normalize();
      raycaster.set(camera!.position, toCamera);
      const hit = raycaster.intersectObjects(scene!.children, true).find(h => h.object instanceof Mesh && h.object.visible);
      badge.visible = !!hit && hit.object.userData.zone === zone;
    }
    anchor.project(camera!);
    badge.el.style.display = badge.visible && anchor.z < 1 ? 'flex' : 'none';
    badge.el.style.left = `${((anchor.x + 1) / 2) * clientWidth}px`;
    badge.el.style.top = `${((1 - anchor.y) / 2) * clientHeight}px`;
  });
};

const loadCar = async (target: Scene) => {
  const gltf = await new GLTFLoader().loadAsync(MODEL_URL);
  if (disposed) return;
  const paint = new MeshPhysicalMaterial({ color: COLORS.idle, roughness: 0.3, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1 });
  const glass = new MeshPhysicalMaterial({ color: '#141a22', roughness: 0.08, metalness: 0.3, clearcoat: 1 });
  gltf.scene.traverse((object: Object3D) => {
    if (!(object instanceof Mesh)) return;
    object.castShadow = true;
    // Vitres opaques : on ne doit pas voir l'intérieur ni le sol à travers
    if (/windshield|glass|headlights-cover/i.test(object.name) || /windshield|glass|headlights-cover/i.test(object.parent?.name ?? '')) {
      object.material = glass;
      return;
    }
    const zone = MODEL_ZONES[object.name] ?? MODEL_ZONES[object.parent?.name ?? ''];
    if (!zone) {
      // Le reste de la carrosserie utilise la même peinture unie, sans les zones sombres de la texture d'origine
      if ((object.material as { name?: string }).name === 'Car_Paint_-_All_Colors') object.material = paint;
      return;
    }
    object.material = paint.clone();
    object.userData.zone = zone;
    meshes.set(zone, object);
  });
  // Fond gris derrière les calandres : sans lui on voit la route à travers les ouvertures
  const grilleBackdrop = new Mesh(  new BoxGeometry(1.1, 0.55, 0.4), new MeshBasicMaterial({ color: '#141a22' }));
    grilleBackdrop.position.set(0, 0.5, 2.1);
  gltf.scene.add(grilleBackdrop);
  target.add(gltf.scene);
  applyColors();
};

const resize = () => {
  if (!container.value || !renderer || !camera) return;
  const { clientWidth, clientHeight } = container.value;
  renderer.setSize(clientWidth, clientHeight);
  camera.aspect = clientWidth / Math.max(clientHeight, 1);
  // En portrait, on dézoome pour garder la voiture entière dans le cadre
  camera.zoom = Math.min(1, camera.aspect / 1.4);
  camera.updateProjectionMatrix();
};

const pick = (event: PointerEvent): CarZone | undefined => {
  if (!renderer || !camera || !scene) return undefined;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  // On teste toute la voiture : un panneau caché derrière une vitre ou une roue n'est pas sélectionnable
  const hit = raycaster.intersectObjects(scene.children, true).find(h => h.object instanceof Mesh && h.object.visible);
  const zone = hit?.object.userData.zone as CarZone | undefined;
  return zone && isSelectable(zone) ? zone : undefined;
};

const onPointerMove = (event: PointerEvent) => {
  if (event.buttons) return;
  const zone = pick(event);
  if (zone === hoveredZone) return;
  hoveredZone = zone;
  const state = zone ? props.zones[zone] : undefined;
  hovered.value = state ? [state.label, state.details].filter(Boolean).join(' — ') : '';
  if (renderer) renderer.domElement.style.cursor = zone && !props.disabled ? 'pointer' : 'grab';
  applyColors();
};
const onPointerDown = (event: PointerEvent) => {
  downAt = { x: event.clientX, y: event.clientY };
};
// Un clic n'est pris en compte que si la souris n'a pas bougé : sinon c'est une rotation
const onPointerUp = (event: PointerEvent) => {
  if (!downAt || props.disabled) return;
  const moved = Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y);
  downAt = undefined;
  if (moved > 4) return;
  const zone = pick(event);
  if (zone) emit('select', zone);
};

onMounted(() => {
  if (!container.value) return;
  scene = new Scene();
  camera = new PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(4.5, 2.2, 5.5);

  renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.domElement.style.cursor = 'grab';
  container.value.prepend(renderer.domElement);

  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const sun = new DirectionalLight('#ffffff', 1.5);
  sun.position.set(3, 8, 4);
  sun.castShadow = true;
  scene.add(sun);

  const ground = new Mesh(new PlaneGeometry(14, 14), new ShadowMaterial({ opacity: 0.18 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  loadCar(scene).catch(error => console.error('Car3DView: chargement du modèle impossible', error));

  controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0.6, 0);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 4;
  controls.maxDistance = 14;
  controls.maxPolarAngle = Math.PI / 2 - 0.05;

  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);
  resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container.value);
  resize();

  const render = () => {
    controls?.update();
    updateBadges();
    if (scene && camera) renderer?.render(scene, camera);
    frame = requestAnimationFrame(render);
  };
  render();
});

watch(() => props.zones, applyColors, { deep: true });

onBeforeUnmount(() => {
  disposed = true;
  badges.forEach(b => b.el.remove());
  cancelAnimationFrame(frame);
  resizeObserver?.disconnect();
  controls?.dispose();
  scene?.traverse(object => {
    if (object instanceof Mesh) {
      object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach(m => m.dispose());
    }
  });
  renderer?.dispose();
  renderer?.domElement.remove();
});
</script>

<style scoped>
.car3d {
  position: relative;
  width: 100%;
  height: clamp(640px, 85vh, 900px);
  border-radius: 12px;
  background: linear-gradient(180deg, rgb(var(--v-theme-primary), 0.06), rgb(var(--v-theme-primary), 0.02));
  overflow: hidden;
}

.car3d :deep(canvas) {
  display: block;
  width: 100%;
  height: 100%;
}

@media (max-width: 600px) {
  .car3d {
    height: clamp(360px, 55vh, 480px);
  }
}

.car3d :deep(.car3d-badge) {
  position: absolute;
  display: none;
  align-items: center;
  justify-content: center;
  min-width: 26px;
  height: 26px;
  padding: 0 6px;
  border: 2px solid #fff;
  border-radius: 13px;
  color: #fff;
  font-size: 13px;
  font-weight: 700;
  box-shadow: 0 2px 6px rgb(0 0 0 / 30%);
  transform: translate(-50%, -50%);
  pointer-events: none;
}

.car3d-tooltip {
  position: absolute;
  top: 16px;
  left: 16px;
  padding: 10px 18px;
  border-radius: 12px;
  background: rgb(0 0 0 / 80%);
  color: #fff;
  font-size: 18px;
  font-weight: 600;
  box-shadow: 0 4px 12px rgb(0 0 0 / 25%);
  pointer-events: none;
}

.car3d-hint {
  position: absolute;
  bottom: 8px;
  width: 100%;
  text-align: center;
  font-size: 12px;
  opacity: 0.6;
  pointer-events: none;
}
</style>
