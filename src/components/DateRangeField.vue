<template>
  <div v-bind="$attrs" class="flex flex-col gap-1">
    <VueDatePicker
      v-model="model"
      :locale="pickerLocale"
      :formats="{ input: inputPattern }"
      :text-input="{ format: parseOne, rangeSeparator: SEPARATOR, separators: SEPARATORS, applyOnBlur: true }"
      :range="{ maxRange: MAX_EXCERPT_DAYS - 1, partialRange: false }"
      :multi-calendars="2"
      :week-start="1"
      :week-numbers="{ type: 'iso', label: 'v' }"
      :time-config="{ enableTimePicker: false }"
      :placeholder="placeholder"
      :input-attrs="{ id: inputId || undefined }"
      auto-apply
      teleport
      @text-input="onTextInput"
      @blur="onBlur"
      @closed="onBlur"
    />
    <p v-if="error" class="text-error text-sm">{{ error }}</p>
    <p v-else-if="days" class="text-sm opacity-70">{{ days === 1 ? '1 dag' : `${days} dagar` }}</p>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { VueDatePicker } from '@vuepic/vue-datepicker';
import '@vuepic/vue-datepicker/dist/main.css';
import { formatDate, parseDate } from '../lib/dateFormat.js';
import { dateFnsLocale } from '../lib/dateFnsLocale.js';
import { userLocale } from '../lib/locale.js';
import { toIso, fromIso } from '../lib/dates.js';
import { MAX_EXCERPT_DAYS, inclusiveDays } from '../lib/excerpt.js';

// data-testid m.fl. hamnar på omslaget; textfältet nås via omslaget.
defineOptions({ inheritAttrs: false });

const props = defineProps({
  // { from, to } som ISO-datum, eller null när inget (giltigt) intervall är valt.
  modelValue: { type: Object, default: null },
  locale: { type: String, default: () => userLocale() },
  // id på själva textfältet, så att en <label for> kan peka på det.
  inputId: { type: String, default: '' },
});
const emit = defineEmits(['update:modelValue']);

// Fältet visas med tankstreck, men det går lika bra att skriva ett vanligt
// bindestreck (blanksteg runt, eftersom ISO-datum själva innehåller '-').
const SEPARATORS = [' – ', ' - '];
const SEPARATOR = SEPARATORS[0];
// Inga reguljära specialtecken i avgränsarna, så de kan sättas ihop direkt.
const SEPARATOR_PATTERN = new RegExp(SEPARATORS.join('|'));

// Popupens månadsnamn och veckodagar följer användarens språk via date-fns;
// textfältet tolkas med Intl, samma som resten av appen.
const pickerLocale = computed(() => dateFnsLocale(props.locale));

// Biblioteket får Date[] (eller null), appen ser { from, to } (eller null).
// model-type går inte att använda av samma skäl som i DateField.
const model = computed({
  get: () => (props.modelValue
    ? [fromIso(props.modelValue.from), fromIso(props.modelValue.to)]
    : null),
  set: (value) => {
    // partialRange är av, så auto-apply väntar på slutdatumet; ett påbörjat
    // intervall ([start] eller [start, null]) är ändå inget värde.
    const [start, end] = value ?? [];
    if (!start || !end) {
      emit('update:modelValue', null);
      return;
    }
    const from = toIso(start);
    const to = toIso(end);
    if (inclusiveDays(from, to) > MAX_EXCERPT_DAYS) {
      emit('update:modelValue', null);
      return;
    }
    // Texten glöms först när ett giltigt intervall valts: när biblioteket
    // själv tömmer fältet ska felet för den avvisade texten ligga kvar.
    lastText.value = '';
    emit('update:modelValue', { from, to });
  },
});

// Datumformatet i språkets ordning som date-fns-mönster, t.ex. 'yyyy-MM-dd'
// för sv-SE och 'M/d/yyyy' för en-US. Det måste vara en sträng: när textfältet
// har fokus och ett intervall är valt formaterar biblioteket om det med
// date-fns, och en funktion som formats.input kastar då ett fel. Ett datum
// med ensiffrig månad och dag (4 mars) visar om språket fyller ut med nolla.
function datePattern(locale) {
  const sample = new Date(Date.UTC(2026, 2, 4));
  const parts = new Intl.DateTimeFormat(locale, {
    timeZone: 'UTC', numberingSystem: 'latn', calendar: 'gregory',
  }).formatToParts(sample);
  return parts
    .map(({ type, value }) => {
      if (type === 'year') return 'yyyy';
      if (type === 'month') return value.length === 2 ? 'MM' : 'M';
      if (type === 'day') return value.length === 2 ? 'dd' : 'd';
      return `'${value.replace(/'/g, "''")}'`;
    })
    .join('');
}

const inputPattern = computed(() => datePattern(props.locale));

// Anropas med varje datum i den skrivna texten (före och efter avgränsaren),
// men i v14 kan det också vara ett Date som ska bli text, så båda hanteras.
function parseOne(value) {
  if (value instanceof Date) return formatDate(toIso(value), props.locale);
  const iso = parseDate(value, props.locale);
  return iso ? fromIso(iso) : null;
}

const placeholder = computed(() => {
  const start = new Date();
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 13);
  return `t.ex. ${formatDate(toIso(start), props.locale)}${SEPARATOR}${formatDate(toIso(end), props.locale)}`;
});

// Antal dagar i det valda intervallet, båda ändar inräknade.
const days = computed(() => (props.modelValue
  ? inclusiveDays(props.modelValue.from, props.modelValue.to)
  : 0));

// Texten användaren senast skrev, tills biblioteket godtar ett värde.
const lastText = ref('');
const touched = ref(false);

// Varför den skrivna texten inte kan användas, eller null om den kan det.
// immediate: biblioteket avvisar ett för långt intervall utan ett ord, så det
// måste förklaras direkt; annars ser fältet ut att ha fastnat.
function textProblem(text) {
  if (text.trim() === '') return null;
  const invalid = { message: 'Ogiltig period.', immediate: false };
  const [fromText, toText, ...rest] = text.split(SEPARATOR_PATTERN);
  if (!toText || rest.length) return invalid;
  const from = parseDate(fromText, props.locale);
  const to = parseDate(toText, props.locale);
  if (!from || !to) return invalid;
  if (from > to) {
    return { message: 'Slutdatumet kan inte vara före startdatumet.', immediate: false };
  }
  if (inclusiveDays(from, to) > MAX_EXCERPT_DAYS) {
    return { message: `Perioden får vara högst ${MAX_EXCERPT_DAYS} dagar.`, immediate: true };
  }
  return null;
}

// Ett giltigt värde utifrån ersätter den text som felet gällde.
watch(
  () => props.modelValue,
  (value) => {
    if (value) lastText.value = '';
  },
);

// Ett ogiltigt intervall visas först när fältet lämnas, inte mitt i inmatningen.
const error = computed(() => {
  const problem = textProblem(lastText.value);
  return problem && (problem.immediate || touched.value) ? problem.message : null;
});

function onTextInput(event) {
  lastText.value = typeof event === 'string' ? event : event.target.value;
  touched.value = false;
}

// Biblioteket behåller sitt gamla värde när texten avvisas, medan fältet
// visar den nya texten. Värdet töms därför när fältet lämnas, så att
// föräldern inte använder något annat än det som står i fältet. Det görs inte
// medan man skriver: ett tomt värde utifrån får biblioteket att tömma
// textfältet, och då försvann det användaren höll på att skriva.
function onBlur() {
  touched.value = true;
  if (textProblem(lastText.value)) emit('update:modelValue', null);
}
</script>
