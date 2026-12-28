interface SettingNumberInputProps {
  readonly id: string;
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly onChange: (value: number) => void;
  readonly ariaLabel: string;
  readonly className: string;
  readonly disabled?: boolean;
}

export function SettingNumberInput({
  id,
  value,
  min,
  max,
  step,
  onChange,
  ariaLabel,
  className,
  disabled = false,
}: SettingNumberInputProps): React.ReactElement {
  const onInput = (event: React.ChangeEvent<HTMLInputElement>): void => {
    const next = Number(event.currentTarget.value);
    if (event.currentTarget.value !== '' && Number.isFinite(next)) onChange(next);
  };
  return (
    <input
      id={id}
      type="number"
      className={className}
      min={min}
      max={max}
      step={step}
      defaultValue={value}
      aria-label={ariaLabel}
      disabled={disabled}
      onChange={onInput}
      onBlur={(event) => {
        event.currentTarget.value = String(value);
      }}
    />
  );
}
