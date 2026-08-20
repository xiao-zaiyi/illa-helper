/**
 * DOM Walker - 统一的 DOM 遍历与标记模块
 *
 * 参考 read-frog 的 walk-label 设计：
 * 1. 深度优先遍历 DOM 树
 * 2. 基于 getComputedStyle 判断 block/inline（语义标签强制 block）
 * 3. 含有 inline 子内容的节点标记为 "paragraph"（翻译基本单元）
 * 4. walkId 防重，避免并发冲突和重复遍历
 * 5. 支持 WebsiteManager 规则中的自定义 CSS 排除选择器（跳过匹配节点及其子树）
 *
 * 单词翻译和段落翻译共用此模块获取 DOM 节点。
 */

import {
  ATOMIC_INLINE_TAGS,
  FORCE_BLOCK_TAGS,
  DOM_LABELS,
} from '../shared/constants';
import {
  isHTMLElement,
  isTranslatableTextNode,
  shouldSkipSubtree,
} from './DomTranslationPolicy';
import { WebsiteManager } from '../options/website-management/manager';

// ============================================================
// 类型定义
// ============================================================

export interface WalkResult {
  /** 是否强制为 block */
  forceBlock: boolean;
  /** 是否为 inline 节点 */
  isInline: boolean;
}

export interface ParagraphInfo {
  /** 段落元素 */
  element: HTMLElement;
  /** 提取的文本内容 */
  textContent: string;
  /** 段落内的文本节点 */
  textNodes: Text[];
}

let fallbackWalkId = 0;

function createWalkId(): string {
  const randomUUID = globalThis.crypto?.randomUUID;
  if (typeof randomUUID === 'function') {
    return randomUUID.call(globalThis.crypto);
  }

  fallbackWalkId += 1;
  return `fallback-${Date.now()}-${fallbackWalkId}`;
}

// ============================================================
// 自定义排除选择器管理
// ============================================================

let cachedExcludeSelectors: string[] | null = null;

/**
 * 设置当前生效的自定义排除选择器
 */
export function setExcludeSelectors(selectors: string[]): void {
  cachedExcludeSelectors = Array.isArray(selectors) ? [...selectors] : [];
}

/**
 * 从 WebsiteManager 异步加载当前 URL 的排除选择器并缓存
 */
export async function initExcludeSelectors(
  url = typeof window !== 'undefined' ? window.location?.href : '',
): Promise<string[]> {
  if (!url) return [];
  try {
    const websiteManager = new WebsiteManager();
    const selectors = await websiteManager.getExcludeSelectors(url);
    cachedExcludeSelectors = selectors;
    return selectors;
  } catch (error) {
    console.warn('[DomWalker] 获取排除选择器失败:', error);
    return [];
  }
}

/**
 * 检查元素是否匹配用户自定义排除选择器（自身或祖先元素匹配）
 */
export function isExcludedBySelector(
  element: HTMLElement,
  customSelectors?: string[],
): boolean {
  const selectors = customSelectors ?? cachedExcludeSelectors;
  if (!selectors || selectors.length === 0) return false;

  for (const selector of selectors) {
    const trimmed = typeof selector === 'string' ? selector.trim() : '';
    if (!trimmed) continue;
    try {
      if (element.matches?.(trimmed) || Boolean(element.closest?.(trimmed))) {
        return true;
      }
    } catch (e) {
      // 忽略非法 CSS 选择器语法错误
      console.warn(`[DomWalker] 忽略无效 CSS 选择器: "${selector}"`, e);
    }
  }

  return false;
}

// ============================================================
// 元素分类判断
// ============================================================

/** 是否应该完全跳过（不遍历、不翻译） */
function shouldSkipEntirely(
  element: HTMLElement,
  customSelectors?: string[],
): boolean {
  if (shouldSkipSubtree(element)) {
    return true;
  }
  return isExcludedBySelector(element, customSelectors);
}

/** 是否为原子 inline 元素（不深入遍历，但文本参与父级翻译） */
function isAtomicInline(element: HTMLElement): boolean {
  return ATOMIC_INLINE_TAGS.has(element.tagName);
}

