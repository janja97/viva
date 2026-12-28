<script setup lang="ts">
// Ručna objava weba (request_site_build, migracija 0052). Kupci izmjene vide odmah i bez nje (plugins/04.fresh.client.ts),
// a objava ih upisuje u gotove stranice koje čita Google. Sama se pokreće svaku noć ako je bilo izmjena.
const supabase = useSupabase()
const isSending = ref(false)
const message = ref('')
const errorMessage = ref('')

const RESULTS = {
  requested: 'Objava je pokrenuta. Gotova je za nekoliko minuta.',
  recent: 'Objava je već pokrenuta u zadnjih 10 minuta.',
}

async function publish() {
  isSending.value = true
  message.value = ''
  errorMessage.value = ''
  const { data, error } = await supabase.rpc('request_site_build')
  isSending.value = false
  if (error) {
    console.error(error)
    errorMessage.value = 'Objava nije pokrenuta. Pokušaj ponovno.'
  } else if (data === 'no_hook') {
    errorMessage.value = 'U bazi još nije upisana Netlifyjeva adresa za objavu (build hook).'
  } else {
    message.value = RESULTS[data]
  }
}
</script>

<template>
  <AdminCard title="Objavi web">
    <p class="text-sm text-stone-600">
      Kupci izmjene vide odmah nakon spremanja. Google ih vidi nakon objave, koja se sama pokreće svaku noć ako je bilo
      izmjena. Ovaj gumb treba samo kad ne želiš čekati noć, npr. nakon dodavanja nove kolekcije.
    </p>
    <div class="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
      <BaseButton variant="secondary" :loading="isSending" @click="publish">
        {{ isSending ? 'Pokretanje...' : 'Objavi web' }}
      </BaseButton>
      <p v-if="message" class="text-sm text-emerald-700" role="status">{{ message }}</p>
      <p v-if="errorMessage" class="text-sm text-red-700" role="alert">{{ errorMessage }}</p>
    </div>
  </AdminCard>
</template>
