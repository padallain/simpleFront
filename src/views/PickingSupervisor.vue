<script setup>
import { computed, onMounted, ref } from 'vue';
import { pickingRequest } from '../services/pickingSupervisionApi';

const search = ref('');
const from = ref('');
const to = ref('');
const page = ref(1);
const total = ref(0);
const reports = ref([]);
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

async function loadReports(targetPage = 1) {
  busy.value = true;
  error.value = '';
  try {
    const result = await pickingRequest(`/reports?${new URLSearchParams({ search: search.value, from: from.value, to: to.value, page: targetPage })}`);
    reports.value = result.reports;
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

const dateTime = value => value ? new Date(value).toLocaleString('es-VE') : 'En custodia';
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
        <label>Numero de picking o pedido<input v-model="search" placeholder="Ej. PK-001 o PED-001" type="search" /></label>
        <label>Desde<input v-model="from" type="date" /></label>
        <label>Hasta<input v-model="to" type="date" /></label>
        <button :disabled="busy" type="submit"><i class="mdi mdi-magnify" aria-hidden="true" /> Buscar</button>
      </form>
      <div class="table-scroll"><table><thead><tr><th>Fecha</th><th>ID picking</th><th>Pedido</th><th>Responsable</th><th>Zona</th><th>Metodo</th><th>Equipo</th><th>Cajas</th></tr></thead>
        <tbody><tr v-for="report in reports" :key="report._id"><td>{{ dateTime(report.fechaHoraRegistro) }}</td><td>{{ report.idPicking || 'No registrado' }}</td><td>{{ report.numeroPedido }}</td><td>{{ report.responsableId }}</td><td>{{ report.zonaPicking || 'No registrada' }}</td><td>{{ report.metodoPicking || 'No registrado' }}</td><td>{{ report.numeroTelefono || 'No registrado' }}</td><td>{{ report.numeroCajas }}</td></tr>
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
@media (max-width: 600px) { .supervision-page { padding: 14px; } .toolbar label { width: 100%; } }
</style>