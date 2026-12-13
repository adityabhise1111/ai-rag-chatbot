This is a [Next.js](https://nextjs.org) PDF chat app. PDFs are uploaded to the configured Supabase Storage bucket, processed into searchable embeddings, and automatically removed with their database chunks after one hour.

## Getting Started

Install dependencies and run the development server:

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## PDF uploads and expiration

Set `SUPABASE_STORAGE_BUCKET` to the name of the private Supabase Storage bucket. Use the **Upload PDF** button in chat; files up to 4 MB are processed automatically.

Run this in the Supabase SQL Editor to enable one-hour expiration:

```sql
ALTER TABLE public.documents
  ADD COLUMN IF NOT EXISTS expires_at timestamptz;

UPDATE public.documents
SET expires_at = now() + interval '1 hour'
WHERE expires_at IS NULL;

ALTER TABLE public.documents
  ALTER COLUMN expires_at SET DEFAULT (now() + interval '1 hour'),
  ALTER COLUMN expires_at SET NOT NULL;

CREATE INDEX IF NOT EXISTS documents_expires_at_idx
  ON public.documents (expires_at);
```

Expired PDFs and their chunks are cleaned up when the next upload, processing, or chat request reaches the app. If the app receives no requests, cleanup waits until a later request.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
