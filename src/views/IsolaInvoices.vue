<script setup>
import { onMounted, ref } from 'vue';
import { importIsolaPdf, listIsolaInvoices, registerIsolaReception, addIsolaNovelty } from '../services/isolaInvoiceApi';

const file = ref(null);
const date = ref('');
const loading = ref(false);
const uploading = ref(false);
const savingReceptionId = ref('');
const savingNoveltyId = ref('');
const message = ref('');
const errorMessage = ref('');
const summary = ref({ count: 0, netAmount: 0, associated: 0, clientNotFound: 0, routeNotFound: 0 });
const invoices = ref([]);
const receptionDate = ref({});
const noveltyText = ref({});
const openInvoiceId = ref('');
const dailySummaries = ref([]);
const selectedDay = ref('');

function selectFile(event) {
  file.value = event.target.files?.[0] || null;
}

async function load() {
  loading.value = true;
  errorMessage.value = '';
  try {
    const result = await listIsolaInvoices({ date: date.value });
    summary.value = result.summary;
    invoices.value = result.invoices;
    dailySummaries.value = Array.isArray(result.dailySummaries) ? result.dailySummaries : [];
  } catch (error) {
    errorMessage.value = error.message;
  } finally {
    loading.value = false;
  }
}

async function upload() {
  if (!file.value) {
    errorMessage.value = 'Selecciona el PDF diario de ISOLA.';
    return;
  }
  uploading.value = true;
  message.value = '';
  errorMessage.value = '';
  try {
    const result = await importIsolaPdf(file.value);
    message.value = `Importadas ${result.result.imported} facturas: ${result.result.associated} asociadas, ${result.result.clientNotFound} clientes no encontrados y ${result.result.routeNotFound} rutas no encontradas.`;
    await load();
  } catch (error) {
    errorMessage.value = error.message;
  } finally {
    uploading.value = false;
  }
}

async function registerReception(invoice) {
  savingReceptionId.value = invoice._id;
  try {
    const receivedAt = receptionDate.value[invoice._id] || new Date().toISOString();
    await registerIsolaReception(invoice._id, receivedAt);
    message.value = `Recepción registrada para ${invoice.customerName}.`;
    await load();
  } catch (error) {
    errorMessage.value = error.message;
  } finally {
    savingReceptionId.value = '';
  }
}

async function saveNovelty(invoice) {
  const text = String(noveltyText.value[invoice._id] || '').trim();
  if (!text) {
    errorMessage.value = 'Escribe la novedad antes de guardar.';
    return;
  }
  savingNoveltyId.value = invoice._id;
  try {
    await addIsolaNovelty(invoice._id, text);
    noveltyText.value[invoice._id] = '';
    message.value = `Novedad registrada para ${invoice.customerName}.`;
    await load();
  } catch (error) {
    errorMessage.value = error.message;
  } finally {
    savingNoveltyId.value = '';
  }
}

function money(value) {
  return Number(value || 0).toLocaleString('es-VE', { style: 'currency', currency: 'USD' });
}

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString('es-VE') : '—';
}

function formatDateTime(value) {
  if (!value) return 'Sin registrar';
  const dateValue = new Date(value);
  return Number.isNaN(dateValue.getTime())
    ? 'Sin registrar'
    : dateValue.toLocaleString('es-VE', { dateStyle: 'medium', timeStyle: 'short' });
}

function associationLabel(status) {
  return {
    associated: 'Asociada',
    'client-not-found': 'Cliente no encontrado',
    'route-not-found': 'Ruta no encontrada',
    manual: 'Revisión manual',
  }[status] || status;
}

function duration(invoice) {
  if (!invoice.receivedAt) return 'Pendiente de recepción';
  const minutes = Number(invoice.dispatchDurationMinutes || 0);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  return `${days ? `${days} d ` : ''}${hours} h`;
}

async function selectDay(day) {
  selectedDay.value = selectedDay.value === day ? '' : day;
  date.value = selectedDay.value;
  await load();
}

function formatDay(day) {
  if (!day) return 'Sin día';
  const value = new Date(`${day}T12:00:00`);
  return Number.isNaN(value.getTime())
    ? day
    : value.toLocaleDateString('es-VE', { weekday: 'short', day: '2-digit', month: 'long', year: 'numeric' });
}

onMounted(load);
</script>

