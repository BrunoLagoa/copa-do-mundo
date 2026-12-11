/**
 * Configuração central do torneio exibido pelo app — Copa do Mundo Feminina
 * da FIFA, Brasil 2027.
 *
 * Tudo que é "deste torneio" e não cabe nos dados de jogos/grupos fica aqui:
 * nomes exibidos, período, liga/temporada na ESPN e o prefixo de persistência.
 * Trocar de torneio = atualizar este arquivo + `groups.ts`, `matches.ts`,
 * `teamCodes.ts` e `espnTeams.ts`.
 */

export const TOURNAMENT = {
  /** Nome completo (título, agenda, buscas de vídeo). */
  name: 'Copa do Mundo Feminina 2027',
  /** Nome curto (rodapés, agenda por seleção). */
  shortName: 'Copa Feminina 2027',
  /** País-sede — todos os jogos são no Brasil. */
  host: { name: 'Brasil', flag: '🇧🇷' },
  /** Primeiro e último dia de jogos (BRT). */
  startDate: '2027-06-24',
  endDate: '2027-07-25',
  /** Rótulo do período no cabeçalho. */
  periodLabel: '24 de junho – 25 de julho de 2027',
  /** Fatos do torneio exibidos como chips no cabeçalho. */
  facts: ['32 seleções', '64 jogos', '8 sedes'],
  /** Liga da Copa feminina na API pública da ESPN. */
  espnLeague: 'fifa.wwc',
  /**
   * Temporada na ESPN. `scoreboard?dates=2027` devolve os 64 jogos numa chamada
   * — o filtro por intervalo (`dates=AAAAMMDD-AAAAMMDD`) passou a responder 400.
   */
  espnSeason: 2027,
  /** Prefixo das chaves de localStorage (separa dados de torneios anteriores). */
  storagePrefix: 'copa2027f',
} as const;

/** Dia atual no fuso BRT (UTC-3), ex. "2027-06-24". */
export function todayBRT(): string {
  return new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
}

/** Instante UTC (ISO da ESPN) → dia no fuso BRT, ex. "2027-06-24". Data inválida → "". */
export function brtDateOf(utcISO: string): string {
  const t = new Date(utcISO).getTime();
  return Number.isNaN(t) ? '' : new Date(t - 3 * 3600_000).toISOString().slice(0, 10);
}

/**
 * Elenco da ESPN só é confiável a partir do início do torneio: antes disso ela
 * devolve listas antigas (ex.: a da Copa 2023) rotuladas como temporada 2027,
 * dependendo do cache. Até lá vale o elenco curado local (convocação oficial).
 */
export function isEspnRosterTrusted(): boolean {
  return todayBRT() >= TOURNAMENT.startDate;
}

/** true entre o primeiro e o último dia de jogos (BRT) — só aí vale fazer polling ao vivo. */
export function isTournamentLive(): boolean {
  const today = todayBRT();
  return today >= TOURNAMENT.startDate && today <= TOURNAMENT.endDate;
}
