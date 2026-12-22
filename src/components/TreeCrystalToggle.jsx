export default function TreeCrystalToggle({ excludeCrystals, onExcludeCrystalsChange }) {
  return (
    <div
      className="relative flex items-center gap-2 px-2 py-1 rounded-md bg-slate-800/60 border border-slate-600/40 text-xs group overflow-hidden"
      onClick={(e) => e.stopPropagation()}
      style={!excludeCrystals ? {
        boxShadow: '0 0 8px rgba(147, 51, 234, 0.3)'
      } : {}}
    >
      {/* Subtle shimmer effect - only when enabled */}
      {!excludeCrystals && (
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-purple-400/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-in-out pointer-events-none"></div>
      )}

      {/* Crystal icon with effects */}
      <div className="relative z-10 translate-y-0.5">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className={`h-4 w-4 transition-all duration-200 crystal-icon-svg ${
            !excludeCrystals
              ? 'text-purple-400 crystal-icon-active'
              : 'text-indigo-500 crystal-icon-inactive'
          }`}
          fill="currentColor"
          viewBox="0 0 24 24"
        >
          {/* Faceted crystal gem */}
          <path d="M12 1l-5.5 7.5L12 16l5.5-7.5L12 1z" fill="currentColor"/>
          <path d="M12 1l-5.5 7.5L12 9l5.5-7.5L12 1z" fill="white" className="crystal-highlight"/>
          <path d="M6.5 8.5l5.5 7.5v-7.5H6.5zm11 0l-5.5 7.5v-7.5h5.5z" fill="currentColor" opacity="0.4"/>
        </svg>
        {/* Sparkle effect overlay - always visible */}
        <div className="absolute inset-0 pointer-events-none">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className={`h-4 w-4 crystal-sparkle ${
              !excludeCrystals ? 'crystal-sparkle-active' : 'crystal-sparkle-inactive'
            }`}
            fill="none"
            viewBox="0 0 24 24"
            stroke={!excludeCrystals ? "rgba(255,255,255,0.8)" : "rgba(99,102,241,0.6)"}
            strokeWidth="1"
          >
            <path d="M12 2l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" strokeLinecap="round"/>
          </svg>
        </div>
      </div>

      <span className="text-gray-400 cursor-help relative z-10">
        水晶開關
      </span>
      <button
          type="button"
        onClick={(e) => {
          e.stopPropagation();
          onExcludeCrystalsChange(!excludeCrystals);
        }}
        className={`
          relative inline-flex h-5 w-9 items-center rounded-full transition-all duration-200 ease-in-out z-10
          ${!excludeCrystals
            ? 'bg-ffxiv-gold/70 shadow-[0_0_6px_rgba(212,175,55,0.4)]'
            : 'bg-purple-600/50'
          }
          focus:outline-none focus:ring-2 focus:ring-ffxiv-gold focus:ring-offset-2 focus:ring-offset-slate-800
        `}
        role="switch"
        aria-checked={!excludeCrystals}
        aria-label="水晶開關"
      >
        <span
          className={`
            inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-200 ease-in-out
            ${!excludeCrystals ? 'translate-x-5' : 'translate-x-1'}
            ${!excludeCrystals ? 'shadow-[0_0_4px_rgba(255,255,255,0.5)]' : ''}
          `}
        />
      </button>
      {/* Custom tooltip with high z-index */}
      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-slate-900/95 text-white text-xs rounded shadow-lg border border-purple-500/50 whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-200 z-[9999]">
        提供給大量製作的匠人更精確定位價格
        {/* Tooltip arrow */}
        <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-purple-500/50"></div>
      </div>
    </div>
  );
}
