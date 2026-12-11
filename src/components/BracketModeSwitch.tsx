import { NavLink } from 'react-router-dom';

/**
 * Alterna entre o chaveamento oficial (/knockout) e o palpite do usuário
 * (/bracket) — as duas telas formam a aba "Chave". Mantém as duas URLs, para
 * não quebrar links de palpite já compartilhados (`/bracket?b=…`).
 */
const MODES = [
  { to: '/knockout', label: 'Oficial' },
  { to: '/bracket', label: 'Meu palpite' },
];

export function BracketModeSwitch() {
  return (
    <nav aria-label="Modo do chaveamento" className="mb-4 flex justify-center">
      <div className="inline-flex rounded-full bg-gray-100 p-1 dark:bg-gray-800">
        {MODES.map(({ to, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `rounded-full px-4 py-1.5 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 ${
                isActive
                  ? 'bg-white text-green-800 shadow-sm dark:bg-gray-700 dark:text-green-300'
                  : 'text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white'
              }`
            }
          >
            {label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
