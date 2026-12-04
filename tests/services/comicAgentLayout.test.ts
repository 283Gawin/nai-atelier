import { describe, expect, it } from 'vitest';
import { applyComicLayout } from '../../services/comic/comicAgentLayout';
import { createInitialComicDraft } from '../../services/comic/comicGeometry';
import { syncComicLayerStack } from '../../services/comic/comicLayers';

describe('漫画助手嵌字', () => {
  const page = createInitialComicDraft();
  const add = { kind: 'text', x: 0.5, y: 0.5, text: '砰' };
  const apply = (items: unknown[]) => applyComicLayout(page, { pageId: page.id, items }, 'comic-sans');
  it('两个重叠元素可分别定位，完整保留文字和另一图层', () => {
    const { next, ids } = apply([add, add]);
    const moved = applyComicLayout(next, { pageId: page.id, items: [{ kind: 'text', id: ids[1], x: 0.8 }] }, 'comic-sans');
    expect(moved.next.texts).toEqual([next.texts[0], { ...next.texts[1], x: 0.8 }]);
  });
  it('创建带台词气泡，拒绝锁定图层、过期页面与无效批次', () => {
    const { next, ids } = apply([{ ...add, kind: 'bubble', text: '你好', width: 0.25 }]);
    const synced = syncComicLayerStack(next);
    const node = synced.layerStack!.find(layer => layer.refId === ids[0])!;
    node.locked = true;
    expect(() => applyComicLayout(synced, { pageId: page.id, items: [{ kind: 'bubble', id: ids[0], x: 0.1 }] }, 'comic-sans')).toThrow('锁定');
    expect(() => applyComicLayout(next, { pageId: 'different', items: [add] }, 'comic-sans')).toThrow('切换');
    expect(() => apply([add, { ...add, x: 1.5 }])).toThrow('范围');
    expect(page.texts).toHaveLength(0);
  });
});
