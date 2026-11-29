<template>
  <div class="section-card">
    <div class="section-header mb-4">
      <div class="section-icon">
        <v-icon
          size="18"
          color="primary"
        >
          mdi-format-list-bulleted
        </v-icon>
      </div>
      <span class="text-subtitle-1 font-weight-bold">{{ title }}</span>
      <v-chip
        size="x-small"
        variant="tonal"
        color="primary"
        rounded="pill"
      >
        {{ lines.length }}
      </v-chip>
      <v-spacer />
      <v-btn-toggle
        v-if="carViewEnabled"
        v-model="viewMode"
        mandatory
        density="comfortable"
        color="primary"
        variant="outlined"
        rounded="lg"
        class="view-toggle"
      >
        <v-btn
          value="list"
          :class="{ 'view-btn-icon': mobile }"
          :aria-label="t('lineItems.view.list')"
        >
          <v-icon :start="!mobile">
            mdi-format-list-bulleted
          </v-icon>
          <template v-if="!mobile">
            {{ t('lineItems.view.list') }}
          </template>
        </v-btn>
        <v-btn
          value="car"
          :class="{ 'view-btn-icon': mobile }"
          :aria-label="t('lineItems.view.car')"
        >
          <v-icon :start="!mobile">
            mdi-car-side
          </v-icon>
          <template v-if="!mobile">
            {{ t('lineItems.view.car') }}
          </template>
        </v-btn>
        <v-btn
          v-if="car3dEnabled"
          value="3d"
          :class="{ 'view-btn-icon': mobile }"
          :aria-label="t('lineItems.view.car3d')"
        >
          <v-icon :start="!mobile">
            mdi-rotate-3d-variant
          </v-icon>
          <template v-if="!mobile">
            {{ t('lineItems.view.car3d') }}
          </template>
        </v-btn>
      </v-btn-toggle>
    </div>

    <v-alert
      v-if="isForfait"
      type="info"
      variant="tonal"
      density="compact"
    >
      {{ forfaitMessage }}
    </v-alert>

    <!-- Mode 1 : vue éléments -->
    <template v-else-if="currentViewMode === 'list'">
      <div class="parts-grid">
        <div
          v-for="row in partRows"
          :key="row.bodyPart.id"
          class="part"
          :class="{ added: !!row.line, disabled: !canEdit }"
          :style="partStyle(row.line)"
          @click="onPartClick(row)"
        >
          <div class="min-w-0">
            <div class="part-name">
              {{ bodyPartLabel(row.bodyPart) }}
              <span
                v-if="row.line && totalImpacts(row.line)"
                class="part-impacts"
              >{{ totalImpacts(row.line) }}</span>
            </div>
            <div class="part-sub">
              {{ row.line ? lineSubtitle(row.line) : t('lineItems.notAdded') }}
            </div>
          </div>
          <template v-if="row.line">
            <span class="part-price ml-auto">{{ formatPrice(row.line.price) }}</span>
            <div
              v-if="canEdit"
              class="part-actions"
            >
              <v-btn
                icon
                size="x-small"
                variant="flat"
                class="part-action"
                :disabled="saving"
                @click.stop="onPartClick(row)"
              >
                <v-icon size="14">
                  mdi-pencil
                </v-icon>
              </v-btn>
              <v-btn
                icon
                size="x-small"
                variant="flat"
                class="part-action"
                :disabled="saving"
                @click.stop="onRemoveItemBtnClick(row.line)"
              >
                <v-icon size="14">
                  mdi-delete-outline
                </v-icon>
              </v-btn>
            </div>
          </template>
          <span
            v-else-if="canEdit"
            class="part-plus ml-auto"
          >+</span>
        </div>
      </div>
      <div
        v-if="partRows.length === 0"
        class="text-center py-6 text-medium-emphasis text-body-2"
      >
        {{ t('lineItems.noBodyParts') }}
      </div>
      <div class="text-caption text-medium-emphasis mt-3">
        {{ t('lineItems.listHint') }}
      </div>
    </template>

    <!-- Mode 3 : voiture 3D -->
    <template v-else-if="currentViewMode === '3d'">
      <Car3DView
        :zones="zoneStates"
        :disabled="!canEdit"
        :hint="t('lineItems.car3dHint')"
        @select="onZoneSelect"
      />
      <Teleport
        to="#items-side"
        defer
      >
        <div class="section-side">
          <div class="section-header mb-3">
            <div class="section-icon">
              <v-icon
                size="18"
                color="primary"
              >
                mdi-format-list-bulleted
              </v-icon>
            </div>
            <span class="text-subtitle-1 font-weight-bold">{{ t('lineItems.added') }}</span>
          </div>
          <div
            v-for="line in lines"
            :key="line.id"
            class="part added mb-2"
            :style="partStyle(line)"
          >
            <div class="min-w-0">
              <div class="part-name">
                {{ line.bodyPart ? bodyPartLabel(line.bodyPart) : '—' }}
                <span
                  v-if="totalImpacts(line)"
                  class="part-impacts"
                >{{ totalImpacts(line) }}</span>
              </div>
              <div class="part-sub">
                {{ lineSubtitle(line) }}
              </div>
            </div>
            <span class="part-price ml-auto">{{ formatPrice(line.price) }}</span>
            <div
              v-if="canEdit"
              class="part-actions"
            >
              <v-btn
                icon
                size="x-small"
                variant="flat"
                class="part-action"
                :disabled="saving"
                @click.stop="onEditLineBtnClick(line)"
              >
                <v-icon size="14">
                  mdi-pencil
                </v-icon>
              </v-btn>
              <v-btn
                icon
                size="x-small"
                variant="flat"
                class="part-action"
                :disabled="saving"
                @click.stop="onRemoveItemBtnClick(line)"
              >
                <v-icon size="14">
                  mdi-delete-outline
                </v-icon>
              </v-btn>
            </div>
          </div>
          <div
            v-if="lines.length === 0"
            class="text-caption text-medium-emphasis"
          >
            {{ t('lineItems.empty') }}
          </div>
        </div>
      </Teleport>
      <div
        v-if="unzonedRows.length > 0"
        class="parts-grid mt-3"
      >
        <div
          v-for="row in unzonedRows"
          :key="row.bodyPart.id"
          class="part"
          :class="{ added: !!row.line, disabled: !canEdit }"
          :style="partStyle(row.line)"
          @click="onPartClick(row)"
        >
          <div class="part-name">
            {{ bodyPartLabel(row.bodyPart) }}
          </div>
          <span
            v-if="row.line"
            class="part-price ml-auto"
          >{{ formatPrice(row.line.price) }}</span>
          <span
            v-else-if="canEdit"
            class="part-plus ml-auto"
          >+</span>
        </div>
      </div>
    </template>

    <!-- Mode 2 : vue voiture -->
    <div
      v-else
      class="car-wrap"
    >
      <div class="car">
        <img
          :src="carImage"
          :alt="t('lineItems.carAlt')"
        >
        <div
          v-for="row in positionedRows"
          :key="row.bodyPart.id"
          class="dot"
          :class="{ on: !!row.line, disabled: !canEdit }"
          :style="{ left: row.position!.x + '%', top: row.position!.y + '%', ...(row.line ? { background: getRepairTypeColor(row.line.repairType?.code) } : {}) }"
          :title="bodyPartLabel(row.bodyPart)"
          @click="onPartClick(row)"
        >
          <template v-if="row.line">
            {{ Math.round(row.line.price ?? 0) }}
            <small v-if="row.line.repairType">{{ repairTypeLabel(row.line.repairType) }}</small>
          </template>
          <template v-else>
            +
          </template>
        </div>
      </div>
      <div class="car-side">
        <div class="text-subtitle-2 font-weight-bold mb-2">
          {{ t('lineItems.added') }}
        </div>
        <div
          v-for="line in lines"
          :key="line.id"
          class="part added mb-2"
          :style="partStyle(line)"
        >
          <div class="min-w-0">
            <div class="part-name">
              {{ line.bodyPart ? bodyPartLabel(line.bodyPart) : '—' }}
              <span
                v-if="totalImpacts(line)"
                class="part-impacts"
              >{{ totalImpacts(line) }}</span>
            </div>
            <div class="part-sub">
              {{ lineSubtitle(line) }}
            </div>
          </div>
          <span class="part-price ml-auto">{{ formatPrice(line.price) }}</span>
          <div
            v-if="canEdit"
            class="part-actions"
          >
            <v-btn
              icon
              size="x-small"
              variant="flat"
              class="part-action"
              :disabled="saving"
              @click.stop="onEditLineBtnClick(line)"
            >
              <v-icon size="14">
                mdi-pencil
              </v-icon>
            </v-btn>
            <v-btn
              icon
              size="x-small"
              variant="flat"
              class="part-action"
              :disabled="saving"
              @click.stop="onRemoveItemBtnClick(line)"
            >
              <v-icon size="14">
                mdi-delete-outline
              </v-icon>
            </v-btn>
          </div>
        </div>
        <div
          v-if="lines.length === 0"
          class="text-caption text-medium-emphasis"
        >
          {{ t('lineItems.empty') }}
        </div>
        <template v-if="unpositionedRows.length > 0">
          <div class="text-subtitle-2 font-weight-bold mt-4 mb-2">
            {{ t('lineItems.others') }}
          </div>
          <div class="d-flex flex-wrap ga-2">
            <v-chip
              v-for="row in unpositionedRows"
              :key="row.bodyPart.id"
              :color="row.line ? 'primary' : undefined"
              :variant="row.line ? 'flat' : 'tonal'"
              :disabled="!canEdit"
              @click="onPartClick(row)"
            >
              {{ bodyPartLabel(row.bodyPart) }}
            </v-chip>
          </div>
        </template>
        <div class="text-caption text-medium-emphasis mt-3">
          {{ t('lineItems.carHint') }}
        </div>
      </div>
    </div>

    <AddLineItemDialog
      ref="addLineItemDialogRef"
      :available-body-parts="dialogBodyParts"
      :allow-remove="currentViewMode === '3d'"
      @add="onAddLineItem"
      @update="onUpdateLineItem"
      @remove="onRemoveLineItem"
    />

    <v-snackbar
      v-model="snackbar.show"
      color="error"
      timeout="4000"
      location="bottom right"
    >
      {{ snackbar.message }}
    </v-snackbar>
  </div>
