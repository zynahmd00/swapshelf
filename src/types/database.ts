// Schema-aligned Supabase types for migrations 001-005.
// Regenerate after applying reviewed local migrations with `pnpm db:types`.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Relationship<F extends string, C extends string, R extends string, RC extends string, One extends boolean = false> = {
  foreignKeyName: F;
  columns: [C];
  isOneToOne: One;
  referencedRelation: R;
  referencedColumns: [RC];
};
type Table<Row, Required extends keyof Row = never, Relations extends readonly unknown[] = []> = {
  Row: Row;
  Insert: Pick<Row, Required> & Partial<Omit<Row, Required>>;
  Update: Partial<Row>;
  Relationships: Relations;
};

type Area = { id: string; name: string; city: string; region: string | null; is_active: boolean; created_at: string };
type Profile = { id: string; username: string; display_name: string; avatar_url: string | null; area_id: string | null; bio: string | null; phone_verified: boolean; created_at: string; updated_at: string; anonymized_at: string | null };
type Category = { id: string; name: string; slug: string; created_at: string };
type Book = { id: string; title: string; normalized_title: string; author: string | null; isbn: string | null; language: string; category_id: string | null; description: string | null; created_by: string | null; created_at: string; updated_at: string };
type BookListing = { id: string; book_id: string; owner_id: string | null; owner_profile_id_snapshot: string | null; condition: Database['public']['Enums']['book_condition']; edition: string | null; description: string | null; area_id: string | null; exchange_mode: Database['public']['Enums']['exchange_mode']; credit_value: number | null; status: Database['public']['Enums']['listing_status']; created_at: string; updated_at: string; published_at: string | null };
type ListingImage = { id: string; listing_id: string; storage_path: string; sort_order: number; created_at: string; physical_photo_attested_at: string | null };
type Wishlist = { id: string; user_id: string; book_id: string; created_at: string };
type Exchange = { id: string; initiator_id: string | null; initiator_id_snapshot: string | null; recipient_id: string | null; recipient_id_snapshot: string | null; exchange_type: Database['public']['Enums']['exchange_type']; requested_listing_id: string; offered_listing_id: string | null; credit_amount: number | null; status: Database['public']['Enums']['exchange_status']; meetup_area_id: string | null; meetup_notes: string | null; initiator_confirmed_at: string | null; recipient_confirmed_at: string | null; accepted_at: string | null; completed_at: string | null; expires_at: string | null; created_at: string; updated_at: string };
type Conversation = { id: string; exchange_id: string; created_at: string };
type Message = { id: string; conversation_id: string; sender_id: string | null; sender_profile_id_snapshot: string | null; body: string; created_at: string; read_at: string | null };
type Review = { id: string; exchange_id: string; reviewer_id: string | null; reviewer_profile_id_snapshot: string | null; reviewee_id: string | null; reviewee_profile_id_snapshot: string | null; rating: number; comment: string | null; created_at: string };
type UserBlock = { blocker_id: string; blocked_id: string; created_at: string };
type Report = { id: string; reporter_id: string | null; reporter_profile_id_snapshot: string | null; reported_user_id: string | null; listing_id: string | null; exchange_id: string | null; reason: string; details: string | null; status: string; created_at: string; target_snapshot: Json };
type Notification = { id: string; user_id: string; type: string; title: string; body: string; payload: Json; read_at: string | null; created_at: string };
type AuditEvent = { id: string; actor_id: string | null; action: string; resource_type: string; resource_id: string | null; metadata: Json; created_at: string };
type CreditLedger = { id: string; user_id: string | null; user_profile_id_snapshot: string | null; exchange_id: string | null; entry_group_id: string; bucket: string; amount: number; entry_type: string; created_at: string };

