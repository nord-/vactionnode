<template>
  <VueDatePicker
    :model-value="pickerValue"
    :locale="pickerLocale"
    month-picker
    auto-apply
    teleport
    @update:model-value="onPick"
  >
    <template #trigger>
      <button type="button" class="btn btn-sm join-item" aria-label="Välj månad" title="Välj månad">
        {{ text }} <span class="mdi mdi-menu-down"></span>
      </button>
    </template>
  </VueDatePicker>
</template>

<script setup>
import { computed } from 'vue';
import { VueDatePicker } from '@vuepic/vue-datepicker';
import '@vuepic/vue-datepicker/dist/main.css';
import { formatMonthRange } from '../lib/dateFormat.js';
import { dateFnsLocale } from '../lib/dateFnsLocale.js';
import { userLocale } from '../lib/locale.js';

// Månadsväljare som en knapp ("november 2026") med datepickerns
// månadsrutnät som popup. Appen ser 'YYYY-MM', biblioteket { month, year }
// med nollbaserad månad.
const props = defineProps({
  modelValue: { type: String, required: true },
  // Sista månaden i intervallet; knappen visar då hela intervallet.
  until: { type: String, default: '' },
  locale: { type: String, default: () => userLocale() },
});
const emit = defineEmits(['update:modelValue']);

const pickerLocale = computed(() => dateFnsLocale(props.locale));
const text = computed(() => formatMonthRange(props.modelValue, props.until || props.modelValue, props.locale));
const pickerValue = computed(() => ({
  year: Number(props.modelValue.slice(0, 4)),
  month: Number(props.modelValue.slice(5, 7)) - 1,
}));

function onPick(value) {
  if (!value) return;
  emit('update:modelValue', `${value.year}-${String(value.month + 1).padStart(2, '0')}`);
}
</script>
