import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const securitySql = readFileSync('supabase/migrations/004_security_remediation.sql', 'utf8');
const storageSql = readFileSync('supabase/migrations/005_private_listing_storage.sql', 'utf8');
const storageFixSql = readFileSync('supabase/migrations/006_storage_read_authorization.sql', 'utf8');
const types = readFileSync('src/types/database.ts', 'utf8');
const adminClient = readFileSync('src/lib/supabase/admin.ts', 'utf8');
const anonymizeRoute = readFileSync('src/app/api/account/anonymize/route.ts', 'utf8');

describe('database security remediation contracts', () => {
  it('keeps public profile columns on an explicit allow-list', () => {
    expect(securitySql).toMatch(/create or replace view public\.public_profiles[\s\S]*?p\.display_name[\s\S]*?p\.avatar_url[\s\S]*?p\.bio[\s\S]*?a\.name as area_name/i);
    expect(securitySql).toMatch(/revoke all on public\.profiles from public, anon, authenticated/i);
    expect(securitySql).toMatch(/grant update \(display_name, avatar_url, area_id, bio\)/i);
    expect(securitySql).not.toMatch(/grant update \([^)]*phone_verified/i);
  });

  it('does not grant clients direct listing status writes and requires a verified uploaded photo for publication', () => {
    expect(securitySql).toMatch(/revoke insert, update, delete on public\.book_listings from public, anon, authenticated/i);
    expect(securitySql).toMatch(/grant update \(condition, edition, description, area_id, exchange_mode, credit_value\)/i);
    expect(securitySql).toMatch(/p_attest_physical_book_photo is distinct from true/i);
    expect(securitySql).toMatch(/insert into public\.listing_images[\s\S]*?physical_photo_attested_at/i);
    expect(securitySql).toMatch(/listing_has_public_photo/i);
  });

  it('snapshots report targets and keeps ledger writes unavailable to client roles', () => {
    expect(securitySql).toMatch(/target_snapshot jsonb not null default '\{\}'::jsonb/i);
    expect(securitySql).toMatch(/capture_report_target_snapshot/i);
    expect(securitySql).toMatch(/grant insert \(reporter_id, reported_user_id, listing_id, exchange_id, reason, details\)/i);
    expect(securitySql).not.toMatch(/grant insert \([^)]*target_snapshot/i);
    expect(securitySql).toMatch(/revoke insert, update, delete on public\.credit_ledger from public, anon, authenticated/i);
    expect(securitySql).toMatch(/where p\.id = auth\.uid\(\)/i);
  });

  it('configures private, bounded image storage with owner-scoped object policies', () => {
    expect(storageSql).toMatch(/'listing-photos', 'listing-photos', false, 8388608/i);
    expect(storageSql).toMatch(/array\['image\/jpeg', 'image\/png', 'image\/webp'\]/i);
    expect(storageSql).toMatch(/storage\.foldername\(name\)\)\[1\].*auth\.uid/i);
    expect(storageSql).toMatch(/for select to anon, authenticated/i);
    expect(storageSql).toMatch(/for delete to authenticated/i);
    expect(storageSql).not.toMatch(/for update/i);
  });

  it('authorizes public Storage reads through fixed-path definer helpers without exposing profiles', () => {
    expect(storageFixSql).toMatch(/function public\.is_public_listing_photo\(p_storage_path text\)[\s\S]*?security definer[\s\S]*?set search_path = pg_catalog, public/i);
    expect(storageFixSql).toMatch(/i\.storage_path = p_storage_path[\s\S]*?i\.physical_photo_attested_at is not null[\s\S]*?l\.status = 'available'/i);
    expect(storageFixSql).toMatch(/function public\.current_user_has_active_profile\(\)[\s\S]*?security definer[\s\S]*?set search_path = pg_catalog, public/i);
    expect(storageFixSql).toMatch(/revoke all on function public\.is_public_listing_photo\(text\) from public, anon, authenticated/i);
    expect(storageFixSql).toMatch(/grant execute on function public\.is_public_listing_photo\(text\) to anon, authenticated/i);
    expect(storageFixSql).toMatch(/storage\.foldername\(name\)\)\[1\].*auth\.uid/i);
    expect(storageFixSql).toMatch(/for delete to authenticated[\s\S]*?l\.status not in \('archived', 'removed'\)/i);
    expect(storageFixSql).not.toMatch(/for update/i);
    expect(storageFixSql).not.toMatch(/grant select .*profiles/i);
  });

  it('types migrated tables and functions and keeps service-role use server-only', () => {
    for (const name of ['public_profiles', 'book_listings', 'listing_images', 'target_snapshot', 'publish_listing', 'anonymize_profile']) {
      expect(types).toContain(name);
    }
    expect(adminClient).toContain("import 'server-only'");
    expect(adminClient).toContain('SUPABASE_SERVICE_ROLE_KEY');
    expect(anonymizeRoute).toContain('sessionClient.auth.getUser()');
    expect(anonymizeRoute).toContain('user.id');
    expect(anonymizeRoute).toContain('admin.auth.admin.deleteUser');
    expect(anonymizeRoute).toContain('bucket.copy(path, archivedPath)');
    expect(anonymizeRoute).toContain('bucket.remove(orphanPaths)');
    expect(securitySql).toMatch(/auth\.sessions[\s\S]*session_id/i);
  });
});
