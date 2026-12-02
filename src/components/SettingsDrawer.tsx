'use client';

import { useEffect } from 'react';
import { XMarkIcon } from '@heroicons/react/16/solid';
import SettingsPanel from './SettingsPanel';

interface SettingsDrawerProps {
  onClose: () => void;
}

export function SettingsDrawer({ onClose }: SettingsDrawerProps) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="settings-drawer-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section aria-label="Settings" aria-modal="true" className="settings-drawer" role="dialog">
        <header className="settings-drawer-header">
          <h2>Settings</h2>
          <button aria-label="Close settings" onClick={onClose} type="button">
            <XMarkIcon aria-hidden="true" />
          </button>
        </header>
        <div className="settings-drawer-body">
          <SettingsPanel />
        </div>
      </section>
    </div>
  );
}

export default SettingsDrawer;
