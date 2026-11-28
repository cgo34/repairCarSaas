<template>
  <v-navigation-drawer
    v-model="sidebarDrawer"
    left
    elevation="0"
    rail-width="75"
    mobile-breakpoint="lg"
    app
    :rail="miniSidebar && !mobile"
    class="leftSidebar modern-sidebar"
    expand-on-hover
    @mouseenter="isHovered = true"
    @mouseleave="isHovered = false"
  >
    <!-- LOGO (mobile) -->
    <router-link
      v-if="mobile"
      to="/dashboard"
      class="px-4 py-3 d-block"
    >
      <Logo />
    </router-link>

    <!-- NAVIGATION -->
    <perfect-scrollbar class="scrollnavbar">
      <v-list class="pa-4">
        <!-- TOGGLE + LOGO -->
        <div
          v-if="!mobile"
          class="d-flex align-center mb-3 sidebar-toggle"
          :class="miniSidebar && !isHovered ? 'justify-center' : ''"
          style="height: 44px"
        >
          <v-btn
            icon
            variant="text"
            size="small"
            class="flex-shrink-0"
            @click="setMiniSidebar(!miniSidebar)"
          >
            <Menu2Icon
              size="20"
              stroke-width="1.5"
            />
          </v-btn>
          <router-link
            v-if="!miniSidebar || isHovered"
            to="/dashboard"
            class="ml-3 d-flex align-center"
          >
            <Logo />
          </router-link>
        </div>

        <!-- MENU UTILISATEUR (sous le logo) -->
        <SidebarUserMenu :compact="miniSidebar && !isHovered && !mobile" />
        <v-divider class="my-3" />

        <template
          v-for="(item, i) in sidebarMenu"
          :key="i"
        >
          <!-- GROUP -->
          <NavGroup
            v-if="item.header"
            :key="item.title"
            :item="item"
          />

          <!-- DIVIDER -->
          <v-divider
            v-else-if="item.divider"
            class="my-3"
          />

          <!-- COLLAPSE -->
          <NavCollapse
            v-else-if="item.children"
            class="leftPadding"
            :item="item"
            :level="0"
          />

          <!-- ITEM -->
          <NavItem
            v-else
            :item="item"
            class="leftPadding"
          />
        </template>
      </v-list>

      <!-- UPGRADE (masqué) -->
      <!-- <div
        v-if="userContext?.subscription?.plan === 'essential'"
        class="pa-4"
      >
        <UpgradePlanCard />
      </div> -->
    </perfect-scrollbar>

    <!-- VERSION (épinglée en bas) -->
    <template #append>
      <div class="pb-3 text-center">
        <v-chip
          color="inputBorder"
          size="small"
        >
          {{ appVersion }}
        </v-chip>
      </div>
    </template>
  </v-navigation-drawer>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  Menu2Icon
} from 'vue-tabler-icons';
import { useDisplay } from 'vuetify'

import { IAuthState } from '@/features/auth/presentation/state/IAuthState';

import { container } from '@/app/di/container';
import { getRuntimeConfig } from '@/shared/infrastructure/config/RuntimeConfig';
import { SYMBOLS } from '@/app/di/tokens';

import { useCustomizerState } from '@/app/layouts/useCustomizerState';
import { filterMenuByRole } from '@/app/layouts/menu/filterMenuByRole';
import { hailActiveCount } from '@/features/weather/presentation/composables/useHailMonitoringState';
import { useOrganizationProfileCompleteness } from '@/features/organizations/composition/useOrganizationProfileCompleteness';
import { useFeatureAccess } from '@/features/featureAccess/composition/useFeatureAccess';

import { menu } from '@/app/layouts/vertical-sidebar/menu/adminMenu';
import { superAdminMenu } from '@/app/layouts/vertical-sidebar/menu/superAdminMenu';

import NavCollapse from '@/app/layouts/vertical-sidebar/NavCollapse/NavCollapse.vue';
import NavGroup from '@/app/layouts/vertical-sidebar/NavGroup/NavGroup.vue';
import NavItem from '@/app/layouts/vertical-sidebar/NavItem/NavItem.vue';
import SidebarUserMenu from '@/app/layouts/vertical-sidebar/SidebarUserMenu.vue';


import Logo from '@/app/layouts/logo/LogoMain.vue';

const authState = container.get<IAuthState>(
  SYMBOLS.States.AuthState
);

const { userContext } = authState;
const { can } = useFeatureAccess();
const { isComplete: profileComplete, refresh: refreshProfileCompleteness } = useOrganizationProfileCompleteness();

const { mobile } = useDisplay()

const appVersion = getRuntimeConfig().version ?? 'local';

const isHovered = ref(false);

const {
  sidebarDrawer,
  miniSidebar,
  setMiniSidebar
} = useCustomizerState();

const sidebarMenu = computed(() => {
  if (
    userContext.value?.platformRole === 'super_admin' &&
    userContext.value.isGlobalContext
  ) {
    return superAdminMenu;
  }

  const role = userContext.value?.membership?.role ?? '';
  const filtered = filterMenuByRole(menu, role).filter(
    item => item.to !== '/weather' || can('hail_monitoring'),
  );

  // Injecter le badge dynamique sur l'entrée Météo grêle
  return filtered.map(item => {
    if (item.to === '/weather') {
      return {
        ...item,
        chip: hailActiveCount.value > 0 ? String(hailActiveCount.value) : undefined,
        chipColor: 'error',
        chipVariant: 'flat',
      };
    }
    if (item.to === '/organization/profile') {
      return { ...item, alert: profileComplete.value === false };
    }
    return item;
  });
});

watch(
  () => [userContext.value?.organization?.id, userContext.value?.membership?.role],
  ([organizationId, role]) => {
    if (organizationId && role === 'admin') refreshProfileCompleteness();
  },
  { immediate: true },
);
</script>

<style scoped lang="scss">
.modern-sidebar {
  border-right: none !important;
  background: rgb(var(--v-theme-navBg)) !important;

  /* La zone de menu prend la hauteur restante (le bloc utilisateur est en bas)
     au lieu d'une hauteur fixe, et la scrollbar est masquée. */
  :deep(.scrollnavbar) {
    height: auto;
    flex: 1 1 auto;
    min-height: 0;
  }

  :deep(.ps__rail-y),
  :deep(.ps__rail-x) {
    display: none !important;
  }

  :deep(.v-list) {
    color: rgb(255 255 255 / 75%) !important;
  }

  :deep(.v-list-item--active),
  :deep(.v-list-item--active .v-list-item-title) {
    color: #fff !important;
  }

  :deep(.v-list-item:hover) {
    color: #fff !important;
  }

  :deep(.smallCap) {
    color: rgb(255 255 255 / 40%) !important;
    font-size: 0.7rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
}
</style>