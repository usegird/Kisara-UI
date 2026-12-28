import type { ImageBrowse } from '@/components/shared/use-image-browse';
import { DirectoryList } from '@/components/ui/directory-list';
import { SidePane } from '@/components/ui/side-pane';
import type { ImageItem } from '@/graph/image-options';
import { t } from '@/i18n';
import { directoryTree, type PathDirectory } from '@/lib/path-tree';

interface ImageDirectoriesProps {
  readonly items: readonly ImageItem[];
  readonly browse: Omit<ImageBrowse, 'overlay' | 'attachFrame'>;
  readonly overlay: React.Ref<HTMLDivElement>;
}

export function ImageDirectories({
  items,
  browse,
  overlay,
}: ImageDirectoriesProps): React.ReactElement | null {
  if (!browse.enabled || (!browse.pinned && !browse.shown)) return null;
  const list = (
    <DirectoryList
      label={t('imagePicker.directory')}
      total={items.length}
      directories={[
        ...directoriesOf(items.filter((item) => item.remote !== true)),
        ...directoriesOf(items.filter((item) => item.remote === true)),
      ]}
      selected={browse.directory}
      onSelect={(directory) => browse.selectDirectory(directory, !browse.pinned)}
    />
  );
  if (browse.pinned) {
    return (
      <SidePane paneKey={browse.paneKey} label={t('imagePicker.directory')} side="left">
        {list}
      </SidePane>
    );
  }
  return (
    <div
      ref={overlay}
      className="bg-popover animate-in slide-in-from-left absolute inset-y-0 left-0 z-30 flex
        border-r shadow-lg animation-duration-150 motion-reduce:animate-none"
      style={{ width: browse.width }}
    >
      {list}
    </div>
  );
}

function directoriesOf(items: readonly ImageItem[]): PathDirectory[] {
  return directoryTree(items.map((item) => item.directory ?? ''));
}