/** 基于计算样式判断是否为 inline 元素 */
function isInlineElement(element: HTMLElement): boolean {
  // 无文本内容的元素不算 inline
  if (!element.textContent?.trim()) return false;

  // 强制 block 标签
  if (FORCE_BLOCK_TAGS.has(element.tagName)) return false;

  const style = window.getComputedStyle(element);
  const display = style.display;

  // inline / inline-block / inline-flex / contents 视为 inline
  return display.includes('inline') || display === 'contents';
}

// ============================================================
// 文本提取
// ============================================================

/**
 * 从段落节点中提取文本内容，保留合理的空白
 */
function extractTextFromNode(node: Node, customSelectors?: string[]): string {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent ?? '';
    const trimmed = text.trim();
    if (!trimmed) return '';

    // 保留有意义的前后空格（非换行空白）
    const hasLeading = /^\s/.test(text) && !/^\n/.test(text);
    const hasTrailing = /\s$/.test(text) && !/\n$/.test(text);
    return (hasLeading ? ' ' : '') + trimmed + (hasTrailing ? ' ' : '');
  }

  if (!isHTMLElement(node)) return '';

  const element = node as HTMLElement;

  if (element.tagName === 'BR') return '\n';

  // 跳过完全忽略的元素（包括自定义排除区域）
  if (shouldSkipEntirely(element, customSelectors)) return '';

  // 原子 inline 元素 - 直接取文本
  if (isAtomicInline(element)) {
    return element.textContent?.trim() ?? '';
  }

  // 递归子节点
  let result = '';
  for (const child of element.childNodes) {
    result += extractTextFromNode(child, customSelectors);
  }
  return result;
}

/**
 * 收集段落内的文本节点
 */
function collectTextNodes(
  element: HTMLElement,
  customSelectors?: string[],
): Text[] {
  const textNodes: Text[] = [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => {
      const parent = node.parentElement;
      if (parent && isExcludedBySelector(parent, customSelectors)) {
        return NodeFilter.FILTER_REJECT;
      }
      return isTranslatableTextNode(node as Text, element)
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_REJECT;
    },
  });

  let node: Node | null;
  while ((node = walker.nextNode())) {
    textNodes.push(node as Text);
  }
  return textNodes;
}

// ============================================================
// 核心遍历逻辑
// ============================================================

/**
 * 遍历并标记 DOM 元素
 *
 * 递归遍历 element 的子树，给每个节点打上语义标签：
 * - data-illa-walked: 已遍历（值为 walkId）
 * - data-illa-paragraph: 段落节点（含有 inline 子内容，是翻译单元）
 * - data-illa-block: 块级节点
 * - data-illa-inline: 行内节点
 */
function walkAndLabel(
  element: HTMLElement,
  walkId: string,
  customSelectors?: string[],
): WalkResult {
  // 已经被本次 walk 遍历过，跳过
  if (element.getAttribute(DOM_LABELS.WALKED) === walkId) {
    return { forceBlock: false, isInline: false };
  }

  // 原子 inline - 不深入，标记为 inline
  if (isAtomicInline(element)) {
    return { forceBlock: false, isInline: true };
  }

  // 完全跳过（内置不可翻译标签 或 自定义 CSS 排除选择器）
  if (shouldSkipEntirely(element, customSelectors)) {
    return { forceBlock: false, isInline: false };
  }

  // 标记已遍历
  element.setAttribute(DOM_LABELS.WALKED, walkId);

  let hasInlineChild = false;

  // 遍历子节点
  for (const child of element.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) {
      if (child.textContent?.trim()) {
        hasInlineChild = true;
      }
    } else if (isHTMLElement(child)) {
      const result = walkAndLabel(child, walkId, customSelectors);
      if (result.isInline) {
        hasInlineChild = true;
      }
    }
  }

  // 标记段落：含有 inline 子内容的节点
  if (hasInlineChild) {
    element.setAttribute(DOM_LABELS.PARAGRAPH, '');
  }

  // 判断 block / inline
  const inline = isInlineElement(element);
  if (inline) {
    element.setAttribute(DOM_LABELS.INLINE, '');
  } else {
    element.setAttribute(DOM_LABELS.BLOCK, '');
  }

  return { forceBlock: false, isInline: inline };
}

