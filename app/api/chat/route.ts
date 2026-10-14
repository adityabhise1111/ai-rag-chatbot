import { createOpenAI } from '@ai-sdk/openai';
import { streamText, convertToModelMessages } from 'ai';

const nvidia = createOpenAI({
    apiKey: process.env.NVIDIA_API_KEY,
    baseURL: 'https://integrate.api.nvidia.com/v1',
});

export async function POST(req: Request) {
    const { messages } = await req.json();

    const result = streamText({
        model: nvidia.chat('openai/gpt-oss-20b'),
        messages: await convertToModelMessages(messages),
    });

    return result.toUIMessageStreamResponse();
}