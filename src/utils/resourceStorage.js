import { supabase } from '../supabaseClient'

export const STUDY_RESOURCES_BUCKET = 'study-resources'
export const MAX_RESOURCE_FILE_BYTES = 15 * 1024 * 1024 // 15 MB
export const ACCEPTED_RESOURCE_TYPES =
  '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.zip,.txt,.md,.png,.jpg,.jpeg,.webp'

export function formatFileSize(bytes) {
  const size = Number(bytes)
  if (!size || size <= 0) return ''
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

function sanitizeFileName(name = 'file') {
  const clean = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/(^-|-$)/g, '')
  return clean.slice(-80) || 'tai-lieu'
}

export async function uploadStudyResourceFile(file, userId) {
  if (!file) throw new Error('Vui lòng chọn tệp tài liệu để tải lên.')
  if (file.size > MAX_RESOURCE_FILE_BYTES) {
    throw new Error('Dung lượng tệp vượt quá giới hạn 15 MB.')
  }

  const safeName = sanitizeFileName(file.name)
  const uniquePrefix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const storagePath = `${userId}/${uniquePrefix}-${safeName}`

  const { error: uploadError } = await supabase.storage
    .from(STUDY_RESOURCES_BUCKET)
    .upload(storagePath, file, {
      contentType: file.type || undefined,
      upsert: false,
    })

  if (uploadError) {
    throw new Error('Không thể tải tệp lên Supabase Storage: ' + uploadError.message)
  }

  const { data } = supabase.storage.from(STUDY_RESOURCES_BUCKET).getPublicUrl(storagePath)
  return {
    url: data.publicUrl,
    storage_path: storagePath,
    file_name: file.name,
    file_size: file.size,
    mime_type: file.type || null,
  }
}

export async function removeStudyResourceFile(storagePath) {
  if (!storagePath) return
  await supabase.storage.from(STUDY_RESOURCES_BUCKET).remove([storagePath])
}
