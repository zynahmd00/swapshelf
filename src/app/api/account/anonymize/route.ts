import { randomUUID } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

async function listFilesRecursively(admin: ReturnType<typeof createAdminClient>, folder: string): Promise<string[]> {
  const bucket = admin.storage.from('listing-photos');
  const files: string[] = [];
  let offset = 0;
  while (true) {
    const { data, error } = await bucket.list(folder, { limit: 1000, offset });
    if (error) throw error;
    for (const item of data) {
      const path = `${folder}/${item.name}`;
      if (item.id === null) files.push(...await listFilesRecursively(admin, path));
      else files.push(path);
    }
    if (data.length < 1000) break;
    offset += data.length;
  }
  return files;
}

export async function POST(request: NextRequest) {
  if (request.headers.get('origin') !== request.nextUrl.origin) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const sessionClient = await createClient();
  const { data: { user }, error: authError } = await sessionClient.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });

  const admin = createAdminClient();
  const { data: profile, error: profileError } = await admin.from('profiles').select('id').eq('id', user.id).maybeSingle();
  if (profileError) return NextResponse.json({ error: 'Could not inspect the account profile.' }, { status: 500 });
  if (profile) {
    const { error: anonymizeError } = await admin.rpc('anonymize_profile', { p_user_id: user.id });
    if (anonymizeError) return NextResponse.json({ error: 'Could not anonymize the account.' }, { status: 500 });
  }

  let objectPaths: string[];
  try {
    objectPaths = await listFilesRecursively(admin, user.id);
  } catch {
    return NextResponse.json({ error: 'Profile anonymized, but listing photos could not be enumerated. Retry the request.' }, { status: 503 });
  }
  for (let start = 0; start < objectPaths.length; start += 1000) {
    const paths = objectPaths.slice(start, start + 1000);
    const { data: imageRows, error: imageQueryError } = await admin.from('listing_images').select('storage_path').in('storage_path', paths);
    if (imageQueryError) return NextResponse.json({ error: 'Profile anonymized, but photo references could not be read. Retry the request.' }, { status: 503 });
    const associatedPaths = new Set(imageRows.map((row) => row.storage_path));
    const bucket = admin.storage.from('listing-photos');
    for (const path of paths) {
      if (!associatedPaths.has(path)) continue;
      const fileName = path.split('/').at(-1) ?? 'photo';
      const archivedPath = `archived/${user.id}/${randomUUID()}/${fileName}`;
      const { error: copyError } = await bucket.copy(path, archivedPath);
      if (copyError) return NextResponse.json({ error: 'Profile anonymized, but listing-photo evidence could not be archived. Retry the request.' }, { status: 503 });
      const { error: updateError } = await admin.from('listing_images').update({ storage_path: archivedPath }).eq('storage_path', path);
      if (updateError) {
        await bucket.remove([archivedPath]);
        return NextResponse.json({ error: 'Profile anonymized, but photo references could not be archived. Retry the request.' }, { status: 503 });
      }
    }
    const orphanPaths = paths.filter((path) => !associatedPaths.has(path));
    if (orphanPaths.length > 0) {
      const { error: orphanError } = await bucket.remove(orphanPaths);
      if (orphanError) return NextResponse.json({ error: 'Profile anonymized, but orphaned photos could not be removed. Retry the request.' }, { status: 503 });
    }
    const { error: sourceError } = await bucket.remove([...associatedPaths].filter((path) => paths.includes(path)));
    if (sourceError) return NextResponse.json({ error: 'Profile anonymized, but original photo objects could not be removed. Retry the request.' }, { status: 503 });
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
  if (deleteError) return NextResponse.json({ error: 'Profile anonymized, but Auth deletion failed. Retry the request.' }, { status: 503 });

  await sessionClient.auth.signOut();
  return NextResponse.json({ ok: true });
}
