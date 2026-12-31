// The icon set in components (PRI-15): mirroring in a right-to-left layout and the iconArtwork adapter. Written by hand:
// scenarios have no assertion for the direction of a drawing.
import { render } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';
import { BackButton } from '../src/components/BackButton';
import { Calendar } from '../src/components/Calendar';
import { Icon } from '../src/components/Icon';
import { LocaleProvider } from '../src/components/LocaleProvider';
import { MorphicalAdapters } from '../src/runtime';

type Node = { type: string; props: Record<string, any>; children: (Node | string)[] | null };
/** Transforms of the icons in the tree, in order. */
const mirrors = (tree: unknown) => {
  const out: unknown[] = [];
  const walk = (n: unknown) => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (!n || typeof n === 'string') return;
    const { type, props, children } = n as Node;
    if (/^RNSVGSvgView/.test(type) || props.testID?.includes('Icon')) out.push((StyleSheet.flatten(props.style) as any)?.transform ?? null);
    else walk(children);
  };
  walk(tree);
  return out;
};
const MIRROR = [{ scaleX: -1 }];

test('an icon that points along the text is mirrored in a right-to-left layout, others are not', async () => {
  const r = await render(
    <>
      <LocaleProvider locale="ar"><Icon name="chevronLeft" /><Icon name="check" /><BackButton /></LocaleProvider>
      <Icon name="chevronLeft" />
      <Calendar locale="ar" />
    </>,
  );
  expect(mirrors(r.toJSON())).toEqual([MIRROR, null, MIRROR, null, MIRROR, MIRROR]);
});

test('artwork of the adapter is mirrored too', async () => {
  const r = await render(
    <LocaleProvider locale="ar">
      <MorphicalAdapters adapters={{ Icon: { iconArtwork: ({ name }: { name: string }) => <Text>{name}</Text> } }}><Icon name="chevronRight" /></MorphicalAdapters>
    </LocaleProvider>,
  );
  const root = (r.getByText('chevronRight', { includeHiddenElements: true }) as any).parent;
  expect(JSON.stringify(StyleSheet.flatten(root.props.style))).toContain('"scaleX":-1');
});
