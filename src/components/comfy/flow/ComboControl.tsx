import { ImagePickerDialog } from '@/components/comfy/flow/dialogs/ImagePickerDialog';
import { ModelPickerDialog } from '@/components/comfy/flow/dialogs/ModelPickerDialog';
import { uploadClassOf } from '@/components/comfy/flow/image-input';
import { folderLabel } from '@/components/comfy/flow/model-folder-label';
import { ModelPickerField } from '@/components/comfy/flow/ModelPickerField';
import { widgetControl, type WidgetAppearance } from '@/components/comfy/flow/widget-style';
import type { Commit, WidgetControlProps } from '@/components/comfy/flow/WidgetControl';
import { matchModelFolder, type ModelFile } from '@/graph/model-files';
import type { NodeRow as NodeRowData } from '@/graph/rows';
import { useImageUpload } from '@/hooks/comfy/use-image-upload';
import type { ModelFiles } from '@/hooks/flow/use-model-files';
import { useModelPickerRefresh } from '@/hooks/flow/use-model-picker-refresh';
import { t } from '@/i18n';
import { formatDisplayValue } from '@/i18n/format';
import { formatEditValue } from '@/lib/text';
import { formatComfyFailure } from '@/queue/comfy-failure-text';
import { useDefinitionsStore } from '@/store/use-definitions-store';

const NO_MODEL_INDEX: ReadonlyMap<string, ModelFile> = new Map();

interface ComboControlProps {
  readonly row: NodeRowData;
  readonly current: unknown;
  readonly placeholder: string | undefined;
  readonly appearance: WidgetAppearance;
  readonly models: ModelFiles;
  readonly onCommit: Commit;
  readonly onNeedOptions: WidgetControlProps['onNeedOptions'];
}

export function ComboControl({
  row,
  current,
  placeholder,
  appearance,
  models,
  onCommit,
  onNeedOptions,
}: ComboControlProps): React.ReactElement {
  const empty = formatEditValue(current) === '';
  const asPlaceholder = empty && placeholder !== undefined;

  if (row.options === null) {
    return (
      <OptionsLoadButton
        row={row}
        text={pickerTextOf(current, empty, placeholder)}
        className={widgetControl({ appearance, muted: empty }, 'truncate text-left')}
        onNeedOptions={onNeedOptions}
      />
    );
  }
  if (row.imageUpload) {
    return (
      <ImageCombo
        row={row}
        options={row.options}
        current={current}
        placeholder={placeholder}
        appearance={appearance}
        onCommit={onCommit}
      />
    );
  }
  const folder = matchModelFolder(row.options, models.seen);

  if (folder !== null) {
    const folderIndex = models.indexes.get(folder) ?? NO_MODEL_INDEX;
    return (
      <ModelCombo
        row={row}
        options={row.options}
        current={current}
        placeholder={placeholder}
        appearance={appearance}
        folder={folder}
        folderIndex={folderIndex}
        models={models}
        onCommit={onCommit}
      />
    );
  }
  return (
    <OptionSelect
      row={row}
      options={row.options}
      text={formatEditValue(current)}
      asPlaceholder={asPlaceholder}
      placeholder={placeholder}
      appearance={appearance}
      onCommit={onCommit}
    />
  );
}

interface ModelComboProps {
  readonly row: NodeRowData;
  readonly options: readonly unknown[];
  readonly current: unknown;
  readonly placeholder: string | undefined;
  readonly appearance: WidgetAppearance;
  readonly folder: string;
  readonly folderIndex: ReadonlyMap<string, ModelFile>;
  readonly models: ModelFiles;
  readonly onCommit: Commit;
}

function ModelCombo({
  row,
  options,
  current,
  placeholder,
  appearance,
  folder,
  folderIndex,
  models,
  onCommit,
}: ModelComboProps): React.ReactElement {
  const { refresh, optionsError } = useModelPickerRefresh(folder, uploadClassOf(row.target));
  return (
    <ModelPickerDialog
      dialogId="model-picker"
      modal
      placeMode="set"
      folder={folder}
      subtitle={row.label}
      trigger={pickerField({
        row,
        kind: folderLabel(folder),
        current,
        placeholder,
        appearance,
        onCommit,
      })}
      value={formatEditValue(current)}
      options={options}
      index={folderIndex}
      baseUrl={models.baseUrl}
      loading={models.statusOf(folder) === 'loading'}
      loadError={models.errorOf(folder) ?? optionsError}
      onRefresh={refresh}
      onPlace={(next) => {
        onCommit(row, next);
        return null;
      }}
    />
  );
}

