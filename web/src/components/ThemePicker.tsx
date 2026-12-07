import { useEffect, useState } from 'react';
import { Modal, Popover } from 'antd';
import { Check, Moon, Palette, Sun } from 'lucide-react';
import { PALETTE_LIST, PaletteId } from '../styles/themes';

interface ThemePickerProps {
  palette: PaletteId;
  mode: 'light' | 'dark';
  onPaletteChange: (next: PaletteId) => void;
  onModeToggle: () => void;
  /** Optional controlled open state for external triggers (e.g., MobileRadialMenu) */
  forceModalOpen?: boolean;
  onForceModalClose?: () => void;
  hideTrigger?: boolean;
}

export function ThemePicker({
  palette,
  mode,
  onPaletteChange,
  onModeToggle,
  forceModalOpen,
  onForceModalClose,
  hideTrigger = false,
}: ThemePickerProps) {
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 720 : false,
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 720px)');
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    setIsMobile(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const isControlledModal = forceModalOpen !== undefined;
  const modalVisible = isControlledModal ? forceModalOpen : open;
  const closeModal = () => {
    if (isControlledModal) onForceModalClose?.();
    else setOpen(false);
  };

  const panel = (
    <div className="theme-picker-panel">
      <div className="theme-picker-head">
        <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>انتخاب تم و رنگ‌بندی</span>
        <button type="button" className="btn-ghost" onClick={onModeToggle}>
          {mode === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
          <span>{mode === 'dark' ? 'حالت روشن' : 'حالت تیره'}</span>
        </button>
      </div>
      <div className="theme-palette-list">
        {PALETTE_LIST.map((p) => {
          const active = p.id === palette;
          return (
            <button
              key={p.id}
              type="button"
              className={`theme-palette-opt ${active ? 'active' : ''}`}
              onClick={() => {
                onPaletteChange(p.id);
                if (isMobile || isControlledModal) closeModal();
              }}
            >
              <div className="theme-swatch-row">
                {p.swatches.map((hex) => (
                  <span key={hex} className="theme-swatch-dot" style={{ background: hex }} />
                ))}
              </div>
              <div className="theme-palette-labels">
                <span className="theme-palette-name">{p.nameFa}</span>
                <span className="theme-palette-en ltr">{p.nameEn}</span>
              </div>
              {active && <Check size={14} className="theme-check" />}
            </button>
          );
        })}
      </div>
    </div>
  );

  if (isMobile || isControlledModal) {
    return (
      <>
        {!hideTrigger && (
          <button type="button" className="btn-ghost" aria-label="انتخاب تم" onClick={() => setOpen(true)}>
            <Palette size={14} /> تم
          </button>
        )}
        <Modal
          open={modalVisible}
          onCancel={closeModal}
          footer={null}
          width={320}
          closable={false}
          className="macos-glass-modal"
          wrapClassName="macos-stack-wrap"
          transitionName="macos-stack"
        >
          {panel}
        </Modal>
      </>
    );
  }

  return (
    <Popover
      content={panel}
      trigger="click"
      placement="bottomLeft"
      open={open}
      onOpenChange={setOpen}
    >
      <button type="button" className="btn-ghost" aria-label="انتخاب تم">
        <Palette size={14} /> تم
      </button>
    </Popover>
  );
}
