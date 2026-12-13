import { GoogleGenAI, Type } from '@google/genai';
import { getDb } from './db.ts';

export interface RagChunk {
  id: number;
  title: string;
  category: string;
  language: string;
  content: string;
  source_document: string;
  score: number;
}

export function chunkText(text: string, chunkSize = 550, overlap = 80): string[] {
  const clean = text.replace(/\r\n/g, '\n').trim();
  if (!clean) return [];
  if (clean.length <= chunkSize) return [clean];
  const chunks: string[] = [];
  let start = 0;
  while (start < clean.length) {
    const end = Math.min(clean.length, start + chunkSize);
    chunks.push(clean.slice(start, end).trim());
    if (end >= clean.length) break;
    start = Math.max(0, end - overlap);
  }
  return chunks;
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1);
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export async function generateOllamaEmbedding(text: string): Promise<number[] | null> {
  const baseUrl = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
  const embedModel = process.env.OLLAMA_EMBED_MODEL;
  if (!embedModel) return null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`${baseUrl.replace(/\/$/, '')}/api/embeddings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: embedModel, prompt: text }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as { embedding?: number[] };
    return Array.isArray(data.embedding) ? data.embedding : null;
  } catch {
    return null;
  }
}

const SYNONYM_GROUPS: string[][] = [
  ['birth', 'जन्म', 'janma', 'janm', 'bal', 'hospital', 'discharge'],
  ['death', 'मृत्यू', 'मृत्यु', 'mrutyu', 'mrityu', 'nidhan'],
  ['marriage', 'विवाह', 'लग्न', 'vivah', 'lagna', 'shadi'],
  ['residence', 'रहिवासी', 'निवास', 'rahivasi', 'nivas', 'domicile', 'address'],
  ['income', 'उत्पन्न', 'आय', 'utpanna', 'aay', 'scholarship', 'tahsil'],
  ['tax', 'property', 'gharpatti', 'panipatti', 'घरपट्टी', 'पाणीपट्टी', 'गृह', 'कर', 'नमूना', 'नमुना', '8a', '८अ', '7/12', '७/१२'],
  ['water', 'tap', 'jal', 'paani', 'pani', 'पाणी', 'नळ', 'नल', 'जल', 'pipeline', 'leak', 'pressure'],
  ['light', 'street', 'pole', 'led', 'solar', 'पथदिवे', 'लाइट', 'दिवा', 'विज', 'वीज'],
  ['road', 'drain', 'sanitation', 'waste', 'garbage', 'रस्ते', 'सड़क', 'गटार', 'स्वच्छता', 'कचरा', 'नाली'],
  ['building', 'construction', 'noc', 'shop', 'business', 'बांधकाम', 'निर्माण', 'व्यवसाय', 'दुकान', 'परवानगी'],
  ['scheme', 'yojana', 'gharkul', 'awas', 'mgnrega', 'kisan', 'ladki', 'pension', 'योजना', 'घरकुल', 'आवास', 'मनरेगा', 'किसान', 'शेतकरी', 'लाडकी', 'पेन्शन', 'पेंशन', 'निराधार'],
  ['gramsabha', 'sabha', 'meeting', 'office', 'time', 'timing', 'ग्रामसभा', 'बैठक', 'वेळ', 'समय', 'कार्यालय', 'खैरी', 'पन्नासे', 'khairee', 'pannase'],
  ['track', 'tracking', 'status', 'login', 'mobile', 'complaint', 'grievance', 'स्थिती', 'स्थिति', 'तक्रार', 'शिकायत', 'अर्ज', 'आवेदन', 'लॉगिन', 'मोबाईल'],
  ['certificate', 'documents', 'document', 'दाखला', 'प्रमाणपत्र', 'कागदपत्रे', 'दस्तावेज', 'दस्तावेज़', 'dakhala', 'kagadpatre'],
];

function expandQueryTokens(tokens: string[]): string[] {
  const expanded = new Set(tokens);
  for (const group of SYNONYM_GROUPS) {
    if (tokens.some((t) => group.some((g) => t === g || t.includes(g) || g.includes(t)))) {
      for (const g of group) expanded.add(g);
    }
  }
  return Array.from(expanded);
}

const GENERIC_TOKENS = new Set([
  'दाखला', 'प्रमाणपत्र', 'कागदपत्रे', 'माहिती', 'सांगा', 'लागते', 'लागतात', 'कसा', 'कशी', 'कसे', 'आणि', 'साठी', 'बद्दल',
  'प्रमाण', 'पत्र', 'दस्तावेज', 'दस्तावेज़', 'जानकारी', 'चाहिए', 'बताएं', 'कैसे', 'और', 'के', 'लिए',
  'certificate', 'documents', 'document', 'information', 'details', 'required', 'how', 'what', 'for', 'and', 'the',
  'gram', 'panchayat', 'ग्रामपंचायत', 'ग्राम', 'पंचायत', 'योजना', 'scheme', 'अर्ज', 'आवेदन', 'apply', 'request',
]);

export async function retrieveKnowledge(query: string, language?: string, topK = 8): Promise<RagChunk[]> {
  const db = getDb();
  const rows = db.prepare(`
    SELECT id, title, category, language, content, source_document, embedding_json
    FROM faq_knowledge
    WHERE is_active = 1
  `).all() as Array<{
    id: number;
    title: string;
    category: string;
    language: string;
    content: string;
    source_document: string;
    embedding_json: string | null;
  }>;

  if (rows.length === 0) return [];

  const queryEmbedding = await generateOllamaEmbedding(query);
  const rawTokens = tokenize(query);
  const queryTokens = expandQueryTokens(rawTokens);

  const scored: RagChunk[] = rows.map((row) => {
    let lexicalScore = 0;

    if (queryEmbedding && row.embedding_json) {
      try {
        const docEmb = JSON.parse(row.embedding_json) as number[];
        lexicalScore += cosineSimilarity(queryEmbedding, docEmb) * 10;
      } catch {
        // Fallback to lexical scoring
      }
    }

    const titleLower = row.title.toLowerCase();
    const haystack = `${row.title} ${row.category} ${row.content}`.toLowerCase();
    const docTokens = tokenize(haystack);
    const docSet = new Set(docTokens);
    for (const qt of queryTokens) {
      const isDirect = rawTokens.includes(qt);
      const isSpecific = !GENERIC_TOKENS.has(qt);
      if (titleLower.includes(qt)) {
        lexicalScore += isDirect ? (isSpecific ? 8.0 : 1.2) : (isSpecific ? 2.0 : 0.3);
      } else if (docSet.has(qt)) {
        lexicalScore += isDirect ? (isSpecific ? 4.5 : 0.8) : (isSpecific ? 0.9 : 0.2);
      } else if (haystack.includes(qt)) {
        lexicalScore += isDirect ? (isSpecific ? 2.5 : 0.4) : (isSpecific ? 0.5 : 0.1);
      }
    }

    let score = lexicalScore;
    if (language && row.language === language) {
      score += lexicalScore > 0 ? 3.5 : 0.9;
    }

    return {
      id: row.id,
      title: row.title,
      category: row.category,
      language: row.language,
      content: row.content,
      source_document: row.source_document,
      score,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  const relevant = scored.filter((c) => c.score >= 1.5);
  if (relevant.length > 0) {
    const topScore = relevant[0].score;
    return relevant
      .filter((c) => c.score >= Math.max(1.5, topScore * 0.45))
      .slice(0, topK);
  }

  const langChunks = language ? scored.filter((c) => c.language === language) : scored;
  return langChunks.slice(0, Math.min(2, langChunks.length));
}

function getOllamaModelName(): string {
  return process.env.OLLAMA_MODEL || 'llama3.2';
}

function getGeminiClient(): { ai: GoogleGenAI; model: string } | null {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (!geminiKey || geminiKey === 'MY_GEMINI_API_KEY') return null;
  const ai = new GoogleGenAI({
    apiKey: geminiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return {
    ai,
    model: process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen',
  };
}

function formatSafeGeminiError(err: unknown): string {
  const e = err as { status?: number; message?: string };
  const status = e?.status;
  const msg = String(e?.message || '').replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED]');
  if (status === 400 || msg.includes('API_KEY_INVALID')) {
    return 'Configured GEMINI_API_KEY was rejected (API_KEY_INVALID). Check Settings > Secrets.';
  }
  if (status === 403 || msg.includes('PERMISSION_DENIED')) {
    return 'Configured GEMINI_API_KEY lacks permission (403 PERMISSION_DENIED). Check Settings > Secrets.';
  }
  if (status === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
    return 'Gemini API quota exceeded (429 RESOURCE_EXHAUSTED). Check billing/quota in Settings > Secrets.';
  }
  return `Gemini API call failed (${status ?? 'unknown'}: ${msg.slice(0, 140)}); served grounded offline RAG excerpt instead.`;
}

export async function checkOllamaHealth(): Promise<{ available: boolean; baseUrl: string; model: string; embedModel: string }> {
  const baseUrl = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
  const model = getOllamaModelName();
  const embedModel = process.env.OLLAMA_EMBED_MODEL || 'nomic-embed-text';
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);
    const res = await fetch(`${baseUrl.replace(/\/$/, '')}/api/tags`, { signal: controller.signal });
    clearTimeout(timer);
    return { available: res.ok, baseUrl, model, embedModel };
  } catch {
    return { available: false, baseUrl, model, embedModel };
  }
}

function logAiUsage(entry: {
  userId?: number | null;
  aiTool: string;
  modelName: string;
  taskPerformed: string;
  promptSummary: string;
  responseSummary: string;
  sourcesUsed: string;
  latencyMs: number;
  status: string;
}): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO ai_usage_logs (user_id, ai_tool, model_name, task_performed, prompt_summary, response_summary, sources_used, latency_ms, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    entry.userId ?? null,
    entry.aiTool,
    entry.modelName,
    entry.taskPerformed,
    entry.promptSummary.slice(0, 280),
    entry.responseSummary.slice(0, 380),
    entry.sourcesUsed.slice(0, 300),
    entry.latencyMs,
    entry.status
  );
}

const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  mr: 'Marathi (मराठी)',
  hi: 'Hindi (हिन्दी)',
};

export async function askGramSevaAssistant(params: {
  question: string;
  language: 'en' | 'mr' | 'hi';
  userId?: number | null;
}): Promise<{
  answer: string;
  sources: Array<{ id: number; title: string; source_document: string; category: string }>;
  provider: string;
  model: string;
  disclaimer: string;
}> {
  const start = Date.now();
  const chunks = await retrieveKnowledge(params.question, params.language, 4);
  const topMatched = chunks.filter(
    (c, idx) => idx === 0 || (chunks[0] && c.score >= Math.max(1.5, chunks[0].score * 0.78))
  );
  const displaySources = (topMatched.length > 0 ? topMatched : chunks).slice(0, 2);
  const sources = displaySources.map((c) => ({
    id: c.id,
    title: c.title,
    source_document: c.source_document,
    category: c.category,
  }));
  const sourceNames = Array.from(new Set(displaySources.map((c) => `${c.title} (${c.source_document})`))).join('; ');

  const contextText = chunks
    .map((c, idx) => `[Excerpt ${idx + 1}: ${c.title}]\n${c.content}`)
    .join('\n\n');

  const db = getDb();
  const activeAnns = db.prepare(`
    SELECT title, content, title_en, title_mr, title_hi, content_en, content_mr, content_hi
    FROM announcements
    WHERE is_active = 1
    ORDER BY published_at DESC LIMIT 3
  `).all() as Array<Record<string, string>>;
  const annContext = activeAnns
    .map((a) => {
      const t = (params.language === 'mr' ? a.title_mr : params.language === 'hi' ? a.title_hi : a.title_en) || a.title;
      const c = (params.language === 'mr' ? a.content_mr : params.language === 'hi' ? a.content_hi : a.content_en) || a.content;
      return `- ${t}: ${c}`;
    })
    .join('\n');

  const targetLang = LANGUAGE_LABELS[params.language] || 'English';
  const scriptRule =
    params.language === 'mr'
      ? 'Use clear, simple everyday Marathi (Devanagari script only).'
      : params.language === 'hi'
        ? 'Use clear, simple everyday Hindi (Devanagari script only).'
        : 'Use clear, simple English.';

  const systemPrompt = [
    'You are GramSeva AI for Khairee Pannase Gram Panchayat (खैरी पन्नासे ग्रामपंचायत).',
    `CRITICAL LANGUAGE RULE: Write your ENTIRE response strictly in ${targetLang}. ${scriptRule} Translate retrieved excerpts if needed.`,
    'FORMAT & BREVITY RULES (STRICT):',
    '1. Answer ONLY what the user specifically asked. Do NOT add extra topics, unrelated services, background info, or announcements unless asked.',
    '2. When listing required documents, steps, or checklist items, ALWAYS format each item on its own line starting with "• " under a short 1-line heading (never write lists inline inside a paragraph, and never use Markdown ** or *).',
    '3. For simple non-list questions, keep the reply brief and direct (1 to 4 short sentences, under 70 words).',
    '4. Only mention office timings, processing days, or portal steps if the question asks for them.',
    '5. Do NOT include source filenames, boilerplate notes, or auto-approval disclaimers inside the answer text.',
    '6. Never invent fees or rules. If the exact answer is missing from the excerpts, say so in 1 short sentence and advise asking at Khairee Pannase Gram Panchayat office.',
  ].join('\n');

  const userPrompt = `Knowledge Excerpts:\n${contextText}\n\nActive Announcements (use ONLY if the question is about notices, meetings, or schedules):\n${annContext || 'None'}\n\nQuestion (answer briefly in ${targetLang}): ${params.question}`;

  const ollamaBase = (process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').replace(/\/$/, '');
  const ollamaModel = getOllamaModelName();

  // 1. Primary provider: Local Ollama LLM
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const ollamaRes = await fetch(`${ollamaBase}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: ollamaModel,
        stream: false,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (ollamaRes.ok) {
      const data = (await ollamaRes.json()) as { message?: { content?: string } };
      const answer = data.message?.content?.trim();
      if (answer) {
        logAiUsage({
          userId: params.userId,
          aiTool: 'Ollama Local LLM + RAG',
          modelName: ollamaModel,
          taskPerformed: `Multilingual Q&A (${params.language})`,
          promptSummary: params.question,
          responseSummary: answer,
          sourcesUsed: sourceNames,
          latencyMs: Date.now() - start,
          status: 'success',
        });
        return {
          answer,
          sources,
          provider: 'ollama',
          model: ollamaModel,
          disclaimer: 'Informational guidance based on Gram Panchayat knowledge base. Official approval is handled by Gram Panchayat staff.',
        };
      }
    }
  } catch {
    // Ollama unreachable; continue to configured fallback
  }

  // 2. Fallback provider: Gemini API if key is configured in environment (Settings > Secrets)
  let geminiDiagnostic: string | null = null;
  const gemini = getGeminiClient();
  if (gemini) {
    try {
      const response = await gemini.ai.models.generateContent({
        model: gemini.model,
        contents: userPrompt,
        config: {
          systemInstruction: systemPrompt,
        },
      });
      const answer = response.text?.trim();
      if (answer) {
        logAiUsage({
          userId: params.userId,
          aiTool: 'Gemini Fallback + RAG (Ollama Offline)',
          modelName: gemini.model,
          taskPerformed: `Multilingual Q&A (${params.language})`,
          promptSummary: params.question,
          responseSummary: answer,
          sourcesUsed: sourceNames,
          latencyMs: Date.now() - start,
          status: 'fallback_gemini',
        });
        return {
          answer,
          sources,
          provider: 'gemini-fallback',
          model: gemini.model,
          disclaimer: 'Ollama local LLM was unavailable in this environment; response synthesized via grounded RAG fallback. Official approval is handled by Gram Panchayat staff.',
        };
      }
    } catch (err) {
      geminiDiagnostic = formatSafeGeminiError(err);
      console.warn('[GramSeva AI] Gemini fallback unavailable:', geminiDiagnostic);
    }
  }

  // 3. Concise deterministic RAG synthesis (only matched entry, formatted with clean bullet lists)
  const sameLangChunks = chunks.filter((c) => c.language === params.language);
  const chosenChunks = (sameLangChunks.length > 0 ? sameLangChunks : chunks).filter((c) => c.score >= 1.5);
  const formatInlineListsToBullets = (raw: string): string => {
    return raw
      .replace(/:\s*(?=(?:\([1-9]\)|[1-9]\)|[१-९]\)))/g, ':\n')
      .replace(/,\s*(?=(?:\([1-9]\)|[1-9]\)|[१-९]\)))/g, '\n')
      .replace(/(?:^|\n)\s*(?:\(([1-9])\)|([1-9])\)|([१-९])\))\s*/g, '\n• ')
      .replace(/(• [^\n.]+)\.\s+([^\n]+)/g, '$1\n\n$2')
      .replace(/(\.\s+)(?=[^•\n]{0,60}:?\n•)/g, '.\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  };

  let answer = '';
  if (chosenChunks.length > 0) {
    const firstTokens = new Set(tokenize(chosenChunks[0].title));
    const secondTokens = chosenChunks[1] ? tokenize(chosenChunks[1].title) : [];
    const overlapCount = secondTokens.filter((t) => firstTokens.has(t)).length;
    const isNearDuplicateTopic = secondTokens.length > 0 && overlapCount / secondTokens.length >= 0.35;
    const secondMatchesStrongly =
      chosenChunks.length > 1 &&
      !isNearDuplicateTopic &&
      chosenChunks[1].score >= chosenChunks[0].score * 0.72;
    const topItems = chosenChunks.slice(0, secondMatchesStrongly ? 2 : 1);
    answer = topItems.map((c) => formatInlineListsToBullets(c.content)).join('\n\n');
  } else {
    if (params.language === 'mr') {
      answer = 'या प्रश्नाची माहिती सध्या उपलब्ध नाही. कृपया खैरी पन्नासे ग्रामपंचायत कार्यालयात संपर्क साधा.';
    } else if (params.language === 'hi') {
      answer = 'इस प्रश्न की जानकारी वर्तमान में उपलब्ध नहीं है। कृपया खैरी पन्नासे ग्राम पंचायत कार्यालय से संपर्क करें।';
    } else {
      answer = 'Information for this specific question is not available here. Please contact Khairee Pannase Gram Panchayat office.';
    }
  }

  logAiUsage({
    userId: params.userId,
    aiTool: 'Grounded RAG Extractive Fallback',
    modelName: `rag-fallback (configured: ${ollamaModel})`,
    taskPerformed: `Multilingual Q&A (${params.language})`,
    promptSummary: params.question,
    responseSummary: answer,
    sourcesUsed: sourceNames || 'none',
    latencyMs: Date.now() - start,
    status: 'fallback_extractive',
  });

  return {
    answer,
    sources,
    provider: 'rag-extractive-fallback',
    model: `offline-rag (${ollamaModel})`,
    disclaimer: geminiDiagnostic || 'Ollama server not running locally; strictly grounded excerpt returned without inventing rules.',
  };
}

