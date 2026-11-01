import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { signInSchema } from '@/lib/auth/schemas';

export async function POST(request: NextRequest) {
  if (request.headers.get('origin') && request.headers.get('origin') !== request.nextUrl.origin) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }
  const form = await request.formData();
  const parsed = signInSchema.safeParse({ email: String(form.get('email') ?? '').trim(), password: String(form.get('password') ?? '') });
  if (!parsed.success) return NextResponse.redirect(new URL('/sign-in?error=invalid', request.url));
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  return NextResponse.redirect(new URL(error ? '/sign-in?error=credentials' : '/dashboard', request.url));
}
