import { createRouter, createWebHashHistory } from "vue-router";
import Login from "../views/Login.vue";
import RecoverPassword from "../views/RecoverPassword.vue";
import RecoverPasswordCode from "../views/RecoverPasswordCode.vue";
import RecoverPasswordReset from "../views/RecoverPasswordReset.vue";
import { AUTH_ROUTE_PATHS, fetchSession, getAuthState } from "../services/auth";

const Home = () => import("../views/Home.vue");
const Charge = () => import("../views/Charge.vue");
const Routes = () => import("../views/Routes.vue");
const DailyCheck = () => import("../views/DailyCheck.vue");
const FuelReport = () => import("../views/FuelReport.vue");
const DailyCheckHistory = () => import("../views/DailyCheckHistory.vue");
const DriverRoute = () => import("../views/DriverRoute.vue");
const ClientCleanup = () => import("../views/ClientCleanup.vue");
const ReportClientLocation = () => import("../views/ReportClientLocation.vue");
const DispatchIssueReports = () => import("../views/DispatchIssueReports.vue");
const RouteDispatchIssueSummary = () => import("../views/RouteDispatchIssueSummary.vue");
const RouteManagement = () => import("../views/RouteManagement.vue");
const DispatchStatus = () => import("../views/DispatchStatus.vue");
const DriverAnalytics = () => import("../views/DriverAnalytics.vue");
const WarehousePickerAnalytics = () => import("../views/WarehousePickerAnalytics.vue");
const WarehousePicking = () => import("../views/WarehousePicking.vue");
const PickingSupervisor = () => import('../views/PickingSupervisor.vue');
const ClientesCadena = () => import("../views/ClientesCadena.vue");
const VehicleMaintenanceHistory = () => import("../views/VehicleMaintenanceHistory.vue");
const FleetConsumption = () => import("../views/FleetConsumption.vue");
const DispatchControl = () => import("../views/DispatchControl.vue");
const AdminUsers = () => import("../views/AdminUsers.vue");
const Notifications = () => import("../views/Notifications.vue");
const TransportKpis = () => import("../views/TransportKpis.vue");
const FinishRoutes = () => import("../views/FinishRoutes.vue");
const IsolaInvoices = () => import("../views/IsolaInvoices.vue");

const ROUTER_SESSION_TIMEOUT_MS = Number(import.meta.env.VITE_ROUTER_SESSION_TIMEOUT_MS || 9000);
const ADMIN_ROLE = "admin";
const DRIVER_ROLE = "chofer";
const WAREHOUSE_ROLE = "almacenista";
const DRIVER_ALLOWED_PATHS = new Set([
  "/",
  "/daily-check",
  "/fuel-report",
  "/driver-route",
  "/fix-client-address",
]);
const WAREHOUSE_ALLOWED_PATHS = new Set([
  "/warehouse-picking",
]);

function isDriverAllowedRoute(targetRoute) {
  return DRIVER_ALLOWED_PATHS.has(targetRoute.path);
}

function isWarehouseAllowedRoute(targetRoute) {
  return WAREHOUSE_ALLOWED_PATHS.has(targetRoute.path);
}

function isRoleAllowedForRoute(targetRoute, userRole) {
  const allowedRoles = Array.isArray(targetRoute.meta?.allowedRoles)
    ? targetRoute.meta.allowedRoles
    : [];

  if (!allowedRoles.length) {
    return true;
  }

  return allowedRoles.includes(userRole);
}

async function resolveSessionStateWithTimeout(currentAuthState) {
  let timeoutId = null;

  try {
    const sessionTimeoutPromise = new Promise((resolve) => {
      timeoutId = window.setTimeout(() => {
        resolve(currentAuthState.checked ? currentAuthState : {
          ...currentAuthState,
          checked: true,
          authenticated: false,
          user: null,
        });
      }, ROUTER_SESSION_TIMEOUT_MS);
    });

    return await Promise.race([
      fetchSession({ force: !currentAuthState.checked }),
      sessionTimeoutPromise,
    ]);
  } finally {
    if (timeoutId !== null) {
      window.clearTimeout(timeoutId);
    }
  }
}


