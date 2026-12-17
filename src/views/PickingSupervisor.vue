<script setup>
import { computed, onMounted, ref } from 'vue';
import { pickingRequest } from '../services/pickingSupervisionApi';

const search = ref('');
const from = ref('');
const to = ref('');
const page = ref(1);
const total = ref(0);
const reports = ref([]);
const pickerPerformance = ref([]);
const reportsLoaded = ref(false);
const assignments = ref([]);
const phoneIds = ['1', '2', '3', '4', '5'];
const occupiedPhones = computed(() => new Set(assignments.value.filter(assignment => assignment.active).map(assignment => assignment.numeroTelefono)));
const pickers = ref([]);
const userId = ref('');
const numeroTelefono = ref('');
const busy = ref(false);
const error = ref('');
const notice = ref('');
const evaluationDrafts = ref({});
const missingProductDrafts = ref({});

async function loadReports(targetPage = 1) {
  busy.value = true;
  error.value = '';
  try {
    const result = await pickingRequest(`/reports?${new URLSearchParams({ search: search.value, from: from.value, to: to.value, page: targetPage })}`);
    reports.value = result.reports;
    pickerPerformance.value = result.performance || [];
    total.value = result.total;
    page.value = result.page;
    reportsLoaded.value = true;
  } catch (failure) { error.value = failure.message; }
  finally { busy.value = false; }
}

async function loadPhones() {
  const result = await pickingRequest('/phones');
  assignments.value = result.assignments;
  pickers.value = result.pickers;
}

async function toggleReports(event) {
  if (event.target.open && !reportsLoaded.value) await loadReports();
}

async function assignPhone() {
  busy.value = true;
  error.value = '';
  notice.value = '';
  try {
    await pickingRequest('/phones', { method: 'POST', body: JSON.stringify({ userId: userId.value, numeroTelefono: numeroTelefono.value }) });
    numeroTelefono.value = '';
    notice.value = 'Telefono asignado. El pickeador puede verlo en su pantalla.';
    await loadPhones();
  } catch (failure) { error.value = failure.message; }
  finally { busy.value = false; }
}

async function releasePhone(assignment) {
  if (!window.confirm(`Desasignar el equipo ${assignment.numeroTelefono} de ${assignment.username}? Se registrara quien lo retiro.`)) return;
  busy.value = true;
  error.value = '';
  try {
    await pickingRequest(`/phones/${assignment._id}/release`, { method: 'PATCH' });
    notice.value = `Equipo ${assignment.numeroTelefono} desasignado de ${assignment.username}.`;
    await loadPhones();
  } catch (failure) { error.value = failure.message; }
  finally { busy.value = false; }
}

function evaluationDraft(report) {
  if (!evaluationDrafts.value[report._id]) {
    evaluationDrafts.value[report._id] = {
      estado: report.evaluacion?.estado === 'pendiente' ? '' : report.evaluacion?.estado || '',
      estadoPicking: report.estadoPicking || '',
      observacion: report.evaluacion?.observacion || '',
    };
  }
  return evaluationDrafts.value[report._id];
}

function missingProductDraft(report) {
  if (!missingProductDrafts.value[report._id]) {
    missingProductDrafts.value[report._id] = { producto: '', cantidad: 1, observacion: '' };
  }
  return missingProductDrafts.value[report._id];
}

async function saveEvaluation(report) {
  const draft = evaluationDraft(report);
  if (!draft.estado || !draft.estadoPicking) { error.value = 'Selecciona el resultado y el estado del picking.'; return; }
  busy.value = true;
  error.value = '';
  try {
    await pickingRequest(`/reports/${report._id}/evaluation`, { method: 'PATCH', body: JSON.stringify(draft) });
    notice.value = `Evaluacion guardada para ${report.responsableId}.`;
    await loadReports(page.value);
  } catch (failure) { error.value = failure.message; }
  finally { busy.value = false; }
}

async function addMissingProduct(report) {
  const draft = missingProductDraft(report);
  busy.value = true;
  error.value = '';
  try {
    await pickingRequest(`/reports/${report._id}/missing-products`, { method: 'POST', body: JSON.stringify(draft) });
    missingProductDrafts.value[report._id] = { producto: '', cantidad: 1, observacion: '' };
    notice.value = `Faltante registrado para ${report.idPicking}.`;
    await loadReports(page.value);
  } catch (failure) { error.value = failure.message; }
  finally { busy.value = false; }
}