export async function generateApplicationDraft(params: {
  applicationType: string;
  applicantName: string;
  villageName: string;
  wardNumber: string;
  phone: string;
  details: string;
  language: 'en' | 'mr' | 'hi';
  userId?: number | null;
}): Promise<{ draft: string; provider: string; model: string }> {
  const start = Date.now();
  const targetLang = LANGUAGE_LABELS[params.language] || 'English';
  const ollamaBase = (process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').replace(/\/$/, '');
  const ollamaModel = getOllamaModelName();

  const prompt = [
    `Write a formal, polite Gram Panchayat application letter in ${targetLang} addressed to the Sarpanch / Gramsevak.`,
    `Application Category: ${params.applicationType}`,
    `Applicant Name: ${params.applicantName}`,
    `Village / Gram Panchayat: ${params.villageName}`,
    `Ward Number: ${params.wardNumber}`,
    `Contact Phone: ${params.phone}`,
    `Reason / Details: ${params.details}`,
    'Include Date placeholder, Subject line, respectful salutation, concise body paragraphs, list of enclosed documents placeholder, and signature block.',
    'Do not claim automatic approval.',
  ].join('\n');

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const ollamaRes = await fetch(`${ollamaBase}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: ollamaModel,
        stream: false,
        messages: [{ role: 'user', content: prompt }],
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (ollamaRes.ok) {
      const data = (await ollamaRes.json()) as { message?: { content?: string } };
      const draft = data.message?.content?.trim();
      if (draft) {
        logAiUsage({
          userId: params.userId,
          aiTool: 'Ollama Application Drafter',
          modelName: ollamaModel,
          taskPerformed: `Draft ${params.applicationType} (${params.language})`,
          promptSummary: `${params.applicationType} - ${params.details}`,
          responseSummary: draft,
          sourcesUsed: 'Application Template + Applicant Input',
          latencyMs: Date.now() - start,
          status: 'success',
        });
        return { draft, provider: 'ollama', model: ollamaModel };
      }
    }
  } catch {
    // Fallback below
  }

  const gemini = getGeminiClient();
  if (gemini) {
    try {
      const response = await gemini.ai.models.generateContent({
        model: gemini.model,
        contents: prompt,
      });
      const draft = response.text?.trim();
      if (draft) {
        logAiUsage({
          userId: params.userId,
          aiTool: 'Gemini Fallback Drafter',
          modelName: gemini.model,
          taskPerformed: `Draft ${params.applicationType} (${params.language})`,
          promptSummary: `${params.applicationType} - ${params.details}`,
          responseSummary: draft,
          sourcesUsed: 'Application Template + Applicant Input',
          latencyMs: Date.now() - start,
          status: 'fallback_gemini',
        });
        return { draft, provider: 'gemini-fallback', model: gemini.model };
      }
    } catch (err) {
      console.warn('[GramSeva AI] Gemini drafter fallback unavailable:', formatSafeGeminiError(err));
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  let draft = '';
  if (params.language === 'mr') {
    draft = `दिनांक: ${today}

प्रति,
माननीय सरपंच / ग्रामसेवक साहेब,
${params.villageName}

विषय: ${params.applicationType} मिळण्याबाबत / कार्यवाही करणेबाबत विनंती अर्ज.

महोदय,

सविनय विनंती अशी की, मी ${params.applicantName}, प्रभाग क्रमांक ${params.wardNumber}, ${params.villageName} येथील रहिवासी आहे.

${params.details}

तरी कृपया माझ्या या अर्जाची नियमानुसार कार्यालयीन तपासणी करून पुढील आवश्यक कार्यवाही करावी, ही नम्र विनंती. आवश्यक कागदपत्रांच्या प्रती अर्जासोबत जोडल्या आहेत.

आपला विश्वासू,
नाव: ${params.applicantName}
प्रभाग: ${params.wardNumber}
संपर्क क्रमांक: ${params.phone}
स्वाक्षरी: _________________`;
  } else if (params.language === 'hi') {
    draft = `दिनांक: ${today}

सेवा में,
माननीय सरपंच / ग्रामसेवक महोदय,
${params.villageName}

विषय: ${params.applicationType} के संबंध में आवेदन।

महोदय,

सविनय निवेदन है कि मैं ${params.applicantName}, वार्ड क्रमांक ${params.wardNumber}, ${params.villageName} का निवासी हूँ।

${params.details}

अतः आपसे विनम्र अनुरोध है कि मेरे आवेदन की नियमानुसार कार्यालयीन जांच कर आवश्यक कार्रवाई करने की कृपा करें। आवश्यक दस्तावेजों की प्रतियाँ आवेदन के साथ संलग्न हैं।

भवदीय,
नाम: ${params.applicantName}
वार्ड क्रमांक: ${params.wardNumber}
संपर्क: ${params.phone}
हस्ताक्षर: _________________`;
  } else {
    draft = `Date: ${today}

To,
The Sarpanch / Gramsevak,
${params.villageName}

Subject: Request regarding ${params.applicationType}

Respected Sir / Madam,

I, ${params.applicantName}, a resident of ${params.wardNumber}, ${params.villageName}, respectfully submit this application for your consideration.

Details of Request:
${params.details}

I kindly request the Gram Panchayat office to review this application and verify the enclosed supporting documents as per standard procedure. I understand that formal approval is subject to office verification.

Yours faithfully,

Name: ${params.applicantName}
Ward: ${params.wardNumber}
Contact: ${params.phone}
Signature: _________________`;
  }

  logAiUsage({
    userId: params.userId,
    aiTool: 'Structured Civic Template Drafter',
    modelName: `template-fallback (${ollamaModel} offline)`,
    taskPerformed: `Draft ${params.applicationType} (${params.language})`,
    promptSummary: `${params.applicationType} - ${params.details}`,
    responseSummary: draft,
    sourcesUsed: 'Standard Gram Panchayat Letter Format',
    latencyMs: Date.now() - start,
    status: 'fallback_template',
  });

  return { draft, provider: 'template-fallback', model: `offline-template (${ollamaModel})` };
}

export function getOpenClawStatus(): {
  configured: boolean;
  gatewayUrl: string | null;
  status: string;
} {
  const url = process.env.OPENCLAW_GATEWAY_URL?.trim() || '';
  return {
    configured: url.length > 0,
    gatewayUrl: url || null,
    status: url ? 'Adapter configured (external runtime required)' : 'Not configured (adapter documented in backend/app/ai/openclaw_adapter.py)',
  };
}

const CATEGORY_TRANSLATIONS: Record<string, { mr: string; hi: string }> = {
  'Gram Sabha': { mr: 'ग्रामसभा', hi: 'ग्राम सभा' },
  'Water Supply': { mr: 'पाणीपुरवठा', hi: 'जल आपूर्ति' },
  'Public Notice': { mr: 'जाहीर सूचना', hi: 'सार्वजनिक सूचना' },
  Sanitation: { mr: 'स्वच्छता', hi: 'स्वच्छता' },
  Health: { mr: 'आरोग्य', hi: 'स्वास्थ्य' },
  Agriculture: { mr: 'शेती विषयक', hi: 'कृषि' },
};

export async function translateAnnouncementContent(
  title: string,
  content: string,
  category: string
): Promise<{
  title_en: string;
  title_mr: string;
  title_hi: string;
  content_en: string;
  content_mr: string;
  content_hi: string;
  category_mr: string;
  category_hi: string;
}> {
  const catPair = CATEGORY_TRANSLATIONS[category] || { mr: category, hi: category };
  const fallback = {
    title_en: title,
    title_mr: title,
    title_hi: title,
    content_en: content,
    content_mr: content,
    content_hi: content,
    category_mr: catPair.mr,
    category_hi: catPair.hi,
  };

  const gemini = getGeminiClient();
  if (!gemini) return fallback;

  try {
    const response = await gemini.ai.models.generateContent({
      model: gemini.model,
      contents: `Translate this Khairee Pannase Gram Panchayat announcement accurately into Marathi (Devanagari), Hindi (Devanagari), and English. Keep dates, times, and ward numbers intact.\nCategory: ${category}\nTitle: ${title}\nContent: ${content}`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title_en: { type: Type.STRING },
            title_mr: { type: Type.STRING },
            title_hi: { type: Type.STRING },
            content_en: { type: Type.STRING },
            content_mr: { type: Type.STRING },
            content_hi: { type: Type.STRING },
          },
        },
      },
    });
    const parsed = JSON.parse((response.text || '{}').trim()) as Partial<typeof fallback>;
    return {
      title_en: parsed.title_en?.trim() || title,
      title_mr: parsed.title_mr?.trim() || title,
      title_hi: parsed.title_hi?.trim() || title,
      content_en: parsed.content_en?.trim() || content,
      content_mr: parsed.content_mr?.trim() || content,
      content_hi: parsed.content_hi?.trim() || content,
      category_mr: catPair.mr,
      category_hi: catPair.hi,
    };
  } catch {
    return fallback;
  }
}

export async function transcribeCitizenAudio(params: {
  audioBase64: string;
  mimeType: string;
  language: 'en' | 'mr' | 'hi';
}): Promise<{ text: string; model: string }> {
  const gemini = getGeminiClient();
  if (!gemini) {
    throw new Error('Speech transcription requires GEMINI_API_KEY configured on the server.');
  }

  const targetLang = LANGUAGE_LABELS[params.language] || 'Marathi (मराठी)';
  const cleanMime = params.mimeType.split(';')[0].trim() || 'audio/webm';
  const audioPart = {
    inlineData: {
      mimeType: cleanMime === 'video/webm' ? 'audio/webm' : cleanMime,
      data: params.audioBase64,
    },
  };
  const promptPart = {
    text: `Transcribe the spoken audio accurately in ${targetLang}. If the speaker speaks in Marathi, Hindi, or English, transcribe faithfully in ${targetLang} script. Return ONLY the transcribed text with no extra labels or quotes. If no clear speech is audible, return an empty string.`,
  };

  const modelsToTry = ['gemini-3.5-transcribe', gemini.model];
  let lastError: unknown = null;

  for (const modelName of modelsToTry) {
    try {
      const response = await gemini.ai.models.generateContent({
        model: modelName,
        contents: { parts: [audioPart, promptPart] },
      });
      const text = (response.text || '').trim();
      return { text, model: modelName };
    } catch (err) {
      lastError = err;
      console.warn(`[GramSeva AI] Transcription attempt with ${modelName} failed:`, formatSafeGeminiError(err));
    }
  }

  throw new Error(formatSafeGeminiError(lastError));
}


