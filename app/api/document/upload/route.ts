
import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase/server';
import { cleanupExpiredDocuments } from '@/lib/documents/cleanup-expired';

const MAX_FILE_SIZE = 4 * 1024 * 1024; // 4 MB

export async function POST(req: Request) {
  let storagePath: string | null = null;

  try {
    await cleanupExpiredDocuments();

    const formData = await req.formData();
    const file = formData.get('file') ?? formData.get('File');

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'Please provide a PDF file using the "file" field.' },
        { status: 400 }
      );
    }

    if (file.type !== 'application/pdf' &&
        !file.name.toLowerCase().endsWith('.pdf')) {
      return NextResponse.json(
        { error: 'Only PDF files are allowed.' },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: 'PDF must be between 1 byte and 4 MB.' },
        { status: 400 }
      );
    }

    const bucket = process.env.SUPABASE_STORAGE_BUCKET;

    if (!bucket) {
      throw new Error('SUPABASE_STORAGE_BUCKET is not configured.');
    }

    const documentId = crypto.randomUUID();
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');

    storagePath = `${documentId}/${safeName}`;

    // 1. Upload the original PDF to private Storage.
    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(storagePath, file, {
        contentType: 'application/pdf',
        upsert: false,
      });

    if (uploadError) throw uploadError;

    // 2. Create the matching database record.
    const { data, error: insertError } = await supabase
      .from('documents')
      .insert({
        id: documentId,
        filename: file.name,
        storage_path: storagePath,
        mime_type: 'application/pdf',
        file_size_bytes: file.size,
        status: 'uploaded',
      })
      .select('id, filename, status, created_at')
      .single();

    if (insertError) throw insertError;

    return NextResponse.json({ document: data }, { status: 201 });
  } catch (error) {
    // Avoid leaving an orphaned PDF if database insertion fails.
    if (storagePath) {
      const bucket = process.env.SUPABASE_STORAGE_BUCKET;

      if (bucket) {
        try {
          const { error: cleanupError } = await supabase.storage
            .from(bucket)
            .remove([storagePath]);

          if (cleanupError) {
            console.error('Failed to remove orphaned PDF:', cleanupError);
          }
        } catch (cleanupError) {
          console.error('Failed to remove orphaned PDF:', cleanupError);
        }
      }
    }

    console.error('PDF upload failed:', error);

    return NextResponse.json(
      { error: 'PDF upload failed. Check the server logs.' },
      { status: 500 }
    );
  }
}
