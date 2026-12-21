<template>
  <div class="excerpt p-4 bg-base-100">
    <p v-if="!excerpt">Ogiltig period för utdrag.</p>
    <p v-else-if="error" role="alert">{{ error }}</p>
    <template v-else>
      <h1 class="text-lg font-bold mb-2">{{ title }}</h1>
      <CalendarGrid
        :groups="groups"
        :persons="persons"
        :vacations="vacations"
        :holidays="holidays"
        :from-date="excerpt.from"
        :to-date="excerpt.to"
        :group-filter-id="groupFilterId"
      />
    </template>
  </div>
</template>

<script setup>
import { computed, watchEffect } from 'vue';
import CalendarGrid from './CalendarGrid.vue';
import { formatDate } from '../lib/dateFormat.js';
import { userLocale } from '../lib/locale.js';

const props = defineProps({
  excerpt: { type: Object, default: null },
  groups: { type: Array, required: true },
  persons: { type: Array, required: true },
  vacations: { type: Array, required: true },
  holidays: { type: Array, default: () => [] },
  error: { type: String, default: null },
  locale: { type: String, default: () => userLocale() },
});

// Gruppen utdraget gäller. groupId är en sträng, gruppernas id kan vara tal.
// En okänd grupp faller tillbaka på alla grupper.
const group = computed(() => {
  if (!props.excerpt) return null;
  return props.groups.find((g) => String(g.id) === props.excerpt.groupId) ?? null;
});

const groupFilterId = computed(() => (group.value ? group.value.id : 'all'));

const title = computed(() => {
  const { from, to } = props.excerpt;
  const groupName = group.value ? group.value.name : 'Alla grupper';
  return `Semester ${formatDate(from, props.locale)} – ${formatDate(to, props.locale)} · ${groupName}`;
});

// Rubriken blir filnamn när utdraget sparas som PDF. Utskriften startar
// användaren själv (Ctrl+P); fliken öppnar ingen utskriftsdialog.
watchEffect(() => {
  if (props.excerpt) document.title = title.value;
});
</script>

<style>
/* Utskriften gäller bara utdraget: allt ligger under .excerpt eller den
   namngivna sidan, så huvudkalenderns utskrift påverkas inte. */
@page excerpt {
  size: A4 landscape;
  margin: 10mm;
}

@media print {
  .excerpt {
    page: excerpt;
    padding: 0;
  }
  .excerpt table {
    width: 100%;
    table-layout: fixed;
    font-size: 7pt;
    print-color-adjust: exact;
    -webkit-print-color-adjust: exact;
  }
  .excerpt .overflow-x-auto {
    overflow: visible;
    border: 0;
  }
  .excerpt .sticky {
    position: static;
  }
  .excerpt thead tr:first-child th:first-child {
    width: 30mm;
    min-width: 0;
  }
  .excerpt [data-testid="day-header"] > div {
    width: auto;
  }
  .excerpt thead th {
    overflow: hidden;
    white-space: nowrap;
  }
  /* Rubrikraderna behåller annars sina skärmstorlekar (text-xs, 10px) och
     klipps i smala dagkolumner: ca 2,7 mm per dag vid 92 dagar. Veckonumret
     skrivs därför utan "v." så att "51" ryms i en enda kolumn. */
  .excerpt thead th,
  .excerpt thead th div {
    font-size: 6pt;
  }
  .excerpt thead th {
    padding-left: 0;
    padding-right: 0;
  }
  .excerpt .week-prefix {
    display: none;
  }
  /* Namncellen: ett långt namn klipps med … i stället för att ritas över
     de första dagarna. Grupprubrikerna är th och påverkas inte. */
  .excerpt tbody td:first-child {
    overflow: hidden;
    text-overflow: ellipsis;
    padding-left: 1mm;
  }
}
</style>
