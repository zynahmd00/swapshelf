import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { signUpSchema } from '@/lib/auth/schemas';

export async function POST(request: NextRequest) {
  if (request.headers.get('origin') && request.headers.get('origin') !== request.nextUrl.origin) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }
  const form = await request.formData();
  const parsed = signUpSchema.safeParse({ name: String(form.get('name') ?? ''), email: String(form.get('email') ?? '').trim(), password: String(form.get('password') ?? '') });
  if (!parsed.success) return NextResponse.redirect(new URL('/sign-up?error=invalid', request.url));
  const { name, email, password } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({ email, password, options: { data: { display_name: name }, emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL ?? request.nextUrl.origin}/auth/callback?next=/dashboard` } });
  return NextResponse.redirect(new URL(error ? '/sign-up?error=signup' : '/sign-in?message=check-email', request.url));
}
