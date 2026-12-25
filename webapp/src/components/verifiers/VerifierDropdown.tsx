import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Icon,
} from "@mintlify/components";

interface MenuOption<T> {
  value: T;
  title: string;
  icon?: string;
  description?: string;
}

interface VerifierDropdownProps<T> {
  label: string;
  options: MenuOption<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  field?: boolean;
}

export default function VerifierDropdown<T>({
  label,
  options,
  value,
  onChange,
  disabled,
  field,
}: VerifierDropdownProps<T>) {
  const active = options.find((option) => option.value === value) ?? options[0];
  if (!active) return null;

  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger
        type="button"
        aria-label={field ? `${label}，${active.title}` : label}
        className="verifier-view-trigger"
        disabled={disabled}
      >
        <div className="verifier-view-trigger-main">
          {active.icon && (
            <span className="verifier-view-trigger-icon" aria-hidden="true">
              <Icon icon={active.icon} iconLibrary="lucide" size={15} />
            </span>
          )}
          <span className="verifier-view-trigger-label">{active.title}</span>
        </div>
        <div className="verifier-view-trigger-arrow" aria-hidden="true">
          <span className="verifier-view-trigger-chevron" />
        </div>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={field ? "start" : "end"}
        className={field ? "verifier-view-menu field-menu" : "verifier-view-menu"}
        sideOffset={8}
      >
        {options.map((option) => (
          <DropdownMenuItem
            key={option.title}
            className="verifier-view-item"
            isSelected={option.value === value}
            aria-current={option.value === value}
            onSelect={() => {
              if (!disabled && option.value !== value) onChange(option.value);
            }}
          >
            <span className="verifier-view-item-content">
              {option.icon && (
                <span className="verifier-view-item-icon" aria-hidden="true">
                  <Icon icon={option.icon} iconLibrary="lucide" size={16} />
                </span>
              )}
              <span className="verifier-view-item-copy">
                <span className="verifier-view-item-title">{option.title}</span>
                {option.description && (
                  <span className="verifier-view-item-description">{option.description}</span>
                )}
              </span>
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return field ? (
    <div className="dropdown-field">
      <span className="field-help">{label}</span>
      {menu}
    </div>
  ) : (
    menu
  );
}