async function updateMissingProduct(report, product, estadoSeguimiento) {
  busy.value = true;
  error.value = '';
  try {
    await pickingRequest(`/reports/${report._id}/missing-products/${product._id}`, {
      method: 'PATCH', body: JSON.stringify({ estadoSeguimiento }),
    });
    notice.value = estadoSeguimiento === 'resuelto' ? 'Faltante marcado como resuelto.' : 'Faltante reabierto.';
    await loadReports(page.value);
  } catch (failure) { error.value = failure.message; }
  finally { busy.value = false; }
}

const dateTime = value => value ? new Date(value).toLocaleString('es-VE') : 'En custodia';
function pickingStateLabel(value) {
  return { ya_cargado: 'Ya cargado', parcialmente_cargado: 'Parcialmente cargado', sin_hacer: 'Sin hacer' }[value] || 'Sin definir';
}
onMounted(async () => {
  try { await loadPhones(); } catch (failure) { error.value = failure.message; }
});
</script>

<template>
  <main class="supervision-page">
    <header><p>Almacen</p><h1>Supervisor de picking</h1></header>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="notice" class="notice" role="status">{{ notice }}</p>
    <section>
      <h2>Asignacion de picking y telefonos</h2>
      <form class="toolbar" @submit.prevent="assignPhone">
        <label>Pickeador<select v-model="userId" required><option value="">Seleccionar</option><option v-for="picker in pickers" :key="picker._id" :value="picker._id">{{ picker.username }}</option></select></label>
        <label>Equipo de picking<select v-model="numeroTelefono" required><option value="">Seleccionar equipo</option><option v-for="phoneId in phoneIds" :key="phoneId" :value="phoneId" :disabled="occupiedPhones.has(phoneId)">Equipo {{ phoneId }}{{ occupiedPhones.has(phoneId) ? ' (Asignado)' : '' }}</option></select></label>
        <button :disabled="busy" type="submit"><i class="mdi mdi-cellphone" aria-hidden="true" /> Asignar telefono</button>
      </form>
      <div class="table-scroll"><table><thead><tr><th>Equipo</th><th>Asignado a</th><th>Entregado</th><th>Entregado por</th><th>Devuelto</th><th>Recibido por</th><th>Estado</th></tr></thead><tbody>
        <tr v-for="assignment in assignments" :key="assignment._id"><td>{{ assignment.numeroTelefono }}</td><td>{{ assignment.username }}</td><td>{{ dateTime(assignment.assignedAt) }}</td><td>{{ assignment.assignedBy }}</td><td>{{ dateTime(assignment.releasedAt) }}</td><td>{{ assignment.releasedBy || '-' }}</td><td><button v-if="assignment.active" type="button" :disabled="busy" @click="releasePhone(assignment)"><i class="mdi mdi-link-off" aria-hidden="true" /> Desasignar equipo</button><span v-else>Desasignado</span></td></tr>
        <tr v-if="!assignments.length"><td colspan="7">Sin asignaciones registradas.</td></tr>
      </tbody></table></div>
    </section>
    <section>
      <details class="reports-disclosure" @toggle="toggleReports">
      <summary><i class="mdi mdi-chevron-right" aria-hidden="true" /> Pickings realizados <span v-if="reportsLoaded">({{ total }})</span></summary>
      <form class="toolbar" @submit.prevent="loadReports(1)">
        <label>ID del picking<input v-model="search" placeholder="Ej. PK-001" type="search" /></label>
        <label>Desde<input v-model="from" type="date" /></label>
        <label>Hasta<input v-model="to" type="date" /></label>
        <button :disabled="busy" type="submit"><i class="mdi mdi-magnify" aria-hidden="true" /> Buscar</button>
      </form>
      <div v-if="pickerPerformance.length" class="performance-wrap">
        <h3>Seguimiento por pickeador</h3>
        <div class="table-scroll"><table><thead><tr><th>Pickeador</th><th>Pickings</th><th>Bien</th><th>Con novedades</th><th>Sin evaluar</th><th>Ya cargado</th><th>Parcialmente cargado</th><th>Sin hacer</th><th>Faltantes abiertos</th></tr></thead>
          <tbody><tr v-for="person in pickerPerformance" :key="person._id"><td>{{ person._id }}</td><td>{{ person.total }}</td><td>{{ person.bien }}</td><td>{{ person.conNovedades }}</td><td>{{ person.pendientes }}</td><td>{{ person.yaCargado }}</td><td>{{ person.parcialmenteCargado }}</td><td>{{ person.sinHacer }}</td><td>{{ person.faltantesAbiertos }}</td></tr></tbody>
        </table></div>
      </div>
      <div class="table-scroll"><table><thead><tr><th>Fecha</th><th>ID picking</th><th>Responsable</th><th>Zona</th><th>Metodo</th><th>Equipo</th><th>Evaluacion / estado</th><th>Seguimiento</th></tr></thead>
        <tbody><template v-for="report in reports" :key="report._id"><tr><td>{{ dateTime(report.fechaHoraRegistro) }}</td><td>{{ report.idPicking || 'No registrado' }}</td><td>{{ report.responsableId }}</td><td>{{ report.zonaPicking || 'No registrada' }}</td><td>{{ report.metodoPicking || 'No registrado' }}</td><td>Equipo {{ report.numeroTelefono || '—' }}</td><td><span class="evaluation-status" :class="`evaluation-${report.evaluacion?.estado || 'pendiente'}`">{{ report.evaluacion?.estado === 'bien' ? 'Bien' : report.evaluacion?.estado === 'con_novedades' ? 'Con novedades' : 'Pendiente' }}</span><small class="state-audit">{{ pickingStateLabel(report.estadoPicking) }}<template v-if="report.estadoPickingActualizadoPor"> · {{ report.estadoPickingActualizadoPor }} · {{ dateTime(report.estadoPickingActualizadoEn) }}</template></small></td><td><details class="evaluation-details"><summary>Evaluar / faltantes ({{ report.productosFaltantes?.length || 0 }})</summary>
          <div class="evaluation-form">
            <label>Resultado<select v-model="evaluationDraft(report).estado"><option value="">Seleccionar</option><option value="bien">Bien</option><option value="con_novedades">Con novedades</option></select></label>
            <label>Estado del picking<select v-model="evaluationDraft(report).estadoPicking"><option value="">Seleccionar estado</option><option value="ya_cargado">Ya cargado</option><option value="parcialmente_cargado">Parcialmente cargado</option><option value="sin_hacer">Sin hacer</option></select></label>
            <label>Observacion del supervisor<textarea v-model="evaluationDraft(report).observacion" maxlength="1000" rows="2" placeholder="Calidad, orden y observaciones" /></label>
            <button type="button" :disabled="busy || !evaluationDraft(report).estado || !evaluationDraft(report).estadoPicking" @click="saveEvaluation(report)">Guardar evaluacion</button>
            <h3>Productos faltantes</h3>
            <p v-if="!report.productosFaltantes?.length">Sin productos faltantes reportados.</p>
            <article v-for="product in report.productosFaltantes || []" :key="product._id" class="missing-product">
              <strong>{{ product.producto }} · Cantidad: {{ product.cantidad }}</strong>
              <p v-if="product.observacion">{{ product.observacion }}</p>
              <small>Reportado por {{ product.reportadoPor }} · {{ dateTime(product.reportadoEn) }}</small>
              <small v-if="product.estadoSeguimiento === 'resuelto'">Resuelto por {{ product.resueltoPor }} · {{ dateTime(product.resueltoEn) }}</small>
              <button type="button" :disabled="busy" @click="updateMissingProduct(report, product, product.estadoSeguimiento === 'resuelto' ? 'pendiente' : 'resuelto')">{{ product.estadoSeguimiento === 'resuelto' ? 'Reabrir' : 'Marcar resuelto' }}</button>
            </article>
            <form class="missing-form" @submit.prevent="addMissingProduct(report)">
              <label>Producto<input v-model="missingProductDraft(report).producto" required maxlength="160" placeholder="Nombre o codigo del producto" /></label>
              <label>Cantidad<input v-model.number="missingProductDraft(report).cantidad" type="number" min="1" step="1" required /></label>
              <label>Detalle<textarea v-model="missingProductDraft(report).observacion" maxlength="1000" rows="2" placeholder="Detalle del faltante" /></label>
              <button type="submit" :disabled="busy">Registrar faltante</button>
            </form>
            <small v-if="report.evaluacion?.evaluadoPor">Ultima evaluacion por {{ report.evaluacion.evaluadoPor }} · {{ dateTime(report.evaluacion.evaluadoEn) }}</small>
          </div>
        </details></td></tr></template>
          <tr v-if="!reports.length"><td colspan="8">{{ busy ? 'Consultando...' : 'Sin registros para esta busqueda.' }}</td></tr>
        </tbody></table></div>
      <nav class="pagination" aria-label="Paginas de picking"><button type="button" title="Pagina anterior" aria-label="Pagina anterior" :disabled="busy || page === 1" @click="loadReports(page - 1)"><i class="mdi mdi-chevron-left" /></button><span>Pagina {{ page }} de {{ Math.max(1, Math.ceil(total / 50)) }}</span><button type="button" title="Pagina siguiente" aria-label="Pagina siguiente" :disabled="busy || page * 50 >= total" @click="loadReports(page + 1)"><i class="mdi mdi-chevron-right" /></button></nav>
      </details>
    </section>
  </main>
