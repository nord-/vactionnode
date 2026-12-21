<template>
  <dialog
    ref="dialog"
    class="modal"
    :open="modelValue"
    aria-labelledby="excerpt-title"
    @keydown="onKeydown"
  >
    <div class="modal-box">
      <h3 id="excerpt-title" class="font-bold text-lg mb-2">Utdrag för utskrift</h3>
      <div class="flex flex-col gap-2">
        <div class="flex flex-col gap-1">
          <label for="excerpt-range" class="text-sm">Period</label>
          <DateRangeField
            :key="`range-${fillCount}`"
            data-testid="excerpt-range"
            input-id="excerpt-range"
            v-model="range"
          />
        </div>
        <div class="flex flex-col gap-1">
          <label for="excerpt-group" class="text-sm">Grupp</label>
          <select
            id="excerpt-group"
            v-model="groupId"
            data-testid="excerpt-group"
            class="select w-full"
          >
            <option value="all">Alla grupper</option>
            <option v-for="g in groups" :key="g.id" :value="g.id">{{ g.name }}</option>
          </select>
        </div>
      </div>
      <div class="modal-action">
        <button class="btn" @click="$emit('update:modelValue', false)">Avbryt</button>
        <button
          data-testid="excerpt-open"
          class="btn btn-primary"
          :disabled="!range"
          @click="openExcerpt"
        >
          Öppna utdrag ↗
        </button>
      </div>
    </div>
  </dialog>
</template>

<script setup>
import { ref, watch } from 'vue';
import DateRangeField from './DateRangeField.vue';
import { useDialogFocus } from '../composables/useDialogFocus.js';

const props = defineProps({
  modelValue: { type: Boolean, required: true },
  groups: { type: Array, required: true },
  // Förvald period och grupp: { from, to, groupId }.
  prefill: { type: Object, required: true },
});

const emit = defineEmits(['update:modelValue', 'open']);

const dialog = ref(null);
const { onKeydown } = useDialogFocus(
  dialog,
  () => props.modelValue,
  () => emit('update:modelValue', false),
);

const range = ref(null);
const groupId = ref('all');
// Byter nyckel på periodfältet vid varje ifyllning, så att det monteras om och
// glömmer skriven text och felmeddelanden från förra öppningen.
const fillCount = ref(0);

// Fylls i varje gång dialogen öppnas, annars låg förra öppningens inmatning kvar.
function fill() {
  range.value = { from: props.prefill.from, to: props.prefill.to };
  groupId.value = props.prefill.groupId;
  fillCount.value++;
}
fill();

watch(
  () => props.modelValue,
  (isOpen) => {
    if (isOpen) fill();
  },
);

function openExcerpt() {
  if (!range.value) return;
  emit('open', { from: range.value.from, to: range.value.to, groupId: groupId.value });
  emit('update:modelValue', false);
}
</script>
