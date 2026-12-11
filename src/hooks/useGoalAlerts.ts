/**
 * Alerta de gol — som + notificação do navegador quando sai gol num jogo ao vivo.
 *
 * 100% client-side. Duas peças:
 *   - `useGoalAlertsPref`: a preferência ligado/desligado (localStorage) e a
 *     permissão de Notification, num store de módulo — o botão em /jogos e o
 *     vigia global leem o mesmo estado;
 *   - `useGoalAlertsWatcher`: montado UMA vez no App, observa os placares da fase
 *     de grupos E do mata-mata (store compartilhado do scoreboard, sem requisição
 *     extra) e dispara o alerta quando o total de gols de um jogo ao vivo sobe.
 *     Funciona em qualquer tela, com a aba aberta (em segundo plano inclusive).
 *
 * Sem servidor/push: depende do polling do scoreboard (5 s com jogo ao vivo).
 */

import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { FIXTURES } from '../data/matches';
import { FIXTURE_TO_BRACKET_ID } from '../data/bracket';
import { TOURNAMENT } from '../data/tournament';
import { useLiveScores, type LiveScore } from './useLiveScores';
import { useKnockoutBracket } from './useKnockoutBracket';
import { playGoalSound, unlockGoalSound, vibrateGoal } from '../utils/goalSound';

const STORAGE_KEY = `${TOURNAMENT.storagePrefix}:goal-alerts:v1`;

export interface GoalAlertsState {
  supported: boolean;
  permission: NotificationPermission;
  enabled: boolean;
  /** Liga (pedindo permissão se preciso) ou desliga os alertas. */
  toggle: () => void;
}

// ─── Preferência (store de módulo) ───────────────────────────────────────────

const supported = typeof window !== 'undefined' && 'Notification' in window;

function readEnabled(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeEnabled(on: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, on ? '1' : '0');
  } catch {
    /* incognito / quota — ignora */
  }
}

interface Pref {
  enabled: boolean;
  permission: NotificationPermission;
}

let pref: Pref = {
  enabled: supported && readEnabled(),
  permission: supported ? Notification.permission : 'denied',
};
const prefListeners = new Set<() => void>();

function setPref(patch: Partial<Pref>) {
  pref = { ...pref, ...patch };
  for (const l of prefListeners) l();
}

function subscribePref(l: () => void) {
  prefListeners.add(l);
  return () => {
    prefListeners.delete(l);
  };
}

const getPref = () => pref;

export function useGoalAlertsPref(): GoalAlertsState {
  const { enabled, permission } = useSyncExternalStore(subscribePref, getPref, getPref);

  const toggle = useCallback(() => {
    if (!supported) return;
    if (pref.enabled) {
      writeEnabled(false);
      setPref({ enabled: false });
      return;
    }
    // O clique é o gesto que destrava o áudio (exigência dos navegadores).
    unlockGoalSound();
    const enable = () => {
      writeEnabled(true);
      setPref({ enabled: true });
      playGoalSound(); // confirmação imediata: o usuário ouve que está ligado
    };
    if (Notification.permission === 'granted') {
      setPref({ permission: 'granted' });
      enable();
    } else {
      void Notification.requestPermission().then((p) => {
        setPref({ permission: p });
        if (p === 'granted') enable();
      });
    }
  }, []);

  return { supported, permission, enabled, toggle };
}

// ─── Vigia global ────────────────────────────────────────────────────────────

interface FeedItem {
  score: LiveScore;
  home: string;
  away: string;
}

/**
 * Detecta gols em todos os 64 jogos (grupos via useLiveScores, mata-mata via
 * useKnockoutBracket). Monte uma vez só, no App.
 */
export function useGoalAlertsWatcher(): void {
  const { enabled, permission } = useSyncExternalStore(subscribePref, getPref, getPref);
  const { getLive } = useLiveScores();
  const { byMatchId } = useKnockoutBracket();

  // Placar + nomes de cada jogo, por id do fixture (M1…M64).
  const feed = useMemo(() => {
    const out: Record<string, FeedItem> = {};
    for (const f of FIXTURES) {
      if (f.phase === 'group') {
        const score = getLive(f.id);
        if (score) out[f.id] = { score, home: f.homeTeam, away: f.awayTeam };
        continue;
      }
      const ko = byMatchId[FIXTURE_TO_BRACKET_ID[f.id] ?? ''];
      if (ko && (ko.live.isLive || ko.live.isFinished)) {
        out[f.id] = {
          score: ko.live,
          home: ko.teamA?.name ?? f.homeTeam,
          away: ko.teamB?.name ?? f.awayTeam,
        };
      }
    }
    return out;
  }, [getLive, byMatchId]);

  const totalsRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const prev = totalsRef.current;
    const active = enabled && permission === 'granted';

    for (const [id, { score: s, home, away }] of Object.entries(feed)) {
      const total = s.home + s.away;
      const before = prev.get(id);
      // Só alerta quando já havia baseline, o jogo está ao vivo e o total subiu.
      if (active && before !== undefined && s.isLive && total > before) {
        playGoalSound(); // som mesmo se a notificação for bloqueada
        vibrateGoal(); // vibração em Android; iOS ignora silenciosamente
        try {
          new Notification('⚽ GOL!', {
            body: `${home} ${s.home} × ${s.away} ${away}${s.clock ? ` · ${s.clock}` : ''}`,
            tag: `goal-${id}`,
            icon: `${import.meta.env.BASE_URL}favicon.svg`,
          });
        } catch {
          /* navegador pode bloquear — ignora silenciosamente */
        }
      }
      prev.set(id, total);
    }
  }, [feed, enabled, permission]);
}
