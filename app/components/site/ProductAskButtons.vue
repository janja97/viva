<script setup lang="ts">
import { MessageCircle, Send } from '@lucide/vue'

// "Pitajte za ovaj model" na stranici proizvoda: WhatsApp s gotovom porukom (naziv, boja, šifra i poveznica,
// od koje WhatsApp sam pokaže sliku) i Viber, ako su upisani u postavkama trgovine.
// Kupci u BiH najčešće prije kupnje pitaju za veličinu ili dostupnost, pa ne moraju prvo u košaricu.
const props = defineProps<{
  productName: string
  colorName: string
  sku: string
  url: string
}>()

const { settings } = useStoreSettings()

const whatsapp = computed(() => {
  if (!settings.value.whatsapp) return ''
  const code = props.sku ? ` (šifra ${props.sku})` : ''
  const text = `Pozdrav, zanima me ${props.productName} ${props.colorName.toLowerCase()}${code}:\n${props.url}`
  return whatsappUrl(settings.value.whatsapp, text)
})
// Viber ne prima gotov tekst u razgovor s brojem, pa otvara samo razgovor.
const viber = computed(() => settings.value.viber ? `viber://chat?number=${encodeURIComponent(phoneDigits(settings.value.viber))}` : '')

const linkClass = 'inline-flex min-h-13 flex-1 items-center justify-center gap-2 border border-line bg-white px-4 text-center text-xs font-medium uppercase tracking-[0.16em] transition-colors hover:border-ink'
</script>

<template>
  <div v-if="whatsapp || viber" class="mt-4">
    <p class="text-sm text-muted">Pitanje o veličini ili dostupnosti? Pišite nam:</p>
    <div class="mt-2 flex gap-2">
      <a v-if="whatsapp" :href="whatsapp" target="_blank" rel="noopener nofollow" :class="linkClass">
        <MessageCircle class="size-4 text-gold" stroke-width="1.5" aria-hidden="true" />
        WhatsApp
      </a>
      <a v-if="viber" :href="viber" rel="nofollow" :class="linkClass">
        <Send class="size-4 text-gold" stroke-width="1.5" aria-hidden="true" />
        Viber
      </a>
    </div>
  </div>
</template>