interface ImageComboProps {
  readonly row: NodeRowData;
  readonly options: readonly unknown[];
  readonly current: unknown;
  readonly placeholder: string | undefined;
  readonly appearance: WidgetAppearance;
  readonly onCommit: Commit;
}

function ImageCombo({
  row,
  options,
  current,
  placeholder,
  appearance,
  onCommit,
}: ImageComboProps): React.ReactElement {
  const className = uploadClassOf(row.target);
  const upload = useImageUpload(className);
  return (
    <ImagePickerDialog
      subtitle={row.label}
      trigger={pickerField({
        row,
        kind: t('imagePicker.kind'),
        current,
        placeholder,
        appearance,
        onCommit,
      })}
      value={formatEditValue(current)}
      options={options}
      upload={upload}
      onPlace={(next) => onCommit(row, next)}
    />
  );
}

interface OptionSelectProps {
  readonly row: NodeRowData;
  readonly options: readonly unknown[];
  readonly text: string;
  readonly asPlaceholder: boolean;
  readonly placeholder: string | undefined;
  readonly appearance: WidgetAppearance;
  readonly onCommit: Commit;
}

function OptionSelect({
  row,
  options,
  text,
  asPlaceholder,
  placeholder,
  appearance,
  onCommit,
}: OptionSelectProps): React.ReactElement {
  const stray = !asPlaceholder && !options.some((option) => formatEditValue(option) === text);

  return (
    <select
      className={widgetControl({ appearance, muted: asPlaceholder, invalid: stray })}
      value={text}
      aria-label={row.label}
      title={stray ? t('flow.widget.stray') : undefined}
      onChange={(event) => onCommit(row, event.target.value)}
    >
      {placeholder === undefined ? null : <option value="">{placeholder}</option>}
      {stray ? (
        <option value={text} className="text-destructive">
          {text === '' ? t('flow.widget.unselected') : text}
        </option>
      ) : null}
      {options.map((option) => (
        <option
          key={formatEditValue(option)}
          value={formatEditValue(option)}
          className="text-foreground"
        >
          {formatEditValue(option)}
        </option>
      ))}
    </select>
  );
}

function OptionsLoadButton({
  row,
  text,
  className,
  onNeedOptions,
}: {
  readonly row: NodeRowData;
  readonly text: string;
  readonly className: string;
  readonly onNeedOptions: WidgetControlProps['onNeedOptions'];
}): React.ReactElement {
  const failure = useDefinitionsStore((state) => {
    const className = uploadClassOf(row.target);
    return className === null ? undefined : state.optionsErrors.get(className);
  });
  return (
    <button
      type="button"
      className={className}
      aria-label={t('flow.widget.loadOptionsLabel', { name: row.label, value: text })}
      onClick={() => onNeedOptions?.(row)}
      title={
        failure === undefined
          ? t('flow.widget.loadOptionsTitle')
          : t('flow.widget.loadOptionsFailed', { error: formatComfyFailure(failure) })
      }
    >
      {text}
    </button>
  );
}

interface PickerFieldInput {
  readonly row: NodeRowData;
  readonly kind: string;
  readonly current: unknown;
  readonly placeholder: string | undefined;
  readonly appearance: WidgetAppearance;
  readonly onCommit: Commit;
}

function pickerField({
  row,
  kind,
  current,
  placeholder,
  appearance,
  onCommit,
}: PickerFieldInput): React.ReactElement {
  const empty = formatEditValue(current) === '';
  return (
    <ModelPickerField
      label={row.label}
      kind={kind}
      text={pickerTextOf(current, empty, placeholder)}
      muted={empty}
      appearance={appearance}
      onClear={empty ? undefined : () => onCommit(row, '')}
      clearLabel={t(placeholder === undefined ? 'flow.widget.clear' : 'flow.widget.resetToCard')}
    />
  );
}

function pickerTextOf(current: unknown, empty: boolean, placeholder: string | undefined): string {
  if (!empty) return formatDisplayValue(current);
  return placeholder === undefined || placeholder === ''
    ? t('flow.widget.unselected')
    : placeholder;
}
