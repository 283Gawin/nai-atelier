/**
 * [INPUT]: 读取漫画页和按图层 ID 指定的嵌字操作。
 * [OUTPUT]: 返回编辑后的页面与图层 ID。
 * [POS]: 工作台在写入前校验目标页。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { createUuid } from '../id';
import { COMIC_BUBBLE_SHAPES } from './comicArtwork';
import { resolveEffectiveLayerProps } from './comicLayers';
import type { ComicPageDraft } from './comicTypes';

function numberIn(value: unknown, min: number, max: number, field: string) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw new Error(field + ' 超出范围 ' + min + '..' + max);
  }
  return value;
}

export function applyComicLayout(page: ComicPageDraft, args: Record<string, unknown>, font: string) {
  if (page.id !== args.pageId) throw new Error('当前页与目标页不同，请先用 switch_comic_page 切换到目标页');
  if (!Array.isArray(args.items) || !args.items.length || args.items.length > 100) throw new Error('请提供 1 至 100 个嵌字操作');
  const bubbles = [...page.bubbles], texts = [...page.texts];
  const ids: string[] = [];
  for (const item of args.items) {
    if (!item || !['bubble', 'text'].includes(item.kind)) throw new Error('图层类型应为 bubble 或 text');
    const bubble = item.kind === 'bubble';
    const old = (bubble ? bubbles : texts).find(layer => layer.id === item.id);
    if (item.id !== undefined && !old) throw new Error('找不到指定图层');
    const stack = page.layerStack || [];
    const node = old && stack.find(layer => layer.kind === item.kind && layer.refId === old.id);
    if (node && resolveEffectiveLayerProps(node, stack).locked) throw new Error('图层已锁定');
    const id = old?.id ?? createUuid();
    const x = numberIn(item.x === undefined ? old?.x : item.x, 0, 1, 'x');
    const y = numberIn(item.y === undefined ? old?.y : item.y, 0, 1, 'y');
    const text = item.text === undefined ? old?.text : item.text;
    if (typeof text !== 'string') throw new Error('新增图层需要 text');
    const writingMode = item.writingMode ?? old?.writingMode ?? (bubble ? 'vertical' : 'horizontal');
    if (!['horizontal', 'vertical'].includes(writingMode)) throw new Error('无效的书写方向');
    const fontSize = numberIn(item.fontSize ?? old?.fontSize ?? (bubble ? 22 : 38), 1, 512, 'fontSize');
    const common = { id, x, y, text, writingMode, fontSize };
    if (bubble) {
      const index = bubbles.findIndex(layer => layer.id === id);
      const previous = index < 0 ? undefined : bubbles[index];
      const shape = COMIC_BUBBLE_SHAPES.find(meta => meta.id === (item.shape ?? previous?.shape ?? 'soft'));
      if (!shape) throw new Error('未知气泡形状');
      const layer = {
        rotation: 0, fontFamily: font, textColor: '#111827', fillColor: '#ffffff', strokeColor: '#111827', strokeWidth: 3,
        ...previous, ...common, shape: shape.id, hasTail: shape.supportsTail && (previous?.shape === shape.id ? previous.hasTail : true),
        width: numberIn(item.width ?? previous?.width ?? 0.28, 0.001, 1, 'width'),
        height: numberIn(item.height ?? previous?.height ?? 0.15, 0.001, 1, 'height'),
        tailX: numberIn(item.tailX ?? previous?.tailX ?? Math.min(1, x + 0.08), 0, 1, 'tailX'),
        tailY: numberIn(item.tailY ?? previous?.tailY ?? Math.min(1, y + 0.12), 0, 1, 'tailY'),
      };
      if (index < 0) bubbles.push(layer);
      else bubbles[index] = layer;
    } else {
      const index = texts.findIndex(layer => layer.id === id);
      const layer = { rotation: 0, fontFamily: font, bold: true, color: '#111827', strokeColor: '#ffffff', ...(index < 0 ? undefined : texts[index]), ...common };
      if (index < 0) texts.push(layer);
      else texts[index] = layer;
    }
    ids.push(id);
  }
  return { next: { ...page, bubbles, texts }, ids };
}
