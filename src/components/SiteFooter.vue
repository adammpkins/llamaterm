<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { REPO } from '@/content/site'
import Finale from './Finale.vue'
import FooterWaves from './FooterWaves.vue'
import Logo from './Logo.vue'
import MotionSwitch from './MotionSwitch.vue'
import Wordmark from './Wordmark.vue'

const route = useRoute()
// Until the router knows the page, its path is "/" everywhere.
const home = computed(() => route.matched.length > 0 && route.path === '/')
</script>

<template>
  <footer class="site-footer">
    <div v-if="home" class="relative">
      <FooterWaves v-slot="{ water, running }" class="with-finale"><Finale :water="water" :running="running" /></FooterWaves>
      <MotionSwitch />
    </div>
    <FooterWaves v-else />
    <div class="ground">
      <div class="shell flex flex-col gap-10 pt-8 pb-8 sm:flex-row sm:justify-between">
        <div>
          <div class="flex items-center gap-2.5"><Logo /><Wordmark /></div>
          <p class="mt-4 text-sm text-muted-foreground">An open source assistant for your terminal.</p>
          <p class="mt-1 text-sm text-muted-foreground">Version 2.1.0, MIT License.</p>
        </div>
        <div class="flex gap-16 text-sm sm:gap-20">
          <nav aria-labelledby="footer-product">
            <p id="footer-product" class="font-semibold">Product</p>
            <ul class="mt-2">
              <li><RouterLink to="/docs" class="footer-link">Docs</RouterLink></li>
              <li><a :href="`${REPO}/releases`" class="footer-link">Releases</a></li>
            </ul>
          </nav>
          <nav aria-labelledby="footer-project">
            <p id="footer-project" class="font-semibold">Project</p>
            <ul class="mt-2">
              <li><RouterLink to="/about" class="footer-link">About</RouterLink></li>
              <li><a :href="REPO" class="footer-link">Source</a></li>
              <li><a :href="`${REPO}/issues`" class="footer-link">Issues</a></li>
            </ul>
          </nav>
        </div>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.with-finale {
  height: var(--finale-height);
}

.ground {
  background: linear-gradient(180deg, var(--footer-ground), color-mix(in oklab, var(--footer-ground) 80%, black));
}

.footer-link {
  display: inline-block;
  padding-block: 0.3rem;
  color: var(--muted-foreground);
}

.footer-link:hover {
  color: var(--foreground);
  text-decoration: underline;
  text-underline-offset: 3px;
}
</style>
