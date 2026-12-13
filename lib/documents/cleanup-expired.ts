import 'server-only';
import { supabase } from '@/lib/supabase/server';

export async function cleanupExpiredDocuments() {
  const bucket = process.env.SUPABASE_STORAGE_BUCKET;

  if (!bucket) {
    console.error('Cannot clean up expired PDFs: SUPABASE_STORAGE_BUCKET is not configured.');
    return;
  }

  let documents: Array<{ id: string; storage_path: string }> = [];

  try {
    const { data, error } = await supabase
      .from('documents')
      .select('id, storage_path')
      .lte('expires_at', new Date().toISOString())
      .limit(100);

    if (error) {
      console.error('Failed to find expired PDFs for cleanup:', error);
      return;
    }

    documents = data ?? [];
  } catch (error) {
    console.error('Failed to find expired PDFs for cleanup:', error);
    return;
  }

  for (const document of documents) {
    try {
      const { error: storageError } = await supabase.storage
        .from(bucket)
        .remove([document.storage_path]);

      if (storageError) throw storageError;

      const { error: chunksError } = await supabase
        .from('document_chunks')
        .delete()
        .eq('document_id', document.id);

      if (chunksError) throw chunksError;

      const { error: documentError } = await supabase
        .from('documents')
        .delete()
        .eq('id', document.id);

      if (documentError) throw documentError;
    } catch (error) {
      console.error(`Failed to clean up expired PDF ${document.id}:`, error);
    }
  }
}
