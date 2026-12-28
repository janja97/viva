// Broj u ključu stranice (app.vue). Povećanje je ponovno stvara sa svježim podacima (plugins/04.fresh.client.ts).
export const usePageVersion = () => useState('page-version', () => 0)
