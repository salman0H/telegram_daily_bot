import { Popover } from 'antd';
import { Check, Moon, Palette, Sun } from 'lucide-react';
import { PALETTE_LIST, PaletteId } from '../styles/themes';

interface ThemePickerProps {
  palette: PaletteId;
  mode: 'light' | 'dark';
  onPaletteChange: (next: PaletteId) => void;
  onModeToggle: () => void;
}

export function ThemePicker({
  palette,
  mode,
  onPaletteChange,
  onModeToggle,
}: ThemePickerProps) {
  const content = (
    <div className="theme-picker-panel">
      <div className="theme-picker-head">
        <span style={{ fontWeight: 700, fontSize: '0.84rem' }}>انتخاب تم و رنگ‌بندی</span>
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
              onClick={() => onPaletteChange(p.id)}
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

  return (
    <Popover content={content} trigger="click" placement="bottomLeft">
      <button type="button" className="btn-ghost" aria-label="انتخاب تم">
        <Palette size={14} /> تم
      </button>
    </Popover>
  );
}
