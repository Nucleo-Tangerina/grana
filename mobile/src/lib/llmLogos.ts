/** Logos de provedores e de modelos de IA (para os chips da Integração). */

const favicon = (domain: string) => `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;

export function providerLogo(provider: string): string | undefined {
  if (provider === 'opencode-go') return favicon('opencode.ai');
  if (provider === 'groq') return favicon('groq.com');
  return undefined;
}

/** Orgs no GitHub que têm avatar público (o Hugging Face agora exige login). */
const MODEL_ORGS: [string, string][] = [
  ['deepseek', 'deepseek-ai'],
  ['llama', 'meta-llama'],
  ['qwen', 'QwenLM'],
  ['minimax', 'MiniMaxAI'],
  ['moonshot', 'MoonshotAI'],
  ['kimi', 'MoonshotAI'],
  ['glm', 'zai-org'],
  ['zai', 'zai-org'],
  ['step', 'stepfun-ai'],
  ['mimo', 'XiaomiMiMo'],
  ['grok', 'grok-ai'],
];

/** URL do avatar da org dona do modelo (ou undefined se desconhecida). */
export function modelLogo(modelId: string): string | undefined {
  const normalized = modelId.toLowerCase();
  for (const [key, org] of MODEL_ORGS) {
    if (normalized.includes(key)) return `https://github.com/${org}.png`;
  }
  return undefined;
}
