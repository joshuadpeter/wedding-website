// Hand-maintained to mirror `supabase/schema.sql`. When you have Supabase CLI
// access, prefer regenerating wholesale:
//   supabase gen types typescript --project-id <ref> > lib/database.types.ts
// (or --db-url <postgres-connection-string>). Keep this file in sync with the
// schema — verify.sql only checks the DB, not these types.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      guests: {
        Row: {
          id: string
          invite_token: string
          first_name: string
          last_name: string
          email: string | null
          phone: string | null
          party_name: string | null
          party_size: number
          rsvp_status: 'pending' | 'attending' | 'declined'
          attending_count: number | null
          dietary_restrictions: string | null
          message: string | null
          table_assignment: string | null
          invite_sent_at: string | null
          rsvp_responded_at: string | null
          token_expires_at: string | null
          access_count: number | null
          last_accessed_at: string | null
          ceremony_invited: boolean
          attending_ceremony: boolean | null
          printed_invite: boolean
          tag: string | null
          is_active: boolean | null
          created_at: string
        }
        Insert: {
          id?: string
          invite_token: string
          first_name: string
          last_name: string
          email?: string | null
          phone?: string | null
          party_name?: string | null
          party_size?: number
          rsvp_status?: 'pending' | 'attending' | 'declined'
          attending_count?: number | null
          dietary_restrictions?: string | null
          message?: string | null
          table_assignment?: string | null
          invite_sent_at?: string | null
          rsvp_responded_at?: string | null
          token_expires_at?: string | null
          access_count?: number | null
          last_accessed_at?: string | null
          ceremony_invited?: boolean
          attending_ceremony?: boolean | null
          printed_invite?: boolean
          tag?: string | null
          is_active?: boolean | null
          created_at?: string
        }
        Update: {
          id?: string
          invite_token?: string
          first_name?: string
          last_name?: string
          email?: string | null
          phone?: string | null
          party_name?: string | null
          party_size?: number
          rsvp_status?: 'pending' | 'attending' | 'declined'
          attending_count?: number | null
          dietary_restrictions?: string | null
          message?: string | null
          table_assignment?: string | null
          invite_sent_at?: string | null
          rsvp_responded_at?: string | null
          token_expires_at?: string | null
          access_count?: number | null
          last_accessed_at?: string | null
          ceremony_invited?: boolean
          attending_ceremony?: boolean | null
          printed_invite?: boolean
          tag?: string | null
          is_active?: boolean | null
          created_at?: string
        }
      }
      admin_users: {
        Row: {
          id: string
          email: string
          role: string
          created_at: string
        }
        Insert: {
          id: string
          email: string
          role?: string
          created_at?: string
        }
        Update: {
          id?: string
          email?: string
          role?: string
          created_at?: string
        }
      }
      access_logs: {
        Row: {
          id: string
          invite_token: string | null
          ip_address: string
          user_agent: string | null
          accessed_at: string
        }
        Insert: {
          id?: string
          invite_token?: string | null
          ip_address: string
          user_agent?: string | null
          accessed_at?: string
        }
        Update: {
          id?: string
          invite_token?: string | null
          ip_address?: string
          user_agent?: string | null
          accessed_at?: string
        }
      }
      wedding_info: {
        Row: {
          id: string
          section: string
          title: string
          content: string | null
          sort_order: number | null
          is_visible: boolean | null
          updated_at: string
        }
        Insert: {
          id?: string
          section: string
          title: string
          content?: string | null
          sort_order?: number | null
          is_visible?: boolean | null
          updated_at?: string
        }
        Update: {
          id?: string
          section?: string
          title?: string
          content?: string | null
          sort_order?: number | null
          is_visible?: boolean | null
          updated_at?: string
        }
      }
      guest_members: {
        Row: {
          id: string
          guest_id: string
          first_name: string
          last_name: string | null
          dietary_restrictions: string | null
          is_attending: boolean | null
          is_active: boolean
          /** TRUE when the guest typed this person in on the RSVP form. */
          added_by_guest: boolean
          sort_order: number
          created_at: string
        }
        Insert: {
          id?: string
          guest_id: string
          first_name: string
          last_name?: string | null
          dietary_restrictions?: string | null
          is_attending?: boolean | null
          is_active?: boolean
          added_by_guest?: boolean
          sort_order?: number
          created_at?: string
        }
        Update: {
          id?: string
          guest_id?: string
          first_name?: string
          last_name?: string | null
          dietary_restrictions?: string | null
          is_attending?: boolean | null
          is_active?: boolean
          added_by_guest?: boolean
          sort_order?: number
          created_at?: string
        }
      }
      vendors: {
        Row: {
          id: string
          invite_token: string
          company_name: string
          contact_name: string
          role: string
          email: string | null
          phone: string | null
          staff_attending: number
          meals_needed: number
          dietary_restrictions: string | null
          arrival_time: string | null
          notes: string | null
          field_overrides: Record<string, boolean> | null
          rsvp_responded: boolean
          rsvp_responded_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          invite_token: string
          company_name: string
          contact_name: string
          role: string
          email?: string | null
          phone?: string | null
          staff_attending?: number
          meals_needed?: number
          dietary_restrictions?: string | null
          arrival_time?: string | null
          notes?: string | null
          field_overrides?: Record<string, boolean> | null
          rsvp_responded?: boolean
          rsvp_responded_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          invite_token?: string
          company_name?: string
          contact_name?: string
          role?: string
          email?: string | null
          phone?: string | null
          staff_attending?: number
          meals_needed?: number
          dietary_restrictions?: string | null
          arrival_time?: string | null
          notes?: string | null
          field_overrides?: Record<string, boolean> | null
          rsvp_responded?: boolean
          rsvp_responded_at?: string | null
          created_at?: string
        }
      }
      seating_tables: {
        Row: {
          id: string
          name: string
          capacity: number
          sort_order: number | null
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          capacity?: number
          sort_order?: number | null
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          capacity?: number
          sort_order?: number | null
          created_at?: string
        }
      }
      seat_assignments: {
        Row: {
          id: string
          table_id: string
          guest_id: string | null
          guest_member_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          table_id: string
          guest_id?: string | null
          guest_member_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          table_id?: string
          guest_id?: string | null
          guest_member_id?: string | null
          created_at?: string
        }
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      increment_access_count: {
        Args: { guest_id: string }
        Returns: void
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}
