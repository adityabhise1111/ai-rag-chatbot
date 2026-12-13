
import 'server-only';

export type RagDecision = 'rag' | 'direct';

export async function decideRag(
  question: string,
): Promise<RagDecision> {
  const apiKey = process.env.OPEN_ROUTER_KEY;

  if (!apiKey) {
    throw new Error('OPEN_ROUTER_KEY is missing');
  }

  const response = await fetch(
    'https://openrouter.ai/api/alpha/decisions',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'perplexity/pplx-decider-flash-v1.3:free',
        state: {
          latestQuestion: question,
          task: 'Choose whether this question requires searching uploaded PDF documents.',
        },
        questions: {
          route: {
            type: 'choice',
            instructions:
              'Choose rag when answering requires information from uploaded PDFs or when the user explicitly asks about their documents. Choose direct for greetings, general knowledge, arithmetic, and unrelated questions. If uncertain whether document context is needed, choose rag.',
            criteria: {
              rag: 'Search uploaded PDF documents before answering.',
              direct: 'Answer without searching uploaded PDF documents.',
            },
          },
        },
      }),
      signal: AbortSignal.timeout(10_000),
    },
  );

  if (!response.ok) {
    throw new Error(
      `Perplexity decision failed: ${response.status} ${await response.text()}`,
    );
  }

  const result = await response.json();

  const route = result.answers?.route;

  if (
    route?.type !== 'choice' ||
    !['rag', 'direct'].includes(route.choice)
  ) {
    throw new Error('Invalid routing decision from Perplexity');
  }

  console.log('RAG route:', route.choice);
  console.log('Routing confidence:', route.confidence);

  return route.choice as RagDecision;
}