</template>

<style scoped>
.supervision-page { max-width: 1500px; margin: auto; padding: 24px; color: #e8f3f2; }
header p { color: #9cd5c1; margin: 0; } h1 { font-size: 28px; } h2 { font-size: 20px; } h2 span { color: #9cd5c1; }
section { padding: 20px 0; border-top: 1px solid #426465; }
.reports-disclosure > summary { display: flex; align-items: center; gap: 8px; cursor: pointer; font-size: 20px; list-style: none; }
.reports-disclosure > summary::-webkit-details-marker { display: none; }
.reports-disclosure[open] > summary .mdi { transform: rotate(90deg); }
.reports-disclosure > summary:focus-visible { outline: 3px solid #f4c765; outline-offset: 4px; }
.toolbar { display: flex; flex-wrap: wrap; gap: 12px; align-items: end; margin: 16px 0; }
label { display: grid; gap: 6px; min-width: 160px; } label:first-child { flex: 1; }
input, select { min-width: 0; width: 100%; box-sizing: border-box; padding: 10px; border: 1px solid #426465; border-radius: 6px; color: #17312d; background: #fff; }
button { padding: 10px 14px; border: 1px solid #659e88; border-radius: 6px; background: #c7efdd; color: #17312d; cursor: pointer; }
button:disabled { opacity: .55; cursor: default; } button:focus-visible { outline: 3px solid #f4c765; outline-offset: 3px; }
.table-scroll { overflow: auto; } table { width: 100%; border-collapse: collapse; } th, td { padding: 12px; text-align: left; border-bottom: 1px solid #426465; font-size: 13px; } th { color: #9cd5c1; } td { overflow-wrap: anywhere; min-width: 100px; }
.pagination { display: flex; justify-content: end; align-items: center; gap: 12px; margin-top: 14px; }.error { color: #ffd3d3; }.notice { color: #a6ecc3; }
.evaluation-status { display: inline-block; padding: 4px 8px; border-radius: 999px; background: #dce5eb; color: #34495e; font-size: 12px; white-space: nowrap; }
.evaluation-bien { background: #c8efd5; color: #155c35; }.evaluation-con_novedades { background: #ffe4b5; color: #754600; }
.evaluation-details { min-width: 260px; }.evaluation-details summary { cursor: pointer; color: #9cd5c1; font-weight: 700; }
.evaluation-form { display: grid; gap: 10px; min-width: 260px; padding: 10px 0; }.evaluation-form label,.missing-form label { display: grid; gap: 5px; }
.evaluation-form h3 { margin: 8px 0 0; font-size: 15px; }.missing-product { display: grid; gap: 5px; padding: 10px; border: 1px solid #426465; border-radius: 6px; }
.missing-form { display: grid; gap: 9px; padding: 10px 0; }.evaluation-form textarea,.missing-form textarea { width: 100%; box-sizing: border-box; padding: 8px; border: 1px solid #426465; border-radius: 6px; font: inherit; }.performance-wrap { margin: 18px 0; }.performance-wrap h3 { margin: 0 0 8px; font-size: 15px; color: #9cd5c1; }
@media (max-width: 600px) { .supervision-page { padding: 14px; } .toolbar label { width: 100%; } }
</style>