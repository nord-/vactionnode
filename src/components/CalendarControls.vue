<template>
  <div class="flex flex-wrap items-end gap-3 mb-4">
    <label class="flex flex-col gap-1">
      <span class="text-sm">Grupp</span>
      <select
        data-testid="group-filter"
        class="select select-sm w-auto"
        :value="groupFilterId"
        @change="$emit('update:groupFilter', $event.target.value)"
      >
        <option value="all">Alla grupper</option>
        <option v-for="g in groups" :key="g.id" :value="g.id">{{ g.name }}</option>
      </select>
    </label>
    <div class="join">
      <button
        data-testid="today"
        class="btn btn-sm join-item"
        title="Visa innevarande månad"
        @click="goToToday"
      >
        Idag
      </button>
      <button
        data-testid="prev-month"
        class="btn btn-sm join-item"
        aria-label="Föregående månad"
        title="Föregående månad"
        @click="stepMonth(-1)"
      >
        <span class="mdi mdi-chevron-left"></span>
      </button>
      <MonthField :model-value="fromMonth" :until="toMonth" @update:model-value="selectRange($event, span)" />
      <button
        data-testid="next-month"
        class="btn btn-sm join-item"
        aria-label="Nästa månad"
        title="Nästa månad"
        @click="stepMonth(1)"
      >
        <span class="mdi mdi-chevron-right"></span>
      </button>
    </div>
    <div class="join" role="group" aria-label="Antal månader">
      <button
        v-for="n in SPANS"
        :key="n"
        :data-testid="`span-${n}`"
        class="btn btn-sm join-item"
        :class="{ 'btn-active': n === span }"
        :aria-pressed="n === span"
        :title="`Visa ${n} ${n === 1 ? 'månad' : 'månader'}`"
        @click="selectRange(fromMonth, n)"
      >
        {{ n }} mån
      </button>
    </div>
    <button data-testid="open-excerpt" class="btn btn-sm ml-auto" @click="$emit('open-excerpt')">
      <span class="mdi mdi-printer"></span> Utdrag…
    </button>
    <button data-testid="add-vacation" class="btn btn-primary btn-sm" @click="$emit('add-vacation')">
      <span class="mdi mdi-plus"></span> Lägg till semester
    </button>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { defaultRange } from '../composables/useDefaultRange.js';
import { monthRangeOfSpan, monthSpanCount, shiftMonthRange } from '../lib/dates.js';
import MonthField from './MonthField.vue';

const SPANS = [1, 2, 3];

const props = defineProps({
  fromMonth: { type: String, required: true },
  toMonth: { type: String, required: true },
  groups: { type: Array, required: true },
  groupFilterId: { type: [String, null], default: 'all' },
});

const emit = defineEmits(['update:range', 'update:groupFilter', 'add-vacation', 'open-excerpt']);

// Spannet läses ur intervallet, så inget eget tillstånd behövs.
const span = computed(() => monthSpanCount(props.fromMonth, props.toMonth));

function selectRange(from, months) {
  emit('update:range', monthRangeOfSpan(from, months));
}

function goToToday() {
  selectRange(defaultRange(new Date()).from, span.value);
}

function stepMonth(delta) {
  emit('update:range', shiftMonthRange({ from: props.fromMonth, to: props.toMonth }, delta));
}
</script>
