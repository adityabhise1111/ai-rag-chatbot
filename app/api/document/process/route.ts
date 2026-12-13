
import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase/server';
import pdf from 'pdf-parse/lib/pdf-parse.js';
import { cleanupExpiredDocuments } from '@/lib/documents/cleanup-expired';

// export const runtime = 'nodejs';
// export const maxDuration = 60;

const EMBEDDING_MODEL = 'nvidia/nemotron-3.5-embed-1b';
const CHUNK_SIZE = 1000;
const CHUNK_OVERLAP = 150;

function splitText(text: string) {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  const chunks: string[] = [];

  let start = 0;

  while (start < cleaned.length) {
    const end = Math.min(start + CHUNK_SIZE, cleaned.length);
    const chunk = cleaned.slice(start, end).trim();

    if (chunk) chunks.push(chunk);
    if (end === cleaned.length) break;

    start = end - CHUNK_OVERLAP;
  }

  return chunks;
}

async function generateEmbeddings(texts: string[]) {
  const response = await fetch(
    'https://integrate.api.nvidia.com/v1/embeddings',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.NVIDIA_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: EMBEDDING_MODEL,
        input: texts,
        input_type: 'passage',
        encoding_format: 'float',
      }),
    }
  );

  if (!response.ok) {
    throw new Error(
      `NVIDIA embeddings failed (${response.status}): ${await response.text()}`
    );
  }

  const result = await response.json();

  return (result.data as Array<{
    index: number;
    embedding: number[];
  }>)
    .sort((a, b) => a.index - b.index)
    .map((item) => item.embedding);
}

export async function POST(req: Request) {
  let documentId: string | undefined;

  try {
    await cleanupExpiredDocuments();

    const body = await req.json();
    documentId = body.documentId;

    if (typeof documentId !== 'string' || !documentId) {
      return NextResponse.json(
        { error: 'documentId is required.' },
        { status: 400 }
      );
    }

    const { data: document, error: documentError } = await supabase
      .from('documents')
      .select('id, filename, storage_path, status')
      .eq('id', documentId)
      .single();

    if (documentError || !document) {
      return NextResponse.json(
        { error: 'Document not found.' },
        { status: 404 }
      );
    }

    if (document.status === 'processing') {
      return NextResponse.json(
        { error: 'This document is already processing.' },
        { status: 409 }
      );
    }

    const bucket = process.env.SUPABASE_STORAGE_BUCKET;
    if (!bucket) throw new Error('Storage bucket is not configured.');

    await supabase
      .from('documents')
      .update({ status: 'processing', error_message: null })
      .eq('id', documentId);

    const { data: file, error: downloadError } = await supabase.storage
      .from(bucket)
      .download(document.storage_path);

    if (downloadError || !file) {
      throw downloadError ?? new Error('Could not download PDF.');
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = await pdf(buffer);
    const text = parsed.text.trim();

    if (!text) {
      throw new Error(
        'No text extracted. This may be a scanned PDF requiring OCR.'
      );
    }

    const chunks = splitText(text);

    if (chunks.length === 0) {
      throw new Error('No text chunks were generated.');
    }

    // Generate vectors in small batches.
    const rows: Array<{
      document_id: string;
      chunk_index: number;
      content: string;
      page_number: number | null;
      embedding: number[];
    }> = [];

    for (let i = 0; i < chunks.length; i += 16) {
      const batch = chunks.slice(i, i + 16);
      const embeddings = await generateEmbeddings(batch);

      if (embeddings.length !== batch.length) {
        throw new Error('Embedding count did not match chunk count.');
      }

      for (let j = 0; j < batch.length; j++) {
        if (embeddings[j].length !== 2048) {
          throw new Error(
            `Expected 2048 dimensions, got ${embeddings[j].length}.`
          );
        }

        rows.push({
          document_id: documentId,
          chunk_index: i + j,
          content: batch[j],
          page_number: null,
          embedding: embeddings[j],
        });
      }
    }

    // Insert in batches to avoid oversized database requests.
    // Delete old chunks first so reprocessing doesn't create duplicates.
    const { error: deleteError } = await supabase
      .from('document_chunks')
      .delete()
      .eq('document_id', documentId);

    if (deleteError) throw deleteError;

    for (let i = 0; i < rows.length; i += 50) {
      const { error: insertError } = await supabase
        .from('document_chunks')
        .insert(rows.slice(i, i + 50));

      if (insertError) throw insertError;
    }

    const { error: updateError } = await supabase
      .from('documents')
      .update({ status: 'ready', error_message: null })
      .eq('id', documentId);

    if (updateError) throw updateError;

    return NextResponse.json({
      success: true,
      documentId,
      extractedCharacters: text.length,
      chunksCreated: rows.length,
      embeddingDimensions: 2048,
    });
  } catch (error) {
    console.error('Document processing failed:', error);

    if (documentId) {
      await supabase
        .from('documents')
        .update({
          status: 'failed',
          error_message:
            error instanceof Error ? error.message.slice(0, 1000) : 'Unknown error',
        })
        .eq('id', documentId);
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Processing failed.' },
      { status: 500 }
    );
  }
}
