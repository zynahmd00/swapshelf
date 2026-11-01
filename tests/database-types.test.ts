import { describe, expectTypeOf, it } from 'vitest';
import type { Database, Json } from '../src/types/database';

describe('database types reflect the reviewed schema', () => {
  it('includes remediation columns and listing enums', () => {
    expectTypeOf<Database['public']['Tables']['profiles']['Row']['anonymized_at']>().toEqualTypeOf<string | null>();
    expectTypeOf<Database['public']['Tables']['listing_images']['Row']['physical_photo_attested_at']>().toEqualTypeOf<string | null>();
    expectTypeOf<Database['public']['Tables']['reports']['Row']['target_snapshot']>().toEqualTypeOf<Json>();
    expectTypeOf<Database['public']['Tables']['book_listings']['Row']['status']>().toEqualTypeOf<Database['public']['Enums']['listing_status']>();
  });

  it('models public profile projection and restricted publication RPC arguments', () => {
    expectTypeOf<Database['public']['Views']['public_profiles']['Row']>().toEqualTypeOf<{
      profile_id: string;
      display_name: string;
      avatar_url: string | null;
      bio: string | null;
      area_name: string | null;
    }>();
    expectTypeOf<Database['public']['Functions']['publish_listing']['Args']['p_attest_physical_book_photo']>().toEqualTypeOf<boolean>();
  });
});
