import { Suspense } from 'react';
import Chat from './chat';

export default function Home() {
  return (
    <Suspense fallback={<p className="p-6">Loading chatbot...</p>}>
      <Chat />
    </Suspense>
  );
}