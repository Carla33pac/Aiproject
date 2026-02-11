import { validateDayPlan } from './validators.js';

const isParsedPlan = (value) => Boolean(value && typeof value === 'object' && Array.isArray(value.assignments));

const createPrompt = (plan, feedback = '') => `
Generá exclusivamente JSON válido con shape: {"assignments": Assignment[]}
No agregues texto fuera de JSON.

Contexto:
${JSON.stringify({
  day: plan.day,
  baseId: plan.baseId,
  drivers: plan.drivers,
  units: plan.units,
  routes: plan.routes,
  pernocteRules: plan.pernocteRules,
}, null, 2)}

${feedback ? `Errores previos a corregir:\n${feedback}` : ''}
`;

export const generateValidatedPlan = async (plan, client, maxRetries = 3) => {
  let feedback = '';

  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    const raw = await client.generateAssignments(createPrompt(plan, feedback));

    let parsed;
    try {
      const json = JSON.parse(raw);
      if (!isParsedPlan(json)) throw new Error('Respuesta sin campo assignments[]');
      parsed = json;
    } catch (error) {
      feedback = `Respuesta inválida: ${String(error)}`;
      continue;
    }

    const candidate = { ...plan, assignments: parsed.assignments };
    const violations = validateDayPlan(candidate);
    if (violations.length === 0) {
      return { assignments: parsed.assignments, attempts: attempt, violations: [] };
    }

    feedback = violations.map((v) => `- ${v.code}: ${v.message}`).join('\n');
  }

  return {
    assignments: plan.assignments,
    attempts: maxRetries,
    violations: validateDayPlan(plan).map((v) => `${v.code}: ${v.message}`),
  };
};
