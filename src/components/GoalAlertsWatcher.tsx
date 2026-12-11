import { useGoalAlertsWatcher } from '../hooks/useGoalAlerts';

/** Sem UI: mantém o vigia de gols ativo em todas as telas (montado uma vez no App). */
export function GoalAlertsWatcher(): null {
  useGoalAlertsWatcher();
  return null;
}