const routes = [
  { path: "/", component: Home },
  { path: "/charge", component: Charge, meta: { requiresAdmin: true } },
  { path: "/routes", component: Routes, meta: { requiresAdmin: true } },
  { path: "/transport-kpis", component: TransportKpis, meta: { requiresAdmin: true } },
  { path: "/finish-routes", component: FinishRoutes, meta: { requiresAdmin: true } },
  { path: "/login", component: Login },
  { path: "/recover-password", component: RecoverPassword },
  { path: "/recover-password/code", component: RecoverPasswordCode },
  { path: "/recover-password/new-password", component: RecoverPasswordReset },
  { path: "/daily-check", component: DailyCheck },
  { path: "/fuel-report", component: FuelReport },
  { path: "/daily-check-history", component: DailyCheckHistory, meta: { requiresAdmin: true } },
  { path: "/driver-route", component: DriverRoute },
  { path: "/driver-route/:routeId/issues-summary", component: RouteDispatchIssueSummary, meta: { requiresAdmin: true } },
  { path: "/dispatch-status", component: DispatchStatus, meta: { requiresAdmin: true } },
  { path: "/fleet-consumption", component: FleetConsumption, meta: { requiresAdmin: true } },
  { path: "/dispatch-control", component: DispatchControl, meta: { requiresAdmin: true } },
  { path: "/driver-analytics", component: DriverAnalytics, meta: { requiresAdmin: true } },
  { path: "/warehouse-picker-analytics", component: WarehousePickerAnalytics, meta: { requiresAdmin: true } },
  { path: "/warehouse-picking", component: WarehousePicking, meta: { allowedRoles: [ADMIN_ROLE, WAREHOUSE_ROLE] } },
  { path: '/picking-supervision', component: PickingSupervisor, meta: { allowedRoles: [ADMIN_ROLE, 'supervisor_picking'] } },
  { path: "/clientes-cadena", component: ClientesCadena, meta: { requiresAdmin: true } },
  { path: "/vehicle-maintenance-history", component: VehicleMaintenanceHistory, meta: { requiresAdmin: true } },
  { path: "/fix-client-address", component: ReportClientLocation, meta: { allowedRoles: [ADMIN_ROLE, DRIVER_ROLE] } },
  { path: "/report-client-location", redirect: "/fix-client-address" },
  { path: "/route-management", component: RouteManagement, meta: { requiresAdmin: true } },
  { path: "/admin-users", component: AdminUsers, meta: { requiresAdmin: true } },
  { path: "/notifications", component: Notifications, meta: { requiresAdmin: true } },
  { path: "/client-location-reports", redirect: "/fix-client-address" },
  { path: "/internal/dev/client-location-reports", redirect: "/fix-client-address" },
  { path: "/internal/dev/dispatch-issue-reports", component: DispatchIssueReports, meta: { requiresAdmin: true } },
  { path: "/internal/dev/client-cleanup", component: ClientCleanup, meta: { requiresAdmin: true } },
  { path: "/isola-invoices", component: IsolaInvoices, meta: { requiresAdmin: true } },
];

const router = createRouter({
  history: createWebHashHistory(),
  routes,
});

router.beforeEach(async (to, from, next) => {
  const targetPath = to.path;
  const isAuthRoute = AUTH_ROUTE_PATHS.has(targetPath);
  const currentAuthState = getAuthState();

  // Resolve session before rendering auth routes to avoid login flicker.
  if (isAuthRoute) {
    const sessionState = currentAuthState.checked
      ? currentAuthState
      : await resolveSessionStateWithTimeout(currentAuthState);

    if (sessionState.authenticated) {
      next("/");
      return;
    }

    next();
    return;
  }

  const sessionState = currentAuthState.checked
    ? currentAuthState
    : await resolveSessionStateWithTimeout(currentAuthState);

  console.log("[router] navigating", {
    from: from.fullPath,
    to: to.fullPath,
    matched: to.matched.map((record) => record.path),
    authenticated: sessionState.authenticated,
  });

  if (!sessionState.authenticated && !isAuthRoute) {
    next({
      path: "/login",
      query: {
        reason: "auth-required",
        redirect: to.fullPath,
      },
    });
    return;
  }

  if (sessionState.user?.role === 'supervisor_picking' && to.path !== '/picking-supervision') {
    next('/picking-supervision');
    return;
  }

  if (to.meta?.requiresAdmin && !sessionState.user?.isAdmin) {
    next({
      path: "/",
      query: {
        reason: "admin-only",
      },
    });
    return;
  }

  const userRole = String(sessionState.user?.role || "").toLowerCase();

  if (!isRoleAllowedForRoute(to, userRole)) {
    next({
      path: userRole === WAREHOUSE_ROLE ? "/warehouse-picking" : "/",
      query: {
        reason: "role-limited",
      },
    });
    return;
  }

  if (userRole === DRIVER_ROLE && !isDriverAllowedRoute(to)) {
    next({
      path: "/",
      query: {
        reason: "driver-limited",
      },
    });
    return;
  }

  if (userRole === WAREHOUSE_ROLE && !isWarehouseAllowedRoute(to)) {
    next({
      path: "/warehouse-picking",
      query: {
        reason: "warehouse-limited",
      },
    });
    return;
  }

  if (sessionState.authenticated && isAuthRoute) {
    next("/");
    return;
  }

  next();
});

router.afterEach((to) => {
  console.log("[router] navigation resolved", {
    to: to.fullPath,
    matched: to.matched.map((record) => record.path),
  });
});

export default router;