<template>
  <main class="invoice-page">
    <header class="hero-panel">
      <div>
        <p class="eyebrow">Administración logística</p>
        <h1>Facturación diaria ISOLA</h1>
        <p class="hero-copy">Carga facturas, controla recepciones y registra novedades por cliente.</p>
      </div>
      <button class="refresh-button" type="button" :disabled="loading" @click="load">
        {{ loading ? 'Actualizando...' : 'Actualizar listado' }}
      </button>
    </header>

    <section class="control-panel">
      <div class="file-control">
        <span class="control-label">Archivo diario</span>
        <label class="file-picker">
          <input type="file" accept="application/pdf" @change="selectFile" />
          <span>{{ file ? file.name : 'Seleccionar PDF de facturación' }}</span>
        </label>
      </div>
      <button class="primary-button" type="button" :disabled="uploading || !file" @click="upload">
        {{ uploading ? 'Procesando PDF...' : 'Importar PDF' }}
      </button>
    </section>

    <section class="filter-row">
      <label>Fecha de consulta
        <input v-model="date" type="date" @change="load" />
      </label>
      <span v-if="loading" class="loading-label">Consultando facturas...</span>
    </section>

    <section v-if="dailySummaries.length" class="day-grid">
      <button
        v-for="day in dailySummaries"
        :key="day.day"
        type="button"
        class="day-card"
        :class="{ active: selectedDay === day.day }"
        @click="selectDay(day.day)"
      >
        <span class="day-name">{{ formatDay(day.day) }}</span>
        <strong>{{ day.count }} facturas</strong>
        <small>{{ money(day.netAmount) }} · {{ day.received }} recibidas · {{ day.novelties }} novedades</small>
      </button>
    </section>

    <div v-if="message" class="feedback feedback-success">{{ message }}</div>
    <div v-if="errorMessage" class="feedback feedback-error">{{ errorMessage }}</div>

    <section class="summary-grid">
      <article><span>Facturas</span><strong>{{ summary.count }}</strong></article>
      <article><span>Total neto</span><strong>{{ money(summary.netAmount) }}</strong></article>
      <article><span>Asociadas</span><strong>{{ summary.associated }}</strong></article>
      <article><span>Pendientes</span><strong>{{ summary.clientNotFound + summary.routeNotFound }}</strong></article>
    </section>

    <section class="table-card">
      <div class="table-heading">
        <div><h2>Detalle de facturación</h2><p>{{ invoices.length }} facturas mostradas</p></div>
      </div>
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Fecha</th><th>Pedido / Nota</th><th>Cliente</th><th>Neto</th><th>Ruta</th><th>Estado</th><th>Recepción</th><th>Novedades</th><th>Tiempo</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="invoice in invoices" :key="invoice._id">
              <td><strong>{{ formatDate(invoice.invoiceDate) }}</strong></td>
              <td><strong>{{ invoice.orderNumber }}</strong><small>Nota {{ invoice.noteNumber || '—' }}</small></td>
              <td><strong>{{ invoice.customerName || 'Cliente no identificado' }}</strong><small>RIF {{ invoice.customerRif || '—' }}</small></td>
              <td class="amount">{{ money(invoice.netAmount) }}</td>
              <td>{{ invoice.routeLabel || 'Sin ruta' }}</td>
              <td><span class="status-pill" :class="invoice.associationStatus">{{ associationLabel(invoice.associationStatus) }}</span></td>
              <td class="action-cell">
                <small v-if="invoice.receivedAt">{{ formatDateTime(invoice.receivedAt) }}</small>
                <input v-model="receptionDate[invoice._id]" type="datetime-local" :aria-label="`Recepción de ${invoice.customerName}`" />
                <button type="button" :disabled="savingReceptionId === invoice._id" @click="registerReception(invoice)">
                  {{ savingReceptionId === invoice._id ? 'Guardando...' : (invoice.receivedAt ? 'Actualizar' : 'Registrar') }}
                </button>
              </td>
              <td class="action-cell">
                <div v-if="invoice.novelties?.length" class="novelty-list">
                  <div v-for="novelty in invoice.novelties" :key="novelty._id">
                    <strong>{{ novelty.text }}</strong>
                    <small>{{ formatDateTime(novelty.createdAt) }}</small>
                  </div>
                </div>
                <input v-model="noveltyText[invoice._id]" type="text" placeholder="Escribir novedad" />
                <button type="button" :disabled="savingNoveltyId === invoice._id" @click="saveNovelty(invoice)">
                  {{ savingNoveltyId === invoice._id ? 'Guardando...' : 'Guardar' }}
                </button>
              </td>
              <td><span class="duration" :class="invoice.receivedAt ? 'received' : ''">{{ duration(invoice) }}</span></td>
            </tr>
            <tr v-if="!loading && !invoices.length">
              <td colspan="9" class="empty-state">No hay facturas para la fecha seleccionada.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </main>
</template>

