import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getClientIpFromHeaders, requireAdminApi, writeAuditLog } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { sanitizeHexColor, sanitizeHttpUrl } from '@/lib/types';

export const dynamic = 'force-dynamic';

const settingsPatchSchema = z.object({
  primary_color: z.string().trim().optional(),
  secondary_color: z.string().trim().optional(),
  website_title: z.string().trim().max(140).optional(),
  meta_description: z.string().trim().max(260).optional(),
  hero_heading: z.string().trim().max(140).optional(),
  hero_subheading: z.string().trim().max(340).optional(),
  hero_image_url: z.string().trim().max(400).optional(),
  hero_cta_label: z.string().trim().max(60).optional(),
  trust_items_json: z.string().max(4000).optional(),
  footer_text: z.string().trim().max(500).optional(),
  privacy_policy: z.string().max(8000).optional(),
  terms_conditions: z.string().max(8000).optional(),
  compliance_checklist_json: z.string().max(12000).optional(),
  enable_turnstile: z.boolean().optional(),
});

export async function GET(req: Request) {
  const auth = await requireAdminApi(req);
  if ('response' in auth) return auth.response;

  const db = await getDb();
  const settings = await db
    .prepare('SELECT * FROM website_settings WHERE pharmacy_id = ? LIMIT 1')
    .bind(auth.ctx.pharmacyId)
    .first();

  return NextResponse.json({ settings });
}

export async function PATCH(req: Request) {
  const auth = await requireAdminApi(req, ['owner', 'admin']);
  if ('response' in auth) return auth.response;

  const parsed = settingsPatchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid settings.' }, { status: 400 });
  }

  const db = await getDb();
  const pid = auth.ctx.pharmacyId;
  const existing = await db
    .prepare('SELECT * FROM website_settings WHERE pharmacy_id = ? LIMIT 1')
    .bind(pid)
    .first<Record<string, unknown>>();
  if (!existing) return NextResponse.json({ error: 'Settings not found.' }, { status: 404 });

  const d = parsed.data;
  const now = new Date().toISOString();

  await db
    .prepare(
      `UPDATE website_settings
       SET primary_color = ?, secondary_color = ?, website_title = ?, meta_description = ?,
           hero_heading = ?, hero_subheading = ?, hero_image_url = ?, hero_cta_label = ?,
           trust_items_json = ?, footer_text = ?, privacy_policy = ?, terms_conditions = ?,
           compliance_checklist_json = ?, enable_turnstile = ?, updated_at = ?
       WHERE pharmacy_id = ?`
    )
    .bind(
      sanitizeHexColor(d.primary_color, String(existing.primary_color || '#176B50')),
      sanitizeHexColor(d.secondary_color, String(existing.secondary_color || '#E8F3EC')),
      d.website_title ?? String(existing.website_title || ''),
      d.meta_description ?? String(existing.meta_description || ''),
      d.hero_heading ?? String(existing.hero_heading || 'Your Health. Our Priority.'),
      d.hero_subheading ?? String(existing.hero_subheading || ''),
      d.hero_image_url !== undefined ? sanitizeHttpUrl(d.hero_image_url) : String(existing.hero_image_url || '/images/hero-pharmacy.jpg'),
      d.hero_cta_label ?? String(existing.hero_cta_label || 'Explore Medicines'),
      d.trust_items_json ?? String(existing.trust_items_json || '[]'),
      d.footer_text ?? String(existing.footer_text || ''),
      d.privacy_policy ?? String(existing.privacy_policy || ''),
      d.terms_conditions ?? String(existing.terms_conditions || ''),
      d.compliance_checklist_json ?? String(existing.compliance_checklist_json || '[]'),
      d.enable_turnstile !== undefined ? (d.enable_turnstile ? 1 : 0) : Number(existing.enable_turnstile ?? 0),
      now,
      pid
    )
    .run();

  await writeAuditLog(db, {
    pharmacyId: pid,
    adminUserId: auth.ctx.user.id,
    action: 'website_settings_updated',
    entityType: 'website_settings',
    entityId: pid,
    ipAddress: getClientIpFromHeaders(req.headers),
  });

  const updated = await db.prepare('SELECT * FROM website_settings WHERE pharmacy_id = ? LIMIT 1').bind(pid).first();
  return NextResponse.json({ ok: true, settings: updated });
}
