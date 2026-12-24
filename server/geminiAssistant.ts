import { GoogleGenAI } from '@google/genai';
import type { RoleKey } from '../src/types/steamhub.ts';
import {
  buildAssistantSystemInstruction,
  checkAssistantQuestionAllowed,
  sanitizeAssistantReply,
} from './assistantPolicy.ts';

export interface AssistantChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

const MODEL_ID = 'gemini-helium';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export async function askRoleScopedAssistant(params: {
  role: RoleKey;
  message: string;
  history?: AssistantChatTurn[];
}): Promise<{
  ok: boolean;
  status: number;
  reply?: string;
  blocked?: boolean;
  error?: string;
}> {
  const cleanMessage = params.message.trim().slice(0, 1200);
  const policyCheck = checkAssistantQuestionAllowed(params.role, cleanMessage);
  if (!policyCheck.allowed) {
    return {
      ok: true,
      status: 200,
      blocked: true,
      reply: policyCheck.refusal || 'That question is outside your role permissions.',
    };
  }

  const ai = getGeminiClient();
  if (!ai) {
    return {
      ok: false,
      status: 503,
      error: 'Gemini assistant is not configured yet. Please check GEMINI_API_KEY in Settings > Secrets.',
    };
  }

  const safeHistory = (params.history || [])
    .filter((t) => (t.role === 'user' || t.role === 'assistant') && typeof t.text === 'string' && t.text.trim())
    .slice(-6)
    .map((t) => ({
      role: t.role,
      text: t.text.trim().slice(0, 800),
    }));

  const contextLines =
    safeHistory.length > 0
      ? `Recent conversation:\n${safeHistory
          .map((h) => `${h.role === 'user' ? 'User' : 'Assistant'}: ${h.text}`)
          .join('\n')}\n\nUser question: ${cleanMessage}`
      : cleanMessage;

  try {
    const interaction = await ai.interactions.create({
      model: MODEL_ID,
      input: contextLines,
      system_instruction: buildAssistantSystemInstruction(params.role),
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      return {
        ok: false,
        status: 502,
        error: 'The assistant returned an empty response. Please try rephrasing your question.',
      };
    }

    return {
      ok: true,
      status: 200,
      blocked: false,
      reply: sanitizeAssistantReply(params.role, rawText),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Assistant request failed.';
    if (/403|PERMISSION_DENIED|API_KEY_INVALID/i.test(msg)) {
      return {
        ok: false,
        status: 403,
        error: 'Please check your Gemini API key in Settings > Secrets.',
      };
    }
    if (/429|RESOURCE_EXHAUSTED/i.test(msg)) {
      return {
        ok: false,
        status: 429,
        error: 'Gemini free-tier rate limit reached. Please wait a moment and try again.',
      };
    }
    return {
      ok: false,
      status: 502,
      error: 'Unable to reach Gemini right now. Please try again shortly.',
    };
  }
}