export type Database = {
  public: {
    Tables: {
      areas: Table<Area, 'name', []>;
      profiles: Table<Profile, 'id' | 'username' | 'display_name', [Relationship<'profiles_area_id_fkey', 'area_id', 'areas', 'id'>]>;
      categories: Table<Category, 'name' | 'slug', []>;
      books: Table<Book, 'title' | 'normalized_title', [Relationship<'books_category_id_fkey', 'category_id', 'categories', 'id'>, Relationship<'books_created_by_fkey', 'created_by', 'profiles', 'id'>]>;
      book_listings: Table<BookListing, 'book_id' | 'condition', [Relationship<'book_listings_book_id_fkey', 'book_id', 'books', 'id'>, Relationship<'book_listings_owner_id_fkey', 'owner_id', 'profiles', 'id'>, Relationship<'book_listings_area_id_fkey', 'area_id', 'areas', 'id'>]>;
      listing_images: Table<ListingImage, 'listing_id' | 'storage_path', [Relationship<'listing_images_listing_id_fkey', 'listing_id', 'book_listings', 'id'>]>;
      wishlists: Table<Wishlist, 'user_id' | 'book_id', [Relationship<'wishlists_user_id_fkey', 'user_id', 'profiles', 'id'>, Relationship<'wishlists_book_id_fkey', 'book_id', 'books', 'id'>]>;
      exchanges: Table<Exchange, 'exchange_type' | 'requested_listing_id', [Relationship<'exchanges_initiator_id_fkey', 'initiator_id', 'profiles', 'id'>, Relationship<'exchanges_recipient_id_fkey', 'recipient_id', 'profiles', 'id'>, Relationship<'exchanges_requested_listing_id_fkey', 'requested_listing_id', 'book_listings', 'id'>, Relationship<'exchanges_offered_listing_id_fkey', 'offered_listing_id', 'book_listings', 'id'>, Relationship<'exchanges_meetup_area_id_fkey', 'meetup_area_id', 'areas', 'id'>]>;
      conversations: Table<Conversation, 'exchange_id', [Relationship<'conversations_exchange_id_fkey', 'exchange_id', 'exchanges', 'id', true>]>;
      messages: Table<Message, 'conversation_id' | 'body', [Relationship<'messages_conversation_id_fkey', 'conversation_id', 'conversations', 'id'>, Relationship<'messages_sender_id_fkey', 'sender_id', 'profiles', 'id'>]>;
      reviews: Table<Review, 'exchange_id' | 'rating', [Relationship<'reviews_exchange_id_fkey', 'exchange_id', 'exchanges', 'id'>, Relationship<'reviews_reviewer_id_fkey', 'reviewer_id', 'profiles', 'id'>, Relationship<'reviews_reviewee_id_fkey', 'reviewee_id', 'profiles', 'id'>]>;
      user_blocks: Table<UserBlock, 'blocker_id' | 'blocked_id', [Relationship<'user_blocks_blocker_id_fkey', 'blocker_id', 'profiles', 'id'>, Relationship<'user_blocks_blocked_id_fkey', 'blocked_id', 'profiles', 'id'>]>;
      reports: Table<Report, 'reason', [Relationship<'reports_reporter_id_fkey', 'reporter_id', 'profiles', 'id'>, Relationship<'reports_reported_user_id_fkey', 'reported_user_id', 'profiles', 'id'>, Relationship<'reports_listing_id_fkey', 'listing_id', 'book_listings', 'id'>, Relationship<'reports_exchange_id_fkey', 'exchange_id', 'exchanges', 'id'>]>;
      notifications: Table<Notification, 'user_id' | 'type' | 'title' | 'body', [Relationship<'notifications_user_id_fkey', 'user_id', 'profiles', 'id'>]>;
      audit_events: Table<AuditEvent, 'action' | 'resource_type', [Relationship<'audit_events_actor_id_fkey', 'actor_id', 'profiles', 'id'>]>;
      credit_ledger: Table<CreditLedger, 'entry_group_id' | 'bucket' | 'amount' | 'entry_type', [Relationship<'credit_ledger_user_id_fkey', 'user_id', 'profiles', 'id'>, Relationship<'credit_ledger_exchange_id_fkey', 'exchange_id', 'exchanges', 'id'>]>;
    };
    Views: {
      public_profiles: { Row: { profile_id: string; display_name: string; avatar_url: string | null; bio: string | null; area_name: string | null }; Relationships: [] };
      credit_balances: { Row: { user_id: string; available_balance: number; reserved_balance: number }; Relationships: [] };
    };
    Functions: {
      listing_has_public_photo: { Args: { p_listing_id: string }; Returns: boolean };
      has_active_auth_session: { Args: Record<PropertyKey, never>; Returns: boolean };
      publish_listing: { Args: { p_listing_id: string; p_book_id: string; p_condition: Database['public']['Enums']['book_condition']; p_edition: string | null; p_description: string | null; p_area_id: string; p_exchange_mode: Database['public']['Enums']['exchange_mode']; p_credit_value: number | null; p_storage_path: string; p_attest_physical_book_photo: boolean }; Returns: string };
      add_listing_photo: { Args: { p_listing_id: string; p_storage_path: string; p_attest_physical_book_photo: boolean }; Returns: string };
      archive_my_listing: { Args: { p_listing_id: string }; Returns: undefined };
      anonymize_profile: { Args: { p_user_id: string }; Returns: undefined };
    };
    Enums: {
      book_condition: 'like_new' | 'good' | 'fair';
      exchange_mode: 'direct' | 'credits' | 'both';
      listing_status: 'available' | 'reserved' | 'exchanged' | 'archived' | 'removed';
      exchange_type: 'direct' | 'credits';
      exchange_status: 'pending' | 'accepted' | 'handover_scheduled' | 'one_side_confirmed' | 'completed' | 'rejected' | 'cancelled' | 'disputed' | 'expired';
    };
    CompositeTypes: Record<string, never>;
  };
};
