import { z } from 'zod'

/*
 * 笔记域的跨进程类型（阶段 2 R2 从 electron-env.d.ts 收口）。
 * 笔记是本地题解 Markdown（notes/NoteService），内容存文件系统、元数据入库。
 * 渲染层的列表项刻意不含 problem_id（列表总在单题上下文里），见
 * src/features/problems/notesTypes.ts 的 NoteItem = Omit<NoteReadRecord, 'problem_id'>。
 */

export const noteRecordSchema = z.object({
  id: z.string(),
  problem_id: z.string().nullable().optional(),
  title: z.string(),
  content: z.string(),
  note_type: z.string(),
  word_count: z.number(),
  updated_at: z.number().int(),
})

/** 新建笔记元数据（notes:create 的输出，ID 始终为字符串）。 */
export type NoteRecord = z.infer<typeof noteRecordSchema>

export const noteReadRecordSchema = noteRecordSchema.extend({
  id: z.string().nullable(),
})

/** 笔记读取结果保留旧库中可空的 ID。 */
export type NoteReadRecord = z.infer<typeof noteReadRecordSchema>

export const saveNoteImageResultSchema = z.object({
  /** 图片落盘后替换进 Markdown 的引用 URL（notes:// 相对形式）。 */
  markdownUrl: z.string(),
})

/** notes:saveImage 的输出。 */
export type SaveNoteImageResult = z.infer<typeof saveNoteImageResultSchema>
