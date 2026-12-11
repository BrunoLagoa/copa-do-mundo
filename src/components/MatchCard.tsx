import type { BracketTeam, BracketMatch } from '../types';
import { slotSourceLabel } from '../data/bracket';
import { Flag } from './Flag';

interface MatchCardProps {
  match: BracketMatch;
  winnerTeam: BracketTeam | null;
  onSelectWinner: (team: BracketTeam) => void;
  isFinal?: boolean;
  /** Disputa do 3º lugar — visual bronze, tamanho intermediário. */
  isThird?: boolean;
}

interface TeamButtonProps {
  team: BracketTeam | null;
  /** Origem da vaga vazia ("Vencedora do Jogo 49"). */
  emptyLabel: string | null;
  isWinner: boolean;
  disabled: boolean;
  onClick: () => void;
  isFinal?: boolean;
}

function TeamButton({ team, emptyLabel, isWinner, disabled, onClick, isFinal = false }: TeamButtonProps) {
  const base = isFinal
    ? 'w-full flex items-center gap-2.5 px-4 py-3 rounded-xl text-left transition-colors text-base'
    : 'w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left transition-colors text-sm';
  const winnerAnimation = isFinal && isWinner ? 'final-winner-animate' : '';
  const winner = 'bg-green-50 border border-green-300 font-semibold text-green-900 dark:bg-emerald-900/30 dark:border-emerald-700 dark:text-emerald-200';
  const normal = 'bg-gray-50 border border-gray-200 text-gray-700 hover:bg-gray-100 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-700';
  const empty = 'bg-gray-50 border border-dashed border-gray-200 text-gray-500 cursor-default dark:bg-gray-800 dark:border-gray-700 dark:text-gray-400';
  // Seleção definida, mas a adversária ainda não: aparece, sem parecer clicável.
  const waiting = 'bg-gray-50 border border-gray-200 text-gray-700 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-200';

  if (!team) {
    return (
      <div className={`${base} ${empty}`}>
        <span className="flex-1 truncate italic">{emptyLabel ?? 'A definir'}</span>
      </div>
    );
  }

  // Vaga ainda sem seleção ("1º do Grupo A"): rótulo, não botão.
  if (team.isPlaceholder) {
    return (
      <div className={`${base} ${empty}`} title="Vaga definida na fase de grupos">
        <Flag emoji={team.flag} className="text-base opacity-60" />
        <span className="flex-1 truncate">{team.name}</span>
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      title={disabled ? 'Escolha antes quem avança no outro jogo' : undefined}
      className={`${base} ${isWinner ? winner : disabled ? waiting : normal} ${winnerAnimation} ${disabled ? 'cursor-default' : 'cursor-pointer'}`}
    >
      <Flag emoji={team.flag} className="text-base" />
      <span className="flex-1 truncate">{team.name}</span>
      {team.seed && (
        <span className="text-xs text-gray-500 dark:text-gray-400 shrink-0">{team.seed}</span>
      )}
    </button>
  );
}

export function MatchCard({
  match,
  winnerTeam,
  onSelectWinner,
  isFinal = false,
  isThird = false,
}: MatchCardProps) {
  // Só dá para escolher quem avança com as duas seleções definidas: sem isso,
  // o palpite teria campeã sem adversária na final.
  const real = (t: BracketTeam | null) => t !== null && !t.isPlaceholder;
  const canPick = real(match.teamA) && real(match.teamB);
  const finalCardWinnerAnimation = isFinal && winnerTeam ? 'final-card-champion-animate' : '';
  const cardClassName = isFinal
    ? `bg-gradient-to-br from-amber-50 to-white dark:from-amber-950/35 dark:to-gray-900 rounded-2xl border border-amber-300 dark:border-amber-700/70 shadow-md p-5 flex flex-col gap-2.5 ${finalCardWinnerAnimation}`
    : isThird
      ? 'bg-gradient-to-br from-orange-50 to-white dark:from-orange-950/30 dark:to-gray-900 rounded-2xl border border-orange-300 dark:border-orange-800/60 w-full shadow-sm p-4 flex flex-col gap-2'
      : 'bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm p-3 flex flex-col gap-1.5';
  const metaClassName = isFinal
    ? 'flex items-center justify-between text-sm text-amber-700 dark:text-amber-300 mb-0.5 font-medium'
    : isThird
      ? 'flex items-center justify-between text-xs text-orange-700 dark:text-orange-300/90 mb-0.5 font-medium'
      : 'flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 mb-0.5';
  const timeClass =
    isFinal || isThird
      ? 'text-amber-700 dark:text-amber-300 font-bold tabular-nums'
      : 'text-gray-700 dark:text-gray-200 font-bold tabular-nums';
  const vsClassName = isFinal
    ? 'text-center text-sm text-amber-500 dark:text-amber-400 font-semibold'
    : isThird
      ? 'text-center text-xs text-orange-400 dark:text-orange-500/80 font-medium'
      : 'text-center text-xs text-gray-300 dark:text-gray-600 font-medium';

  return (
    <div className={cardClassName}>
      <div className={metaClassName}>
        <span>
          {match.time && <span className={timeClass}>{match.time}</span>}
          {match.time && ' · '}
          {match.date}
        </span>
        <span>{match.city}</span>
      </div>

      <TeamButton
        team={match.teamA}
        emptyLabel={slotSourceLabel(match.id, 'A')}
        isWinner={winnerTeam?.name === match.teamA?.name}
        disabled={!canPick}
        onClick={() => match.teamA && onSelectWinner(match.teamA)}
        isFinal={isFinal}
      />

      <div className={vsClassName} aria-hidden>×</div>

      <TeamButton
        team={match.teamB}
        emptyLabel={slotSourceLabel(match.id, 'B')}
        isWinner={winnerTeam?.name === match.teamB?.name}
        disabled={!canPick}
        onClick={() => match.teamB && onSelectWinner(match.teamB)}
        isFinal={isFinal}
      />
    </div>
  );
}
