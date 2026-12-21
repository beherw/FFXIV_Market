import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import ItemImage from './ItemImage';

const LazyObtainMethods = lazy(() => import('./ObtainMethods.jsx'));

function ObtainMethodIcon({ className = '' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 12.2a2.7 2.7 0 100-5.4 2.7 2.7 0 000 5.4z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 21s6-5.4 6-10.2A6 6 0 006 10.8C6 15.6 12 21 12 21z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M3.5 20.2c2.1-1.8 4.7-2.7 8-2.7m4 .3c1.9.4 3.5 1.2 5 2.4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TreeObtainMethodsButton({ itemId, itemName, onOpen }) {
  return (
    <button
      type="button"
      onClick={event => {
        event.stopPropagation();
        onOpen(itemId);
      }}
      className="absolute right-1 top-1 shrink-0 rounded p-0.5 text-gray-400 transition-colors hover:bg-purple-800/40 hover:text-ffxiv-gold focus-visible:outline focus-visible:outline-ffxiv-gold"
      title={`查看 ${itemName} 的取得方式`}
      aria-label={`查看 ${itemName} 的取得方式`}
    >
      <ObtainMethodIcon className="h-3.5 w-3.5" />
    </button>
  );
}

export default function TreeObtainMethodsDialog({ itemId, itemName = `物品 ${itemId}`, onClose, onItemClick }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    dialogRef.current.querySelector('button')?.focus();
    return () => {
      if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) previouslyFocused.focus();
    };
  }, []);

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-4"
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); onClose(); } }}
        className="app-shell w-full max-w-6xl overflow-hidden rounded-xl border border-indigo-600/30 bg-slate-900 text-white shadow-xl"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-indigo-500/20 bg-slate-900/90">
          <div className="flex items-center gap-3 min-w-0">
            <ItemImage
              itemId={itemId}
              alt={itemName}
              className="w-8 h-8 object-contain rounded border border-indigo-500/30"
            />
            <div className="min-w-0">
              <h4 id={titleId} className="text-sm sm:text-base font-semibold text-ffxiv-gold truncate">
                取得方式
              </h4>
              <p className="text-xs text-gray-400 truncate">
                {itemName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isLoading && (
              <div className="flex items-center gap-2 text-xs text-gray-400">
                <div className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-indigo-400/30 border-t-indigo-400"></div>
                載入中...
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-gray-400 hover:text-white hover:bg-slate-800/70 transition-colors"
              aria-label="關閉取得方式視窗"
              title="關閉"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className="max-h-[calc(90vh-66px)] overflow-y-auto p-4 sm:p-5">
          <Suspense fallback={
            <div className="p-8 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-2 border-indigo-400/30 border-t-indigo-400 mx-auto"></div>
              <p className="mt-3 text-sm text-gray-400">載入取得方式...</p>
            </div>
          }>
            <LazyObtainMethods
              itemId={itemId}
              onItemClick={(item, options) => {
                onItemClick(item, options);
                onClose();
              }}
              onLoadingChange={setIsLoading}
            />
          </Suspense>
        </div>
      </div>
    </div>,
    document.body,
  );
}
