'use client';

export interface MenuOption {
  label: string;
  hint?: string;
  disabled?: boolean;
  onSelect: () => void;
}

export interface MenuModel {
  title: string;
  body?: string[];
  options: MenuOption[];
  onBack?: () => void;
  backLabel?: string;
}

interface Props {
  menu: MenuModel;
  cursor: number;
  onPick: (index: number) => void;
}

export default function MenuView({ menu, cursor, onPick }: Props) {
  return (
    <div className="g-menu">
      <h2 className="g-menu-title">{menu.title}</h2>
      {menu.body && menu.body.length > 0 && (
        <div className="g-menu-body">
          {menu.body.map((line, index) => (
            <p key={index}>{line}</p>
          ))}
        </div>
      )}
      <ul className="g-options" role="listbox" aria-label={menu.title}>
        {menu.options.map((option, index) => {
          const active = index === cursor;
          return (
            <li key={`${option.label}-${index}`} role="presentation">
              <button
                ref={active ? (node) => node?.scrollIntoView({ block: 'nearest' }) : undefined}
                type="button"
                role="option"
                aria-selected={active}
                aria-disabled={option.disabled}
                className={`g-option${active ? ' active' : ''}${option.disabled ? ' disabled' : ''}`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onPick(index)}
              >
                <span className="key-hint">{index < 9 ? index + 1 : ''}</span>
                <span className="g-option-text">
                  <span className="g-option-label">{option.label}</span>
                  {option.hint && <span className="g-option-hint">{option.hint}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {menu.onBack && <div className="g-foot">0 {menu.backLabel ?? 'back'}</div>}
    </div>
  );
}
