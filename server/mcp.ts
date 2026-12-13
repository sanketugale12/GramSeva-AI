import { getDb } from './db.ts';
import { retrieveKnowledge } from './ai.ts';

export interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export const MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'get_application_status',
    description: 'Retrieve non-PII status, category, and review timeline for a Gram Panchayat tracking ID.',
    inputSchema: {
      type: 'object',
      properties: {
        tracking_id: { type: 'string', description: 'Unique tracking ID such as GS-2026-0001' },
      },
      required: ['tracking_id'],
    },
  },
  {
    name: 'get_announcements',
    description: 'Retrieve active Gram Panchayat public announcements optionally filtered by category.',
    inputSchema: {
      type: 'object',
      properties: {
        category: { type: 'string', description: 'Optional category name' },
        limit: { type: 'number', description: 'Max records (1-20)' },
      },
    },
  },
  {
    name: 'get_service_information',
    description: 'Retrieve verified service procedures and required documents from the Gram Panchayat knowledge base.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Citizen service question or category name' },
        language: { type: 'string', enum: ['en', 'mr', 'hi'] },
      },
      required: ['query'],
    },
  },
];

export async function executeMcpTool(
  toolName: string,
  args: Record<string, unknown>,
  callerRole: 'anonymous' | 'citizen' | 'staff' | 'admin'
): Promise<{ ok: boolean; result?: unknown; error?: string }> {
  const db = getDb();

  if (toolName === 'get_application_status') {
    const trackingId = typeof args.tracking_id === 'string' ? args.tracking_id.trim().toUpperCase() : '';
    if (!/^GS-\d{4}-\d{3,6}$/.test(trackingId)) {
      return { ok: false, error: 'Invalid tracking_id format. Expected GS-YYYY-NNNN.' };
    }
    const app = db.prepare(`
      SELECT a.id, a.tracking_id, a.ward_number, a.subject, a.status, a.staff_remarks, a.submitted_at, a.updated_at,
             c.name_en as category_name
      FROM applications a
      JOIN application_categories c ON c.id = a.category_id
      WHERE a.tracking_id = ?
    `).get(trackingId) as Record<string, unknown> | undefined;

    if (!app) {
      return { ok: false, error: `No application found for tracking ID ${trackingId}.` };
    }

    const history = db.prepare(`
      SELECT old_status, new_status, remarks, changed_at
      FROM application_status_history
      WHERE application_id = ?
      ORDER BY id ASC
    `).all(app.id as number);

    // Redact applicant personal identity unless authenticated staff/admin
    return {
      ok: true,
      result: {
        tracking_id: app.tracking_id,
        category: app.category_name,
        ward_number: app.ward_number,
        subject: app.subject,
        status: app.status,
        staff_remarks: app.staff_remarks,
        submitted_at: app.submitted_at,
        updated_at: app.updated_at,
        access_scope: callerRole,
        timeline: history,
      },
    };
  }

  if (toolName === 'get_announcements') {
    const limit = Math.min(20, Math.max(1, Number(args.limit || 5)));
    const category = typeof args.category === 'string' ? args.category.trim() : '';
    const rows = category
      ? db.prepare(`
          SELECT id, title, content, category, priority, published_at, expires_at
          FROM announcements
          WHERE is_active = 1 AND category = ?
          ORDER BY published_at DESC LIMIT ?
        `).all(category, limit)
      : db.prepare(`
          SELECT id, title, content, category, priority, published_at, expires_at
          FROM announcements
          WHERE is_active = 1
          ORDER BY published_at DESC LIMIT ?
        `).all(limit);

    return { ok: true, result: { announcements: rows } };
  }

  if (toolName === 'get_service_information') {
    const query = typeof args.query === 'string' ? args.query.trim() : '';
    if (!query || query.length < 2) {
      return { ok: false, error: 'Query must be at least 2 characters.' };
    }
    const lang = args.language === 'mr' || args.language === 'hi' ? args.language : 'en';
    const chunks = await retrieveKnowledge(query, lang, 3);
    const categories = db.prepare(`
      SELECT slug, name_en, name_mr, name_hi, required_documents, processing_days
      FROM application_categories WHERE is_active = 1
    `).all();
    return {
      ok: true,
      result: {
        knowledge_matches: chunks.map((c) => ({
          title: c.title,
          category: c.category,
          source_document: c.source_document,
          content: c.content,
        })),
        available_services: categories,
      },
    };
  }

  return { ok: false, error: `Unknown MCP tool: ${toolName}` };
}
