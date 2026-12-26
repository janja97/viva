<script setup lang="ts">
// Ručno osvježavanje weba: briše sve stranice iz Netlifyjevog keša (useCachePurge).
// Spremanje u adminu to radi samo, a ovo treba kad se nešto promijeni bez spremanja,
// npr. kampanja koja po datumu sama počne ili završi. Inače bi stranice čekale do tjedan dana.
const { purgeAll } = useCachePurge()
const isPurging = ref(false)
const done = ref(false)

async function refreshSite() {
  isPurging.value = true
  done.value = false
  await purgeAll()
  isPurging.value = false
  done.value = true
}
</script>

<template>
  <AdminCard title="Osvježi web">
    <p class="text-sm text-stone-600">
      Web pamti gotove stranice do tjedan dana, kako ne bi trošio mjesečni limit servera. Spremanje proizvoda, kategorija,
      kampanja i postavki osvježi web samo. Ovaj gumb treba samo kad kampanja počne ili završi sama, po datumu.
    </p>
    <div class="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
      <BaseButton variant="secondary" :loading="isPurging" @click="refreshSite">
        {{ isPurging ? 'Osvježavanje...' : 'Osvježi web' }}
      </BaseButton>
      <p v-if="done" class="text-sm text-emerald-700" role="status">Gotovo. Stranice se slažu iznova pri prvom otvaranju.</p>
    </div>
  </AdminCard>
</template>
