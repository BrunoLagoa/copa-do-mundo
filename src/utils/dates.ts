/**
 * Formatação de datas para a interface (datas ISO "AAAA-MM-DD" em BRT).
 * Fonte única: antes, cada componente tinha a sua cópia.
 */

const WEEKDAY = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MONTH = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const WEEKDAY_LONG = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const MONTH_LONG = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

function parts(iso: string): [number, number, number] {
  const [y, m, d] = iso.split('-').map(Number);
  return [y, m, d];
}

/** "2027-07-10" → "10/7". */
export function dayMonth(iso: string): string {
  const [, m, d] = parts(iso);
  return `${d}/${m}`;
}

/** "2027-06-24" → "24 jun". */
export function dayMonthName(iso: string): string {
  const [, m, d] = parts(iso);
  return `${d} ${MONTH[m - 1]}`;
}

/** "2027-07-20" → "20 de julho". */
export function dayMonthLong(iso: string): string {
  const [, m, d] = parts(iso);
  return `${d} de ${MONTH_LONG[m - 1]}`;
}

/** "2027-06-24" → "24 de junho de 2027". */
export function longDate(iso: string): string {
  const [y, m, d] = parts(iso);
  return `${d} de ${MONTH_LONG[m - 1]} de ${y}`;
}

/** "2027-06-24" → "quinta-feira, 24 de junho de 2027". */
export function fullDate(iso: string): string {
  const [y, m, d] = parts(iso);
  return `${WEEKDAY_LONG[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}, ${longDate(iso)}`;
}

/** "2027-06-24" → "quinta-feira, 24 de junho". */
export function weekdayDayMonthLong(iso: string): string {
  const [y, m, d] = parts(iso);
  return `${WEEKDAY_LONG[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}, ${dayMonthLong(iso)}`;
}

/** "2027-06-24" → "quinta-feira". */
export function weekdayLong(iso: string): string {
  const [y, m, d] = parts(iso);
  return WEEKDAY_LONG[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

/** "2027-07-10" → "sáb". */
export function weekdayShort(iso: string): string {
  const [y, m, d] = parts(iso);
  return WEEKDAY[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

/** "2027-06-24" → "qui, 24/6". */
export function weekdayDayMonth(iso: string): string {
  return `${weekdayShort(iso)}, ${dayMonth(iso)}`;
}

/** Tempo desde `date`: "há 12 s", "há 5 min", "há 3 h", "há 2 dias". */
export function timeAgo(date: Date | null, now: number = Date.now()): string {
  if (!date) return '';
  const s = Math.max(0, Math.round((now - date.getTime()) / 1000));
  if (s < 60) return `há ${s} s`;
  const min = Math.round(s / 60);
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? 'há 1 dia' : `há ${d} dias`;
}
