import type { Group, GroupId } from '../types';
import { toSlug } from '../utils/slug';

/**
 * Grupos da Copa do Mundo Feminina 2027 — sorteio oficial de 11/dez/2026.
 *
 * 32 seleções em 8 grupos (A–H); avançam às oitavas os 2 primeiros de cada
 * grupo. Três vagas saem da repescagem intercontinental (Grupos A, D e E) e
 * ficam como placeholder até a definição — atualize o nome/bandeira aqui e em
 * `matches.ts`, e o código em `teamCodes.ts`/`espnTeams.ts`, quando sair.
 */

/**
 * Candidatas de cada vaga da repescagem intercontinental (jogo único, em
 * fevereiro de 2027): Áustria × El Salvador (Grupo A), Venezuela × África do
 * Sul (Grupo D) e Haiti × Gana (Grupo E). Fonte: PLAYOFF_SOURCE.
 */
export const PLAYOFF_CANDIDATES: Record<string, { name: string; flag: string }[]> = {
  'Repescagem 1': [
    { name: 'Áustria', flag: '🇦🇹' },
    { name: 'El Salvador', flag: '🇸🇻' },
  ],
  'Repescagem 2': [
    { name: 'Venezuela', flag: '🇻🇪' },
    { name: 'África do Sul', flag: '🇿🇦' },
  ],
  'Repescagem 3': [
    { name: 'Haiti', flag: '🇭🇹' },
    { name: 'Gana', flag: '🇬🇭' },
  ],
};

export const PLAYOFF_SOURCE =
  'https://en.wikipedia.org/wiki/2027_FIFA_Women%27s_World_Cup_qualification_(inter-confederation_play-offs)';

const playoff = (n: 1 | 2 | 3) => ({
  name: `Repescagem ${n}`,
  flag: '🏳️',
  isHost: false,
  isPlaceholder: true,
});

export const GROUPS: Group[] = [
  {
    id: 'A',
    teams: [
      { name: 'Brasil', flag: '🇧🇷', isHost: true },
      { name: 'Coreia do Norte', flag: '🇰🇵', isHost: false },
      { name: 'Nova Zelândia', flag: '🇳🇿', isHost: false },
      playoff(1),
    ],
  },
  {
    id: 'B',
    teams: [
      { name: 'Inglaterra', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', isHost: false },
      { name: 'Dinamarca', flag: '🇩🇰', isHost: false },
      { name: 'Colômbia', flag: '🇨🇴', isHost: false },
      { name: 'Marrocos', flag: '🇲🇦', isHost: false },
    ],
  },
  {
    id: 'C',
    teams: [
      { name: 'Espanha', flag: '🇪🇸', isHost: false },
      { name: 'Austrália', flag: '🇦🇺', isHost: false },
      { name: 'Argentina', flag: '🇦🇷', isHost: false },
      { name: 'Malawi', flag: '🇲🇼', isHost: false },
    ],
  },
  {
    id: 'D',
    teams: [
      { name: 'Canadá', flag: '🇨🇦', isHost: false },
      { name: 'Itália', flag: '🇮🇹', isHost: false },
      { name: 'China', flag: '🇨🇳', isHost: false },
      playoff(2),
    ],
  },
  {
    id: 'E',
    teams: [
      { name: 'Alemanha', flag: '🇩🇪', isHost: false },
      { name: 'Noruega', flag: '🇳🇴', isHost: false },
      { name: 'Coreia do Sul', flag: '🇰🇷', isHost: false },
      playoff(3),
    ],
  },
  {
    id: 'F',
    teams: [
      { name: 'França', flag: '🇫🇷', isHost: false },
      { name: 'Islândia', flag: '🇮🇸', isHost: false },
      { name: 'Jamaica', flag: '🇯🇲', isHost: false },
      { name: 'Camarões', flag: '🇨🇲', isHost: false },
    ],
  },
  {
    id: 'G',
    teams: [
      { name: 'Japão', flag: '🇯🇵', isHost: false },
      { name: 'Holanda', flag: '🇳🇱', isHost: false },
      { name: 'México', flag: '🇲🇽', isHost: false },
      { name: 'Argélia', flag: '🇩🇿', isHost: false },
    ],
  },
  {
    id: 'H',
    teams: [
      { name: 'EUA', flag: '🇺🇸', isHost: false },
      { name: 'Suécia', flag: '🇸🇪', isHost: false },
      { name: 'Irlanda', flag: '🇮🇪', isHost: false },
      { name: 'Filipinas', flag: '🇵🇭', isHost: false },
    ],
  },
];

/** Seleção já definida (as vagas da repescagem ficam de fora até a decisão). */
export interface TeamRef {
  slug: string;
  name: string;
  flag: string;
  group: GroupId;
  isHost: boolean;
}

/** As seleções definidas, na ordem dos grupos — base de páginas, favorita e agendas. */
export const DEFINED_TEAMS: TeamRef[] = GROUPS.flatMap((g) =>
  g.teams
    .filter((t) => !t.isPlaceholder)
    .map((t) => ({ slug: toSlug(t.name), name: t.name, flag: t.flag, group: g.id as GroupId, isHost: t.isHost })),
);