</template>

<script setup lang="ts">
// Panneau « Éléments » partagé entre les devis et les factures :
// vue éléments / vue voiture + dialogue d'ajout/modification.
// Il ne connaît ni le devis ni la facture : la persistance passe par les callbacks `onAdd`, `onUpdate` et `onRemove`.
import { computed, defineAsyncComponent, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { bodyMaterialLabel, bodyPartLabel, repairTypeLabel } from '@/features/carRepairSettings/presentation/utils/carRepairLabels';
import carImage from '@/assets/images/car-top.png';
import type { BodyPartViewModel } from '@/features/carRepairSettings/presentation/models/BodyPartViewModel';
import AddLineItemDialog from '@/features/lineItems/presentation/components/AddLineItemDialog.vue';
import { LineItemViewModel } from '@/features/lineItems/presentation/models/LineItemViewModel';
import { getCarPosition } from '@/features/lineItems/presentation/utils/carBodyPartPositions';
import { getCarZone } from '@/features/lineItems/presentation/utils/carBodyPartZones';
import { getRepairTypeColor } from '@/features/lineItems/presentation/utils/repairTypeColors';
import type { CarZoneState } from '@/features/lineItems/presentation/components/Car3DView.vue';
import type { CarZone } from '@/features/lineItems/presentation/utils/carBodyPartZones';
import type { AddLineItemDialogExposed } from '@/shared/presentation/ui/components/components';

interface PartRow {
  bodyPart: BodyPartViewModel;
  line?: LineItemViewModel;
  position?: { x: number; y: number };
  zone?: CarZone;
}

// Three.js n'est chargé que lorsque la vue 3D est ouverte
const Car3DView = defineAsyncComponent(() => import('@/features/lineItems/presentation/components/Car3DView.vue'));

const props = defineProps<{
  title: string;
  forfaitMessage: string;
  lines: LineItemViewModel[];
  bodyParts: BodyPartViewModel[];
  availableBodyParts: BodyPartViewModel[];
  isForfait: boolean;
  isReadOnly: boolean;
  carViewEnabled: boolean;
  car3dEnabled: boolean;
  currency: string;
  onAdd: (line: LineItemViewModel) => Promise<void>;
  onUpdate: (line: LineItemViewModel) => Promise<void>;
  onRemove: (lineId: string | undefined) => Promise<void>;
}>();

const { t } = useI18n();
const { mobile } = useDisplay();
const addLineItemDialogRef = ref<AddLineItemDialogExposed>();
const editedLine = ref<LineItemViewModel>();
const saving = ref(false);
const viewMode = ref<'list' | 'car' | '3d'>('list');
// La vue voiture est une fonctionnalité : sans elle, on reste en liste même si le droit expire en cours de route
const currentViewMode = computed(() => {
  if (!props.carViewEnabled) return 'list';
  return viewMode.value === '3d' && !props.car3dEnabled ? 'car' : viewMode.value;
});
const snackbar = reactive({ show: false, message: '' });

const canEdit = computed(() => !props.isReadOnly && !props.isForfait);

const partRows = computed<PartRow[]>(() =>
  props.bodyParts.map(bodyPart => ({
    bodyPart,
    line: props.lines.find(l => l.bodyPart?.id === bodyPart.id),
    position: getCarPosition(bodyPart.code || bodyPart.name),
    zone: getCarZone(bodyPart.code || bodyPart.name),
  })),
);
const unzonedRows = computed(() => partRows.value.filter(r => !r.zone));
// Plusieurs éléments pouvant viser la même zone, le premier l'emporte
const zoneRows = computed(() => {
  const map = new Map<CarZone, PartRow>();
  partRows.value.forEach(row => {
    if (row.zone && !map.has(row.zone)) map.set(row.zone, row);
  });
  return map;
});
const zoneStates = computed(() => {
  const states: Partial<Record<CarZone, CarZoneState>> = {};
  zoneRows.value.forEach((row, zone) => {
    const line = row.line;
    states[zone] = {
      label: bodyPartLabel(row.bodyPart),
      added: !!line,
      color: line ? getRepairTypeColor(line.repairType?.code) : undefined,
      total: line ? totalImpacts(line) : undefined,
      details: line ? lineDetails(line) : undefined,
    };
  });
  return states;
});
const onZoneSelect = (zone: CarZone) => {
  const row = zoneRows.value.get(zone);
  if (row) onPartClick(row);
};
const positionedRows = computed(() => partRows.value.filter(r => r.position));
const unpositionedRows = computed(() => partRows.value.filter(r => !r.position));

// En modification, la pièce de la ligne éditée doit rester sélectionnable
const dialogBodyParts = computed(() => {
  const current = editedLine.value?.bodyPart;
  if (!current) return props.availableBodyParts;
  return props.bodyParts.filter(
    bp => bp.id === current.id || props.availableBodyParts.some(a => a.id === bp.id),
  );
});

const formatPrice = (value?: number) => `${(value ?? 0).toFixed(2).replace('.', ',')} ${props.currency}`;

const partStyle = (line?: LineItemViewModel) => (line ? { background: getRepairTypeColor(line.repairType?.code) } : undefined);

const lineDetails = (line: LineItemViewModel) =>
  [
    line.repairType && repairTypeLabel(line.repairType),
    line.impactCount25 ? `Ø25 × ${line.impactCount25}` : '',
    line.impactCount35 ? `Ø35 × ${line.impactCount35}` : '',
    formatPrice(line.price),
  ]
    .filter(Boolean)
    .join(' · ');

const totalImpacts = (line: LineItemViewModel) => (line.impactCount25 ?? 0) + (line.impactCount35 ?? 0);

const lineSubtitle = (line: LineItemViewModel) =>
  [
    line.impactCount25 ? `Ø25 × ${line.impactCount25}` : '',
    line.impactCount35 ? `Ø35 × ${line.impactCount35}` : '',
    line.bodyMaterial && bodyMaterialLabel(line.bodyMaterial),
    line.repairType && repairTypeLabel(line.repairType),
  ]
    .filter(Boolean)
    .join(' · ') || t('lineItems.added1');

const run = async (action: () => Promise<void>) => {
  saving.value = true;
  try {
    await action();
  } catch {
    snackbar.message = t('lineItems.saveError');
    snackbar.show = true;
  } finally {
    saving.value = false;
  }
};

const onPartClick = (row: PartRow) => {
  if (!canEdit.value || saving.value) return;
  editedLine.value = row.line;
  addLineItemDialogRef.value?.open(row.line, row.bodyPart);
};
const onEditLineBtnClick = (line: LineItemViewModel) => {
  const row = partRows.value.find(r => r.bodyPart.id === line.bodyPart?.id);
  if (row) onPartClick(row);
};
const onAddLineItem = (line: LineItemViewModel) => run(() => props.onAdd({ ...line }));
const onUpdateLineItem = (line: LineItemViewModel) => run(() => props.onUpdate(line));
const onRemoveItemBtnClick = (line: LineItemViewModel) => run(() => props.onRemove(line.id));
const onRemoveLineItem = (id: string) => run(() => props.onRemove(id));
</script>

<style scoped>
.section-card {
  background: var(--q-card);
  border-radius: 14px;
  padding: 20px;
  border: 1px solid var(--q-border);
}

.section-header {
  display: flex;
  align-items: center;
  gap: 10px;
}

.section-icon {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: rgb(var(--v-theme-primary), 0.1);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.view-toggle {
  gap: 8px;
  border: 0;
}

.view-toggle:has(.view-btn-icon) {
  gap: 4px;
  flex-shrink: 0;
}

.view-toggle .view-btn-icon {
  min-width: 38px;
  width: 38px;
  padding: 0;
}

.view-toggle :deep(.v-btn) {
  border-width: thin;
  border-style: solid;
  border-radius: 8px;
}

.section-side {
  background: var(--q-card);
  border: 1px solid var(--q-border);
  border-radius: 14px;
  padding: 16px;
}

.parts-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

@media (width <= 700px) {
  .parts-grid {
    grid-template-columns: 1fr;
  }
}

.part {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 12px;
  background: var(--q-part);
  cursor: pointer;
  transition: background 0.15s;
}

.part:hover {
  background: rgb(59 79 216 / 12%);
}

.part.disabled {
  cursor: default;
}

.part-impacts {
  min-width: 20px;
  padding: 0 6px;
  border-radius: 10px;
  background: rgb(255 255 255 / 25%);
  font-size: 11px;
  font-weight: 700;
  line-height: 18px;
  text-align: center;
}

.part-name {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  font-size: 14px;
  color: var(--q-muted);
}

.part-sub {
  font-size: 12px;
  color: var(--q-faint);
}

.part-plus {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--q-soft);
  color: var(--q-muted);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
}

.part.added {
  background: #3b4fd8;
}

.part.added:hover {
  filter: brightness(0.9);
}

.part.added .part-name,
.part.added .part-price {
  color: #fff;
  font-weight: 700;
}

.part.added .part-sub {
  color: rgb(255 255 255 / 80%);
}

.part-actions {
  display: flex;
  gap: 6px;
}

.part-action {
  background: rgb(255 255 255 / 20%) !important;
  color: #fff !important;
}

.car-wrap {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 24px;
  align-items: start;
}

@media (width <= 700px) {
  .car-wrap {
    grid-template-columns: 1fr;
  }
}

.car {
  position: relative;
  width: 100%;
  max-width: 340px;
  margin: 0 auto;
}

.car img {
  width: 100%;
  display: block;
}

.car-side {
  min-width: 0;
}

.dot {
  position: absolute;
  width: 15%;
  aspect-ratio: 1;
  border-radius: 50%;
  background: rgb(160 165 180 / 45%);
  color: #fff;
  transform: translate(-50%, -50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 15px;
  cursor: pointer;
  line-height: 1;
  transition: 0.15s;
}

.dot:hover:not(.disabled, .on) {
  background: rgb(110 115 130 / 65%);
  transform: translate(-50%, -50%) scale(1.08);
}

.dot.on:hover:not(.disabled) {
  transform: translate(-50%, -50%) scale(1.08);
}

.dot.disabled {
  cursor: default;
}

.dot small {
  font-size: 8px;
  font-weight: 700;
  margin-top: 2px;
}

.dot.on {
  background: #3b4fd8;
  box-shadow: 0 2px 8px rgb(0 0 0 / 25%);
}
</style>
