const toTs = (value) => new Date(value).getTime();

const overlap = (a, b) => toTs(a.start) < toTs(b.end) && toTs(b.start) < toTs(a.end);

export const validateUnitUniquenessPerDriver = (plan) => {
  return plan.drivers.flatMap((driver) => {
    const assignedUnits = new Set(
      plan.assignments.filter((a) => a.driverId === driver.id).map((a) => a.unitId),
    );

    if (assignedUnits.size <= 1) {
      return [];
    }

    return [{
      code: 'UNIT_DUPLICATED_FOR_DRIVER',
      message: `Driver ${driver.id} usa múltiples unidades en el día: ${[...assignedUnits].join(', ')}`,
      driverId: driver.id,
    }];
  });
};

export const validateNoTemporalOverlap = (plan) => {
  const violations = [];
  for (let i = 0; i < plan.assignments.length; i += 1) {
    for (let j = i + 1; j < plan.assignments.length; j += 1) {
      const a = plan.assignments[i];
      const b = plan.assignments[j];
      if (a.driverId === b.driverId && overlap(a, b)) {
        violations.push({
          code: 'DRIVER_OVERLAP',
          message: `Solapamiento de chofer ${a.driverId} entre rutas ${a.routeId} y ${b.routeId}`,
          driverId: a.driverId,
          assignmentIds: [a.routeId, b.routeId],
        });
      }
      if (a.unitId === b.unitId && overlap(a, b)) {
        violations.push({
          code: 'UNIT_OVERLAP',
          message: `Solapamiento de unidad ${a.unitId} entre rutas ${a.routeId} y ${b.routeId}`,
          unitId: a.unitId,
          assignmentIds: [a.routeId, b.routeId],
        });
      }
    }
  }
  return violations;
};

export const validatePernocteRule = (plan) => {
  const lastByDriver = new Map();
  for (const assignment of plan.assignments) {
    const current = lastByDriver.get(assignment.driverId);
    if (!current || toTs(current.end) < toTs(assignment.end)) {
      lastByDriver.set(assignment.driverId, assignment);
    }
  }

  const violations = [];
  for (const [driverId, last] of lastByDriver.entries()) {
    for (const rule of plan.pernocteRules) {
      if (last.region === rule.region && last.destination !== rule.requiredNightLocation) {
        violations.push({
          code: 'PERNOCTE_RULE_VIOLATION',
          message: `Pernocte inválido de ${driverId}: región ${rule.region} requiere dormir en ${rule.requiredNightLocation}, quedó en ${last.destination}`,
          driverId,
          routeId: last.routeId,
        });
      }
    }
  }
  return violations;
};

export const validateChainingConsistency = (plan) => {
  const byRoute = new Map(plan.assignments.map((a) => [a.routeId, a]));

  return plan.routes.flatMap((route) => {
    if (!route.nextRouteId) return [];
    const current = byRoute.get(route.id);
    const next = byRoute.get(route.nextRouteId);
    if (!current || !next) return [];

    if (current.destination !== next.origin) {
      return [{
        code: 'CHAINING_INCONSISTENCY',
        message: `Encadenación inválida: ${route.id} termina en ${current.destination} y ${route.nextRouteId} sale de ${next.origin}`,
        routeId: route.id,
        assignmentIds: [route.id, route.nextRouteId],
      }];
    }
    return [];
  });
};

export const validateMissingRouteCoverage = (plan) => {
  const covered = new Set(plan.assignments.map((a) => a.routeId));
  return plan.routes
    .filter((route) => !covered.has(route.id))
    .map((route) => ({
      code: 'MISSING_ROUTE_COVERAGE',
      message: `Ruta ${route.id} no está cubierta por ninguna asignación`,
      routeId: route.id,
    }));
};

export const validateDayPlan = (plan) => [
  ...validateUnitUniquenessPerDriver(plan),
  ...validateNoTemporalOverlap(plan),
  ...validatePernocteRule(plan),
  ...validateChainingConsistency(plan),
  ...validateMissingRouteCoverage(plan),
];
