// Individual screens never name a model, a provider or an engine. This list is used by the data test and by the browser run.
const WORDS = [
  'gemma',
  'gemini',
  'openai',
  'chatgpt',
  'gpt',
  'claude',
  'anthropic',
  'qwen',
  'surya',
  'llama',
  'mistral',
  'whisper',
  'tesseract',
  'trocr',
  'pylaia',
  'indictrans',
  'bge',
  'deepseek',
  'azure',
  'vertex',
  'bedrock',
  'nvidia',
  'rekognition',
  'textract',
  'llm',
  'language model',
  'vllm',
  'ollama',
];
const PATTERN = new RegExp(`\\b(${WORDS.join('|')})\\b`, 'gi');

/** The model, provider or engine names found in a piece of text (lower case, once each). Empty when the text is clean. */
export function findBanned(text: string): string[] {
  return [...new Set([...text.matchAll(PATTERN)].map((m) => m[1]?.toLowerCase() ?? ''))];
}