<style scoped>
.invoice-page{max-width:1500px;margin:0 auto;padding:22px 24px 40px}.hero-panel{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:22px 24px;border-radius:16px;color:#f8fafc;background:linear-gradient(135deg,#102347 0%,#183d68 100%);box-shadow:0 12px 30px rgba(15,23,42,.16)}.eyebrow{margin:0 0 5px;color:#93c5fd;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.12em}.hero-panel h1{margin:0;font-size:30px}.hero-copy{margin:7px 0 0;color:#cbd5e1}.refresh-button,.primary-button{border:0;border-radius:9px;font-weight:800;cursor:pointer}.refresh-button{padding:11px 14px;background:rgba(255,255,255,.11);border:1px solid rgba(255,255,255,.18);color:#fff}.refresh-button:disabled,.primary-button:disabled{opacity:.55;cursor:not-allowed}.control-panel{display:flex;align-items:flex-end;gap:14px;margin-top:14px;padding:16px;border:1px solid #dbe5f0;border-radius:14px;background:#fff}.file-control{flex:1}.control-label{display:block;margin-bottom:7px;color:#475569;font-size:12px;font-weight:800}.file-picker{display:flex;align-items:center;height:43px;padding:0 12px;border:1px dashed #94a3b8;border-radius:9px;background:#f8fafc;color:#334155;overflow:hidden}.file-picker input{width:260px}.primary-button{height:43px;padding:0 18px;background:#2563eb;color:#fff}.filter-row{display:flex;align-items:center;justify-content:space-between;margin:14px 2px}.filter-row label{color:#475569;font-size:13px;font-weight:700}.filter-row input{margin-left:8px;height:38px;border:1px solid #d7e0ea;border-radius:8px;padding:0 10px}.loading-label{color:#64748b;font-size:12px}.feedback{margin:12px 0;padding:12px 14px;border-radius:10px;font-weight:700}.feedback-success{color:#166534;background:#dcfce7;border:1px solid #bbf7d0}.feedback-error{color:#991b1b;background:#fee2e2;border:1px solid #fecaca}.summary-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:12px 0}.summary-grid article{min-height:92px;padding:16px;border:1px solid #dbe5f0;border-radius:13px;background:#fff;box-shadow:0 5px 18px rgba(15,23,42,.05)}.summary-grid span{display:block;color:#64748b;font-size:13px}.summary-grid strong{display:block;margin-top:8px;color:#0f172a;font-size:24px}.table-card{overflow:hidden;border:1px solid #dbe5f0;border-radius:14px;background:#fff}.table-heading{padding:15px 18px;border-bottom:1px solid #e2e8f0}.table-heading h2{margin:0;font-size:17px}.table-heading p{margin:4px 0 0;color:#64748b;font-size:12px}.table-scroll{overflow:auto}table{width:100%;min-width:1180px;border-collapse:collapse}th{padding:11px 12px;background:#f8fafc;color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:.04em;text-align:left}td{padding:12px;border-top:1px solid #edf2f7;color:#334155;font-size:13px;vertical-align:top}tbody tr:hover{background:#f8fbff}td strong{display:block;color:#0f172a}td small{display:block;margin-top:4px;color:#64748b;font-size:11px}.amount{color:#0f172a;font-weight:800}.status-pill{display:inline-block;max-width:150px;padding:5px 8px;border-radius:999px;background:#e2e8f0;color:#475569;font-size:11px;font-weight:800}.status-pill.associated{background:#dcfce7;color:#166534}.status-pill.client-not-found,.status-pill.route-not-found{background:#fee2e2;color:#991b1b}.action-cell{min-width:180px}.action-cell input{display:block;width:170px;height:34px;margin-bottom:6px;border:1px solid #d7e0ea;border-radius:7px;padding:0 7px}.action-cell button{border:0;border-radius:7px;padding:7px 9px;background:#eaf2ff;color:#1d4ed8;font-size:12px;font-weight:800;cursor:pointer}.novelty-list{max-height:130px;margin-bottom:7px;overflow:auto}.novelty-list div{margin-bottom:5px;padding:7px;border-left:3px solid #f59e0b;border-radius:6px;background:#fffbeb}.duration{display:inline-block;padding:6px 8px;border-radius:999px;background:#f1f5f9;color:#475569;font-weight:800;white-space:nowrap}.duration.received{background:#dcfce7;color:#166534}.empty-state{text-align:center;padding:36px!important;color:#94a3b8}@media(max-width:900px){.invoice-page{padding:14px}.hero-panel{align-items:flex-start}.summary-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.control-panel{align-items:stretch}.file-picker input{width:180px}}@media(max-width:600px){.hero-panel{flex-direction:column}.control-panel{flex-direction:column}.file-picker input{width:150px}.primary-button{width:100%}.summary-grid{grid-template-columns:1fr 1fr}.filter-row{align-items:flex-start;flex-direction:column;gap:8px}}.day-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;margin:14px 0}.day-card{text-align:left;padding:14px;border:1px solid #dbe5f0;border-radius:12px;background:#fff;color:#334155;cursor:pointer}.day-card:hover{border-color:#93b4df;transform:translateY(-1px)}.day-card.active{border-color:#2563eb;background:#eff6ff;box-shadow:0 5px 16px rgba(37,99,235,.12)}.day-card .day-name{display:block;color:#64748b;font-size:12px;font-weight:800}.day-card strong{display:block;margin:7px 0 4px;color:#0f172a;font-size:18px}.day-card small{color:#64748b;font-size:11px}
</style>
