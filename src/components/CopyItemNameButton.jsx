import { useEffect, useRef, useState } from 'react';

/**
 * Copy button component
 */
export default function CopyItemNameButton({ text, onCopy, onError }) {
  const [copied, setCopied] = useState(false);
  const reset = useRef(null);
  useEffect(() => () => clearTimeout(reset.current), []);

  const handleCopy = async (e) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onCopy?.();
      clearTimeout(reset.current);
      reset.current = setTimeout(() => setCopied(false), 1500);
    } catch {
      onError?.();
    }
  };

  return (
    <button
      type="button"
      aria-label={`複製${text}名稱`}
      onClick={handleCopy}
      className={`p-0.5 rounded transition-all duration-200 flex-shrink-0 ${
        copied
          ? 'text-green-400'
          : 'text-gray-500 hover:text-ffxiv-gold hover:bg-purple-800/40'
      }`}
      title={copied ? '已複製' : '複製名稱'}
    >
      {copied ? (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
      ) : (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
        </svg>
      )}
    </button>
  );
}
