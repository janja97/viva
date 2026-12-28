<script setup lang="ts">
import type { RouteLocationNormalizedLoaded } from 'vue-router'

const { siteName, supabaseUrl } = useRuntimeConfig().public

useHead({
  titleTemplate: (title) => pageTitle(title, siteName),
  // Slike proizvoda i podaci dolaze sa Supabasea, pa se veza otvara odmah (brže prve slike).
  link: supabaseUrl ? [{ rel: 'preconnect', href: supabaseUrl, crossorigin: '' }, { rel: 'dns-prefetch', href: supabaseUrl }] : [],
})

// Isti ključ kao Nuxtov (definePageMeta key), uz broj koji se povećava kad stranicu treba učitati iznova.
const version = usePageVersion()
function pageKey(route: RouteLocationNormalizedLoaded) {
  const { key } = route.meta
  return `${typeof key === 'function' ? key(route) : key ?? route.path}#${version.value}`
}
</script>

<template>
  <NuxtRouteAnnouncer />
  <NuxtLoadingIndicator color="#b8923f" />
  <NuxtLayout>
    <NuxtPage :page-key="pageKey" />
  </NuxtLayout>
</template>
