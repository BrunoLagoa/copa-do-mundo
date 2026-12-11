import type { Formation, GroupId, TeamDetail } from '../../types';
import { GROUPS } from '../groups';
import { confederationForSlug } from '../teamCodes';
import { toSlug } from '../../utils/slug';

/**
 * Elencos curados localmente (convocações oficiais), indexados pelo slug.
 *
 * Vazio até a FIFA divulgar as listas da Copa Feminina 2027, perto do torneio.
 * Enquanto isso, as telas de jogadoras (Busca, Comparar, Minha Seleção, perfil)
 * ficam em "em breve" e a página da seleção usa o elenco da ESPN, quando houver.
 * Quando as listas saírem, adicione um arquivo por grupo (ex. `grupo-a.ts`
 * exportando `TeamDetail[]`) e inclua-o em `CURATED`.
 */
const CURATED: TeamDetail[] = [];

export const TEAMS_BY_SLUG: Record<string, TeamDetail> = Object.fromEntries(
  CURATED.map((t) => [t.slug, t]),
);

/** Há elencos convocados cadastrados? Liga as telas de jogadoras (busca, comparar…). */
export const HAS_SQUADS = CURATED.some((t) => t.players.length > 0);

/**
 * Esqueleto mínimo de cada seleção já classificada, derivado de `groups.ts`
 * (nome, bandeira, anfitrião, grupo). Permite abrir QUALQUER seleção mesmo sem
 * elenco local — o restante (elenco, estatísticas, escalação, cores) é
 * preenchido ao vivo pela ESPN em `TeamPage` via `useTeamProfile`. As vagas da
 * repescagem (`isPlaceholder`) não têm página.
 */
const SKELETON_BY_SLUG: Record<string, TeamDetail> = Object.fromEntries(
  GROUPS.flatMap((group) =>
    group.teams
      .filter((team) => !team.isPlaceholder)
      .map((team): [string, TeamDetail] => {
        const slug = toSlug(team.name);
        return [
          slug,
          {
            slug,
            team,
            groupId: group.id as GroupId,
            coach: '',
            confederation: confederationForSlug(slug) ?? '',
            formation: '4-3-3' as Formation,
            players: [],
          },
        ];
      }),
  ),
);

/**
 * Resolve a seleção pelo slug: usa o elenco curado local quando existe;
 * senão cai no esqueleto derivado de `groups.ts` (sempre disponível para as
 * seleções classificadas). Retorna `undefined` para slugs inválidos e vagas
 * ainda não definidas.
 */
export function getTeamDetail(slug: string | undefined): TeamDetail | undefined {
  if (!slug) return undefined;
  return TEAMS_BY_SLUG[slug] ?? SKELETON_BY_SLUG[slug];
}
