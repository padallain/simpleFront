<script setup>
import { onMounted, ref } from 'vue';
import { importIsolaPdf, listIsolaInvoices, registerIsolaReception, addIsolaNovelty } from '../services/isolaInvoiceApi';

const file = ref(null);
const date = ref('');
const loading = ref(false);
const message = ref('');
const errorMessage = ref('');
const summary = ref({ count: 0, netAmount: 0, associated: 0, clientNotFound: 0, routeNotFound: 0 });
const invoices = ref([]);
const receptionDate = ref({});
const noveltyText = ref({});
const openInvoiceId = ref('');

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
  loading.value = true;
  message.value = '';
  errorMessage.value = '';
  try {
    const result = await importIsolaPdf(file.value);
    message.value = `Importadas ${result.result.imported} facturas: ${result.result.associated} asociadas, ${result.result.clientNotFound} clientes no encontrados y ${result.result.routeNotFound} rutas no encontradas.`;
    await load();
  } catch (error) {
    errorMessage.value = error.message;
  } finally {
    loading.value = false;
  }
}

async function registerReception(invoice) {
  try {
    loading.value = true;
    const receivedAt = receptionDate.value[invoice._id] || new Date().toISOString();
    await registerIsolaReception(invoice._id, receivedAt);
    message.value = `Recepción registrada para ${invoice.customerName}.`;
    await load();
  } catch (error) {
    errorMessage.value = error.message;
  } finally {
    loading.value = false;
  }
}

async function saveNovelty(invoice) {
  const text = String(noveltyText.value[invoice._id] || '').trim();
  if (!text) {
    errorMessage.value = 'Escribe la novedad antes de guardar.';
    return;
  }
  try {
    loading.value = true;
    await addIsolaNovelty(invoice._id, text);
    noveltyText.value[invoice._id] = '';
    message.value = `Novedad registrada para ${invoice.customerName}.`;
    await load();
  } catch (error) {
    errorMessage.value = error.message;
  } finally {
    loading.value = false;
  }
}

function money(value) {
  return Number(value || 0).toLocaleString('es-VE', { style: 'currency', currency: 'USD' });
}

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString('es-VE') : '—';
}

function duration(invoice) {
  if (!invoice.receivedAt) return 'Pendiente de recepción';
  const minutes = Number(invoice.dispatchDurationMinutes || 0);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  return `${days ? `${days} d ` : ''}${hours} h`;
}

onMounted(load);
</script>

<template>
  <main class="invoice-page">
    <header class="invoice-heading">
      <div><p>Administración</p><h1>Facturación diaria ISOLA</h1></div>
    </header>
      <div class="upload-card">
        <input type="file" accept="application/pdf" @change="selectFile" />
        <button type="button" :disabled="loading" @click="upload">{{ loading ? 'Procesando...' : 'Cargar PDF diario' }}</button>
      </div>
      <div v-if="message" class="ok">{{ message }}</div>
      <div v-if="errorMessage" class="error">{{ errorMessage }}</div>

      <section class="filters">
        <label>Fecha
          <input v-model="date" type="date" @change="load" />
        </label>
      </section>

      <section class="cards">
        <article><span>Facturas</span><strong>{{ summary.count }}</strong></article>
        <article><span>Total neto</span><strong>{{ money(summary.netAmount) }}</strong></article>
        <article><span>Asociadas</span><strong>{{ summary.associated }}</strong></article>
        <article><span>Pendientes</span><strong>{{ summary.clientNotFound + summary.routeNotFound }}</strong></article>
      </section>

      <section class="table-card">
        <table>
          <thead><tr><th>Fecha</th><th>Pedido</th><th>Nota</th><th>Cliente</th><th>RIF</th><th>Neto</th><th>Ruta</th><th>Estado</th><th>Recepción</th><th>Novedad</th><th>Duración</th></tr></thead>
          <tbody>
            <tr v-for="invoice in invoices" :key="invoice._id">
              <td>{{ formatDate(invoice.invoiceDate) }}</td>
              <td>{{ invoice.orderNumber }}</td>
              <td>{{ invoice.noteNumber || '—' }}</td>
              <td>{{ invoice.customerName }}</td>
              <td>{{ invoice.customerRif }}</td>
              <td>{{ money(invoice.netAmount) }}</td>
              <td>{{ invoice.routeLabel || '—' }}</td>
              <td>{{ invoice.associationStatus }}</td>
              <td>
                <input v-model="receptionDate[invoice._id]" type="datetime-local" />
                <button @click="registerReception(invoice)">Registrar recepción</button>
              </td>
              <td>
                <input v-model="noveltyText[invoice._id]" type="text" placeholder="Escribe una novedad" />
                <button @click="saveNovelty(invoice)">Guardar novedad</button>
                <div v-if="invoice.novelties?.length" class="novelty-list">
                  <div v-for="novelty in invoice.novelties" :key="novelty._id">
                    {{ novelty.text }} · {{ formatDate(novelty.createdAt) }}
                  </div>
                </div>
              </td>
              <td>{{ duration(invoice) }}</td>
            </tr>
            <tr v-if="!invoices.length"><td colspan="11">No hay facturas para mostrar.</td></tr>
          </tbody>
        </table>
      </section>
  </main>
</template>

<style scoped>
.invoice-page{max-width:1500px;margin:0 auto;padding:24px}.invoice-heading{display:flex;justify-content:space-between;align-items:center}.invoice-heading p{margin:0;color:#64748b}.invoice-heading h1{margin:4px 0}.upload-card,.filters,.table-card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:14px;margin:12px 0}.upload-card{display:flex;gap:12px}.upload-card button{border:0;border-radius:8px;background:#2563eb;color:#fff;padding:10px 16px}.cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.cards article{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:16px}.cards span{display:block;color:#64748b}.cards strong{font-size:22px}.table-card{overflow:auto}table{width:100%;border-collapse:collapse}th,td{padding:10px;border-bottom:1px solid #e2e8f0;text-align:left}.table-card input{width:150px}.table-card button{margin:4px 0;border:0;border-radius:6px;padding:6px 8px;background:#2563eb;color:#fff}.novelty-list{margin-top:6px;font-size:12px;color:#475569}.novelty-list div{border-top:1px solid #e2e8f0;padding-top:4px}.ok{color:#166534;background:#dcfce7;padding:10px;border-radius:8px}.error{color:#991b1b;background:#fee2e2;padding:10px;border-radius:8px}.filters input{margin-left:8px;padding:8px}@media(max-width:800px){.cards{grid-template-columns:1fr 1fr}.invoice-heading{display:block}}
</style>