/**
 * 清除 walk 标记
 */
function clearLabels(root: HTMLElement): void {
  const labeled = root.querySelectorAll(
    `[${DOM_LABELS.WALKED}], [${DOM_LABELS.PARAGRAPH}], [${DOM_LABELS.BLOCK}], [${DOM_LABELS.INLINE}]`,
  );
  for (const el of labeled) {
    el.removeAttribute(DOM_LABELS.WALKED);
    el.removeAttribute(DOM_LABELS.PARAGRAPH);
    el.removeAttribute(DOM_LABELS.BLOCK);
    el.removeAttribute(DOM_LABELS.INLINE);
  }
  // 也清除 root 自身
  root.removeAttribute(DOM_LABELS.WALKED);
  root.removeAttribute(DOM_LABELS.PARAGRAPH);
  root.removeAttribute(DOM_LABELS.BLOCK);
  root.removeAttribute(DOM_LABELS.INLINE);
}

// ============================================================
// 公开 API
// ============================================================

/**
 * 遍历 DOM 并收集所有段落信息
 *
 * 这是两种翻译模式共用的入口：
 * - 单词翻译模式：用返回的 ParagraphInfo 构建 ContentSegment
 * - 段落翻译模式：用返回的 ParagraphInfo.element 作为翻译单元
 *
 * @param root 遍历的根节点
 * @param excludeSelectors 可选的自定义排除选择器数组（默认自动使用缓存的规则）
 * @returns 段落信息列表（按文档顺序）
 */
export function walkAndCollectParagraphs(
  root: HTMLElement,
  excludeSelectors?: string[],
): ParagraphInfo[] {
  const walkId = createWalkId();
  const selectors = excludeSelectors ?? cachedExcludeSelectors ?? undefined;

  // 第一步：遍历并标记
  walkAndLabel(root, walkId, selectors);

  // 第二步：收集所有段落节点
  const paragraphElements = [
    ...(root.hasAttribute(DOM_LABELS.PARAGRAPH) ? [root] : []),
    ...Array.from(
      root.querySelectorAll<HTMLElement>(`[${DOM_LABELS.PARAGRAPH}]`),
    ),
  ];

  const paragraphs: ParagraphInfo[] = [];

  for (const element of paragraphElements) {
    // 排除节点校验
    if (isExcludedBySelector(element, selectors)) {
      continue;
    }

    // 跳过内部包含其他段落的节点（只取叶子段落）
    // 但如果段落内有 block 子节点，仍然保留（后续由调用方处理混合内容）
    const childParagraphs = element.querySelectorAll(
      `[${DOM_LABELS.PARAGRAPH}]`,
    );
    if (childParagraphs.length > 0) {
      // 检查是否所有子段落都是 inline 的（即这个节点本身就是最终段落）
      let hasBlockParagraphChild = false;
      for (const cp of childParagraphs) {
        if (cp.hasAttribute(DOM_LABELS.BLOCK)) {
          hasBlockParagraphChild = true;
          break;
        }
      }
      // 如果有 block 子段落，跳过当前节点（让子段落各自处理）
      if (hasBlockParagraphChild) continue;
    }

    const textContent = extractTextFromNode(element, selectors);
    if (!textContent.trim() || textContent.trim().length < 2) continue;

    const textNodes = collectTextNodes(element, selectors);
    if (textNodes.length === 0) continue;

    paragraphs.push({ element, textContent, textNodes });
  }

  // 第三步：清除标记，避免污染 DOM
  clearLabels(root);

  return paragraphs;
}

/**
 * 判断一个元素是否应该被跳过（供外部模块使用）
 */
export {
  shouldSkipEntirely,
  isInlineElement,
  isHTMLElement,
  extractTextFromNode,
  collectTextNodes,
};
