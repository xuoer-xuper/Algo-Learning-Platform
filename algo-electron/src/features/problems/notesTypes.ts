import type { NoteReadRecord, NoteRecord } from '@shared/types/notes'

export const NOTE_TYPE_LABELS: Record<string, string> = {
  solution: '题解',
  review: '复习笔记',
  summary: '总结',
}

/**
 * 笔记类型的配色不在这里。徽标底色由 src/styles/notes.css 的
 * .note-item-type--{type} 用 --color-*-soft token 给出，未知类型走基类的
 * --bg-surface 兜底。原先此处有一份 NOTE_TYPE_COLORS 硬编码 hex，
 * 是 Catppuccin 深色值当浅色卡片上的文字色用，徽标对比度只有 1.2~1.9:1。
 */

/**
 * 笔记列表项：列表总在单题上下文里渲染，不需要 problem_id
 * 读取保留可空 ID；新建结果单独派生，供创建后直接打开笔记。
 */
export type NoteItem = Omit<NoteReadRecord, 'problem_id'>
export type NoteCreatedItem = Omit<NoteRecord, 'problem_id'>
