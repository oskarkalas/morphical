// The icon set in components (PRI-15): mirroring in right-to-left text and the iconArtwork adapter. Written by hand:
// scenarios have no assertion for the direction of a drawing.
import { expect, test } from 'vitest';
import { render } from 'vitest-browser-react';
import '../src/generated/tokens.css';
import { BackButton } from '../src/components/BackButton';
import { Calendar } from '../src/components/Calendar';
import { Icon } from '../src/components/Icon';
import { TreeItem, TreeView } from '../src/components/TreeView';
import { MorphicalAdapters } from '../src/runtime';

const icon = (el: Element | null | undefined) => getComputedStyle(el!).scale;

test('an icon that points along the text is mirrored in right-to-left text, others are not', async () => {
  const { container } = await render(
    <>
      <div dir="rtl" id="rtl"><Icon name="chevronLeft" /><Icon name="check" /><BackButton /></div>
      <div id="ltr"><Icon name="chevronLeft" /></div>
      <Calendar locale="ar" />
    </>,
  );
  expect([...container.querySelectorAll('#rtl .mf-Icon')].map(icon)).toEqual(['-1 1', 'none', '-1 1']);
  expect(icon(container.querySelector('#ltr .mf-Icon'))).toBe('none');
  expect(icon(container.querySelector('.mf-Calendar__previous .mf-Icon'))).toBe('-1 1');
});

test('the chevron of an open branch points down in both directions', async () => {
  const { container } = await render(
    <div dir="rtl">
      <TreeView label="Files" defaultExpandedKeys={['src']}>
        <TreeItem id="src" text="src"><TreeItem id="app" text="app.ts" /></TreeItem>
        <TreeItem id="docs" text="docs" hasChildren />
      </TreeView>
    </div>,
  );
  const [open, closed] = [...container.querySelectorAll('.mf-TreeView__chevron[data-branch]')];
  expect([getComputedStyle(open).rotate, getComputedStyle(closed).rotate]).toEqual(['-90deg', 'none']);
  expect(icon(open.querySelector('.mf-Icon'))).toBe('-1 1');
});

test('artwork of the adapter is mirrored too; a name outside the set is an error', async () => {
  const { container } = await render(
    <div dir="rtl">
      <MorphicalAdapters adapters={{ Icon: { iconArtwork: ({ name }: { name: string }) => (name === 'check' ? null : <b>{name}</b>) } }}>
        <Icon name="chevronRight" /><Icon name="check" />
      </MorphicalAdapters>
    </div>,
  );
  const [art, set] = [...container.querySelectorAll('.mf-Icon')];
  expect([art.textContent, icon(art), set.tagName]).toEqual(['chevronRight', '-1 1', 'svg']);
  await expect(async () => render(<Icon name={'nowhere' as 'check'} />)).rejects.toThrow(/not in the icon set/);
});
