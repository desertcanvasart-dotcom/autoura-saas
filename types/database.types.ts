/**
 * GENERATED FILE — do not edit by hand.
 *
 * Regenerate with: npm run types:generate
 * Drift check:     npm run types:check
 *
 * Source: live production schema via PostgREST OpenAPI
 * (see scripts/generate-db-types.mjs for why not `supabase gen types`).
 * Tables: 196
 */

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
      accommodation_rates: {
        Row: {
          id: string
          tenant_id: string
          hotel_name: string | null
          city: string | null
          room_type: string | null
          tier: string | null
          rate_low_season_sgl: number | null
          rate_high_season_sgl: number | null
          rate_peak_season_sgl: number | null
          rate_low_season_dbl: number | null
          rate_high_season_dbl: number | null
          rate_peak_season_dbl: number | null
          created_at: string | null
          ppd_eur: number | null
          ppd_non_eur: number | null
          single_supplement_eur: number | null
          single_supplement_non_eur: number | null
          triple_reduction_eur: number | null
          triple_reduction_non_eur: number | null
          high_season_ppd_eur: number | null
          high_season_ppd_non_eur: number | null
          high_season_single_supplement_eur: number | null
          high_season_single_supplement_non_eur: number | null
          high_season_triple_reduction_eur: number | null
          high_season_triple_reduction_non_eur: number | null
          peak_season_ppd_eur: number | null
          peak_season_ppd_non_eur: number | null
          peak_season_single_supplement_eur: number | null
          peak_season_single_supplement_non_eur: number | null
          peak_season_triple_reduction_eur: number | null
          peak_season_triple_reduction_non_eur: number | null
          supplements: Json | null
          service_code: string | null
          property_name: string | null
          property_type: string | null
          board_basis: string | null
          supplier_id: string | null
          supplier_name: string | null
          contact_name: string | null
          contact_email: string | null
          contact_phone: string | null
          reservations_email: string | null
          reservations_phone: string | null
          low_season_from: string | null
          low_season_to: string | null
          high_season_from: string | null
          high_season_to: string | null
          peak_season_from: string | null
          peak_season_to: string | null
          peak_season_2_from: string | null
          peak_season_2_to: string | null
          single_rate_eur: number | null
          double_rate_eur: number | null
          triple_rate_eur: number | null
          suite_rate_eur: number | null
          single_rate_non_eur: number | null
          double_rate_non_eur: number | null
          triple_rate_non_eur: number | null
          suite_rate_non_eur: number | null
          high_season_single_eur: number | null
          high_season_double_eur: number | null
          high_season_triple_eur: number | null
          high_season_suite_eur: number | null
          high_season_single_non_eur: number | null
          high_season_double_non_eur: number | null
          high_season_triple_non_eur: number | null
          high_season_suite_non_eur: number | null
          peak_season_single_eur: number | null
          peak_season_double_eur: number | null
          peak_season_triple_eur: number | null
          peak_season_suite_eur: number | null
          peak_season_single_non_eur: number | null
          peak_season_double_non_eur: number | null
          peak_season_triple_non_eur: number | null
          peak_season_suite_non_eur: number | null
          rate_valid_from: string | null
          rate_valid_to: string | null
          notes: string | null
          is_active: boolean | null
          updated_at: string | null
          hotel_id: string | null
          star_rating: number | null
          base_rate_eur: number | null
          base_rate_non_eur: number | null
          season: string | null
          pp_double_eur: number | null
          single_supp_eur: number | null
          triple_red_eur: number | null
          pp_double_non_eur: number | null
          single_supp_non_eur: number | null
          triple_red_non_eur: number | null
          high_pp_double_eur: number | null
          high_single_supp_eur: number | null
          high_triple_red_eur: number | null
          high_pp_double_non_eur: number | null
          high_single_supp_non_eur: number | null
          high_triple_red_non_eur: number | null
          peak_pp_double_eur: number | null
          peak_single_supp_eur: number | null
          peak_triple_red_eur: number | null
          peak_pp_double_non_eur: number | null
          peak_single_supp_non_eur: number | null
          peak_triple_red_non_eur: number | null
          high_season_rate_eur: number | null
          high_season_rate_non_eur: number | null
          low_season_rate_eur: number | null
          low_season_rate_non_eur: number | null
          rate_currency: string | null
          seasons: Json | null
          property_id: string | null
          is_preferred: boolean
          zone: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          hotel_name?: string | null
          city?: string | null
          room_type?: string | null
          tier?: string | null
          rate_low_season_sgl?: number | null
          rate_high_season_sgl?: number | null
          rate_peak_season_sgl?: number | null
          rate_low_season_dbl?: number | null
          rate_high_season_dbl?: number | null
          rate_peak_season_dbl?: number | null
          created_at?: string | null
          ppd_eur?: number | null
          ppd_non_eur?: number | null
          single_supplement_eur?: number | null
          single_supplement_non_eur?: number | null
          triple_reduction_eur?: number | null
          triple_reduction_non_eur?: number | null
          high_season_ppd_eur?: number | null
          high_season_ppd_non_eur?: number | null
          high_season_single_supplement_eur?: number | null
          high_season_single_supplement_non_eur?: number | null
          high_season_triple_reduction_eur?: number | null
          high_season_triple_reduction_non_eur?: number | null
          peak_season_ppd_eur?: number | null
          peak_season_ppd_non_eur?: number | null
          peak_season_single_supplement_eur?: number | null
          peak_season_single_supplement_non_eur?: number | null
          peak_season_triple_reduction_eur?: number | null
          peak_season_triple_reduction_non_eur?: number | null
          supplements?: Json | null
          service_code?: string | null
          property_name?: string | null
          property_type?: string | null
          board_basis?: string | null
          supplier_id?: string | null
          supplier_name?: string | null
          contact_name?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          reservations_email?: string | null
          reservations_phone?: string | null
          low_season_from?: string | null
          low_season_to?: string | null
          high_season_from?: string | null
          high_season_to?: string | null
          peak_season_from?: string | null
          peak_season_to?: string | null
          peak_season_2_from?: string | null
          peak_season_2_to?: string | null
          single_rate_eur?: number | null
          double_rate_eur?: number | null
          triple_rate_eur?: number | null
          suite_rate_eur?: number | null
          single_rate_non_eur?: number | null
          double_rate_non_eur?: number | null
          triple_rate_non_eur?: number | null
          suite_rate_non_eur?: number | null
          high_season_single_eur?: number | null
          high_season_double_eur?: number | null
          high_season_triple_eur?: number | null
          high_season_suite_eur?: number | null
          high_season_single_non_eur?: number | null
          high_season_double_non_eur?: number | null
          high_season_triple_non_eur?: number | null
          high_season_suite_non_eur?: number | null
          peak_season_single_eur?: number | null
          peak_season_double_eur?: number | null
          peak_season_triple_eur?: number | null
          peak_season_suite_eur?: number | null
          peak_season_single_non_eur?: number | null
          peak_season_double_non_eur?: number | null
          peak_season_triple_non_eur?: number | null
          peak_season_suite_non_eur?: number | null
          rate_valid_from?: string | null
          rate_valid_to?: string | null
          notes?: string | null
          is_active?: boolean | null
          updated_at?: string | null
          hotel_id?: string | null
          star_rating?: number | null
          base_rate_eur?: number | null
          base_rate_non_eur?: number | null
          season?: string | null
          pp_double_eur?: number | null
          single_supp_eur?: number | null
          triple_red_eur?: number | null
          pp_double_non_eur?: number | null
          single_supp_non_eur?: number | null
          triple_red_non_eur?: number | null
          high_pp_double_eur?: number | null
          high_single_supp_eur?: number | null
          high_triple_red_eur?: number | null
          high_pp_double_non_eur?: number | null
          high_single_supp_non_eur?: number | null
          high_triple_red_non_eur?: number | null
          peak_pp_double_eur?: number | null
          peak_single_supp_eur?: number | null
          peak_triple_red_eur?: number | null
          peak_pp_double_non_eur?: number | null
          peak_single_supp_non_eur?: number | null
          peak_triple_red_non_eur?: number | null
          high_season_rate_eur?: number | null
          high_season_rate_non_eur?: number | null
          low_season_rate_eur?: number | null
          low_season_rate_non_eur?: number | null
          rate_currency?: string | null
          seasons?: Json | null
          property_id?: string | null
          is_preferred?: boolean
          zone?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          hotel_name?: string | null
          city?: string | null
          room_type?: string | null
          tier?: string | null
          rate_low_season_sgl?: number | null
          rate_high_season_sgl?: number | null
          rate_peak_season_sgl?: number | null
          rate_low_season_dbl?: number | null
          rate_high_season_dbl?: number | null
          rate_peak_season_dbl?: number | null
          created_at?: string | null
          ppd_eur?: number | null
          ppd_non_eur?: number | null
          single_supplement_eur?: number | null
          single_supplement_non_eur?: number | null
          triple_reduction_eur?: number | null
          triple_reduction_non_eur?: number | null
          high_season_ppd_eur?: number | null
          high_season_ppd_non_eur?: number | null
          high_season_single_supplement_eur?: number | null
          high_season_single_supplement_non_eur?: number | null
          high_season_triple_reduction_eur?: number | null
          high_season_triple_reduction_non_eur?: number | null
          peak_season_ppd_eur?: number | null
          peak_season_ppd_non_eur?: number | null
          peak_season_single_supplement_eur?: number | null
          peak_season_single_supplement_non_eur?: number | null
          peak_season_triple_reduction_eur?: number | null
          peak_season_triple_reduction_non_eur?: number | null
          supplements?: Json | null
          service_code?: string | null
          property_name?: string | null
          property_type?: string | null
          board_basis?: string | null
          supplier_id?: string | null
          supplier_name?: string | null
          contact_name?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          reservations_email?: string | null
          reservations_phone?: string | null
          low_season_from?: string | null
          low_season_to?: string | null
          high_season_from?: string | null
          high_season_to?: string | null
          peak_season_from?: string | null
          peak_season_to?: string | null
          peak_season_2_from?: string | null
          peak_season_2_to?: string | null
          single_rate_eur?: number | null
          double_rate_eur?: number | null
          triple_rate_eur?: number | null
          suite_rate_eur?: number | null
          single_rate_non_eur?: number | null
          double_rate_non_eur?: number | null
          triple_rate_non_eur?: number | null
          suite_rate_non_eur?: number | null
          high_season_single_eur?: number | null
          high_season_double_eur?: number | null
          high_season_triple_eur?: number | null
          high_season_suite_eur?: number | null
          high_season_single_non_eur?: number | null
          high_season_double_non_eur?: number | null
          high_season_triple_non_eur?: number | null
          high_season_suite_non_eur?: number | null
          peak_season_single_eur?: number | null
          peak_season_double_eur?: number | null
          peak_season_triple_eur?: number | null
          peak_season_suite_eur?: number | null
          peak_season_single_non_eur?: number | null
          peak_season_double_non_eur?: number | null
          peak_season_triple_non_eur?: number | null
          peak_season_suite_non_eur?: number | null
          rate_valid_from?: string | null
          rate_valid_to?: string | null
          notes?: string | null
          is_active?: boolean | null
          updated_at?: string | null
          hotel_id?: string | null
          star_rating?: number | null
          base_rate_eur?: number | null
          base_rate_non_eur?: number | null
          season?: string | null
          pp_double_eur?: number | null
          single_supp_eur?: number | null
          triple_red_eur?: number | null
          pp_double_non_eur?: number | null
          single_supp_non_eur?: number | null
          triple_red_non_eur?: number | null
          high_pp_double_eur?: number | null
          high_single_supp_eur?: number | null
          high_triple_red_eur?: number | null
          high_pp_double_non_eur?: number | null
          high_single_supp_non_eur?: number | null
          high_triple_red_non_eur?: number | null
          peak_pp_double_eur?: number | null
          peak_single_supp_eur?: number | null
          peak_triple_red_eur?: number | null
          peak_pp_double_non_eur?: number | null
          peak_single_supp_non_eur?: number | null
          peak_triple_red_non_eur?: number | null
          high_season_rate_eur?: number | null
          high_season_rate_non_eur?: number | null
          low_season_rate_eur?: number | null
          low_season_rate_non_eur?: number | null
          rate_currency?: string | null
          seasons?: Json | null
          property_id?: string | null
          is_preferred?: boolean
          zone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "accommodation_rates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accommodation_rates_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accommodation_rates_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "supplier_properties"
            referencedColumns: ["id"]
          },
        ]
      }
      action_intents: {
        Row: {
          id: string
          tenant_id: string
          agent_id: string | null
          agent_name: string | null
          kind: string
          target_table: string
          target_id: string
          payload: Json
          preview: Json
          target_fingerprint: string
          reason: string | null
          status: string
          decided_by: string | null
          decided_by_name: string | null
          decided_at: string | null
          decision_note: string | null
          edited: boolean
          edit_diff: Json | null
          executed_at: string | null
          result: Json | null
          error: string | null
          expires_at: string
          created_at: string
          updated_at: string
          notified_at: string | null
          task_id: string | null
          target_key: string
        }
        Insert: {
          id?: string
          tenant_id: string
          agent_id?: string | null
          agent_name?: string | null
          kind: string
          target_table: string
          target_id: string
          payload: Json
          preview: Json
          target_fingerprint: string
          reason?: string | null
          status?: string
          decided_by?: string | null
          decided_by_name?: string | null
          decided_at?: string | null
          decision_note?: string | null
          edited?: boolean
          edit_diff?: Json | null
          executed_at?: string | null
          result?: Json | null
          error?: string | null
          expires_at?: string
          created_at?: string
          updated_at?: string
          notified_at?: string | null
          task_id?: string | null
          target_key?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          agent_id?: string | null
          agent_name?: string | null
          kind?: string
          target_table?: string
          target_id?: string
          payload?: Json
          preview?: Json
          target_fingerprint?: string
          reason?: string | null
          status?: string
          decided_by?: string | null
          decided_by_name?: string | null
          decided_at?: string | null
          decision_note?: string | null
          edited?: boolean
          edit_diff?: Json | null
          executed_at?: string | null
          result?: Json | null
          error?: string | null
          expires_at?: string
          created_at?: string
          updated_at?: string
          notified_at?: string | null
          task_id?: string | null
          target_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "action_intents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "action_intents_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "action_intents_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_rates: {
        Row: {
          id: string
          tenant_id: string
          activity_name: string
          activity_category: string | null
          city: string | null
          base_rate_eur: number | null
          base_rate_non_eur: number | null
          created_at: string | null
          service_code: string | null
          activity_type: string | null
          duration: string | null
          pricing_type: string | null
          unit_label: string | null
          min_capacity: number | null
          max_capacity: number | null
          season: string | null
          rate_valid_from: string | null
          rate_valid_to: string | null
          supplier_id: string | null
          supplier_name: string | null
          notes: string | null
          is_active: boolean | null
          updated_at: string | null
          is_addon: boolean | null
          addon_note: string | null
          rate_currency: string | null
          tiers: Json | null
        }
        Insert: {
          id?: string
          tenant_id: string
          activity_name: string
          activity_category?: string | null
          city?: string | null
          base_rate_eur?: number | null
          base_rate_non_eur?: number | null
          created_at?: string | null
          service_code?: string | null
          activity_type?: string | null
          duration?: string | null
          pricing_type?: string | null
          unit_label?: string | null
          min_capacity?: number | null
          max_capacity?: number | null
          season?: string | null
          rate_valid_from?: string | null
          rate_valid_to?: string | null
          supplier_id?: string | null
          supplier_name?: string | null
          notes?: string | null
          is_active?: boolean | null
          updated_at?: string | null
          is_addon?: boolean | null
          addon_note?: string | null
          rate_currency?: string | null
          tiers?: Json | null
        }
        Update: {
          id?: string
          tenant_id?: string
          activity_name?: string
          activity_category?: string | null
          city?: string | null
          base_rate_eur?: number | null
          base_rate_non_eur?: number | null
          created_at?: string | null
          service_code?: string | null
          activity_type?: string | null
          duration?: string | null
          pricing_type?: string | null
          unit_label?: string | null
          min_capacity?: number | null
          max_capacity?: number | null
          season?: string | null
          rate_valid_from?: string | null
          rate_valid_to?: string | null
          supplier_id?: string | null
          supplier_name?: string | null
          notes?: string | null
          is_active?: boolean | null
          updated_at?: string | null
          is_addon?: boolean | null
          addon_note?: string | null
          rate_currency?: string | null
          tiers?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_rates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_rates_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_activity: {
        Row: {
          id: number
          tenant_id: string
          agent_id: string
          token_id: string
          method: string
          route: string
          scope: string | null
          status: number
          record_ids: string[] | null
          duration_ms: number | null
          at: string
        }
        Insert: {
          id?: number
          tenant_id: string
          agent_id: string
          token_id: string
          method: string
          route: string
          scope?: string | null
          status: number
          record_ids?: string[] | null
          duration_ms?: number | null
          at?: string
        }
        Update: {
          id?: number
          tenant_id?: string
          agent_id?: string
          token_id?: string
          method?: string
          route?: string
          scope?: string | null
          status?: number
          record_ids?: string[] | null
          duration_ms?: number | null
          at?: string
        }
        Relationships: []
      }
      agent_idempotency: {
        Row: {
          token_id: string
          key: string
          request_hash: string
          status_code: number | null
          response: Json | null
          created_at: string
        }
        Insert: {
          token_id: string
          key: string
          request_hash: string
          status_code?: number | null
          response?: Json | null
          created_at?: string
        }
        Update: {
          token_id?: string
          key?: string
          request_hash?: string
          status_code?: number | null
          response?: Json | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_idempotency_token_id_fkey"
            columns: ["token_id"]
            isOneToOne: false
            referencedRelation: "agent_tokens"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_memory: {
        Row: {
          id: string
          tenant_id: string
          memory_type: string
          subject_id: string | null
          subject_type: string | null
          subject_name: string | null
          content: string
          confidence: number | null
          observation_count: number | null
          expires_at: string | null
          created_at: string | null
          updated_at: string | null
          last_accessed_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          memory_type: string
          subject_id?: string | null
          subject_type?: string | null
          subject_name?: string | null
          content: string
          confidence?: number | null
          observation_count?: number | null
          expires_at?: string | null
          created_at?: string | null
          updated_at?: string | null
          last_accessed_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          memory_type?: string
          subject_id?: string | null
          subject_type?: string | null
          subject_name?: string | null
          content?: string
          confidence?: number | null
          observation_count?: number | null
          expires_at?: string | null
          created_at?: string | null
          updated_at?: string | null
          last_accessed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_memory_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_runs: {
        Row: {
          id: string
          tenant_id: string
          agent_type: string
          triggered_by: string | null
          input_summary: string | null
          output_summary: string | null
          tokens_used: number | null
          duration_ms: number | null
          status: string | null
          itinerary_id: string | null
          memories_injected: number | null
          created_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          agent_type: string
          triggered_by?: string | null
          input_summary?: string | null
          output_summary?: string | null
          tokens_used?: number | null
          duration_ms?: number | null
          status?: string | null
          itinerary_id?: string | null
          memories_injected?: number | null
          created_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          agent_type?: string
          triggered_by?: string | null
          input_summary?: string | null
          output_summary?: string | null
          tokens_used?: number | null
          duration_ms?: number | null
          status?: string | null
          itinerary_id?: string | null
          memories_injected?: number | null
          created_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_runs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_runs_itinerary_id_fkey"
            columns: ["itinerary_id"]
            isOneToOne: false
            referencedRelation: "itineraries"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_task_runs: {
        Row: {
          id: string
          tenant_id: string
          agent_id: string
          task_id: string | null
          trigger: string
          started_by: string | null
          status: string
          model: string | null
          steps: Json
          input_tokens: number
          output_tokens: number
          summary: string | null
          error: string | null
          started_at: string
          ended_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          agent_id: string
          task_id?: string | null
          trigger: string
          started_by?: string | null
          status?: string
          model?: string | null
          steps?: Json
          input_tokens?: number
          output_tokens?: number
          summary?: string | null
          error?: string | null
          started_at?: string
          ended_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          agent_id?: string
          task_id?: string | null
          trigger?: string
          started_by?: string | null
          status?: string
          model?: string | null
          steps?: Json
          input_tokens?: number
          output_tokens?: number
          summary?: string | null
          error?: string | null
          started_at?: string
          ended_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_task_runs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_task_runs_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_task_runs_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_tokens: {
        Row: {
          id: string
          tenant_id: string
          agent_id: string
          prefix: string
          token_hash: string
          scopes: string[]
          expires_at: string
          last_used_at: string | null
          revoked_at: string | null
          created_by: string | null
          created_at: string
          run_id: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          agent_id: string
          prefix: string
          token_hash: string
          scopes: string[]
          expires_at: string
          last_used_at?: string | null
          revoked_at?: string | null
          created_by?: string | null
          created_at?: string
          run_id?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          agent_id?: string
          prefix?: string
          token_hash?: string
          scopes?: string[]
          expires_at?: string
          last_used_at?: string | null
          revoked_at?: string | null
          created_by?: string | null
          created_at?: string
          run_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_tokens_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_tokens_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_tokens_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "agent_task_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      agents: {
        Row: {
          id: string
          tenant_id: string
          name: string
          description: string | null
          preset: string | null
          status: string
          created_by: string | null
          created_at: string
          updated_at: string
          removed_at: string | null
          removed_by: string | null
          runs_in_autoura: boolean
          scopes: string[] | null
          instructions: string | null
          daily_run_limit: number
        }
        Insert: {
          id: string
          tenant_id: string
          name: string
          description?: string | null
          preset?: string | null
          status?: string
          created_by?: string | null
          created_at?: string
          updated_at?: string
          removed_at?: string | null
          removed_by?: string | null
          runs_in_autoura?: boolean
          scopes?: string[] | null
          instructions?: string | null
          daily_run_limit?: number
        }
        Update: {
          id?: string
          tenant_id?: string
          name?: string
          description?: string | null
          preset?: string | null
          status?: string
          created_by?: string | null
          created_at?: string
          updated_at?: string
          removed_at?: string | null
          removed_by?: string | null
          runs_in_autoura?: boolean
          scopes?: string[] | null
          instructions?: string | null
          daily_run_limit?: number
        }
        Relationships: [
          {
            foreignKeyName: "agents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      airport_staff: {
        Row: {
          id: string
          tenant_id: string
          name: string
          role: string | null
          airport_location: string
          phone: string
          whatsapp: string | null
          email: string | null
          languages: string[] | null
          shift_times: string | null
          emergency_contact: string | null
          notes: string | null
          is_active: boolean | null
          created_at: string | null
          updated_at: string | null
          team_member_id: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          name: string
          role?: string | null
          airport_location: string
          phone: string
          whatsapp?: string | null
          email?: string | null
          languages?: string[] | null
          shift_times?: string | null
          emergency_contact?: string | null
          notes?: string | null
          is_active?: boolean | null
          created_at?: string | null
          updated_at?: string | null
          team_member_id?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          name?: string
          role?: string | null
          airport_location?: string
          phone?: string
          whatsapp?: string | null
          email?: string | null
          languages?: string[] | null
          shift_times?: string | null
          emergency_contact?: string | null
          notes?: string | null
          is_active?: boolean | null
          created_at?: string | null
          updated_at?: string | null
          team_member_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "airport_staff_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "airport_staff_team_member_id_fkey"
            columns: ["team_member_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      airport_staff_rates: {
        Row: {
          id: string
          tenant_id: string | null
          service_code: string | null
          airport_code: string
          service_type: string
          direction: string | null
          rate_eur: number
          description: string | null
          notes: string | null
          is_active: boolean | null
          created_at: string | null
          updated_at: string | null
          airport_name: string | null
          supplier_name: string | null
          rate_currency: string | null
          supplier_id: string | null
          pricing_type: string
          max_capacity: number | null
        }
        Insert: {
          id?: string
          tenant_id?: string | null
          service_code?: string | null
          airport_code: string
          service_type?: string
          direction?: string | null
          rate_eur?: number
          description?: string | null
          notes?: string | null
          is_active?: boolean | null
          created_at?: string | null
          updated_at?: string | null
          airport_name?: string | null
          supplier_name?: string | null
          rate_currency?: string | null
          supplier_id?: string | null
          pricing_type?: string
          max_capacity?: number | null
        }
        Update: {
          id?: string
          tenant_id?: string | null
          service_code?: string | null
          airport_code?: string
          service_type?: string
          direction?: string | null
          rate_eur?: number
          description?: string | null
          notes?: string | null
          is_active?: boolean | null
          created_at?: string | null
          updated_at?: string | null
          airport_name?: string | null
          supplier_name?: string | null
          rate_currency?: string | null
          supplier_id?: string | null
          pricing_type?: string
          max_capacity?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "airport_staff_rates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "airport_staff_rates_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      attraction_aliases: {
        Row: {
          id: string
          tenant_id: string
          alias: string
          canonical: string
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          alias: string
          canonical: string
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          alias?: string
          canonical?: string
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attraction_aliases_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      b2b_partner_pricing: {
        Row: {
          id: string
          partner_id: string
          variation_id: string
          margin_percent_override: number | null
          fixed_price_per_pax: number | null
          price_1_pax: number | null
          price_2_pax: number | null
          price_3_pax: number | null
          price_4_pax: number | null
          price_5_pax: number | null
          price_6_pax: number | null
          price_7_plus_pax: number | null
          valid_from: string | null
          valid_to: string | null
          is_active: boolean | null
          created_at: string | null
          updated_at: string | null
          tenant_id: string | null
        }
        Insert: {
          id?: string
          partner_id: string
          variation_id: string
          margin_percent_override?: number | null
          fixed_price_per_pax?: number | null
          price_1_pax?: number | null
          price_2_pax?: number | null
          price_3_pax?: number | null
          price_4_pax?: number | null
          price_5_pax?: number | null
          price_6_pax?: number | null
          price_7_plus_pax?: number | null
          valid_from?: string | null
          valid_to?: string | null
          is_active?: boolean | null
          created_at?: string | null
          updated_at?: string | null
          tenant_id?: string | null
        }
        Update: {
          id?: string
          partner_id?: string
          variation_id?: string
          margin_percent_override?: number | null
          fixed_price_per_pax?: number | null
          price_1_pax?: number | null
          price_2_pax?: number | null
          price_3_pax?: number | null
          price_4_pax?: number | null
          price_5_pax?: number | null
          price_6_pax?: number | null
          price_7_plus_pax?: number | null
          valid_from?: string | null
          valid_to?: string | null
          is_active?: boolean | null
          created_at?: string | null
          updated_at?: string | null
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "b2b_partner_pricing_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      b2b_partners: {
        Row: {
          id: string
          partner_code: string
          company_name: string
          contact_name: string | null
          email: string | null
          phone: string | null
          address: string | null
          city: string | null
          country: string | null
          partner_type: string | null
          commission_percent: number | null
          payment_terms: string | null
          default_margin_percent: number | null
          is_active: boolean | null
          status: string | null
          notes: string | null
          created_at: string | null
          updated_at: string | null
          tenant_id: string
          currency: string | null
          show_net_rates: boolean | null
          show_cost_breakdown: boolean | null
          pricing_model: string | null
          credit_limit: number | null
          created_by: string | null
        }
        Insert: {
          id?: string
          partner_code: string
          company_name: string
          contact_name?: string | null
          email?: string | null
          phone?: string | null
          address?: string | null
          city?: string | null
          country?: string | null
          partner_type?: string | null
          commission_percent?: number | null
          payment_terms?: string | null
          default_margin_percent?: number | null
          is_active?: boolean | null
          status?: string | null
          notes?: string | null
          created_at?: string | null
          updated_at?: string | null
          tenant_id: string
          currency?: string | null
          show_net_rates?: boolean | null
          show_cost_breakdown?: boolean | null
          pricing_model?: string | null
          credit_limit?: number | null
          created_by?: string | null
        }
        Update: {
          id?: string
          partner_code?: string
          company_name?: string
          contact_name?: string | null
          email?: string | null
          phone?: string | null
          address?: string | null
          city?: string | null
          country?: string | null
          partner_type?: string | null
          commission_percent?: number | null
          payment_terms?: string | null
          default_margin_percent?: number | null
          is_active?: boolean | null
          status?: string | null
          notes?: string | null
          created_at?: string | null
          updated_at?: string | null
          tenant_id?: string
          currency?: string | null
          show_net_rates?: boolean | null
          show_cost_breakdown?: boolean | null
          pricing_model?: string | null
          credit_limit?: number | null
          created_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "b2b_partners_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      b2b_quotes: {
        Row: {
          id: string
          tenant_id: string
          itinerary_id: string | null
          partner_id: string | null
          quote_number: string
          tier: string
          tour_leader_included: boolean
          currency: string
          ppd_accommodation: number
          ppd_cruise: number
          single_supplement: number
          fixed_transport: number
          fixed_guide: number
          fixed_other: number
          pp_entrance_fees: number
          pp_meals: number
          pp_tips: number
          pp_domestic_flights: number
          pricing_table: Json
          tour_leader_cost: number | null
          status: string
          valid_from: string | null
          valid_until: string | null
          season: string | null
          pdf_url: string | null
          internal_notes: string | null
          terms_and_conditions: string | null
          created_at: string | null
          updated_at: string | null
          version: number | null
          last_modified_by: string | null
          last_modified_at: string | null
          pdf_generated_at: string | null
          variation_id: string | null
          trip_name: string | null
          client_name: string | null
          client_email: string | null
          client_phone: string | null
          client_nationality: string | null
          travel_date: string | null
          num_adults: number | null
          num_children: number | null
          is_eur_passport: boolean | null
          services_snapshot: Json | null
          total_cost: number | null
          margin_percent: number | null
          markup_rules: Json | null
          margin_amount: number | null
          selling_price: number | null
          price_per_person: number | null
          source: string | null
          notes: string | null
          converted_to_itinerary_id: string | null
          converted_at: string | null
          created_by: string | null
          guide_grade: string | null
          guide_mode: string | null
          agent_id: string | null
          agent_name: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          itinerary_id?: string | null
          partner_id?: string | null
          quote_number: string
          tier?: string
          tour_leader_included?: boolean
          currency?: string
          ppd_accommodation?: number
          ppd_cruise?: number
          single_supplement?: number
          fixed_transport?: number
          fixed_guide?: number
          fixed_other?: number
          pp_entrance_fees?: number
          pp_meals?: number
          pp_tips?: number
          pp_domestic_flights?: number
          pricing_table: Json
          tour_leader_cost?: number | null
          status?: string
          valid_from?: string | null
          valid_until?: string | null
          season?: string | null
          pdf_url?: string | null
          internal_notes?: string | null
          terms_and_conditions?: string | null
          created_at?: string | null
          updated_at?: string | null
          version?: number | null
          last_modified_by?: string | null
          last_modified_at?: string | null
          pdf_generated_at?: string | null
          variation_id?: string | null
          trip_name?: string | null
          client_name?: string | null
          client_email?: string | null
          client_phone?: string | null
          client_nationality?: string | null
          travel_date?: string | null
          num_adults?: number | null
          num_children?: number | null
          is_eur_passport?: boolean | null
          services_snapshot?: Json | null
          total_cost?: number | null
          margin_percent?: number | null
          markup_rules?: Json | null
          margin_amount?: number | null
          selling_price?: number | null
          price_per_person?: number | null
          source?: string | null
          notes?: string | null
          converted_to_itinerary_id?: string | null
          converted_at?: string | null
          created_by?: string | null
          guide_grade?: string | null
          guide_mode?: string | null
          agent_id?: string | null
          agent_name?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          itinerary_id?: string | null
          partner_id?: string | null
          quote_number?: string
          tier?: string
          tour_leader_included?: boolean
          currency?: string
          ppd_accommodation?: number
          ppd_cruise?: number
          single_supplement?: number
          fixed_transport?: number
          fixed_guide?: number
          fixed_other?: number
          pp_entrance_fees?: number
          pp_meals?: number
          pp_tips?: number
          pp_domestic_flights?: number
          pricing_table?: Json
          tour_leader_cost?: number | null
          status?: string
          valid_from?: string | null
          valid_until?: string | null
          season?: string | null
          pdf_url?: string | null
          internal_notes?: string | null
          terms_and_conditions?: string | null
          created_at?: string | null
          updated_at?: string | null
          version?: number | null
          last_modified_by?: string | null
          last_modified_at?: string | null
          pdf_generated_at?: string | null
          variation_id?: string | null
          trip_name?: string | null
          client_name?: string | null
          client_email?: string | null
          client_phone?: string | null
          client_nationality?: string | null
          travel_date?: string | null
          num_adults?: number | null
          num_children?: number | null
          is_eur_passport?: boolean | null
          services_snapshot?: Json | null
          total_cost?: number | null
          margin_percent?: number | null
          markup_rules?: Json | null
          margin_amount?: number | null
          selling_price?: number | null
          price_per_person?: number | null
          source?: string | null
          notes?: string | null
          converted_to_itinerary_id?: string | null
          converted_at?: string | null
          created_by?: string | null
          guide_grade?: string | null
          guide_mode?: string | null
          agent_id?: string | null
          agent_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "b2b_quotes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_quotes_itinerary_id_fkey"
            columns: ["itinerary_id"]
            isOneToOne: false
            referencedRelation: "itineraries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_quotes_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "b2b_partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_quotes_variation_id_fkey"
            columns: ["variation_id"]
            isOneToOne: false
            referencedRelation: "tour_variations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_quotes_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
        ]
      }
      b2c_quotes: {
        Row: {
          agent_id: string | null
          agent_name: string | null
          customer_language: string
          sale: Json | null
          main_fingerprint: string | null
          variant_choices: Json | null
          variant_of: string | null
          without_hotels_of: string | null
          child_prices: Json | null
          id: string
          tenant_id: string
          itinerary_id: string | null
          client_id: string | null
          quote_number: string
          num_travelers: number
          tier: string
          total_cost: number
          margin_percent: number
          selling_price: number
          price_per_person: number
          currency: string
          deposit_pay_link: string | null
          cost_breakdown: Json | null
          status: string
          valid_until: string | null
          sent_via: string | null
          sent_at: string | null
          viewed_at: string | null
          pdf_url: string | null
          internal_notes: string | null
          client_notes: string | null
          created_at: string | null
          updated_at: string | null
          version: number | null
          last_modified_by: string | null
          last_modified_at: string | null
          pdf_generated_at: string | null
          created_by: string | null
          season_name: string | null
          season_percent: number
          season_premium: number
          send_parts: Json
          sent_parts: string | null
        }
        Insert: {
          agent_id?: string | null
          agent_name?: string | null
          customer_language?: string
          sale?: Json | null
          main_fingerprint?: string | null
          variant_choices?: Json | null
          variant_of?: string | null
          without_hotels_of?: string | null
          child_prices?: Json | null
          id?: string
          tenant_id: string
          itinerary_id?: string | null
          client_id?: string | null
          quote_number: string
          num_travelers?: number
          tier?: string
          total_cost: number
          margin_percent: number
          selling_price: number
          price_per_person: number
          currency?: string
          deposit_pay_link?: string | null
          cost_breakdown?: Json | null
          status?: string
          valid_until?: string | null
          sent_via?: string | null
          sent_at?: string | null
          viewed_at?: string | null
          pdf_url?: string | null
          internal_notes?: string | null
          client_notes?: string | null
          created_at?: string | null
          updated_at?: string | null
          version?: number | null
          last_modified_by?: string | null
          last_modified_at?: string | null
          pdf_generated_at?: string | null
          created_by?: string | null
          season_name?: string | null
          season_percent?: number
          season_premium?: number
          send_parts?: Json
          sent_parts?: string | null
        }
        Update: {
          agent_id?: string | null
          agent_name?: string | null
          customer_language?: string
          sale?: Json | null
          main_fingerprint?: string | null
          variant_choices?: Json | null
          variant_of?: string | null
          without_hotels_of?: string | null
          child_prices?: Json | null
          id?: string
          tenant_id?: string
          itinerary_id?: string | null
          client_id?: string | null
          quote_number?: string
          num_travelers?: number
          tier?: string
          total_cost?: number
          margin_percent?: number
          selling_price?: number
          price_per_person?: number
          currency?: string
          deposit_pay_link?: string | null
          cost_breakdown?: Json | null
          status?: string
          valid_until?: string | null
          sent_via?: string | null
          sent_at?: string | null
          viewed_at?: string | null
          pdf_url?: string | null
          internal_notes?: string | null
          client_notes?: string | null
          created_at?: string | null
          updated_at?: string | null
          version?: number | null
          last_modified_by?: string | null
          last_modified_at?: string | null
          pdf_generated_at?: string | null
          created_by?: string | null
          season_name?: string | null
          season_percent?: number
          season_premium?: number
          send_parts?: Json
          sent_parts?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "b2c_quotes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2c_quotes_itinerary_id_fkey"
            columns: ["itinerary_id"]
            isOneToOne: false
            referencedRelation: "itineraries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2c_quotes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_invoices: {
        Row: {
          id: string
          tenant_id: string
          subscription_id: string
          stripe_invoice_id: string
          stripe_payment_intent_id: string | null
          invoice_number: string | null
          amount_due: number
          amount_paid: number | null
          currency: string
          tax: number | null
          total: number
          status: string
          invoice_date: string
          due_date: string | null
          paid_at: string | null
          invoice_pdf_url: string | null
          hosted_invoice_url: string | null
          line_items: Json | null
          created_at: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          subscription_id: string
          stripe_invoice_id: string
          stripe_payment_intent_id?: string | null
          invoice_number?: string | null
          amount_due: number
          amount_paid?: number | null
          currency?: string
          tax?: number | null
          total: number
          status: string
          invoice_date: string
          due_date?: string | null
          paid_at?: string | null
          invoice_pdf_url?: string | null
          hosted_invoice_url?: string | null
          line_items?: Json | null
          created_at?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          subscription_id?: string
          stripe_invoice_id?: string
          stripe_payment_intent_id?: string | null
          invoice_number?: string | null
          amount_due?: number
          amount_paid?: number | null
          currency?: string
          tax?: number | null
          total?: number
          status?: string
          invoice_date?: string
          due_date?: string | null
          paid_at?: string | null
          invoice_pdf_url?: string | null
          hosted_invoice_url?: string | null
          line_items?: Json | null
          created_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "billing_invoices_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_invoices_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "tenant_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_posts: {
        Row: {
          id: string
          slug: string
          language: string
          title: string
          excerpt: string | null
          body_html: string
          cover_image_url: string | null
          author_name: string | null
          tags: string[]
          status: string
          published_at: string | null
          created_by: string | null
          created_at: string
          updated_at: string
          cover_image_alt: string | null
          seo_description: string | null
        }
        Insert: {
          id?: string
          slug: string
          language?: string
          title: string
          excerpt?: string | null
          body_html?: string
          cover_image_url?: string | null
          author_name?: string | null
          tags?: string[]
          status?: string
          published_at?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
          cover_image_alt?: string | null
          seo_description?: string | null
        }
        Update: {
          id?: string
          slug?: string
          language?: string
          title?: string
          excerpt?: string | null
          body_html?: string
          cover_image_url?: string | null
          author_name?: string | null
          tags?: string[]
          status?: string
          published_at?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
          cover_image_alt?: string | null
          seo_description?: string | null
        }
        Relationships: []
      }
      booking_change_requests: {
        Row: {
          id: string
          tenant_id: string
          booking_id: string
          kind: string
          requested_count: number
          note: string | null
          requested_via: string
          status: string
          created_at: string
          resolved_at: string | null
          resolved_by: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          booking_id: string
          kind?: string
          requested_count: number
          note?: string | null
          requested_via?: string
          status?: string
          created_at?: string
          resolved_at?: string | null
          resolved_by?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          booking_id?: string
          kind?: string
          requested_count?: number
          note?: string | null
          requested_via?: string
          status?: string
          created_at?: string
          resolved_at?: string | null
          resolved_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "booking_change_requests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_change_requests_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_extra_suggestions: {
        Row: {
          id: string
          tenant_id: string
          booking_id: string
          channel: string
          conversation_id: string
          source_message_id: string
          title: string
          words: string
          agreed: boolean
          extra_id: string | null
          status: string
          resolved_by: string | null
          resolved_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          booking_id: string
          channel: string
          conversation_id: string
          source_message_id: string
          title: string
          words: string
          agreed?: boolean
          extra_id?: string | null
          status?: string
          resolved_by?: string | null
          resolved_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          booking_id?: string
          channel?: string
          conversation_id?: string
          source_message_id?: string
          title?: string
          words?: string
          agreed?: boolean
          extra_id?: string | null
          status?: string
          resolved_by?: string | null
          resolved_at?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_extra_suggestions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_extra_suggestions_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_extra_suggestions_extra_id_fkey"
            columns: ["extra_id"]
            isOneToOne: false
            referencedRelation: "booking_extras"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_extras: {
        Row: {
          id: string
          tenant_id: string
          booking_id: string
          passenger_id: string | null
          kind: string
          title: string
          description: string | null
          quantity: number
          unit_price: number | null
          currency: string | null
          supplier_cost: number | null
          supplier_currency: string | null
          supplier_id: string | null
          source_kind: string | null
          source_id: string | null
          replaces_service_id: string | null
          status: string
          requested_via: string
          from_chat: Json | null
          supplier_line_id: string | null
          created_at: string
          created_by: string | null
          priced_at: string | null
          confirmed_at: string | null
          confirmed_by: string | null
          resolved_at: string | null
          invoiced_at: string | null
          invoice_id: string | null
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          booking_id: string
          passenger_id?: string | null
          kind?: string
          title: string
          description?: string | null
          quantity?: number
          unit_price?: number | null
          currency?: string | null
          supplier_cost?: number | null
          supplier_currency?: string | null
          supplier_id?: string | null
          source_kind?: string | null
          source_id?: string | null
          replaces_service_id?: string | null
          status?: string
          requested_via?: string
          from_chat?: Json | null
          supplier_line_id?: string | null
          created_at?: string
          created_by?: string | null
          priced_at?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          resolved_at?: string | null
          invoiced_at?: string | null
          invoice_id?: string | null
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          booking_id?: string
          passenger_id?: string | null
          kind?: string
          title?: string
          description?: string | null
          quantity?: number
          unit_price?: number | null
          currency?: string | null
          supplier_cost?: number | null
          supplier_currency?: string | null
          supplier_id?: string | null
          source_kind?: string | null
          source_id?: string | null
          replaces_service_id?: string | null
          status?: string
          requested_via?: string
          from_chat?: Json | null
          supplier_line_id?: string | null
          created_at?: string
          created_by?: string | null
          priced_at?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          resolved_at?: string | null
          invoiced_at?: string | null
          invoice_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_extras_supplier_line_id_fkey"
            columns: ["supplier_line_id"]
            isOneToOne: false
            referencedRelation: "booking_supplier_status"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_extras_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_extras_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_extras_passenger_id_fkey"
            columns: ["passenger_id"]
            isOneToOne: false
            referencedRelation: "booking_passengers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_extras_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_extras_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_passenger_documents: {
        Row: {
          id: string
          tenant_id: string
          booking_id: string
          passenger_id: string
          kind: string
          label: string | null
          storage_path: string
          mime_type: string
          size_bytes: number
          original_filename: string | null
          uploaded_at: string
          uploaded_via: string
          purge_after: string | null
          purged_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          booking_id: string
          passenger_id: string
          kind?: string
          label?: string | null
          storage_path: string
          mime_type: string
          size_bytes: number
          original_filename?: string | null
          uploaded_at?: string
          uploaded_via?: string
          purge_after?: string | null
          purged_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          booking_id?: string
          passenger_id?: string
          kind?: string
          label?: string | null
          storage_path?: string
          mime_type?: string
          size_bytes?: number
          original_filename?: string | null
          uploaded_at?: string
          uploaded_via?: string
          purge_after?: string | null
          purged_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "booking_passenger_documents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_passenger_documents_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_passenger_documents_passenger_id_fkey"
            columns: ["passenger_id"]
            isOneToOne: false
            referencedRelation: "booking_passengers"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_flights: {
        Row: {
          id: string
          tenant_id: string
          booking_id: string
          direction: string
          flight_number: string | null
          flight_date: string | null
          flight_time: string | null
          airport: string | null
          note: string | null
          entered_via: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          booking_id: string
          direction: string
          flight_number?: string | null
          flight_date?: string | null
          flight_time?: string | null
          airport?: string | null
          note?: string | null
          entered_via: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          booking_id?: string
          direction?: string
          flight_number?: string | null
          flight_date?: string | null
          flight_time?: string | null
          airport?: string | null
          note?: string | null
          entered_via?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_flights_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_flights_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_cash_links: {
        Row: {
          booking_id: string
          created_at: string
          created_by: string | null
          holder_name: string
          holder_role: string
          id: string
          revoked_at: string | null
          tenant_id: string
          token: string
        }
        Insert: {
          booking_id: string
          created_at?: string
          created_by?: string | null
          holder_name: string
          holder_role: string
          id?: string
          revoked_at?: string | null
          tenant_id: string
          token: string
        }
        Update: {
          booking_id?: string
          created_at?: string
          created_by?: string | null
          holder_name?: string
          holder_role?: string
          id?: string
          revoked_at?: string | null
          tenant_id?: string
          token?: string
        }
        Relationships: []
      }
      trip_cash_floats: {
        Row: {
          id: string
          tenant_id: string
          booking_id: string
          holder_role: string
          holder_name: string
          holder_phone: string | null
          currency: string
          planned: number
          given: number
          given_on: string | null
          given_by: string | null
          settle_how: string | null
          settle_amount: number | null
          settled_at: string | null
          settled_by: string | null
          note: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          booking_id: string
          holder_role: string
          holder_name: string
          holder_phone?: string | null
          currency: string
          planned?: number
          given?: number
          given_on?: string | null
          given_by?: string | null
          settle_how?: string | null
          settle_amount?: number | null
          settled_at?: string | null
          settled_by?: string | null
          note?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          booking_id?: string
          holder_role?: string
          holder_name?: string
          holder_phone?: string | null
          currency?: string
          planned?: number
          given?: number
          given_on?: string | null
          given_by?: string | null
          settle_how?: string | null
          settle_amount?: number | null
          settled_at?: string | null
          settled_by?: string | null
          note?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_cash_floats_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_cash_floats_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_cash_spends: {
        Row: {
          whatsapp_message_id: string | null
          id: string
          tenant_id: string
          float_id: string
          booking_id: string
          spent_on: string
          description: string
          amount: number
          itinerary_service_id: string | null
          receipt_path: string | null
          receipt_type: string | null
          expense_id: string | null
          entered_via: string
          status: string
          entered_by: string | null
          created_at: string
        }
        Insert: {
          whatsapp_message_id?: string | null
          id?: string
          tenant_id: string
          float_id: string
          booking_id: string
          spent_on: string
          description: string
          amount: number
          itinerary_service_id?: string | null
          receipt_path?: string | null
          receipt_type?: string | null
          expense_id?: string | null
          entered_via?: string
          status?: string
          entered_by?: string | null
          created_at?: string
        }
        Update: {
          whatsapp_message_id?: string | null
          id?: string
          tenant_id?: string
          float_id?: string
          booking_id?: string
          spent_on?: string
          description?: string
          amount?: number
          itinerary_service_id?: string | null
          receipt_path?: string | null
          receipt_type?: string | null
          expense_id?: string | null
          entered_via?: string
          status?: string
          entered_by?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_cash_spends_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_cash_spends_float_id_fkey"
            columns: ["float_id"]
            isOneToOne: false
            referencedRelation: "trip_cash_floats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_cash_spends_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_cash_spends_itinerary_service_id_fkey"
            columns: ["itinerary_service_id"]
            isOneToOne: false
            referencedRelation: "itinerary_services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_cash_spends_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "expenses"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_payments: {
        Row: {
          id: string
          tenant_id: string
          supplier_id: string | null
          supplier_name: string
          currency: string
          amount: number
          paid_on: string
          method: string
          reference: string | null
          note: string | null
          proof_path: string | null
          proof_type: string | null
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          supplier_id?: string | null
          supplier_name: string
          currency: string
          amount: number
          paid_on: string
          method: string
          reference?: string | null
          note?: string | null
          proof_path?: string | null
          proof_type?: string | null
          created_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          supplier_id?: string | null
          supplier_name?: string
          currency?: string
          amount?: number
          paid_on?: string
          method?: string
          reference?: string | null
          note?: string | null
          proof_path?: string | null
          proof_type?: string | null
          created_by?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_payments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payments_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_payment_lines: {
        Row: {
          payment_id: string
          line_id: string
          tenant_id: string
          amount: number
        }
        Insert: {
          payment_id: string
          line_id: string
          tenant_id: string
          amount: number
        }
        Update: {
          payment_id?: string
          line_id?: string
          tenant_id?: string
          amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "supplier_payment_lines_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "supplier_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payment_lines_line_id_fkey"
            columns: ["line_id"]
            isOneToOne: false
            referencedRelation: "booking_supplier_status"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payment_lines_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_check_states: {
        Row: {
          booking_id: string
          tenant_id: string
          problems: Json
          checked_at: string
        }
        Insert: {
          booking_id: string
          tenant_id: string
          problems?: Json
          checked_at?: string
        }
        Update: {
          booking_id?: string
          tenant_id?: string
          problems?: Json
          checked_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_check_states_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_check_states_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_passengers: {
        Row: {
          room_no: number | null
          room_kind: string | null
          id: string
          tenant_id: string
          booking_id: string
          title: string | null
          first_name: string
          last_name: string
          full_name: string | null
          date_of_birth: string | null
          gender: string | null
          nationality: string | null
          email: string | null
          phone: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          passport_number: string | null
          passport_expiry: string | null
          passport_issuing_country: string | null
          visa_required: boolean | null
          passenger_type: string
          is_lead_passenger: boolean | null
          room_type: string | null
          roommate_id: string | null
          meal_preference: string | null
          mobility_requirements: string | null
          medical_conditions: string | null
          special_requests: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          room_no?: number | null
          room_kind?: string | null
          id?: string
          tenant_id: string
          booking_id: string
          title?: string | null
          first_name: string
          last_name: string
          full_name?: string | null
          date_of_birth?: string | null
          gender?: string | null
          nationality?: string | null
          email?: string | null
          phone?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          passport_number?: string | null
          passport_expiry?: string | null
          passport_issuing_country?: string | null
          visa_required?: boolean | null
          passenger_type?: string
          is_lead_passenger?: boolean | null
          room_type?: string | null
          roommate_id?: string | null
          meal_preference?: string | null
          mobility_requirements?: string | null
          medical_conditions?: string | null
          special_requests?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          room_no?: number | null
          room_kind?: string | null
          id?: string
          tenant_id?: string
          booking_id?: string
          title?: string | null
          first_name?: string
          last_name?: string
          full_name?: string | null
          date_of_birth?: string | null
          gender?: string | null
          nationality?: string | null
          email?: string | null
          phone?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          passport_number?: string | null
          passport_expiry?: string | null
          passport_issuing_country?: string | null
          visa_required?: boolean | null
          passenger_type?: string
          is_lead_passenger?: boolean | null
          room_type?: string | null
          roommate_id?: string | null
          meal_preference?: string | null
          mobility_requirements?: string | null
          medical_conditions?: string | null
          special_requests?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_passengers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_passengers_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_passengers_roommate_id_fkey"
            columns: ["roommate_id"]
            isOneToOne: false
            referencedRelation: "booking_passengers"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_payments: {
        Row: {
          id: string
          tenant_id: string
          booking_id: string
          payment_number: string
          amount: number
          currency: string
          payment_type: string
          payment_method: string | null
          status: string
          payment_date: string | null
          due_date: string | null
          cleared_date: string | null
          refund_date: string | null
          transaction_reference: string | null
          invoice_number: string | null
          receipt_number: string | null
          bank_name: string | null
          account_last4: string | null
          notes: string | null
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          booking_id: string
          payment_number: string
          amount: number
          currency?: string
          payment_type?: string
          payment_method?: string | null
          status?: string
          payment_date?: string | null
          due_date?: string | null
          cleared_date?: string | null
          refund_date?: string | null
          transaction_reference?: string | null
          invoice_number?: string | null
          receipt_number?: string | null
          bank_name?: string | null
          account_last4?: string | null
          notes?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          booking_id?: string
          payment_number?: string
          amount?: number
          currency?: string
          payment_type?: string
          payment_method?: string | null
          status?: string
          payment_date?: string | null
          due_date?: string | null
          cleared_date?: string | null
          refund_date?: string | null
          transaction_reference?: string | null
          invoice_number?: string | null
          receipt_number?: string | null
          bank_name?: string | null
          account_last4?: string | null
          notes?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_payments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_payments_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_portal_links: {
        Row: {
          id: string
          tenant_id: string
          booking_id: string
          passenger_id: string | null
          token: string
          created_by: string | null
          created_at: string
          revoked_at: string | null
          expires_at: string | null
          last_sent_at: string | null
          form_locked: boolean
        }
        Insert: {
          id?: string
          tenant_id: string
          booking_id: string
          passenger_id?: string | null
          token: string
          created_by?: string | null
          created_at?: string
          revoked_at?: string | null
          expires_at?: string | null
          last_sent_at?: string | null
          form_locked?: boolean
        }
        Update: {
          id?: string
          tenant_id?: string
          booking_id?: string
          passenger_id?: string | null
          token?: string
          created_by?: string | null
          created_at?: string
          revoked_at?: string | null
          expires_at?: string | null
          last_sent_at?: string | null
          form_locked?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "booking_portal_links_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_portal_links_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_portal_links_passenger_id_fkey"
            columns: ["passenger_id"]
            isOneToOne: false
            referencedRelation: "booking_passengers"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_supplier_status: {
        Row: {
          rooming_sent_at: string | null
          rooming_sent_hash: string | null
          pay_settled_at: string | null
          pay_due_on: string | null
          id: string
          tenant_id: string
          booking_id: string
          supplier_id: string | null
          supplier_type: string
          supplier_name: string
          service_description: string | null
          service_date: string | null
          contact_name: string | null
          contact_email: string | null
          contact_phone: string | null
          quoted_cost: number | null
          confirmed_cost: number | null
          confirmation_number: string | null
          confirmation_notes: string | null
          status: string | null
          confirmed_at: string | null
          created_at: string | null
          updated_at: string | null
          itinerary_service_id: string | null
          service_time: string | null
          pickup_location: string | null
          dropoff_location: string | null
          pax: number | null
          cost_currency: string | null
          reply_deadline: string | null
          requested_at: string | null
          assigned_at: string | null
          resource_kind: string
          itinerary_resource_id: string | null
          assigned_vehicle_id: string | null
          assigned_vehicle_plate: string | null
          assigned_guide_name: string | null
          assigned_guide_phone: string | null
          driver_note: string | null
        }
        Insert: {
          rooming_sent_at?: string | null
          rooming_sent_hash?: string | null
          pay_settled_at?: string | null
          pay_due_on?: string | null
          id?: string
          tenant_id: string
          booking_id: string
          supplier_id?: string | null
          supplier_type: string
          supplier_name: string
          service_description?: string | null
          service_date?: string | null
          contact_name?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          quoted_cost?: number | null
          confirmed_cost?: number | null
          confirmation_number?: string | null
          confirmation_notes?: string | null
          status?: string | null
          confirmed_at?: string | null
          created_at?: string | null
          updated_at?: string | null
          itinerary_service_id?: string | null
          service_time?: string | null
          pickup_location?: string | null
          dropoff_location?: string | null
          pax?: number | null
          cost_currency?: string | null
          reply_deadline?: string | null
          requested_at?: string | null
          assigned_at?: string | null
          resource_kind?: string
          itinerary_resource_id?: string | null
          assigned_vehicle_id?: string | null
          assigned_vehicle_plate?: string | null
          assigned_guide_name?: string | null
          assigned_guide_phone?: string | null
          driver_note?: string | null
        }
        Update: {
          rooming_sent_at?: string | null
          rooming_sent_hash?: string | null
          pay_settled_at?: string | null
          pay_due_on?: string | null
          id?: string
          tenant_id?: string
          booking_id?: string
          supplier_id?: string | null
          supplier_type?: string
          supplier_name?: string
          service_description?: string | null
          service_date?: string | null
          contact_name?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          quoted_cost?: number | null
          confirmed_cost?: number | null
          confirmation_number?: string | null
          confirmation_notes?: string | null
          status?: string | null
          confirmed_at?: string | null
          created_at?: string | null
          updated_at?: string | null
          itinerary_service_id?: string | null
          service_time?: string | null
          pickup_location?: string | null
          dropoff_location?: string | null
          pax?: number | null
          cost_currency?: string | null
          reply_deadline?: string | null
          requested_at?: string | null
          assigned_at?: string | null
          resource_kind?: string
          itinerary_resource_id?: string | null
          assigned_vehicle_id?: string | null
          assigned_vehicle_plate?: string | null
          assigned_guide_name?: string | null
          assigned_guide_phone?: string | null
          driver_note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "booking_supplier_status_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_supplier_status_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_supplier_status_itinerary_service_id_fkey"
            columns: ["itinerary_service_id"]
            isOneToOne: false
            referencedRelation: "itinerary_services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_supplier_status_itinerary_resource_id_fkey"
            columns: ["itinerary_resource_id"]
            isOneToOne: false
            referencedRelation: "itinerary_resources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_supplier_status_assigned_vehicle_id_fkey"
            columns: ["assigned_vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          id: string
          tenant_id: string
          itinerary_id: string | null
          quote_id: string | null
          quote_type: string | null
          client_id: string | null
          partner_id: string | null
          booking_number: string
          booking_date: string
          trip_name: string
          start_date: string
          end_date: string
          total_days: number
          num_travelers: number
          total_amount: number
          currency: string
          payment_terms: string | null
          deposit_amount: number
          deposit_percent: number | null
          total_paid: number
          balance_due: number
          status: string
          confirmation_date: string | null
          payment_deadline: string | null
          full_payment_date: string | null
          cancellation_date: string | null
          confirmation_pdf_url: string | null
          voucher_urls: Json | null
          special_requests: string | null
          dietary_requirements: string | null
          internal_notes: string | null
          cancellation_reason: string | null
          created_by: string | null
          confirmed_by: string | null
          cancelled_by: string | null
          created_at: string
          updated_at: string
          assigned_to: string | null
          base_total_cost: number | null
          extras_total: number | null
          status_override: Json | null
          review_requested_at: string | null
          review_requested_via: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          itinerary_id?: string | null
          quote_id?: string | null
          quote_type?: string | null
          client_id?: string | null
          partner_id?: string | null
          booking_number: string
          booking_date?: string
          trip_name: string
          start_date: string
          end_date: string
          total_days: number
          num_travelers: number
          total_amount: number
          currency?: string
          payment_terms?: string | null
          deposit_amount?: number
          deposit_percent?: number | null
          total_paid?: number
          balance_due: number
          status?: string
          confirmation_date?: string | null
          payment_deadline?: string | null
          full_payment_date?: string | null
          cancellation_date?: string | null
          confirmation_pdf_url?: string | null
          voucher_urls?: Json | null
          special_requests?: string | null
          dietary_requirements?: string | null
          internal_notes?: string | null
          cancellation_reason?: string | null
          created_by?: string | null
          confirmed_by?: string | null
          cancelled_by?: string | null
          created_at?: string
          updated_at?: string
          assigned_to?: string | null
          base_total_cost?: number | null
          extras_total?: number | null
          status_override?: Json | null
          review_requested_at?: string | null
          review_requested_via?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          itinerary_id?: string | null
          quote_id?: string | null
          quote_type?: string | null
          client_id?: string | null
          partner_id?: string | null
          booking_number?: string
          booking_date?: string
          trip_name?: string
          start_date?: string
          end_date?: string
          total_days?: number
          num_travelers?: number
          total_amount?: number
          currency?: string
          payment_terms?: string | null
          deposit_amount?: number
          deposit_percent?: number | null
          total_paid?: number
          balance_due?: number
          status?: string
          confirmation_date?: string | null
          payment_deadline?: string | null
          full_payment_date?: string | null
          cancellation_date?: string | null
          confirmation_pdf_url?: string | null
          voucher_urls?: Json | null
          special_requests?: string | null
          dietary_requirements?: string | null
          internal_notes?: string | null
          cancellation_reason?: string | null
          created_by?: string | null
          confirmed_by?: string | null
          cancelled_by?: string | null
          created_at?: string
          updated_at?: string
          assigned_to?: string | null
          base_total_cost?: number | null
          extras_total?: number | null
          status_override?: Json | null
          review_requested_at?: string | null
          review_requested_via?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bookings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_itinerary_id_fkey"
            columns: ["itinerary_id"]
            isOneToOne: false
            referencedRelation: "itineraries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "b2b_partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      cancellation_policies: {
        Row: {
          id: string
          tenant_id: string
          name: string
          is_default: boolean
          tiers: Json
          wording: Json
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          name: string
          is_default?: boolean
          tiers?: Json
          wording?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          name?: string
          is_default?: boolean
          tiers?: Json
          wording?: Json
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cancellation_policies_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      city_zones: {
        Row: {
          id: string
          tenant_id: string
          city: string
          key: string
          label: string
          is_default: boolean
          rank: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          city: string
          key: string
          label: string
          is_default?: boolean
          rank?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          city?: string
          key?: string
          label?: string
          is_default?: boolean
          rank?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "city_zones_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      client_followups: {
        Row: {
          id: string
          tenant_id: string
          client_id: string
          description: string
          due_date: string
          priority: string
          notes: string | null
          assigned_to: string | null
          status: string
          completed_at: string | null
          completed_by: string | null
          created_at: string | null
          updated_at: string | null
          created_by: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          client_id: string
          description: string
          due_date: string
          priority?: string
          notes?: string | null
          assigned_to?: string | null
          status?: string
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string | null
          updated_at?: string | null
          created_by?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          client_id?: string
          description?: string
          due_date?: string
          priority?: string
          notes?: string | null
          assigned_to?: string | null
          status?: string
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string | null
          updated_at?: string | null
          created_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_followups_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_followups_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_merges: {
        Row: {
          id: string
          tenant_id: string
          kept_client_id: string
          removed_client_id: string
          removed_name: string | null
          removed_email: string | null
          removed_phone: string | null
          removed_whatsapp: string | null
          removed_record: Json
          moved: Json
          merged_by: string | null
          merged_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          kept_client_id: string
          removed_client_id: string
          removed_name?: string | null
          removed_email?: string | null
          removed_phone?: string | null
          removed_whatsapp?: string | null
          removed_record: Json
          moved?: Json
          merged_by?: string | null
          merged_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          kept_client_id?: string
          removed_client_id?: string
          removed_name?: string | null
          removed_email?: string | null
          removed_phone?: string | null
          removed_whatsapp?: string | null
          removed_record?: Json
          moved?: Json
          merged_by?: string | null
          merged_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_merges_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_merges_kept_client_id_fkey"
            columns: ["kept_client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_not_duplicates: {
        Row: {
          tenant_id: string
          client_a: string
          client_b: string
          decided_by: string | null
          decided_at: string
        }
        Insert: {
          tenant_id: string
          client_a: string
          client_b: string
          decided_by?: string | null
          decided_at?: string
        }
        Update: {
          tenant_id?: string
          client_a?: string
          client_b?: string
          decided_by?: string | null
          decided_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_not_duplicates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_not_duplicates_client_a_fkey"
            columns: ["client_a"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_not_duplicates_client_b_fkey"
            columns: ["client_b"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_notes: {
        Row: {
          id: string
          tenant_id: string
          client_id: string
          note_text: string
          note_type: string
          is_internal: boolean
          created_by: string | null
          created_at: string | null
          updated_at: string | null
          created_by_name: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          client_id: string
          note_text: string
          note_type?: string
          is_internal?: boolean
          created_by?: string | null
          created_at?: string | null
          updated_at?: string | null
          created_by_name?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          client_id?: string
          note_text?: string
          note_type?: string
          is_internal?: boolean
          created_by?: string | null
          created_at?: string | null
          updated_at?: string | null
          created_by_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_notes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_notes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_preferences: {
        Row: {
          id: string
          tenant_id: string
          client_id: string
          preferred_accommodation_type: string | null
          tour_pace_preference: string | null
          interests: string | null
          special_needs: string | null
          preferred_tier: string | null
          dietary_requirements: string | null
          mobility_requirements: string | null
          created_at: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          client_id: string
          preferred_accommodation_type?: string | null
          tour_pace_preference?: string | null
          interests?: string | null
          special_needs?: string | null
          preferred_tier?: string | null
          dietary_requirements?: string | null
          mobility_requirements?: string | null
          created_at?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          client_id?: string
          preferred_accommodation_type?: string | null
          tour_pace_preference?: string | null
          interests?: string | null
          special_needs?: string | null
          preferred_tier?: string | null
          dietary_requirements?: string | null
          mobility_requirements?: string | null
          created_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_preferences_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_preferences_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          do_not_contact: boolean
          do_not_contact_at: string | null
          last_trip_ended_on: string | null
          last_trip_note: string | null
          past_client_written_at: string | null
          id: string
          client_code: string | null
          full_name: string | null
          email: string | null
          phone: string | null
          whatsapp: string | null
          nationality: string | null
          language: string | null
          address: string | null
          city: string | null
          country: string | null
          status: string | null
          source: string | null
          notes: string | null
          preferences: Json | null
          created_at: string | null
          updated_at: string | null
          tenant_id: string
          first_name: string | null
          last_name: string | null
          client_type: string | null
          passport_type: string | null
          preferred_language: string | null
          client_source: string | null
          vip_status: boolean | null
          lead_source: string | null
          alternative_phone: string | null
          date_of_birth: string | null
          address_line1: string | null
          address_line2: string | null
          postal_code: string | null
          preferred_contact_method: string | null
          best_time_to_contact: string | null
          timezone: string | null
          preferred_accommodation_level: string | null
          dietary_restrictions: string[] | null
          accessibility_needs: string[] | null
          special_interests: string[] | null
          company_name: string | null
          job_title: string | null
          is_travel_agent: boolean | null
          agent_commission_rate: number | null
          referred_by_client_id: string | null
          marketing_consent: boolean | null
          newsletter_subscribed: boolean | null
          sms_consent: boolean | null
          total_bookings_count: number | null
          total_revenue_generated: number | null
          currency_preference: string | null
          average_booking_value: number | null
          tags: string[] | null
          rating: number | null
          created_by: string | null
          last_contacted_at: string | null
          internal_notes: string | null
        }
        Insert: {
          do_not_contact?: boolean
          do_not_contact_at?: string | null
          last_trip_ended_on?: string | null
          last_trip_note?: string | null
          past_client_written_at?: string | null
          id?: string
          client_code?: string | null
          full_name?: string | null
          email?: string | null
          phone?: string | null
          whatsapp?: string | null
          nationality?: string | null
          language?: string | null
          address?: string | null
          city?: string | null
          country?: string | null
          status?: string | null
          source?: string | null
          notes?: string | null
          preferences?: Json | null
          created_at?: string | null
          updated_at?: string | null
          tenant_id: string
          first_name?: string | null
          last_name?: string | null
          client_type?: string | null
          passport_type?: string | null
          preferred_language?: string | null
          client_source?: string | null
          vip_status?: boolean | null
          lead_source?: string | null
          alternative_phone?: string | null
          date_of_birth?: string | null
          address_line1?: string | null
          address_line2?: string | null
          postal_code?: string | null
          preferred_contact_method?: string | null
          best_time_to_contact?: string | null
          timezone?: string | null
          preferred_accommodation_level?: string | null
          dietary_restrictions?: string[] | null
          accessibility_needs?: string[] | null
          special_interests?: string[] | null
          company_name?: string | null
          job_title?: string | null
          is_travel_agent?: boolean | null
          agent_commission_rate?: number | null
          referred_by_client_id?: string | null
          marketing_consent?: boolean | null
          newsletter_subscribed?: boolean | null
          sms_consent?: boolean | null
          total_bookings_count?: number | null
          total_revenue_generated?: number | null
          currency_preference?: string | null
          average_booking_value?: number | null
          tags?: string[] | null
          rating?: number | null
          created_by?: string | null
          last_contacted_at?: string | null
          internal_notes?: string | null
        }
        Update: {
          do_not_contact?: boolean
          do_not_contact_at?: string | null
          last_trip_ended_on?: string | null
          last_trip_note?: string | null
          past_client_written_at?: string | null
          id?: string
          client_code?: string | null
          full_name?: string | null
          email?: string | null
          phone?: string | null
          whatsapp?: string | null
          nationality?: string | null
          language?: string | null
          address?: string | null
          city?: string | null
          country?: string | null
          status?: string | null
          source?: string | null
          notes?: string | null
          preferences?: Json | null
          created_at?: string | null
          updated_at?: string | null
          tenant_id?: string
          first_name?: string | null
          last_name?: string | null
          client_type?: string | null
          passport_type?: string | null
          preferred_language?: string | null
          client_source?: string | null
          vip_status?: boolean | null
          lead_source?: string | null
          alternative_phone?: string | null
          date_of_birth?: string | null
          address_line1?: string | null
          address_line2?: string | null
          postal_code?: string | null
          preferred_contact_method?: string | null
          best_time_to_contact?: string | null
          timezone?: string | null
          preferred_accommodation_level?: string | null
          dietary_restrictions?: string[] | null
          accessibility_needs?: string[] | null
          special_interests?: string[] | null
          company_name?: string | null
          job_title?: string | null
          is_travel_agent?: boolean | null
          agent_commission_rate?: number | null
          referred_by_client_id?: string | null
          marketing_consent?: boolean | null
          newsletter_subscribed?: boolean | null
          sms_consent?: boolean | null
          total_bookings_count?: number | null
          total_revenue_generated?: number | null
          currency_preference?: string | null
          average_booking_value?: number | null
          tags?: string[] | null
          rating?: number | null
          created_by?: string | null
          last_contacted_at?: string | null
          internal_notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clients_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      commissions: {
        Row: {
          id: string
          tenant_id: string
          itinerary_id: string | null
          supplier_id: string | null
          client_id: string | null
          commission_type: string
          category: string
          source_name: string | null
          source_contact: string | null
          description: string | null
          base_amount: number | null
          commission_rate: number | null
          commission_amount: number
          currency: string
          status: string
          transaction_date: string
          due_date: string | null
          paid_date: string | null
          payment_method: string | null
          payment_reference: string | null
          notes: string | null
          created_at: string | null
          updated_at: string | null
          cost_amount: number | null
        }
        Insert: {
          id?: string
          tenant_id: string
          itinerary_id?: string | null
          supplier_id?: string | null
          client_id?: string | null
          commission_type: string
          category: string
          source_name?: string | null
          source_contact?: string | null
          description?: string | null
          base_amount?: number | null
          commission_rate?: number | null
          commission_amount: number
          currency?: string
          status?: string
          transaction_date: string
          due_date?: string | null
          paid_date?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          notes?: string | null
          created_at?: string | null
          updated_at?: string | null
          cost_amount?: number | null
        }
        Update: {
          id?: string
          tenant_id?: string
          itinerary_id?: string | null
          supplier_id?: string | null
          client_id?: string | null
          commission_type?: string
          category?: string
          source_name?: string | null
          source_contact?: string | null
          description?: string | null
          base_amount?: number | null
          commission_rate?: number | null
          commission_amount?: number
          currency?: string
          status?: string
          transaction_date?: string
          due_date?: string | null
          paid_date?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          notes?: string | null
          created_at?: string | null
          updated_at?: string | null
          cost_amount?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "commissions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commissions_itinerary_id_fkey"
            columns: ["itinerary_id"]
            isOneToOne: false
            referencedRelation: "itineraries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commissions_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commissions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_drafts: {
        Row: {
          id: string
          tenant_id: string
          thread_id: string
          inbox_message_id: string
          parent_draft_id: string | null
          draft_body: string
          edited_body: string | null
          was_edited: boolean
          operator_notes: string | null
          ai_model: string | null
          ai_confidence: string | null
          ai_flags: Json | null
          context_used: Json | null
          generation_time_ms: number | null
          status: string
          reviewed_by: string | null
          reviewed_at: string | null
          sent_at: string | null
          send_channel: string | null
          send_message_id: string | null
          send_error: string | null
          created_at: string
          agent_id: string | null
          agent_name: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          thread_id: string
          inbox_message_id: string
          parent_draft_id?: string | null
          draft_body: string
          edited_body?: string | null
          was_edited?: boolean
          operator_notes?: string | null
          ai_model?: string | null
          ai_confidence?: string | null
          ai_flags?: Json | null
          context_used?: Json | null
          generation_time_ms?: number | null
          status?: string
          reviewed_by?: string | null
          reviewed_at?: string | null
          sent_at?: string | null
          send_channel?: string | null
          send_message_id?: string | null
          send_error?: string | null
          created_at?: string
          agent_id?: string | null
          agent_name?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          thread_id?: string
          inbox_message_id?: string
          parent_draft_id?: string | null
          draft_body?: string
          edited_body?: string | null
          was_edited?: boolean
          operator_notes?: string | null
          ai_model?: string | null
          ai_confidence?: string | null
          ai_flags?: Json | null
          context_used?: Json | null
          generation_time_ms?: number | null
          status?: string
          reviewed_by?: string | null
          reviewed_at?: string | null
          sent_at?: string | null
          send_channel?: string | null
          send_message_id?: string | null
          send_error?: string | null
          created_at?: string
          agent_id?: string | null
          agent_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "communication_drafts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_drafts_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "communication_threads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_drafts_inbox_message_id_fkey"
            columns: ["inbox_message_id"]
            isOneToOne: false
            referencedRelation: "communication_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_drafts_parent_draft_id_fkey"
            columns: ["parent_draft_id"]
            isOneToOne: false
            referencedRelation: "communication_drafts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_drafts_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_history: {
        Row: {
          id: string
          tenant_id: string
          client_id: string
          communication_type: string
          direction: string
          subject: string | null
          content: string
          communication_date: string
          status: string
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          client_id: string
          communication_type: string
          direction: string
          subject?: string | null
          content: string
          communication_date?: string
          status?: string
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          client_id?: string
          communication_type?: string
          direction?: string
          subject?: string | null
          content?: string
          communication_date?: string
          status?: string
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "communication_history_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_history_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_inbox: {
        Row: {
          id: string
          tenant_id: string
          thread_id: string
          channel: string
          source_message_id: string
          sender_name: string | null
          sender_contact: string
          message_body: string
          message_snippet: string | null
          subject: string | null
          status: string
          received_at: string
          processed_at: string | null
          created_at: string
          copilot_skip_reason: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          thread_id: string
          channel: string
          source_message_id: string
          sender_name?: string | null
          sender_contact: string
          message_body: string
          message_snippet?: string | null
          subject?: string | null
          status?: string
          received_at?: string
          processed_at?: string | null
          created_at?: string
          copilot_skip_reason?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          thread_id?: string
          channel?: string
          source_message_id?: string
          sender_name?: string | null
          sender_contact?: string
          message_body?: string
          message_snippet?: string | null
          subject?: string | null
          status?: string
          received_at?: string
          processed_at?: string | null
          created_at?: string
          copilot_skip_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "communication_inbox_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_inbox_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "communication_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_threads: {
        Row: {
          id: string
          tenant_id: string
          channel: string
          whatsapp_conversation_id: string | null
          email_conversation_id: string | null
          client_id: string | null
          client_name: string | null
          contact_info: string
          subject: string | null
          status: string
          urgency: string
          last_message_at: string | null
          last_draft_at: string | null
          message_count: number
          created_at: string
          updated_at: string
          unified_conversation_id: string | null
          brief_id: string | null
          origin: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          channel: string
          whatsapp_conversation_id?: string | null
          email_conversation_id?: string | null
          client_id?: string | null
          client_name?: string | null
          contact_info: string
          subject?: string | null
          status?: string
          urgency?: string
          last_message_at?: string | null
          last_draft_at?: string | null
          message_count?: number
          created_at?: string
          updated_at?: string
          unified_conversation_id?: string | null
          brief_id?: string | null
          origin?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          channel?: string
          whatsapp_conversation_id?: string | null
          email_conversation_id?: string | null
          client_id?: string | null
          client_name?: string | null
          contact_info?: string
          subject?: string | null
          status?: string
          urgency?: string
          last_message_at?: string | null
          last_draft_at?: string | null
          message_count?: number
          created_at?: string
          updated_at?: string
          unified_conversation_id?: string | null
          brief_id?: string | null
          origin?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "communication_threads_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_threads_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_threads_unified_conversation_id_fkey"
            columns: ["unified_conversation_id"]
            isOneToOne: false
            referencedRelation: "unified_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_threads_brief_id_fkey"
            columns: ["brief_id"]
            isOneToOne: false
            referencedRelation: "concierge_briefs"
            referencedColumns: ["id"]
          },
        ]
      }
      company_deletions: {
        Row: {
          id: string
          former_tenant_id: string
          company_name: string | null
          requested_by: string | null
          requested_at: string | null
          purged_at: string
          summary: Json
        }
        Insert: {
          id?: string
          former_tenant_id: string
          company_name?: string | null
          requested_by?: string | null
          requested_at?: string | null
          purged_at?: string
          summary?: Json
        }
        Update: {
          id?: string
          former_tenant_id?: string
          company_name?: string | null
          requested_by?: string | null
          requested_at?: string | null
          purged_at?: string
          summary?: Json
        }
        Relationships: []
      }
      concierge_brand_mappings: {
        Row: {
          id: string
          brand_key: string
          tenant_id: string
          active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          brand_key: string
          tenant_id: string
          active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          brand_key?: string
          tenant_id?: string
          active?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "concierge_brand_mappings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      concierge_brief_revisions: {
        Row: {
          id: string
          tenant_id: string | null
          brief_id: string
          conversation_id: string
          brief_revision: number
          is_update: boolean | null
          payload: Json
          request_id: string | null
          received_at: string
        }
        Insert: {
          id?: string
          tenant_id?: string | null
          brief_id: string
          conversation_id: string
          brief_revision: number
          is_update?: boolean | null
          payload: Json
          request_id?: string | null
          received_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string | null
          brief_id?: string
          conversation_id?: string
          brief_revision?: number
          is_update?: boolean | null
          payload?: Json
          request_id?: string | null
          received_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "concierge_brief_revisions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "concierge_brief_revisions_brief_id_fkey"
            columns: ["brief_id"]
            isOneToOne: false
            referencedRelation: "concierge_briefs"
            referencedColumns: ["id"]
          },
        ]
      }
      concierge_briefs: {
        Row: {
          id: string
          tenant_id: string | null
          conversation_id: string
          session_id: string | null
          brief_revision: number
          is_update: boolean
          prompt_version: string | null
          language: string | null
          submitted_at: string | null
          received_at: string
          visitor_name: string | null
          visitor_email: string | null
          visitor_phone: string | null
          preferred_contact: string | null
          visitor_timezone: string | null
          travelers_count: number | null
          travelers_detail: string | null
          dates_specific: string | null
          dates_window: string | null
          trip_length_days: number | null
          origin_city: string | null
          nationality: string | null
          international_flights: boolean | null
          destinations: Json | null
          comfort_level: string | null
          interests: Json | null
          must_see: Json | null
          must_avoid: Json | null
          constraint_dietary: string | null
          constraint_mobility: string | null
          constraint_religious: string | null
          constraint_medical: string | null
          brief_summary: string | null
          full_transcript: Json | null
          committed_response_by: string | null
          cairo_time_label: string | null
          visitor_local_label: string | null
          client_id: string | null
          review_status: string
          is_actionable: boolean
          flags: string[]
          raw_payload: Json
          request_id: string | null
          created_at: string
          updated_at: string
          brand: string | null
        }
        Insert: {
          id?: string
          tenant_id?: string | null
          conversation_id: string
          session_id?: string | null
          brief_revision?: number
          is_update?: boolean
          prompt_version?: string | null
          language?: string | null
          submitted_at?: string | null
          received_at?: string
          visitor_name?: string | null
          visitor_email?: string | null
          visitor_phone?: string | null
          preferred_contact?: string | null
          visitor_timezone?: string | null
          travelers_count?: number | null
          travelers_detail?: string | null
          dates_specific?: string | null
          dates_window?: string | null
          trip_length_days?: number | null
          origin_city?: string | null
          nationality?: string | null
          international_flights?: boolean | null
          destinations?: Json | null
          comfort_level?: string | null
          interests?: Json | null
          must_see?: Json | null
          must_avoid?: Json | null
          constraint_dietary?: string | null
          constraint_mobility?: string | null
          constraint_religious?: string | null
          constraint_medical?: string | null
          brief_summary?: string | null
          full_transcript?: Json | null
          committed_response_by?: string | null
          cairo_time_label?: string | null
          visitor_local_label?: string | null
          client_id?: string | null
          review_status?: string
          is_actionable?: boolean
          flags?: string[]
          raw_payload: Json
          request_id?: string | null
          created_at?: string
          updated_at?: string
          brand?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string | null
          conversation_id?: string
          session_id?: string | null
          brief_revision?: number
          is_update?: boolean
          prompt_version?: string | null
          language?: string | null
          submitted_at?: string | null
          received_at?: string
          visitor_name?: string | null
          visitor_email?: string | null
          visitor_phone?: string | null
          preferred_contact?: string | null
          visitor_timezone?: string | null
          travelers_count?: number | null
          travelers_detail?: string | null
          dates_specific?: string | null
          dates_window?: string | null
          trip_length_days?: number | null
          origin_city?: string | null
          nationality?: string | null
          international_flights?: boolean | null
          destinations?: Json | null
          comfort_level?: string | null
          interests?: Json | null
          must_see?: Json | null
          must_avoid?: Json | null
          constraint_dietary?: string | null
          constraint_mobility?: string | null
          constraint_religious?: string | null
          constraint_medical?: string | null
          brief_summary?: string | null
          full_transcript?: Json | null
          committed_response_by?: string | null
          cairo_time_label?: string | null
          visitor_local_label?: string | null
          client_id?: string | null
          review_status?: string
          is_actionable?: boolean
          flags?: string[]
          raw_payload?: Json
          request_id?: string | null
          created_at?: string
          updated_at?: string
          brand?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "concierge_briefs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "concierge_briefs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      content_categories: {
        Row: {
          id: string
          tenant_id: string
          name: string
          slug: string
          icon: string | null
          created_at: string | null
          is_active: boolean | null
          sort_order: number | null
        }
        Insert: {
          id?: string
          tenant_id: string
          name: string
          slug: string
          icon?: string | null
          created_at?: string | null
          is_active?: boolean | null
          sort_order?: number | null
        }
        Update: {
          id?: string
          tenant_id?: string
          name?: string
          slug?: string
          icon?: string | null
          created_at?: string | null
          is_active?: boolean | null
          sort_order?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "content_categories_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      content_library: {
        Row: {
          id: string
          tenant_id: string
          category_id: string | null
          name: string
          slug: string | null
          short_description: string | null
          long_description: string | null
          location: string | null
          duration: string | null
          tags: string[] | null
          created_at: string | null
          updated_at: string | null
          is_active: boolean | null
          metadata: Json | null
          created_by: string | null
          updated_by: string | null
          is_cruise: boolean | null
          route: string | null
          tour_type: string | null
          duration_days: number | null
          start_city: string | null
          end_city: string | null
          language: string | null
          title: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          category_id?: string | null
          name: string
          slug?: string | null
          short_description?: string | null
          long_description?: string | null
          location?: string | null
          duration?: string | null
          tags?: string[] | null
          created_at?: string | null
          updated_at?: string | null
          is_active?: boolean | null
          metadata?: Json | null
          created_by?: string | null
          updated_by?: string | null
          is_cruise?: boolean | null
          route?: string | null
          tour_type?: string | null
          duration_days?: number | null
          start_city?: string | null
          end_city?: string | null
          language?: string | null
          title?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          category_id?: string | null
          name?: string
          slug?: string | null
          short_description?: string | null
          long_description?: string | null
          location?: string | null
          duration?: string | null
          tags?: string[] | null
          created_at?: string | null
          updated_at?: string | null
          is_active?: boolean | null
          metadata?: Json | null
          created_by?: string | null
          updated_by?: string | null
          is_cruise?: boolean | null
          route?: string | null
          tour_type?: string | null
          duration_days?: number | null
          start_city?: string | null
          end_city?: string | null
          language?: string | null
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_library_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_library_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "content_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      content_usage_log: {
        Row: {
          id: string
          tenant_id: string | null
          content_id: string
          variation_id: string | null
          itinerary_id: string | null
          context: string
          used_at: string
        }
        Insert: {
          id?: string
          tenant_id?: string | null
          content_id: string
          variation_id?: string | null
          itinerary_id?: string | null
          context?: string
          used_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string | null
          content_id?: string
          variation_id?: string | null
          itinerary_id?: string | null
          context?: string
          used_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_usage_log_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_usage_log_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_library"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_usage_log_variation_id_fkey"
            columns: ["variation_id"]
            isOneToOne: false
            referencedRelation: "content_variations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_usage_log_itinerary_id_fkey"
            columns: ["itinerary_id"]
            isOneToOne: false
            referencedRelation: "itineraries"
            referencedColumns: ["id"]
          },
        ]
      }
      content_variations: {
        Row: {
          id: string
          content_id: string
          tier: string
          title: string | null
          description: string | null
          highlights: string[] | null
          inclusions: string[] | null
          internal_notes: string | null
          is_active: boolean | null
          created_by: string | null
          updated_by: string | null
          created_at: string | null
          updated_at: string | null
          day_by_day: Json | null
          recommended_suppliers: string[] | null
        }
        Insert: {
          id?: string
          content_id: string
          tier: string
          title?: string | null
          description?: string | null
          highlights?: string[] | null
          inclusions?: string[] | null
          internal_notes?: string | null
          is_active?: boolean | null
          created_by?: string | null
          updated_by?: string | null
          created_at?: string | null
          updated_at?: string | null
          day_by_day?: Json | null
          recommended_suppliers?: string[] | null
        }
        Update: {
          id?: string
          content_id?: string
          tier?: string
          title?: string | null
          description?: string | null
          highlights?: string[] | null
          inclusions?: string[] | null
          internal_notes?: string | null
          is_active?: boolean | null
          created_by?: string | null
          updated_by?: string | null
          created_at?: string | null
          updated_at?: string | null
          day_by_day?: Json | null
          recommended_suppliers?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "content_variations_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_library"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_activity: {
        Row: {
          id: string
          conversation_id: string | null
          agent_id: string | null
          team_member_id: string | null
          action_type: string
          action_details: Json | null
          created_at: string | null
        }
        Insert: {
          id?: string
          conversation_id?: string | null
          agent_id?: string | null
          team_member_id?: string | null
          action_type: string
          action_details?: Json | null
          created_at?: string | null
        }
        Update: {
          id?: string
          conversation_id?: string | null
          agent_id?: string | null
          team_member_id?: string | null
          action_type?: string
          action_details?: Json | null
          created_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversation_activity_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      copilot_auto_replies: {
        Row: {
          id: string
          tenant_id: string
          kind: string
          channel: string
          conversation_id: string
          source_message_id: string | null
          sent_message_id: string | null
          reply_body: string
          created_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          kind: string
          channel: string
          conversation_id: string
          source_message_id?: string | null
          sent_message_id?: string | null
          reply_body: string
          created_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          kind?: string
          channel?: string
          conversation_id?: string
          source_message_id?: string | null
          sent_message_id?: string | null
          reply_body?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "copilot_auto_replies_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      copilot_knowledge: {
        Row: {
          id: string
          tenant_id: string
          source_type: string
          source_whatsapp_message_id: string | null
          metadata: Json
          title: string | null
          query_text: string
          answer_text: string
          parent_id: string | null
          chunk_index: number
          embedding: string | null
          embedding_model: string | null
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          source_type: string
          source_whatsapp_message_id?: string | null
          metadata?: Json
          title?: string | null
          query_text: string
          answer_text: string
          parent_id?: string | null
          chunk_index?: number
          embedding?: string | null
          embedding_model?: string | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          source_type?: string
          source_whatsapp_message_id?: string | null
          metadata?: Json
          title?: string | null
          query_text?: string
          answer_text?: string
          parent_id?: string | null
          chunk_index?: number
          embedding?: string | null
          embedding_model?: string | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "copilot_knowledge_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "copilot_knowledge_source_whatsapp_message_id_fkey"
            columns: ["source_whatsapp_message_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "copilot_knowledge_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "copilot_knowledge"
            referencedColumns: ["id"]
          },
        ]
      }
      copilot_settings: {
        Row: {
          id: string
          tenant_id: string
          user_id: string
          tone: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          user_id: string
          tone?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          user_id?: string
          tone?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "copilot_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_translations: {
        Row: {
          id: string
          tenant_id: string
          language: string
          source_hash: string
          source: string
          text: string
          status: string
          problem: string | null
          approved_by: string | null
          approved_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          language: string
          source_hash: string
          source: string
          text: string
          status?: string
          problem?: string | null
          approved_by?: string | null
          approved_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          language?: string
          source_hash?: string
          source?: string
          text?: string
          status?: string
          problem?: string | null
          approved_by?: string | null
          approved_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_translations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      dashboard_attention_dismissals: {
        Row: {
          id: string
          tenant_id: string
          item_key: string
          fingerprint: string
          dismissed_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          item_key: string
          fingerprint: string
          dismissed_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          item_key?: string
          fingerprint?: string
          dismissed_by?: string | null
          created_at?: string
        }
        Relationships: []
      }
      day_blocks: {
        Row: {
          id: string
          tenant_id: string
          code: string
          name: string
          shorthand: string[]
          day_type: string
          city: string | null
          to_city: string | null
          night: string
          night_place: string | null
          attractions: string[]
          photo_stops: string[]
          guide: string
          meals: Json
          transport: string | null
          assistance: string[]
          optional_extras: string[]
          description: string | null
          notes: string | null
          source: string | null
          is_active: boolean
          created_at: string
          updated_at: string
          land_package_id: string | null
          land_package_day: number | null
        }
        Insert: {
          id?: string
          tenant_id: string
          code: string
          name: string
          shorthand?: string[]
          day_type?: string
          city?: string | null
          to_city?: string | null
          night?: string
          night_place?: string | null
          attractions?: string[]
          photo_stops?: string[]
          guide?: string
          meals?: Json
          transport?: string | null
          assistance?: string[]
          optional_extras?: string[]
          description?: string | null
          notes?: string | null
          source?: string | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
          land_package_id?: string | null
          land_package_day?: number | null
        }
        Update: {
          id?: string
          tenant_id?: string
          code?: string
          name?: string
          shorthand?: string[]
          day_type?: string
          city?: string | null
          to_city?: string | null
          night?: string
          night_place?: string | null
          attractions?: string[]
          photo_stops?: string[]
          guide?: string
          meals?: Json
          transport?: string | null
          assistance?: string[]
          optional_extras?: string[]
          description?: string | null
          notes?: string | null
          source?: string | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
          land_package_id?: string | null
          land_package_day?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "day_blocks_land_package_id_fkey"
            columns: ["land_package_id"]
            isOneToOne: false
            referencedRelation: "land_packages"
            referencedColumns: ["id"]
          },
        ]
      }
      departments: {
        Row: {
          id: string
          tenant_id: string | null
          name: string
          description: string | null
          service_types: string[] | null
          is_active: boolean | null
          created_at: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          tenant_id?: string | null
          name: string
          description?: string | null
          service_types?: string[] | null
          is_active?: boolean | null
          created_at?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string | null
          name?: string
          description?: string | null
          service_types?: string[] | null
          is_active?: boolean | null
          created_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "departments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      departure_bookings: {
        Row: {
          id: string
          tenant_id: string
          departure_id: string
          client_id: string | null
          booking_name: string | null
          num_adults: number
          num_children: number | null
          status: string
          total_price: number | null
          deposit_paid: number | null
          balance_due: number | null
          special_requests: string | null
          internal_notes: string | null
          booked_at: string | null
          confirmed_at: string | null
          cancelled_at: string | null
          created_by: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          departure_id: string
          client_id?: string | null
          booking_name?: string | null
          num_adults?: number
          num_children?: number | null
          status?: string
          total_price?: number | null
          deposit_paid?: number | null
          balance_due?: number | null
          special_requests?: string | null
          internal_notes?: string | null
          booked_at?: string | null
          confirmed_at?: string | null
          cancelled_at?: string | null
          created_by?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          departure_id?: string
          client_id?: string | null
          booking_name?: string | null
          num_adults?: number
          num_children?: number | null
          status?: string
          total_price?: number | null
          deposit_paid?: number | null
          balance_due?: number | null
          special_requests?: string | null
          internal_notes?: string | null
          booked_at?: string | null
          confirmed_at?: string | null
          cancelled_at?: string | null
          created_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "departure_bookings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "departure_bookings_departure_id_fkey"
            columns: ["departure_id"]
            isOneToOne: false
            referencedRelation: "tour_departures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "departure_bookings_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      destination_catalog: {
        Row: {
          id: string
          country_code: string
          name: string
          name_ja: string | null
          is_active: boolean
          created_at: string
          updated_at: string
          added_by_tenant: string | null
        }
        Insert: {
          id?: string
          country_code: string
          name: string
          name_ja?: string | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
          added_by_tenant?: string | null
        }
        Update: {
          id?: string
          country_code?: string
          name?: string
          name_ja?: string | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
          added_by_tenant?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "destination_catalog_added_by_tenant_fkey"
            columns: ["added_by_tenant"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      destination_cities: {
        Row: {
          id: string
          catalog_id: string
          name: string
          name_ja: string | null
          aliases: string[]
          lat: number | null
          lng: number | null
          airport_codes: string[]
          timezone: string | null
          is_active: boolean
          sort_order: number
          created_at: string
          added_by_tenant: string | null
        }
        Insert: {
          id?: string
          catalog_id: string
          name: string
          name_ja?: string | null
          aliases?: string[]
          lat?: number | null
          lng?: number | null
          airport_codes?: string[]
          timezone?: string | null
          is_active?: boolean
          sort_order?: number
          created_at?: string
          added_by_tenant?: string | null
        }
        Update: {
          id?: string
          catalog_id?: string
          name?: string
          name_ja?: string | null
          aliases?: string[]
          lat?: number | null
          lng?: number | null
          airport_codes?: string[]
          timezone?: string | null
          is_active?: boolean
          sort_order?: number
          created_at?: string
          added_by_tenant?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "destination_cities_catalog_id_fkey"
            columns: ["catalog_id"]
            isOneToOne: false
            referencedRelation: "destination_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "destination_cities_added_by_tenant_fkey"
            columns: ["added_by_tenant"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      destinations: {
        Row: {
          id: string
          tenant_id: string
          destination_name: string
          slug: string
          country: string | null
          description: string | null
          created_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          destination_name: string
          slug: string
          country?: string | null
          description?: string | null
          created_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          destination_name?: string
          slug?: string
          country?: string | null
          description?: string | null
          created_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "destinations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      email_client_links: {
        Row: {
          id: string
          user_id: string
          message_id: string
          thread_id: string | null
          client_id: string
          email_address: string | null
          auto_linked: boolean
          created_at: string
          updated_at: string
          subject: string | null
          snippet: string | null
          sent_at: string | null
        }
        Insert: {
          id?: string
          user_id: string
          message_id: string
          thread_id?: string | null
          client_id: string
          email_address?: string | null
          auto_linked?: boolean
          created_at?: string
          updated_at?: string
          subject?: string | null
          snippet?: string | null
          sent_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          message_id?: string
          thread_id?: string | null
          client_id?: string
          email_address?: string | null
          auto_linked?: boolean
          created_at?: string
          updated_at?: string
          subject?: string | null
          snippet?: string | null
          sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_client_links_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      email_conversations: {
        Row: {
          id: string
          tenant_id: string | null
          thread_id: string
          user_id: string
          client_id: string | null
          client_email: string | null
          client_name: string | null
          subject: string | null
          last_message_snippet: string | null
          last_message_at: string | null
          message_count: number | null
          unread_count: number | null
          status: string | null
          assigned_team_member_id: string | null
          assigned_at: string | null
          is_hidden: boolean | null
          hidden_at: string | null
          hidden_by: string | null
          gmail_history_id: string | null
          emails_synced: number | null
          error_message: string | null
          created_at: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          tenant_id?: string | null
          thread_id: string
          user_id: string
          client_id?: string | null
          client_email?: string | null
          client_name?: string | null
          subject?: string | null
          last_message_snippet?: string | null
          last_message_at?: string | null
          message_count?: number | null
          unread_count?: number | null
          status?: string | null
          assigned_team_member_id?: string | null
          assigned_at?: string | null
          is_hidden?: boolean | null
          hidden_at?: string | null
          hidden_by?: string | null
          gmail_history_id?: string | null
          emails_synced?: number | null
          error_message?: string | null
          created_at?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string | null
          thread_id?: string
          user_id?: string
          client_id?: string | null
          client_email?: string | null
          client_name?: string | null
          subject?: string | null
          last_message_snippet?: string | null
          last_message_at?: string | null
          message_count?: number | null
          unread_count?: number | null
          status?: string | null
          assigned_team_member_id?: string | null
          assigned_at?: string | null
          is_hidden?: boolean | null
          hidden_at?: string | null
          hidden_by?: string | null
          gmail_history_id?: string | null
          emails_synced?: number | null
          error_message?: string | null
          created_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_conversations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_conversations_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      email_lead_dismissals: {
        Row: {
          id: string
          tenant_id: string
          sender_email: string
          dismissed_by: string | null
          reason: string | null
          created_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          sender_email: string
          dismissed_by?: string | null
          reason?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          sender_email?: string
          dismissed_by?: string | null
          reason?: string | null
          created_at?: string
        }
        Relationships: []
      }
      email_messages: {
        Row: {
          id: string
          tenant_id: string
          unified_conversation_id: string | null
          gmail_message_id: string
          gmail_thread_id: string | null
          from_email: string
          from_name: string | null
          to_email: string
          to_name: string | null
          cc_emails: string[] | null
          bcc_emails: string[] | null
          subject: string | null
          body_text: string | null
          body_html: string | null
          snippet: string | null
          direction: string
          attachments: Json | null
          labels: string[] | null
          is_read: boolean | null
          is_starred: boolean | null
          is_important: boolean | null
          sent_at: string
          received_at: string | null
          created_at: string | null
          conversation_id: string | null
          message_id: string | null
          thread_id: string | null
          from_address: string | null
          to_addresses: string[] | null
          cc_addresses: string[] | null
          bcc_addresses: string[] | null
          sent_by: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          unified_conversation_id?: string | null
          gmail_message_id: string
          gmail_thread_id?: string | null
          from_email: string
          from_name?: string | null
          to_email: string
          to_name?: string | null
          cc_emails?: string[] | null
          bcc_emails?: string[] | null
          subject?: string | null
          body_text?: string | null
          body_html?: string | null
          snippet?: string | null
          direction: string
          attachments?: Json | null
          labels?: string[] | null
          is_read?: boolean | null
          is_starred?: boolean | null
          is_important?: boolean | null
          sent_at: string
          received_at?: string | null
          created_at?: string | null
          conversation_id?: string | null
          message_id?: string | null
          thread_id?: string | null
          from_address?: string | null
          to_addresses?: string[] | null
          cc_addresses?: string[] | null
          bcc_addresses?: string[] | null
          sent_by?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          unified_conversation_id?: string | null
          gmail_message_id?: string
          gmail_thread_id?: string | null
          from_email?: string
          from_name?: string | null
          to_email?: string
          to_name?: string | null
          cc_emails?: string[] | null
          bcc_emails?: string[] | null
          subject?: string | null
          body_text?: string | null
          body_html?: string | null
          snippet?: string | null
          direction?: string
          attachments?: Json | null
          labels?: string[] | null
          is_read?: boolean | null
          is_starred?: boolean | null
          is_important?: boolean | null
          sent_at?: string
          received_at?: string | null
          created_at?: string | null
          conversation_id?: string | null
          message_id?: string | null
          thread_id?: string | null
          from_address?: string | null
          to_addresses?: string[] | null
          cc_addresses?: string[] | null
          bcc_addresses?: string[] | null
          sent_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_messages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_messages_unified_conversation_id_fkey"
            columns: ["unified_conversation_id"]
            isOneToOne: false
            referencedRelation: "unified_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "email_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      email_rules: {
        Row: {
          id: string
          tenant_id: string
          name: string
          enabled: boolean
          conditions: Json
          actions: Json
          created_by: string | null
          updated_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          name: string
          enabled?: boolean
          conditions?: Json
          actions?: Json
          created_by?: string | null
          updated_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          name?: string
          enabled?: boolean
          conditions?: Json
          actions?: Json
          created_by?: string | null
          updated_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_rules_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      email_send_claims: {
        Row: {
          request_key: string
          tenant_id: string
          user_id: string | null
          thread_id: string | null
          body_hash: string | null
          status: string
          gmail_message_id: string | null
          gmail_thread_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          request_key: string
          tenant_id: string
          user_id?: string | null
          thread_id?: string | null
          body_hash?: string | null
          status?: string
          gmail_message_id?: string | null
          gmail_thread_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          request_key?: string
          tenant_id?: string
          user_id?: string | null
          thread_id?: string | null
          body_hash?: string | null
          status?: string
          gmail_message_id?: string | null
          gmail_thread_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      email_signatures: {
        Row: {
          id: string
          tenant_id: string
          user_id: string
          name: string
          content: string
          is_default: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          user_id: string
          name: string
          content: string
          is_default?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          user_id?: string
          name?: string
          content?: string
          is_default?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_signatures_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      email_suppressions: {
        Row: {
          email: string
          reason: string
          detail: string | null
          first_seen_at: string
          last_event_at: string
        }
        Insert: {
          email: string
          reason: string
          detail?: string | null
          first_seen_at?: string
          last_event_at?: string
        }
        Update: {
          email?: string
          reason?: string
          detail?: string | null
          first_seen_at?: string
          last_event_at?: string
        }
        Relationships: []
      }
      email_sync_state: {
        Row: {
          id: string
          user_id: string
          sync_status: string | null
          last_history_id: string | null
          last_full_sync_at: string | null
          last_incremental_sync_at: string | null
          emails_synced: number | null
          error_message: string | null
          created_at: string | null
          updated_at: string | null
          tenant_id: string | null
        }
        Insert: {
          id?: string
          user_id: string
          sync_status?: string | null
          last_history_id?: string | null
          last_full_sync_at?: string | null
          last_incremental_sync_at?: string | null
          emails_synced?: number | null
          error_message?: string | null
          created_at?: string | null
          updated_at?: string | null
          tenant_id?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          sync_status?: string | null
          last_history_id?: string | null
          last_full_sync_at?: string | null
          last_incremental_sync_at?: string | null
          emails_synced?: number | null
          error_message?: string | null
          created_at?: string | null
          updated_at?: string | null
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_sync_state_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      entrance_fees: {
        Row: {
          id: string
          tenant_id: string | null
          service_code: string | null
          attraction_name: string
          city: string
          category: string | null
          fee_type: string | null
          eur_rate: number | null
          non_eur_rate: number | null
          egyptian_rate: number | null
          student_discount_percentage: number | null
          child_discount_percent: number | null
          season: string | null
          rate_valid_from: string | null
          rate_valid_to: string | null
          notes: string | null
          is_active: boolean | null
          is_addon: boolean | null
          addon_note: string | null
          supplier_id: string | null
          created_at: string | null
          updated_at: string | null
          rate_currency: string | null
          is_sellable_extra: boolean
          official_url: string | null
        }
        Insert: {
          id?: string
          tenant_id?: string | null
          service_code?: string | null
          attraction_name: string
          city: string
          category?: string | null
          fee_type?: string | null
          eur_rate?: number | null
          non_eur_rate?: number | null
          egyptian_rate?: number | null
          student_discount_percentage?: number | null
          child_discount_percent?: number | null
          season?: string | null
          rate_valid_from?: string | null
          rate_valid_to?: string | null
          notes?: string | null
          is_active?: boolean | null
          is_addon?: boolean | null
          addon_note?: string | null
          supplier_id?: string | null
          created_at?: string | null
          updated_at?: string | null
          rate_currency?: string | null
          is_sellable_extra?: boolean
          official_url?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string | null
          service_code?: string | null
          attraction_name?: string
          city?: string
          category?: string | null
          fee_type?: string | null
          eur_rate?: number | null
          non_eur_rate?: number | null
          egyptian_rate?: number | null
          student_discount_percentage?: number | null
          child_discount_percent?: number | null
          season?: string | null
          rate_valid_from?: string | null
          rate_valid_to?: string | null
          notes?: string | null
          is_active?: boolean | null
          is_addon?: boolean | null
          addon_note?: string | null
          supplier_id?: string | null
          created_at?: string | null
          updated_at?: string | null
          rate_currency?: string | null
          is_sellable_extra?: boolean
          official_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "entrance_fees_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entrance_fees_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      event_deliveries: {
        Row: {
          id: number
          event_id: number
          subscription_id: string
          tenant_id: string
          status: string
          attempts: number
          next_attempt_at: string
          locked_until: string | null
          last_http_status: number | null
          last_error: string | null
          last_duration_ms: number | null
          delivered_at: string | null
          created_at: string
        }
        Insert: {
          id?: number
          event_id: number
          subscription_id: string
          tenant_id: string
          status?: string
          attempts?: number
          next_attempt_at?: string
          locked_until?: string | null
          last_http_status?: number | null
          last_error?: string | null
          last_duration_ms?: number | null
          delivered_at?: string | null
          created_at?: string
        }
        Update: {
          id?: number
          event_id?: number
          subscription_id?: string
          tenant_id?: string
          status?: string
          attempts?: number
          next_attempt_at?: string
          locked_until?: string | null
          last_http_status?: number | null
          last_error?: string | null
          last_duration_ms?: number | null
          delivered_at?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_deliveries_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "outbound_event_log"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_deliveries_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "event_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      event_subscriptions: {
        Row: {
          id: string
          tenant_id: string
          url: string
          description: string | null
          event_types: string[]
          secret_ciphertext: string
          previous_secret_ciphertext: string | null
          previous_secret_expires_at: string | null
          status: string
          consecutive_failures: number
          failing_since: string | null
          last_success_at: string | null
          last_failure_at: string | null
          disabled_reason: string | null
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          url: string
          description?: string | null
          event_types: string[]
          secret_ciphertext: string
          previous_secret_ciphertext?: string | null
          previous_secret_expires_at?: string | null
          status?: string
          consecutive_failures?: number
          failing_since?: string | null
          last_success_at?: string | null
          last_failure_at?: string | null
          disabled_reason?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          url?: string
          description?: string | null
          event_types?: string[]
          secret_ciphertext?: string
          previous_secret_ciphertext?: string | null
          previous_secret_expires_at?: string | null
          status?: string
          consecutive_failures?: number
          failing_since?: string | null
          last_success_at?: string | null
          last_failure_at?: string | null
          disabled_reason?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_subscriptions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      events_worker_heartbeat: {
        Row: {
          id: number
          beat_at: string | null
          last_summary: string | null
          alerted_at: string | null
        }
        Insert: {
          id?: number
          beat_at?: string | null
          last_summary?: string | null
          alerted_at?: string | null
        }
        Update: {
          id?: number
          beat_at?: string | null
          last_summary?: string | null
          alerted_at?: string | null
        }
        Relationships: []
      }
      exchange_rate_events: {
        Row: {
          id: string
          tenant_id: string
          currency: string
          action: string
          old_rate: number | null
          new_rate: number | null
          user_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          currency: string
          action: string
          old_rate?: number | null
          new_rate?: number | null
          user_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          currency?: string
          action?: string
          old_rate?: number | null
          new_rate?: number | null
          user_id?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exchange_rate_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      exchange_rate_snapshots: {
        Row: {
          id: string
          base_currency: string
          target_currency: string
          rate: number
          source: string
          captured_at: string
          created_at: string | null
        }
        Insert: {
          id?: string
          base_currency: string
          target_currency: string
          rate: number
          source?: string
          captured_at?: string
          created_at?: string | null
        }
        Update: {
          id?: string
          base_currency?: string
          target_currency?: string
          rate?: number
          source?: string
          captured_at?: string
          created_at?: string | null
        }
        Relationships: []
      }
      exchange_rates: {
        Row: {
          id: string
          tenant_id: string | null
          base_currency: string
          target_currency: string
          rate: number
          is_active: boolean | null
          last_updated_at: string | null
          created_at: string | null
          updated_at: string | null
          source: string | null
          api_fetched_at: string | null
          set_by: string | null
          set_at: string | null
        }
        Insert: {
          id?: string
          tenant_id?: string | null
          base_currency?: string
          target_currency: string
          rate: number
          is_active?: boolean | null
          last_updated_at?: string | null
          created_at?: string | null
          updated_at?: string | null
          source?: string | null
          api_fetched_at?: string | null
          set_by?: string | null
          set_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string | null
          base_currency?: string
          target_currency?: string
          rate?: number
          is_active?: boolean | null
          last_updated_at?: string | null
          created_at?: string | null
          updated_at?: string | null
          source?: string | null
          api_fetched_at?: string | null
          set_by?: string | null
          set_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "exchange_rates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      expired_price_confirmations: {
        Row: {
          b2b_quote_id: string | null
          confirmed_at: string
          confirmed_by: string | null
          id: string
          itinerary_id: string | null
          prices: Json
          tenant_id: string
        }
        Insert: {
          b2b_quote_id?: string | null
          confirmed_at?: string
          confirmed_by?: string | null
          id?: string
          itinerary_id?: string | null
          prices: Json
          tenant_id: string
        }
        Update: {
          b2b_quote_id?: string | null
          confirmed_at?: string
          confirmed_by?: string | null
          id?: string
          itinerary_id?: string | null
          prices?: Json
          tenant_id?: string
        }
        Relationships: []
      }
      expenses: {
        Row: {
          itinerary_service_id: string | null
          id: string
          tenant_id: string
          expense_number: string
          itinerary_id: string | null
          supplier_id: string | null
          category: string
          description: string | null
          amount: number
          currency: string
          expense_date: string
          supplier_name: string | null
          supplier_type: string | null
          receipt_url: string | null
          receipt_filename: string | null
          status: string
          payment_method: string | null
          payment_date: string | null
          payment_reference: string | null
          notes: string | null
          created_at: string | null
          updated_at: string | null
          booking_supplier_status_id: string | null
        }
        Insert: {
          itinerary_service_id?: string | null
          id?: string
          tenant_id: string
          expense_number: string
          itinerary_id?: string | null
          supplier_id?: string | null
          category: string
          description?: string | null
          amount: number
          currency?: string
          expense_date: string
          supplier_name?: string | null
          supplier_type?: string | null
          receipt_url?: string | null
          receipt_filename?: string | null
          status?: string
          payment_method?: string | null
          payment_date?: string | null
          payment_reference?: string | null
          notes?: string | null
          created_at?: string | null
          updated_at?: string | null
          booking_supplier_status_id?: string | null
        }
        Update: {
          itinerary_service_id?: string | null
          id?: string
          tenant_id?: string
          expense_number?: string
          itinerary_id?: string | null
          supplier_id?: string | null
          category?: string
          description?: string | null
          amount?: number
          currency?: string
          expense_date?: string
          supplier_name?: string | null
          supplier_type?: string | null
          receipt_url?: string | null
          receipt_filename?: string | null
          status?: string
          payment_method?: string | null
          payment_date?: string | null
          payment_reference?: string | null
          notes?: string | null
          created_at?: string | null
          updated_at?: string | null
          booking_supplier_status_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expenses_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_itinerary_id_fkey"
            columns: ["itinerary_id"]
            isOneToOne: false
            referencedRelation: "itineraries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_booking_supplier_status_id_fkey"
            columns: ["booking_supplier_status_id"]
            isOneToOne: false
            referencedRelation: "booking_supplier_status"
            referencedColumns: ["id"]
          },
        ]
      }
      extras_catalogue: {
        Row: {
          id: string
          tenant_id: string
          name: string
          description: string | null
          category: string | null
          supplier_cost: number | null
          supplier_id: string | null
          selling_price: number | null
          unit: string
          is_active: boolean
          created_at: string
          updated_at: string
          created_by: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          name: string
          description?: string | null
          category?: string | null
          supplier_cost?: number | null
          supplier_id?: string | null
          selling_price?: number | null
          unit?: string
          is_active?: boolean
          created_at?: string
          updated_at?: string
          created_by?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          name?: string
          description?: string | null
          category?: string | null
          supplier_cost?: number | null
          supplier_id?: string | null
          selling_price?: number | null
          unit?: string
          is_active?: boolean
          created_at?: string
          updated_at?: string
          created_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "extras_catalogue_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extras_catalogue_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      fail_open_events: {
        Row: {
          id: string
          tenant_id: string | null
          metric: string
          reason: string
          detail: string | null
          occurred_at: string
        }
        Insert: {
          id?: string
          tenant_id?: string | null
          metric: string
          reason: string
          detail?: string | null
          occurred_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string | null
          metric?: string
          reason?: string
          detail?: string | null
          occurred_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fail_open_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      fixed_daily_costs: {
        Row: {
          id: string
          tenant_id: string | null
          cost_type: string
          cost_per_person_per_day: number
          description: string | null
          is_active: boolean | null
          created_at: string | null
          updated_at: string | null
          rate_currency: string | null
        }
        Insert: {
          id?: string
          tenant_id?: string | null
          cost_type: string
          cost_per_person_per_day?: number
          description?: string | null
          is_active?: boolean | null
          created_at?: string | null
          updated_at?: string | null
          rate_currency?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string | null
          cost_type?: string
          cost_per_person_per_day?: number
          description?: string | null
          is_active?: boolean | null
          created_at?: string | null
          updated_at?: string | null
          rate_currency?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fixed_daily_costs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      flight_rates: {
        Row: {
          id: string
          tenant_id: string | null
          service_code: string | null
          route_from: string
          route_to: string
          route_name: string | null
          airline: string
          airline_code: string | null
          flight_number: string | null
          flight_type: string | null
          cabin_class: string | null
          departure_time: string | null
          arrival_time: string | null
          duration_minutes: number | null
          frequency: string | null
          base_rate_eur: number
          tax_eur: number | null
          base_rate_non_eur: number | null
          tax_non_eur: number | null
          baggage_kg: number | null
          carry_on_kg: number | null
          season: string | null
          rate_valid_from: string | null
          rate_valid_to: string | null
          supplier_id: string | null
          supplier_name: string | null
          notes: string | null
          is_active: boolean | null
          created_at: string | null
          updated_at: string | null
          rate_currency: string | null
          guide_rate: number | null
        }
        Insert: {
          id?: string
          tenant_id?: string | null
          service_code?: string | null
          route_from: string
          route_to: string
          route_name?: string | null
          airline: string
          airline_code?: string | null
          flight_number?: string | null
          flight_type?: string | null
          cabin_class?: string | null
          departure_time?: string | null
          arrival_time?: string | null
          duration_minutes?: number | null
          frequency?: string | null
          base_rate_eur?: number
          tax_eur?: number | null
          base_rate_non_eur?: number | null
          tax_non_eur?: number | null
          baggage_kg?: number | null
          carry_on_kg?: number | null
          season?: string | null
          rate_valid_from?: string | null
          rate_valid_to?: string | null
          supplier_id?: string | null
          supplier_name?: string | null
          notes?: string | null
          is_active?: boolean | null
          created_at?: string | null
          updated_at?: string | null
          rate_currency?: string | null
          guide_rate?: number | null
        }
        Update: {
          id?: string
          tenant_id?: string | null
          service_code?: string | null
          route_from?: string
          route_to?: string
          route_name?: string | null
          airline?: string
          airline_code?: string | null
          flight_number?: string | null
          flight_type?: string | null
          cabin_class?: string | null
          departure_time?: string | null
          arrival_time?: string | null
          duration_minutes?: number | null
          frequency?: string | null
          base_rate_eur?: number
          tax_eur?: number | null
          base_rate_non_eur?: number | null
          tax_non_eur?: number | null
          baggage_kg?: number | null
          carry_on_kg?: number | null
          season?: string | null
          rate_valid_from?: string | null
          rate_valid_to?: string | null
          supplier_id?: string | null
          supplier_name?: string | null
          notes?: string | null
          is_active?: boolean | null
          created_at?: string | null
          updated_at?: string | null
          rate_currency?: string | null
          guide_rate?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "flight_rates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flight_rates_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      follow_ups: {
        Row: {
          id: string
          tenant_id: string
          client_id: string
          title: string
          description: string | null
          due_date: string
          priority: string
          status: string
          assigned_to: string | null
          completed_at: string | null
          created_at: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          client_id: string
          title: string
          description?: string | null
          due_date: string
          priority?: string
          status?: string
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          client_id?: string
          title?: string
          description?: string | null
          due_date?: string
          priority?: string
          status?: string
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "follow_ups_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follow_ups_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      gmail_tokens: {
        Row: {
          id: string
          tenant_id: string | null
          user_id: string | null
          access_token: string
          refresh_token: string | null
          token_type: string | null
          expiry_date: string | null
          email_address: string | null
          created_at: string | null
          updated_at: string | null
          email: string | null
          token_expiry: string | null
        }
        Insert: {
          id?: string
          tenant_id?: string | null
          user_id?: string | null
          access_token: string
          refresh_token?: string | null
          token_type?: string | null
          expiry_date?: string | null
          email_address?: string | null
          created_at?: string | null
          updated_at?: string | null
          email?: string | null
          token_expiry?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string | null
          user_id?: string | null
          access_token?: string
          refresh_token?: string | null
          token_type?: string | null
          expiry_date?: string | null
          email_address?: string | null
          created_at?: string | null
          updated_at?: string | null
          email?: string | null
          token_expiry?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gmail_tokens_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      google_drive_connections: {
        Row: {
          tenant_id: string
          email: string
          refresh_token: string
          root_folder_id: string | null
          needs_reconnect: boolean
          connected_by: string | null
          connected_at: string
          updated_at: string
        }
        Insert: {
          tenant_id: string
          email: string
          refresh_token: string
          root_folder_id?: string | null
          needs_reconnect?: boolean
          connected_by?: string | null
          connected_at?: string
          updated_at?: string
        }
        Update: {
          tenant_id?: string
          email?: string
          refresh_token?: string
          root_folder_id?: string | null
          needs_reconnect?: boolean
          connected_by?: string | null
          connected_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "google_drive_connections_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      guide_rates: {
        Row: {
          id: string
          tenant_id: string
          guide_type: string | null
          city: string | null
          half_day_rate: number | null
          full_day_rate: number | null
          created_at: string | null
          service_code: string | null
          guide_language: string | null
          tour_duration: string | null
          base_rate_eur: number | null
          base_rate_non_eur: number | null
          season: string | null
          rate_valid_from: string | null
          rate_valid_to: string | null
          supplier_id: string | null
          notes: string | null
          is_active: boolean | null
          updated_at: string | null
          rate_currency: string | null
          guide_mode: string
          other_cities: string[]
          other_languages: string[]
        }
        Insert: {
          id?: string
          tenant_id: string
          guide_type?: string | null
          city?: string | null
          half_day_rate?: number | null
          full_day_rate?: number | null
          created_at?: string | null
          service_code?: string | null
          guide_language?: string | null
          tour_duration?: string | null
          base_rate_eur?: number | null
          base_rate_non_eur?: number | null
          season?: string | null
          rate_valid_from?: string | null
          rate_valid_to?: string | null
          supplier_id?: string | null
          notes?: string | null
          is_active?: boolean | null
          updated_at?: string | null
          rate_currency?: string | null
          guide_mode?: string
          other_cities?: string[]
          other_languages?: string[]
        }
        Update: {
          id?: string
          tenant_id?: string
          guide_type?: string | null
          city?: string | null
          half_day_rate?: number | null
          full_day_rate?: number | null
          created_at?: string | null
          service_code?: string | null
          guide_language?: string | null
          tour_duration?: string | null
          base_rate_eur?: number | null
          base_rate_non_eur?: number | null
          season?: string | null
          rate_valid_from?: string | null
          rate_valid_to?: string | null
          supplier_id?: string | null
          notes?: string | null
          is_active?: boolean | null
          updated_at?: string | null
          rate_currency?: string | null
          guide_mode?: string
          other_cities?: string[]
          other_languages?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "guide_rates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guide_rates_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      guides: {
        Row: {
          id: string
          guide_code: string | null
          full_name: string
          email: string | null
          phone: string | null
          whatsapp: string | null
          languages: string[] | null
          license_number: string | null
          specializations: string[] | null
          daily_rate: number | null
          half_day_rate: number | null
          is_active: boolean | null
          notes: string | null
          created_at: string | null
          updated_at: string | null
          tenant_id: string
          name: string | null
          specialties: string[] | null
          certification_number: string | null
          license_expiry: string | null
          max_group_size: number | null
          hourly_rate: number | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          address: string | null
          profile_photo_url: string | null
          tier: string | null
          is_preferred: boolean | null
          city: string | null
          team_member_id: string | null
          rate_currency: string | null
        }
        Insert: {
          id?: string
          guide_code?: string | null
          full_name: string
          email?: string | null
          phone?: string | null
          whatsapp?: string | null
          languages?: string[] | null
          license_number?: string | null
          specializations?: string[] | null
          daily_rate?: number | null
          half_day_rate?: number | null
          is_active?: boolean | null
          notes?: string | null
          created_at?: string | null
          updated_at?: string | null
          tenant_id: string
          name?: string | null
          specialties?: string[] | null
          certification_number?: string | null
          license_expiry?: string | null
          max_group_size?: number | null
          hourly_rate?: number | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          address?: string | null
          profile_photo_url?: string | null
          tier?: string | null
          is_preferred?: boolean | null
          city?: string | null
          team_member_id?: string | null
          rate_currency?: string | null
        }
        Update: {
          id?: string
          guide_code?: string | null
          full_name?: string
          email?: string | null
          phone?: string | null
          whatsapp?: string | null
          languages?: string[] | null
          license_number?: string | null
          specializations?: string[] | null
          daily_rate?: number | null
          half_day_rate?: number | null
          is_active?: boolean | null
          notes?: string | null
          created_at?: string | null
          updated_at?: string | null
          tenant_id?: string
          name?: string | null
          specialties?: string[] | null
          certification_number?: string | null
          license_expiry?: string | null
          max_group_size?: number | null
          hourly_rate?: number | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          address?: string | null
          profile_photo_url?: string | null
          tier?: string | null
          is_preferred?: boolean | null
          city?: string | null
          team_member_id?: string | null
          rate_currency?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "guides_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guides_team_member_id_fkey"
            columns: ["team_member_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      hotel_contacts: {
        Row: {
          id: string
          tenant_id: string
          name: string
          city: string | null
          address: string | null
          contact_phone: string | null
          contact_email: string | null
          contact_person: string | null
          star_rating: string | null
          tier: string | null
          property_type: string | null
          is_preferred: boolean | null
          is_active: boolean | null
          amenities: string[] | null
          notes: string | null
          created_at: string | null
          updated_at: string | null
          capacity: number | null
          rate_single_eur: number | null
          rate_double_eur: number | null
          rate_triple_eur: number | null
          rate_single_non_eur: number | null
          rate_double_non_eur: number | null
          rate_triple_non_eur: number | null
          rate_suite_eur: number | null
          rate_suite_non_eur: number | null
          high_season_markup_percent: number | null
          peak_season_markup_percent: number | null
          breakfast_included: boolean | null
          breakfast_rate_eur: number | null
          rate_valid_from: string | null
          rate_valid_to: string | null
          meal_plan: string | null
          child_policy: string | null
          low_season_from: string | null
          low_season_to: string | null
          high_season_from: string | null
          high_season_to: string | null
          peak_season_from: string | null
          peak_season_to: string | null
          peak_season_2_from: string | null
          peak_season_2_to: string | null
          contact_name: string | null
          reservations_email: string | null
          reservations_phone: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          name: string
          city?: string | null
          address?: string | null
          contact_phone?: string | null
          contact_email?: string | null
          contact_person?: string | null
          star_rating?: string | null
          tier?: string | null
          property_type?: string | null
          is_preferred?: boolean | null
          is_active?: boolean | null
          amenities?: string[] | null
          notes?: string | null
          created_at?: string | null
          updated_at?: string | null
          capacity?: number | null
          rate_single_eur?: number | null
          rate_double_eur?: number | null
          rate_triple_eur?: number | null
          rate_single_non_eur?: number | null
          rate_double_non_eur?: number | null
          rate_triple_non_eur?: number | null
          rate_suite_eur?: number | null
          rate_suite_non_eur?: number | null
          high_season_markup_percent?: number | null
          peak_season_markup_percent?: number | null
          breakfast_included?: boolean | null
          breakfast_rate_eur?: number | null
          rate_valid_from?: string | null
          rate_valid_to?: string | null
          meal_plan?: string | null
          child_policy?: string | null
          low_season_from?: string | null
          low_season_to?: string | null
          high_season_from?: string | null
          high_season_to?: string | null
          peak_season_from?: string | null
          peak_season_to?: string | null
          peak_season_2_from?: string | null
          peak_season_2_to?: string | null
          contact_name?: string | null
          reservations_email?: string | null
          reservations_phone?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          name?: string
          city?: string | null
          address?: string | null
          contact_phone?: string | null
          contact_email?: string | null
          contact_person?: string | null
          star_rating?: string | null
          tier?: string | null
          property_type?: string | null
          is_preferred?: boolean | null
          is_active?: boolean | null
          amenities?: string[] | null
          notes?: string | null
          created_at?: string | null
          updated_at?: string | null
          capacity?: number | null
          rate_single_eur?: number | null
          rate_double_eur?: number | null
          rate_triple_eur?: number | null
          rate_single_non_eur?: number | null
          rate_double_non_eur?: number | null
          rate_triple_non_eur?: number | null
          rate_suite_eur?: number | null
          rate_suite_non_eur?: number | null
          high_season_markup_percent?: number | null
          peak_season_markup_percent?: number | null
          breakfast_included?: boolean | null
          breakfast_rate_eur?: number | null
          rate_valid_from?: string | null
          rate_valid_to?: string | null
          meal_plan?: string | null
          child_policy?: string | null
          low_season_from?: string | null
          low_season_to?: string | null
          high_season_from?: string | null
          high_season_to?: string | null
          peak_season_from?: string | null
          peak_season_to?: string | null
          peak_season_2_from?: string | null
          peak_season_2_to?: string | null
          contact_name?: string | null
          reservations_email?: string | null
          reservations_phone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hotel_contacts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      hotel_staff: {
        Row: {
          id: string
          tenant_id: string
          name: string
          role: string | null
          hotel_id: string | null
          phone: string
          whatsapp: string | null
          email: string | null
          languages: string[] | null
          shift_times: string | null
          notes: string | null
          is_active: boolean | null
          created_at: string | null
          updated_at: string | null
          team_member_id: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          name: string
          role?: string | null
          hotel_id?: string | null
          phone: string
          whatsapp?: string | null
          email?: string | null
          languages?: string[] | null
          shift_times?: string | null
          notes?: string | null
          is_active?: boolean | null
          created_at?: string | null
          updated_at?: string | null
          team_member_id?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          name?: string
          role?: string | null
          hotel_id?: string | null
          phone?: string
          whatsapp?: string | null
          email?: string | null
          languages?: string[] | null
          shift_times?: string | null
          notes?: string | null
          is_active?: boolean | null
          created_at?: string | null
          updated_at?: string | null
          team_member_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hotel_staff_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hotel_staff_hotel_id_fkey"
            columns: ["hotel_id"]
            isOneToOne: false
            referencedRelation: "hotel_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hotel_staff_team_member_id_fkey"
            columns: ["team_member_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      hotel_staff_rates: {
        Row: {
          id: string
          tenant_id: string | null
          service_code: string | null
          service_type: string
          hotel_category: string | null
          rate_eur: number
          description: string | null
          notes: string | null
          is_active: boolean | null
          created_at: string | null
          updated_at: string | null
          destination: string | null
          rate_currency: string | null
          supplier_id: string | null
          supplier_name: string | null
          pricing_type: string
          max_capacity: number | null
          city: string | null
        }
        Insert: {
          id?: string
          tenant_id?: string | null
          service_code?: string | null
          service_type?: string
          hotel_category?: string | null
          rate_eur?: number
          description?: string | null
          notes?: string | null
          is_active?: boolean | null
          created_at?: string | null
          updated_at?: string | null
          destination?: string | null
          rate_currency?: string | null
          supplier_id?: string | null
          supplier_name?: string | null
          pricing_type?: string
          max_capacity?: number | null
          city?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string | null
          service_code?: string | null
          service_type?: string
          hotel_category?: string | null
          rate_eur?: number
          description?: string | null
          notes?: string | null
          is_active?: boolean | null
          created_at?: string | null
          updated_at?: string | null
          destination?: string | null
          rate_currency?: string | null
          supplier_id?: string | null
          supplier_name?: string | null
          pricing_type?: string
          max_capacity?: number | null
          city?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hotel_staff_rates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hotel_staff_rates_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_payments: {
        Row: {
          id: string
          tenant_id: string
          invoice_id: string
          amount: number
          currency: string
          payment_method: string
          payment_date: string
          transaction_reference: string | null
          notes: string | null
          created_at: string | null
          idempotency_key: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          invoice_id: string
          amount: number
          currency?: string
          payment_method?: string
          payment_date: string
          transaction_reference?: string | null
          notes?: string | null
          created_at?: string | null
          idempotency_key?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          invoice_id?: string
          amount?: number
          currency?: string
          payment_method?: string
          payment_date?: string
          transaction_reference?: string | null
          notes?: string | null
          created_at?: string | null
          idempotency_key?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoice_payments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_payments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_reminders: {
        Row: {
          id: string
          tenant_id: string
          invoice_id: string
          reminder_type: string
          recipient_email: string
          subject: string
          status: string
          error_message: string | null
          sent_at: string | null
          created_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          invoice_id: string
          reminder_type: string
          recipient_email: string
          subject: string
          status?: string
          error_message?: string | null
          sent_at?: string | null
          created_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          invoice_id?: string
          reminder_type?: string
          recipient_email?: string
          subject?: string
          status?: string
          error_message?: string | null
          sent_at?: string | null
          created_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoice_reminders_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_reminders_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          id: string
          tenant_id: string
          invoice_number: string
          invoice_type: string
          deposit_percent: number | null
          parent_invoice_id: string | null
          client_id: string | null
          itinerary_id: string | null
          client_name: string
          client_email: string | null
          line_items: Json
          subtotal: number
          tax_rate: number | null
          tax_amount: number | null
          discount_amount: number | null
          total_amount: number
          currency: string
          amount_paid: number
          balance_due: number
          status: string
          issue_date: string
          due_date: string | null
          sent_at: string | null
          paid_at: string | null
          payment_terms: string | null
          payment_instructions: string | null
          notes: string | null
          created_at: string | null
          updated_at: string | null
          last_reminder_sent: string | null
          reminder_count: number | null
          next_reminder_date: string | null
          reminder_paused: boolean | null
          created_by: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          invoice_number: string
          invoice_type?: string
          deposit_percent?: number | null
          parent_invoice_id?: string | null
          client_id?: string | null
          itinerary_id?: string | null
          client_name: string
          client_email?: string | null
          line_items?: Json
          subtotal?: number
          tax_rate?: number | null
          tax_amount?: number | null
          discount_amount?: number | null
          total_amount: number
          currency?: string
          amount_paid?: number
          balance_due: number
          status?: string
          issue_date: string
          due_date?: string | null
          sent_at?: string | null
          paid_at?: string | null
          payment_terms?: string | null
          payment_instructions?: string | null
          notes?: string | null
          created_at?: string | null
          updated_at?: string | null
          last_reminder_sent?: string | null
          reminder_count?: number | null
          next_reminder_date?: string | null
          reminder_paused?: boolean | null
          created_by?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          invoice_number?: string
          invoice_type?: string
          deposit_percent?: number | null
          parent_invoice_id?: string | null
          client_id?: string | null
          itinerary_id?: string | null
          client_name?: string
          client_email?: string | null
          line_items?: Json
          subtotal?: number
          tax_rate?: number | null
          tax_amount?: number | null
          discount_amount?: number | null
          total_amount?: number
          currency?: string
          amount_paid?: number
          balance_due?: number
          status?: string
          issue_date?: string
          due_date?: string | null
          sent_at?: string | null
          paid_at?: string | null
          payment_terms?: string | null
          payment_instructions?: string | null
          notes?: string | null
          created_at?: string | null
          updated_at?: string | null
          last_reminder_sent?: string | null
          reminder_count?: number | null
          next_reminder_date?: string | null
          reminder_paused?: boolean | null
          created_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_parent_invoice_id_fkey"
            columns: ["parent_invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_itinerary_id_fkey"
            columns: ["itinerary_id"]
            isOneToOne: false
            referencedRelation: "itineraries"
            referencedColumns: ["id"]
          },
        ]
      }
      itineraries: {
        Row: {
          sale: Json | null
          show_property_names: boolean
          tour_template_id: string | null
          coupon_code: string | null
          airport_dropoff: boolean | null
          airport_pickup: boolean | null
          request_checklist: Json | null
          own_hotels: Json | null
          child_ages: Json | null
          child_rules: Json | null
          id: string
          itinerary_code: string
          client_id: string | null
          client_name: string | null
          client_email: string | null
          client_phone: string | null
          trip_name: string | null
          travel_date: string | null
          start_date: string | null
          end_date: string | null
          total_days: number | null
          num_adults: number | null
          num_children: number | null
          package_type: string | null
          tier: string | null
          total_cost: number | null
          supplier_cost: number | null
          profit: number | null
          margin_percent: number | null
          selling_price: number | null
          currency: string | null
          status: string | null
          notes: string | null
          internal_notes: string | null
          pdf_url: string | null
          created_at: string | null
          updated_at: string | null
          tenant_id: string
          source: string | null
          source_conversation: string | null
          ai_model: string | null
          generation_mode: string | null
          cost_mode: string | null
          total_revenue: number | null
          nationality: string | null
          language: string | null
          is_euro_passport: boolean | null
          num_infants: number | null
          cancelled_at: string | null
          cancellation_reason: string | null
          user_id: string | null
          payment_status: string | null
          total_paid: number | null
          deposit_amount: number | null
          balance_due: number | null
          assigned_guide_id: string | null
          assigned_vehicle_id: string | null
          guide_notes: string | null
          vehicle_notes: string | null
          pickup_location: string | null
          pickup_time: string | null
          destinations: string[] | null
          num_travelers: number | null
          assigned_hotel_id: string | null
          assigned_restaurant_id: string | null
          assigned_airport_staff_id: string | null
          assigned_hotel_staff_id: string | null
          hotel_notes: string | null
          restaurant_notes: string | null
          airport_staff_notes: string | null
          hotel_staff_notes: string | null
          partner_id: string | null
          partner_commission_percent: number | null
          partner_commission_amount: number | null
          inclusions: string[] | null
          exclusions: string[] | null
          idempotency_key: string | null
          generation_warnings: Json | null
          thread_id: string | null
          assigned_to: string | null
          fx_frozen: Json | null
          markup_rules: Json | null
        }
        Insert: {
          sale?: Json | null
          show_property_names?: boolean
          tour_template_id?: string | null
          coupon_code?: string | null
          airport_dropoff?: boolean | null
          airport_pickup?: boolean | null
          request_checklist?: Json | null
          own_hotels?: Json | null
          child_ages?: Json | null
          child_rules?: Json | null
          id?: string
          itinerary_code: string
          client_id?: string | null
          client_name?: string | null
          client_email?: string | null
          client_phone?: string | null
          trip_name?: string | null
          travel_date?: string | null
          start_date?: string | null
          end_date?: string | null
          total_days?: number | null
          num_adults?: number | null
          num_children?: number | null
          package_type?: string | null
          tier?: string | null
          total_cost?: number | null
          supplier_cost?: number | null
          profit?: number | null
          margin_percent?: number | null
          selling_price?: number | null
          currency?: string | null
          status?: string | null
          notes?: string | null
          internal_notes?: string | null
          pdf_url?: string | null
          created_at?: string | null
          updated_at?: string | null
          tenant_id: string
          source?: string | null
          source_conversation?: string | null
          ai_model?: string | null
          generation_mode?: string | null
          cost_mode?: string | null
          total_revenue?: number | null
          nationality?: string | null
          language?: string | null
          is_euro_passport?: boolean | null
          num_infants?: number | null
          cancelled_at?: string | null
          cancellation_reason?: string | null
          user_id?: string | null
          payment_status?: string | null
          total_paid?: number | null
          deposit_amount?: number | null
          balance_due?: number | null
          assigned_guide_id?: string | null
          assigned_vehicle_id?: string | null
          guide_notes?: string | null
          vehicle_notes?: string | null
          pickup_location?: string | null
          pickup_time?: string | null
          destinations?: string[] | null
          num_travelers?: number | null
          assigned_hotel_id?: string | null
          assigned_restaurant_id?: string | null
          assigned_airport_staff_id?: string | null
          assigned_hotel_staff_id?: string | null
          hotel_notes?: string | null
          restaurant_notes?: string | null
          airport_staff_notes?: string | null
          hotel_staff_notes?: string | null
          partner_id?: string | null
          partner_commission_percent?: number | null
          partner_commission_amount?: number | null
          inclusions?: string[] | null
          exclusions?: string[] | null
          idempotency_key?: string | null
          generation_warnings?: Json | null
          thread_id?: string | null
          assigned_to?: string | null
          fx_frozen?: Json | null
          markup_rules?: Json | null
        }
        Update: {
          sale?: Json | null
          show_property_names?: boolean
          tour_template_id?: string | null
          coupon_code?: string | null
          airport_dropoff?: boolean | null
          airport_pickup?: boolean | null
          request_checklist?: Json | null
          own_hotels?: Json | null
          child_ages?: Json | null
          child_rules?: Json | null
          id?: string
          itinerary_code?: string
          client_id?: string | null
          client_name?: string | null
          client_email?: string | null
          client_phone?: string | null
          trip_name?: string | null
          travel_date?: string | null
          start_date?: string | null
          end_date?: string | null
          total_days?: number | null
          num_adults?: number | null
          num_children?: number | null
          package_type?: string | null
          tier?: string | null
          total_cost?: number | null
          supplier_cost?: number | null
          profit?: number | null
          margin_percent?: number | null
          selling_price?: number | null
          currency?: string | null
          status?: string | null
          notes?: string | null
          internal_notes?: string | null
          pdf_url?: string | null
          created_at?: string | null
          updated_at?: string | null
          tenant_id?: string
          source?: string | null
          source_conversation?: string | null
          ai_model?: string | null
          generation_mode?: string | null
          cost_mode?: string | null
          total_revenue?: number | null
          nationality?: string | null
          language?: string | null
          is_euro_passport?: boolean | null
          num_infants?: number | null
          cancelled_at?: string | null
          cancellation_reason?: string | null
          user_id?: string | null
          payment_status?: string | null
          total_paid?: number | null
          deposit_amount?: number | null
          balance_due?: number | null
          assigned_guide_id?: string | null
          assigned_vehicle_id?: string | null
          guide_notes?: string | null
          vehicle_notes?: string | null
          pickup_location?: string | null
          pickup_time?: string | null
          destinations?: string[] | null
          num_travelers?: number | null
          assigned_hotel_id?: string | null
          assigned_restaurant_id?: string | null
          assigned_airport_staff_id?: string | null
          assigned_hotel_staff_id?: string | null
          hotel_notes?: string | null
          restaurant_notes?: string | null
          airport_staff_notes?: string | null
          hotel_staff_notes?: string | null
          partner_id?: string | null
          partner_commission_percent?: number | null
          partner_commission_amount?: number | null
          inclusions?: string[] | null
          exclusions?: string[] | null
          idempotency_key?: string | null
          generation_warnings?: Json | null
          thread_id?: string | null
          assigned_to?: string | null
          fx_frozen?: Json | null
          markup_rules?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "itineraries_tour_template_id_fkey"
            columns: ["tour_template_id"]
            isOneToOne: false
            referencedRelation: "tour_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itineraries_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itineraries_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "communication_threads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itineraries_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      itinerary_days: {
        Row: {
          id: string
          itinerary_id: string
          day_number: number
          date: string | null
          title: string | null
          description: string | null
          city: string | null
          overnight_city: string | null
          is_arrival: boolean | null
          is_departure: boolean | null
          is_free_day: boolean | null
          guide_required: boolean | null
          transport_type: string | null
          accommodation_type: string | null
          hotel_id: string | null
          hotel_name: string | null
          created_at: string | null
          updated_at: string | null
          tenant_id: string
          attractions: string[] | null
          lunch_included: boolean | null
          dinner_included: boolean | null
          hotel_included: boolean | null
          flight_from: string | null
          is_cruise_day: boolean | null
          is_sailing_day: boolean | null
          is_transfer_only: boolean | null
          flight_to: string | null
          day_type: string
          overnight: boolean | null
          has_sightseeing: boolean | null
          airport_arrival: boolean | null
          airport_departure: boolean | null
          hotel_check_in: boolean | null
          hotel_check_out: boolean | null
          intercity: string | null
          block_code: string | null
        }
        Insert: {
          id?: string
          itinerary_id: string
          day_number: number
          date?: string | null
          title?: string | null
          description?: string | null
          city?: string | null
          overnight_city?: string | null
          is_arrival?: boolean | null
          is_departure?: boolean | null
          is_free_day?: boolean | null
          guide_required?: boolean | null
          transport_type?: string | null
          accommodation_type?: string | null
          hotel_id?: string | null
          hotel_name?: string | null
          created_at?: string | null
          updated_at?: string | null
          tenant_id: string
          attractions?: string[] | null
          lunch_included?: boolean | null
          dinner_included?: boolean | null
          hotel_included?: boolean | null
          flight_from?: string | null
          is_cruise_day?: boolean | null
          is_sailing_day?: boolean | null
          is_transfer_only?: boolean | null
          flight_to?: string | null
          day_type?: string
          overnight?: boolean | null
          has_sightseeing?: boolean | null
          airport_arrival?: boolean | null
          airport_departure?: boolean | null
          hotel_check_in?: boolean | null
          hotel_check_out?: boolean | null
          intercity?: string | null
          block_code?: string | null
        }
        Update: {
          id?: string
          itinerary_id?: string
          day_number?: number
          date?: string | null
          title?: string | null
          description?: string | null
          city?: string | null
          overnight_city?: string | null
          is_arrival?: boolean | null
          is_departure?: boolean | null
          is_free_day?: boolean | null
          guide_required?: boolean | null
          transport_type?: string | null
          accommodation_type?: string | null
          hotel_id?: string | null
          hotel_name?: string | null
          created_at?: string | null
          updated_at?: string | null
          tenant_id?: string
          attractions?: string[] | null
          lunch_included?: boolean | null
          dinner_included?: boolean | null
          hotel_included?: boolean | null
          flight_from?: string | null
          is_cruise_day?: boolean | null
          is_sailing_day?: boolean | null
          is_transfer_only?: boolean | null
          flight_to?: string | null
          day_type?: string
          overnight?: boolean | null
          has_sightseeing?: boolean | null
          airport_arrival?: boolean | null
          airport_departure?: boolean | null
          hotel_check_in?: boolean | null
          hotel_check_out?: boolean | null
          intercity?: string | null
          block_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "itinerary_days_itinerary_id_fkey"
            columns: ["itinerary_id"]
            isOneToOne: false
            referencedRelation: "itineraries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itinerary_days_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      itinerary_resources: {
        Row: {
          id: string
          tenant_id: string
          itinerary_id: string
          itinerary_day_id: string | null
          resource_type: string
          resource_id: string
          resource_name: string | null
          start_date: string
          end_date: string
          notes: string | null
          quantity: number
          cost_eur: number | null
          cost_non_eur: number | null
          status: string
          created_at: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          itinerary_id: string
          itinerary_day_id?: string | null
          resource_type: string
          resource_id: string
          resource_name?: string | null
          start_date: string
          end_date: string
          notes?: string | null
          quantity?: number
          cost_eur?: number | null
          cost_non_eur?: number | null
          status?: string
          created_at?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          itinerary_id?: string
          itinerary_day_id?: string | null
          resource_type?: string
          resource_id?: string
          resource_name?: string | null
          start_date?: string
          end_date?: string
          notes?: string | null
          quantity?: number
          cost_eur?: number | null
          cost_non_eur?: number | null
          status?: string
          created_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "itinerary_resources_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itinerary_resources_itinerary_id_fkey"
            columns: ["itinerary_id"]
            isOneToOne: false
            referencedRelation: "itineraries"
            referencedColumns: ["id"]
          },
        ]
      }
      itinerary_services: {
        Row: {
          child_costs: Json | null
          id: string
          itinerary_id: string | null
          day_id: string | null
          service_type: string | null
          service_name: string
          description: string | null
          supplier_id: string | null
          supplier_name: string | null
          quantity: number | null
          unit_cost: number | null
          total_cost: number | null
          service_date: string | null
          is_included: boolean | null
          created_at: string | null
          updated_at: string | null
          tenant_id: string
          client_price: number | null
          rate_eur: number | null
          rate_non_eur: number | null
          notes: string | null
          itinerary_day_id: string | null
          commission_percent: number | null
          commission_amount: number | null
          commission_status: string | null
          is_preferred_supplier: boolean | null
          vehicle_type: string | null
          is_optional: boolean | null
          service_code: string | null
          selling_price: number | null
          cost: number | null
          currency: string | null
          commission_rate: number | null
          pickup_location: string | null
          dropoff_location: string | null
          pickup_time: string | null
          supplier_currency: string | null
          supplier_cost_original: number | null
          exchange_rate_used: number | null
          cost_per_unit: number | null
          sold_by_supplier_id: string | null
          rate_table: string | null
          rate_id: string | null
          markup_percent: number | null
        }
        Insert: {
          child_costs?: Json | null
          id?: string
          itinerary_id?: string | null
          day_id?: string | null
          service_type?: string | null
          service_name: string
          description?: string | null
          supplier_id?: string | null
          supplier_name?: string | null
          quantity?: number | null
          unit_cost?: number | null
          total_cost?: number | null
          service_date?: string | null
          is_included?: boolean | null
          created_at?: string | null
          updated_at?: string | null
          tenant_id: string
          client_price?: number | null
          rate_eur?: number | null
          rate_non_eur?: number | null
          notes?: string | null
          itinerary_day_id?: string | null
          commission_percent?: number | null
          commission_amount?: number | null
          commission_status?: string | null
          is_preferred_supplier?: boolean | null
          vehicle_type?: string | null
          is_optional?: boolean | null
          service_code?: string | null
          selling_price?: number | null
          cost?: number | null
          currency?: string | null
          commission_rate?: number | null
          pickup_location?: string | null
          dropoff_location?: string | null
          pickup_time?: string | null
          supplier_currency?: string | null
          supplier_cost_original?: number | null
          exchange_rate_used?: number | null
          cost_per_unit?: number | null
          sold_by_supplier_id?: string | null
          rate_table?: string | null
          rate_id?: string | null
          markup_percent?: number | null
        }
        Update: {
          child_costs?: Json | null
          id?: string
          itinerary_id?: string | null
          day_id?: string | null
          service_type?: string | null
          service_name?: string
          description?: string | null
          supplier_id?: string | null
          supplier_name?: string | null
          quantity?: number | null
          unit_cost?: number | null
          total_cost?: number | null
          service_date?: string | null
          is_included?: boolean | null
          created_at?: string | null
          updated_at?: string | null
          tenant_id?: string
          client_price?: number | null
          rate_eur?: number | null
          rate_non_eur?: number | null
          notes?: string | null
          itinerary_day_id?: string | null
          commission_percent?: number | null
          commission_amount?: number | null
          commission_status?: string | null
          is_preferred_supplier?: boolean | null
          vehicle_type?: string | null
          is_optional?: boolean | null
          service_code?: string | null
          selling_price?: number | null
          cost?: number | null
          currency?: string | null
          commission_rate?: number | null
          pickup_location?: string | null
          dropoff_location?: string | null
          pickup_time?: string | null
          supplier_currency?: string | null
          supplier_cost_original?: number | null
          exchange_rate_used?: number | null
          cost_per_unit?: number | null
          sold_by_supplier_id?: string | null
          rate_table?: string | null
          rate_id?: string | null
          markup_percent?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "itinerary_services_itinerary_id_fkey"
            columns: ["itinerary_id"]
            isOneToOne: false
            referencedRelation: "itineraries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itinerary_services_day_id_fkey"
            columns: ["day_id"]
            isOneToOne: false
            referencedRelation: "itinerary_days"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itinerary_services_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itinerary_services_itinerary_day_id_fkey"
            columns: ["itinerary_day_id"]
            isOneToOne: false
            referencedRelation: "itinerary_days"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itinerary_services_sold_by_supplier_id_fkey"
            columns: ["sold_by_supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      itinerary_shares: {
        Row: {
          id: string
          tenant_id: string
          itinerary_id: string
          token: string
          created_by: string | null
          created_at: string
          revoked_at: string | null
          view_count: number
          last_viewed_at: string | null
          incomplete_approved_gaps: Json | null
          incomplete_approved_at: string | null
          incomplete_approved_by: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          itinerary_id: string
          token: string
          created_by?: string | null
          created_at?: string
          revoked_at?: string | null
          view_count?: number
          last_viewed_at?: string | null
          incomplete_approved_gaps?: Json | null
          incomplete_approved_at?: string | null
          incomplete_approved_by?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          itinerary_id?: string
          token?: string
          created_by?: string | null
          created_at?: string
          revoked_at?: string | null
          view_count?: number
          last_viewed_at?: string | null
          incomplete_approved_gaps?: Json | null
          incomplete_approved_at?: string | null
          incomplete_approved_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "itinerary_shares_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itinerary_shares_itinerary_id_fkey"
            columns: ["itinerary_id"]
            isOneToOne: false
            referencedRelation: "itineraries"
            referencedColumns: ["id"]
          },
        ]
      }
      job_runs: {
        Row: {
          id: string
          job_name: string
          started_at: string
          finished_at: string | null
          outcome: string | null
          detail: string | null
          created_at: string
        }
        Insert: {
          id?: string
          job_name: string
          started_at?: string
          finished_at?: string | null
          outcome?: string | null
          detail?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          job_name?: string
          started_at?: string
          finished_at?: string | null
          outcome?: string | null
          detail?: string | null
          created_at?: string
        }
        Relationships: []
      }
      land_packages: {
        Row: {
          id: string
          tenant_id: string
          supplier_id: string | null
          service_code: string | null
          package_name: string
          city: string | null
          start_city: string | null
          duration_days: number
          night_places: string[]
          meals: Json
          includes_transport: boolean
          includes_local_vehicle: boolean
          includes_guide: boolean
          includes_entrance: boolean
          covered_attractions: string[]
          vehicle_capacity: number | null
          base_rate_eur: number | null
          base_rate_non_eur: number | null
          rate_currency: string | null
          description: string | null
          notes: string | null
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          supplier_id?: string | null
          service_code?: string | null
          package_name: string
          city?: string | null
          start_city?: string | null
          duration_days: number
          night_places?: string[]
          meals?: Json
          includes_transport?: boolean
          includes_local_vehicle?: boolean
          includes_guide?: boolean
          includes_entrance?: boolean
          covered_attractions?: string[]
          vehicle_capacity?: number | null
          base_rate_eur?: number | null
          base_rate_non_eur?: number | null
          rate_currency?: string | null
          description?: string | null
          notes?: string | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          supplier_id?: string | null
          service_code?: string | null
          package_name?: string
          city?: string | null
          start_city?: string | null
          duration_days?: number
          night_places?: string[]
          meals?: Json
          includes_transport?: boolean
          includes_local_vehicle?: boolean
          includes_guide?: boolean
          includes_entrance?: boolean
          covered_attractions?: string[]
          vehicle_capacity?: number | null
          base_rate_eur?: number | null
          base_rate_non_eur?: number | null
          rate_currency?: string | null
          description?: string | null
          notes?: string | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "land_packages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "land_packages_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      map_sites: {
        Row: {
          id: string
          name: string
          city: string
          match_key: string
          lat: number | null
          lng: number | null
          position_source: string | null
          position_set_at: string | null
          set_by_tenant: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          city: string
          match_key: string
          lat?: number | null
          lng?: number | null
          position_source?: string | null
          position_set_at?: string | null
          set_by_tenant?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          city?: string
          match_key?: string
          lat?: number | null
          lng?: number | null
          position_source?: string | null
          position_set_at?: string | null
          set_by_tenant?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "map_sites_set_by_tenant_fkey"
            columns: ["set_by_tenant"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      meal_rates: {
        Row: {
          id: string
          tenant_id: string
          restaurant_name: string | null
          meal_type: string | null
          tier: string | null
          city: string | null
          base_rate_eur: number | null
          base_rate_non_eur: number | null
          created_at: string | null
          service_code: string | null
          cuisine_type: string | null
          restaurant_type: string | null
          season: string | null
          rate_valid_from: string | null
          rate_valid_to: string | null
          supplier_id: string | null
          supplier_name: string | null
          meal_category: string | null
          dietary_options: Json | null
          per_person_rate: boolean | null
          minimum_pax: number | null
          notes: string | null
          is_active: boolean | null
          updated_at: string | null
          is_preferred: boolean | null
          rate_currency: string | null
          other_meal_types: string[]
        }
        Insert: {
          id?: string
          tenant_id: string
          restaurant_name?: string | null
          meal_type?: string | null
          tier?: string | null
          city?: string | null
          base_rate_eur?: number | null
          base_rate_non_eur?: number | null
          created_at?: string | null
          service_code?: string | null
          cuisine_type?: string | null
          restaurant_type?: string | null
          season?: string | null
          rate_valid_from?: string | null
          rate_valid_to?: string | null
          supplier_id?: string | null
          supplier_name?: string | null
          meal_category?: string | null
          dietary_options?: Json | null
          per_person_rate?: boolean | null
          minimum_pax?: number | null
          notes?: string | null
          is_active?: boolean | null
          updated_at?: string | null
          is_preferred?: boolean | null
          rate_currency?: string | null
          other_meal_types?: string[]
        }
        Update: {
          id?: string
          tenant_id?: string
          restaurant_name?: string | null
          meal_type?: string | null
          tier?: string | null
          city?: string | null
          base_rate_eur?: number | null
          base_rate_non_eur?: number | null
          created_at?: string | null
          service_code?: string | null
          cuisine_type?: string | null
          restaurant_type?: string | null
          season?: string | null
          rate_valid_from?: string | null
          rate_valid_to?: string | null
          supplier_id?: string | null
          supplier_name?: string | null
          meal_category?: string | null
          dietary_options?: Json | null
          per_person_rate?: boolean | null
          minimum_pax?: number | null
          notes?: string | null
          is_active?: boolean | null
          updated_at?: string | null
          is_preferred?: boolean | null
          rate_currency?: string | null
          other_meal_types?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "meal_rates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_rates_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      message_templates: {
        Row: {
          id: string
          tenant_id: string
          name: string
          category: string | null
          channel: string | null
          subject: string | null
          body: string
          variables: Json | null
          is_active: boolean | null
          usage_count: number | null
          last_used_at: string | null
          created_at: string | null
          updated_at: string | null
          description: string | null
          subcategory: string | null
          placeholders: string[] | null
          version: number | null
          last_modified_by: string | null
          language: string | null
          parent_template_id: string | null
          created_by: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          name: string
          category?: string | null
          channel?: string | null
          subject?: string | null
          body: string
          variables?: Json | null
          is_active?: boolean | null
          usage_count?: number | null
          last_used_at?: string | null
          created_at?: string | null
          updated_at?: string | null
          description?: string | null
          subcategory?: string | null
          placeholders?: string[] | null
          version?: number | null
          last_modified_by?: string | null
          language?: string | null
          parent_template_id?: string | null
          created_by?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          name?: string
          category?: string | null
          channel?: string | null
          subject?: string | null
          body?: string
          variables?: Json | null
          is_active?: boolean | null
          usage_count?: number | null
          last_used_at?: string | null
          created_at?: string | null
          updated_at?: string | null
          description?: string | null
          subcategory?: string | null
          placeholders?: string[] | null
          version?: number | null
          last_modified_by?: string | null
          language?: string | null
          parent_template_id?: string | null
          created_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "message_templates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_templates_parent_template_id_fkey"
            columns: ["parent_template_id"]
            isOneToOne: false
            referencedRelation: "message_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      nile_cruises: {
        Row: {
          id: string
          tenant_id: string
          ship_name: string
          cabin_type: string | null
          rate_low_season: number | null
          rate_high_season: number | null
          rate_peak_season: number | null
          created_at: string | null
          ppd_eur: number | null
          ppd_non_eur: number | null
          single_supplement_eur: number | null
          single_supplement_non_eur: number | null
          triple_reduction_eur: number | null
          triple_reduction_non_eur: number | null
          supplements: Json | null
          high_season_ppd_eur: number | null
          high_season_ppd_non_eur: number | null
          high_season_single_supplement_eur: number | null
          high_season_single_supplement_non_eur: number | null
          high_season_triple_reduction_eur: number | null
          high_season_triple_reduction_non_eur: number | null
          peak_season_ppd_eur: number | null
          peak_season_ppd_non_eur: number | null
          peak_season_single_supplement_eur: number | null
          peak_season_single_supplement_non_eur: number | null
          peak_season_triple_reduction_eur: number | null
          peak_season_triple_reduction_non_eur: number | null
          supplier_id: string | null
          cruise_code: string | null
          ship_category: string | null
          route_name: string | null
          embark_city: string | null
          disembark_city: string | null
          duration_nights: Json | null
          tier: string | null
          is_preferred: boolean | null
          is_active: boolean | null
          rate_single_eur: number | null
          rate_double_eur: number | null
          rate_triple_eur: number | null
          low_season_start: string | null
          low_season_end: string | null
          high_season_start: string | null
          high_season_end: string | null
          peak_season_1_start: string | null
          peak_season_1_end: string | null
          peak_season_2_start: string | null
          peak_season_2_end: string | null
          rate_valid_from: string | null
          rate_valid_to: string | null
          meals_included: string | null
          sightseeing_included: boolean | null
          description: string | null
          notes: string | null
          updated_at: string | null
          season: string | null
          season_start: string | null
          season_end: string | null
          supplier_name: string | null
          rate_double_eur_low: number | null
          rate_double_eur_high: number | null
          rate_double_eur_peak: number | null
          rate_low_single_eur: number | null
          rate_low_double_eur: number | null
          rate_low_triple_eur: number | null
          rate_low_suite_eur: number | null
          rate_low_single_non_eur: number | null
          rate_low_double_non_eur: number | null
          rate_low_triple_non_eur: number | null
          rate_low_suite_non_eur: number | null
          rate_high_single_eur: number | null
          rate_high_double_eur: number | null
          rate_high_triple_eur: number | null
          rate_high_suite_eur: number | null
          rate_high_single_non_eur: number | null
          rate_high_double_non_eur: number | null
          rate_high_triple_non_eur: number | null
          rate_high_suite_non_eur: number | null
          rate_peak_single_eur: number | null
          rate_peak_double_eur: number | null
          rate_peak_triple_eur: number | null
          rate_peak_suite_eur: number | null
          rate_peak_single_non_eur: number | null
          rate_peak_double_non_eur: number | null
          rate_peak_triple_non_eur: number | null
          rate_peak_suite_non_eur: number | null
          rate_currency: string | null
          seasons: Json | null
          property_id: string | null
          sailing_days: string[]
        }
        Insert: {
          id?: string
          tenant_id: string
          ship_name: string
          cabin_type?: string | null
          rate_low_season?: number | null
          rate_high_season?: number | null
          rate_peak_season?: number | null
          created_at?: string | null
          ppd_eur?: number | null
          ppd_non_eur?: number | null
          single_supplement_eur?: number | null
          single_supplement_non_eur?: number | null
          triple_reduction_eur?: number | null
          triple_reduction_non_eur?: number | null
          supplements?: Json | null
          high_season_ppd_eur?: number | null
          high_season_ppd_non_eur?: number | null
          high_season_single_supplement_eur?: number | null
          high_season_single_supplement_non_eur?: number | null
          high_season_triple_reduction_eur?: number | null
          high_season_triple_reduction_non_eur?: number | null
          peak_season_ppd_eur?: number | null
          peak_season_ppd_non_eur?: number | null
          peak_season_single_supplement_eur?: number | null
          peak_season_single_supplement_non_eur?: number | null
          peak_season_triple_reduction_eur?: number | null
          peak_season_triple_reduction_non_eur?: number | null
          supplier_id?: string | null
          cruise_code?: string | null
          ship_category?: string | null
          route_name?: string | null
          embark_city?: string | null
          disembark_city?: string | null
          duration_nights?: Json | null
          tier?: string | null
          is_preferred?: boolean | null
          is_active?: boolean | null
          rate_single_eur?: number | null
          rate_double_eur?: number | null
          rate_triple_eur?: number | null
          low_season_start?: string | null
          low_season_end?: string | null
          high_season_start?: string | null
          high_season_end?: string | null
          peak_season_1_start?: string | null
          peak_season_1_end?: string | null
          peak_season_2_start?: string | null
          peak_season_2_end?: string | null
          rate_valid_from?: string | null
          rate_valid_to?: string | null
          meals_included?: string | null
          sightseeing_included?: boolean | null
          description?: string | null
          notes?: string | null
          updated_at?: string | null
          season?: string | null
          season_start?: string | null
          season_end?: string | null
          supplier_name?: string | null
          rate_double_eur_low?: number | null
          rate_double_eur_high?: number | null
          rate_double_eur_peak?: number | null
          rate_low_single_eur?: number | null
          rate_low_double_eur?: number | null
          rate_low_triple_eur?: number | null
          rate_low_suite_eur?: number | null
          rate_low_single_non_eur?: number | null
          rate_low_double_non_eur?: number | null
          rate_low_triple_non_eur?: number | null
          rate_low_suite_non_eur?: number | null
          rate_high_single_eur?: number | null
          rate_high_double_eur?: number | null
          rate_high_triple_eur?: number | null
          rate_high_suite_eur?: number | null
          rate_high_single_non_eur?: number | null
          rate_high_double_non_eur?: number | null
          rate_high_triple_non_eur?: number | null
          rate_high_suite_non_eur?: number | null
          rate_peak_single_eur?: number | null
          rate_peak_double_eur?: number | null
          rate_peak_triple_eur?: number | null
          rate_peak_suite_eur?: number | null
          rate_peak_single_non_eur?: number | null
          rate_peak_double_non_eur?: number | null
          rate_peak_triple_non_eur?: number | null
          rate_peak_suite_non_eur?: number | null
          rate_currency?: string | null
          seasons?: Json | null
          property_id?: string | null
          sailing_days?: string[]
        }
        Update: {
          id?: string
          tenant_id?: string
          ship_name?: string
          cabin_type?: string | null
          rate_low_season?: number | null
          rate_high_season?: number | null
          rate_peak_season?: number | null
          created_at?: string | null
          ppd_eur?: number | null
          ppd_non_eur?: number | null
          single_supplement_eur?: number | null
          single_supplement_non_eur?: number | null
          triple_reduction_eur?: number | null
          triple_reduction_non_eur?: number | null
          supplements?: Json | null
          high_season_ppd_eur?: number | null
          high_season_ppd_non_eur?: number | null
          high_season_single_supplement_eur?: number | null
          high_season_single_supplement_non_eur?: number | null
          high_season_triple_reduction_eur?: number | null
          high_season_triple_reduction_non_eur?: number | null
          peak_season_ppd_eur?: number | null
          peak_season_ppd_non_eur?: number | null
          peak_season_single_supplement_eur?: number | null
          peak_season_single_supplement_non_eur?: number | null
          peak_season_triple_reduction_eur?: number | null
          peak_season_triple_reduction_non_eur?: number | null
          supplier_id?: string | null
          cruise_code?: string | null
          ship_category?: string | null
          route_name?: string | null
          embark_city?: string | null
          disembark_city?: string | null
          duration_nights?: Json | null
          tier?: string | null
          is_preferred?: boolean | null
          is_active?: boolean | null
          rate_single_eur?: number | null
          rate_double_eur?: number | null
          rate_triple_eur?: number | null
          low_season_start?: string | null
          low_season_end?: string | null
          high_season_start?: string | null
          high_season_end?: string | null
          peak_season_1_start?: string | null
          peak_season_1_end?: string | null
          peak_season_2_start?: string | null
          peak_season_2_end?: string | null
          rate_valid_from?: string | null
          rate_valid_to?: string | null
          meals_included?: string | null
          sightseeing_included?: boolean | null
          description?: string | null
          notes?: string | null
          updated_at?: string | null
          season?: string | null
          season_start?: string | null
          season_end?: string | null
          supplier_name?: string | null
          rate_double_eur_low?: number | null
          rate_double_eur_high?: number | null
          rate_double_eur_peak?: number | null
          rate_low_single_eur?: number | null
          rate_low_double_eur?: number | null
          rate_low_triple_eur?: number | null
          rate_low_suite_eur?: number | null
          rate_low_single_non_eur?: number | null
          rate_low_double_non_eur?: number | null
          rate_low_triple_non_eur?: number | null
          rate_low_suite_non_eur?: number | null
          rate_high_single_eur?: number | null
          rate_high_double_eur?: number | null
          rate_high_triple_eur?: number | null
          rate_high_suite_eur?: number | null
          rate_high_single_non_eur?: number | null
          rate_high_double_non_eur?: number | null
          rate_high_triple_non_eur?: number | null
          rate_high_suite_non_eur?: number | null
          rate_peak_single_eur?: number | null
          rate_peak_double_eur?: number | null
          rate_peak_triple_eur?: number | null
          rate_peak_suite_eur?: number | null
          rate_peak_single_non_eur?: number | null
          rate_peak_double_non_eur?: number | null
          rate_peak_triple_non_eur?: number | null
          rate_peak_suite_non_eur?: number | null
          rate_currency?: string | null
          seasons?: Json | null
          property_id?: string | null
          sailing_days?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "nile_cruises_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nile_cruises_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nile_cruises_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "supplier_properties"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          id: string
          team_member_id: string | null
          type: string
          title: string
          message: string | null
          link: string | null
          related_task_id: string | null
          is_read: boolean
          email_sent: boolean
          created_at: string
          user_id: string | null
          dedupe_key: string | null
        }
        Insert: {
          id?: string
          team_member_id?: string | null
          type: string
          title: string
          message?: string | null
          link?: string | null
          related_task_id?: string | null
          is_read?: boolean
          email_sent?: boolean
          created_at?: string
          user_id?: string | null
          dedupe_key?: string | null
        }
        Update: {
          id?: string
          team_member_id?: string | null
          type?: string
          title?: string
          message?: string | null
          link?: string | null
          related_task_id?: string | null
          is_read?: boolean
          email_sent?: boolean
          created_at?: string
          user_id?: string | null
          dedupe_key?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_team_member_id_fkey"
            columns: ["team_member_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_related_task_id_fkey"
            columns: ["related_task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      operator_capacity: {
        Row: {
          id: string
          tenant_id: string
          date: string
          status: string
          max_groups: number
          booked_groups: number
          max_guides: number | null
          booked_guides: number | null
          max_vehicles: number | null
          booked_vehicles: number | null
          notes: string | null
          internal_notes: string | null
          reason: string | null
          created_at: string | null
          updated_at: string | null
          created_by: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          date: string
          status?: string
          max_groups?: number
          booked_groups?: number
          max_guides?: number | null
          booked_guides?: number | null
          max_vehicles?: number | null
          booked_vehicles?: number | null
          notes?: string | null
          internal_notes?: string | null
          reason?: string | null
          created_at?: string | null
          updated_at?: string | null
          created_by?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          date?: string
          status?: string
          max_groups?: number
          booked_groups?: number
          max_guides?: number | null
          booked_guides?: number | null
          max_vehicles?: number | null
          booked_vehicles?: number | null
          notes?: string | null
          internal_notes?: string | null
          reason?: string | null
          created_at?: string | null
          updated_at?: string | null
          created_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "operator_capacity_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      outbound_event_log: {
        Row: {
          id: number
          company_id: string
          event_type: string
          entity_table: string
          entity_id: string
          from_status: string | null
          to_status: string | null
          source: string
          occurred_at: string
          payload: Json | null
          schema_version: number | null
          built_at: string | null
          build_error: string | null
          claimed_until: string | null
        }
        Insert: {
          id?: number
          company_id: string
          event_type: string
          entity_table: string
          entity_id: string
          from_status?: string | null
          to_status?: string | null
          source: string
          occurred_at?: string
          payload?: Json | null
          schema_version?: number | null
          built_at?: string | null
          build_error?: string | null
          claimed_until?: string | null
        }
        Update: {
          id?: number
          company_id?: string
          event_type?: string
          entity_table?: string
          entity_id?: string
          from_status?: string | null
          to_status?: string | null
          source?: string
          occurred_at?: string
          payload?: Json | null
          schema_version?: number | null
          built_at?: string | null
          build_error?: string | null
          claimed_until?: string | null
        }
        Relationships: []
      }
      payments: {
        Row: {
          id: string
          tenant_id: string
          itinerary_id: string | null
          client_id: string | null
          amount: number
          currency: string
          payment_method: string
          payment_date: string
          transaction_reference: string | null
          status: string
          notes: string | null
          created_at: string | null
          updated_at: string | null
          payment_type: string
          due_date: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          itinerary_id?: string | null
          client_id?: string | null
          amount: number
          currency?: string
          payment_method: string
          payment_date: string
          transaction_reference?: string | null
          status?: string
          notes?: string | null
          created_at?: string | null
          updated_at?: string | null
          payment_type?: string
          due_date?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          itinerary_id?: string | null
          client_id?: string | null
          amount?: number
          currency?: string
          payment_method?: string
          payment_date?: string
          transaction_reference?: string | null
          status?: string
          notes?: string | null
          created_at?: string | null
          updated_at?: string | null
          payment_type?: string
          due_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_itinerary_id_fkey"
            columns: ["itinerary_id"]
            isOneToOne: false
            referencedRelation: "itineraries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      pricing_season_dates: {
        Row: {
          id: string
          tenant_id: string
          season_id: string
          start_date: string
          end_date: string
          label: string | null
          created_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          season_id: string
          start_date: string
          end_date: string
          label?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          season_id?: string
          start_date?: string
          end_date?: string
          label?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pricing_season_dates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_season_dates_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "pricing_seasons"
            referencedColumns: ["id"]
          },
        ]
      }
      pricing_seasons: {
        Row: {
          id: string
          tenant_id: string
          name: string
          uplift_percent: number
          colour: string
          display_order: number
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          name: string
          uplift_percent?: number
          colour?: string
          display_order?: number
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          name?: string
          uplift_percent?: number
          colour?: string
          display_order?: number
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pricing_seasons_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      prompt_templates: {
        Row: {
          id: string
          tenant_id: string
          name: string
          purpose: string
          description: string | null
          system_prompt: string | null
          user_prompt_template: string
          variables: Json
          model: string
          temperature: number | null
          max_tokens: number
          is_default: boolean
          is_active: boolean
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          name: string
          purpose: string
          description?: string | null
          system_prompt?: string | null
          user_prompt_template: string
          variables?: Json
          model?: string
          temperature?: number | null
          max_tokens?: number
          is_default?: boolean
          is_active?: boolean
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          name?: string
          purpose?: string
          description?: string | null
          system_prompt?: string | null
          user_prompt_template?: string
          variables?: Json
          model?: string
          temperature?: number | null
          max_tokens?: number
          is_default?: boolean
          is_active?: boolean
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "prompt_templates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      publish_change_log: {
        Row: {
          id: number
          tenant_id: string | null
          table_name: string
          record_id: string | null
          op: string
          template_id: string | null
          changed_fields: string[]
          is_active: boolean | null
          changed_at: string
          processed_at: string | null
          attempts: number
          error: string | null
        }
        Insert: {
          id?: number
          tenant_id?: string | null
          table_name: string
          record_id?: string | null
          op: string
          template_id?: string | null
          changed_fields?: string[]
          is_active?: boolean | null
          changed_at?: string
          processed_at?: string | null
          attempts?: number
          error?: string | null
        }
        Update: {
          id?: number
          tenant_id?: string | null
          table_name?: string
          record_id?: string | null
          op?: string
          template_id?: string | null
          changed_fields?: string[]
          is_active?: boolean | null
          changed_at?: string
          processed_at?: string | null
          attempts?: number
          error?: string | null
        }
        Relationships: []
      }
      publish_domains: {
        Row: {
          id: string
          tenant_id: string
          site_id: string
          hostname: string
          kind: string
          status: string
          provider_ref: string | null
          verified_at: string | null
          last_checked_at: string | null
          last_error: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          site_id: string
          hostname: string
          kind?: string
          status?: string
          provider_ref?: string | null
          verified_at?: string | null
          last_checked_at?: string | null
          last_error?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          site_id?: string
          hostname?: string
          kind?: string
          status?: string
          provider_ref?: string | null
          verified_at?: string | null
          last_checked_at?: string | null
          last_error?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "publish_domains_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      publish_drafts: {
        Row: {
          id: string
          tenant_id: string
          page_id: string
          language: string
          kind: string
          content: Json
          sources: Json
          check_result: Json | null
          status: string
          origin: string
          model: string | null
          prompt_version: string | null
          fact_fingerprint: string | null
          reviewer_note: string | null
          reviewed_by: string | null
          reviewed_at: string | null
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          page_id: string
          language: string
          kind: string
          content?: Json
          sources?: Json
          check_result?: Json | null
          status?: string
          origin?: string
          model?: string | null
          prompt_version?: string | null
          fact_fingerprint?: string | null
          reviewer_note?: string | null
          reviewed_by?: string | null
          reviewed_at?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          page_id?: string
          language?: string
          kind?: string
          content?: Json
          sources?: Json
          check_result?: Json | null
          status?: string
          origin?: string
          model?: string | null
          prompt_version?: string | null
          fact_fingerprint?: string | null
          reviewer_note?: string | null
          reviewed_by?: string | null
          reviewed_at?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "publish_drafts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      publish_enquiries: {
        Row: {
          id: string
          tenant_id: string
          site_id: string | null
          page_id: string | null
          client_id: string | null
          source: string
          landing_url: string | null
          campaign: string | null
          utm: Json
          language: string | null
          tour_template_id: string | null
          dates: Json | null
          travellers: number | null
          message: string | null
          concierge_brief_id: string | null
          whatsapp_conversation_id: string | null
          ref_token: string | null
          created_at: string
          whatsapp: string | null
          country: string | null
          nights: number | null
          adults: number | null
          children: number | null
          interests: string[]
          consent_at: string | null
          external_ref: string | null
          first_page: string | null
          referrer_domain: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          site_id?: string | null
          page_id?: string | null
          client_id?: string | null
          source: string
          landing_url?: string | null
          campaign?: string | null
          utm?: Json
          language?: string | null
          tour_template_id?: string | null
          dates?: Json | null
          travellers?: number | null
          message?: string | null
          concierge_brief_id?: string | null
          whatsapp_conversation_id?: string | null
          ref_token?: string | null
          created_at?: string
          whatsapp?: string | null
          country?: string | null
          nights?: number | null
          adults?: number | null
          children?: number | null
          interests?: string[]
          consent_at?: string | null
          external_ref?: string | null
          first_page?: string | null
          referrer_domain?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          site_id?: string | null
          page_id?: string | null
          client_id?: string | null
          source?: string
          landing_url?: string | null
          campaign?: string | null
          utm?: Json
          language?: string | null
          tour_template_id?: string | null
          dates?: Json | null
          travellers?: number | null
          message?: string | null
          concierge_brief_id?: string | null
          whatsapp_conversation_id?: string | null
          ref_token?: string | null
          created_at?: string
          whatsapp?: string | null
          country?: string | null
          nights?: number | null
          adults?: number | null
          children?: number | null
          interests?: string[]
          consent_at?: string | null
          external_ref?: string | null
          first_page?: string | null
          referrer_domain?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "publish_enquiries_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "publish_enquiries_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "publish_sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "publish_enquiries_page_id_fkey"
            columns: ["page_id"]
            isOneToOne: false
            referencedRelation: "publish_pages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "publish_enquiries_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "publish_enquiries_tour_template_id_fkey"
            columns: ["tour_template_id"]
            isOneToOne: false
            referencedRelation: "tour_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "publish_enquiries_concierge_brief_id_fkey"
            columns: ["concierge_brief_id"]
            isOneToOne: false
            referencedRelation: "concierge_briefs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "publish_enquiries_whatsapp_conversation_id_fkey"
            columns: ["whatsapp_conversation_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      publish_glossary: {
        Row: {
          id: string
          tenant_id: string
          term_key: string
          kind: string
          language: string
          spelling: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          term_key: string
          kind: string
          language: string
          spelling: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          term_key?: string
          kind?: string
          language?: string
          spelling?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "publish_glossary_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      publish_media: {
        Row: {
          id: string
          tenant_id: string
          site_id: string
          storage_path: string
          width: number | null
          height: number | null
          alt: Json
          is_placeholder: boolean
          checksum: string | null
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          site_id: string
          storage_path: string
          width?: number | null
          height?: number | null
          alt?: Json
          is_placeholder?: boolean
          checksum?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          site_id?: string
          storage_path?: string
          width?: number | null
          height?: number | null
          alt?: Json
          is_placeholder?: boolean
          checksum?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "publish_media_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      publish_page_locales: {
        Row: {
          id: string
          tenant_id: string
          site_id: string
          page_id: string
          language: string
          slug: string
          is_published: boolean
          current_version_id: string | null
          published_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          site_id: string
          page_id: string
          language: string
          slug: string
          is_published?: boolean
          current_version_id?: string | null
          published_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          site_id?: string
          page_id?: string
          language?: string
          slug?: string
          is_published?: boolean
          current_version_id?: string | null
          published_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "publish_page_locales_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      publish_pages: {
        Row: {
          id: string
          tenant_id: string
          site_id: string
          kind: string
          tour_template_id: string | null
          blocks: Json
          created_at: string
          updated_at: string
          public_rate: Json | null
          public_rate_approved_at: string | null
          public_rate_approved_by: string | null
          public_rate_approver_name: string | null
          faq: Json
          public_rates: Json | null
        }
        Insert: {
          id?: string
          tenant_id: string
          site_id: string
          kind: string
          tour_template_id?: string | null
          blocks?: Json
          created_at?: string
          updated_at?: string
          public_rate?: Json | null
          public_rate_approved_at?: string | null
          public_rate_approved_by?: string | null
          public_rate_approver_name?: string | null
          faq?: Json
          public_rates?: Json | null
        }
        Update: {
          id?: string
          tenant_id?: string
          site_id?: string
          kind?: string
          tour_template_id?: string | null
          blocks?: Json
          created_at?: string
          updated_at?: string
          public_rate?: Json | null
          public_rate_approved_at?: string | null
          public_rate_approved_by?: string | null
          public_rate_approver_name?: string | null
          faq?: Json
          public_rates?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "publish_pages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "publish_pages_tour_template_id_fkey"
            columns: ["tour_template_id"]
            isOneToOne: false
            referencedRelation: "tour_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      publish_redirects: {
        Row: {
          id: string
          tenant_id: string
          site_id: string
          from_path: string
          to_path: string
          status_code: number
          created_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          site_id: string
          from_path: string
          to_path: string
          status_code?: number
          created_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          site_id?: string
          from_path?: string
          to_path?: string
          status_code?: number
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "publish_redirects_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      publish_rules: {
        Row: {
          id: string
          tenant_id: string
          site_id: string
          rule_type: string
          enabled: boolean
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          site_id: string
          rule_type: string
          enabled?: boolean
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          site_id?: string
          rule_type?: string
          enabled?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "publish_rules_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      publish_sites: {
        Row: {
          id: string
          tenant_id: string
          archetype: string
          status: string
          languages: string[]
          brand: Json
          settings: Json
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          archetype: string
          status?: string
          languages?: string[]
          brand?: Json
          settings?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          archetype?: string
          status?: string
          languages?: string[]
          brand?: Json
          settings?: Json
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "publish_sites_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      publish_sync_health: {
        Row: {
          tenant_id: string
          status: string
          enrolled_at: string
          last_event_at: string | null
          last_success_at: string | null
          last_failure_at: string | null
          last_error: string | null
          consecutive_failures: number
          lag_seconds: number
          alerted_status: string | null
          alerted_at: string | null
          updated_at: string
        }
        Insert: {
          tenant_id: string
          status?: string
          enrolled_at?: string
          last_event_at?: string | null
          last_success_at?: string | null
          last_failure_at?: string | null
          last_error?: string | null
          consecutive_failures?: number
          lag_seconds?: number
          alerted_status?: string | null
          alerted_at?: string | null
          updated_at?: string
        }
        Update: {
          tenant_id?: string
          status?: string
          enrolled_at?: string
          last_event_at?: string | null
          last_success_at?: string | null
          last_failure_at?: string | null
          last_error?: string | null
          consecutive_failures?: number
          lag_seconds?: number
          alerted_status?: string | null
          alerted_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "publish_sync_health_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      publish_versions: {
        Row: {
          id: string
          tenant_id: string
          page_id: string
          language: string
          version_no: number
          content: Json
          facts_snapshot: Json | null
          reason: string
          draft_id: string | null
          approved_by: string | null
          approver_name: string | null
          approved_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          page_id: string
          language: string
          version_no: number
          content: Json
          facts_snapshot?: Json | null
          reason: string
          draft_id?: string | null
          approved_by?: string | null
          approver_name?: string | null
          approved_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          page_id?: string
          language?: string
          version_no?: number
          content?: Json
          facts_snapshot?: Json | null
          reason?: string
          draft_id?: string | null
          approved_by?: string | null
          approver_name?: string | null
          approved_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "publish_versions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "publish_versions_draft_id_fkey"
            columns: ["draft_id"]
            isOneToOne: false
            referencedRelation: "publish_drafts"
            referencedColumns: ["id"]
          },
        ]
      }
      publish_wa_refs: {
        Row: {
          token: string
          tenant_id: string
          site_id: string | null
          page_id: string | null
          landing_url: string | null
          campaign: string | null
          language: string | null
          created_at: string
          matched_at: string | null
        }
        Insert: {
          token: string
          tenant_id: string
          site_id?: string | null
          page_id?: string | null
          landing_url?: string | null
          campaign?: string | null
          language?: string | null
          created_at?: string
          matched_at?: string | null
        }
        Update: {
          token?: string
          tenant_id?: string
          site_id?: string | null
          page_id?: string | null
          landing_url?: string | null
          campaign?: string | null
          language?: string | null
          created_at?: string
          matched_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "publish_wa_refs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "publish_wa_refs_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "publish_sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "publish_wa_refs_page_id_fkey"
            columns: ["page_id"]
            isOneToOne: false
            referencedRelation: "publish_pages"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          id: string
          tenant_id: string
          user_id: string | null
          endpoint: string
          p256dh: string
          auth: string
          created_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          user_id?: string | null
          endpoint: string
          p256dh: string
          auth: string
          created_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          user_id?: string | null
          endpoint?: string
          p256dh?: string
          auth?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_links: {
        Row: {
          id: string
          tenant_id: string
          quote_id: string
          price_fingerprint: string | null
          token: string
          created_by: string | null
          created_at: string
          expires_at: string
          revoked_at: string | null
          view_count: number
          first_viewed_at: string | null
          last_viewed_at: string | null
          accepted_at: string | null
          accepted_name: string | null
          declined_at: string | null
          decline_reason: string | null
          hide_price: boolean
        }
        Insert: {
          id?: string
          tenant_id: string
          quote_id: string
          price_fingerprint?: string | null
          token: string
          created_by?: string | null
          created_at?: string
          expires_at: string
          revoked_at?: string | null
          view_count?: number
          first_viewed_at?: string | null
          last_viewed_at?: string | null
          accepted_at?: string | null
          accepted_name?: string | null
          declined_at?: string | null
          decline_reason?: string | null
          hide_price?: boolean
        }
        Update: {
          id?: string
          tenant_id?: string
          quote_id?: string
          price_fingerprint?: string | null
          token?: string
          created_by?: string | null
          created_at?: string
          expires_at?: string
          revoked_at?: string | null
          view_count?: number
          first_viewed_at?: string | null
          last_viewed_at?: string | null
          accepted_at?: string | null
          accepted_name?: string | null
          declined_at?: string | null
          decline_reason?: string | null
          hide_price?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "quote_links_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_links_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "b2c_quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_versions: {
        Row: {
          id: string
          quote_type: string
          quote_id: string
          tenant_id: string
          version_number: number
          is_current: boolean | null
          quote_data: Json
          changed_by: string | null
          changed_at: string | null
          change_reason: string | null
          change_summary: string | null
          changes_diff: Json | null
          created_at: string | null
        }
        Insert: {
          id?: string
          quote_type: string
          quote_id: string
          tenant_id: string
          version_number: number
          is_current?: boolean | null
          quote_data: Json
          changed_by?: string | null
          changed_at?: string | null
          change_reason?: string | null
          change_summary?: string | null
          changes_diff?: Json | null
          created_at?: string | null
        }
        Update: {
          id?: string
          quote_type?: string
          quote_id?: string
          tenant_id?: string
          version_number?: number
          is_current?: boolean | null
          quote_data?: Json
          changed_by?: string | null
          changed_at?: string | null
          change_reason?: string | null
          change_summary?: string | null
          changes_diff?: Json | null
          created_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quote_versions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_audit_log: {
        Row: {
          id: string
          table_name: string
          record_id: string | null
          action: string
          changed_by: string | null
          tenant_id: string | null
          old_data: Json | null
          new_data: Json | null
          changed_at: string
        }
        Insert: {
          id?: string
          table_name: string
          record_id?: string | null
          action: string
          changed_by?: string | null
          tenant_id?: string | null
          old_data?: Json | null
          new_data?: Json | null
          changed_at?: string
        }
        Update: {
          id?: string
          table_name?: string
          record_id?: string | null
          action?: string
          changed_by?: string | null
          tenant_id?: string | null
          old_data?: Json | null
          new_data?: Json | null
          changed_at?: string
        }
        Relationships: []
      }
      rate_limit_buckets: {
        Row: {
          key: string
          window_start: string
          count: number
        }
        Insert: {
          key: string
          window_start?: string
          count?: number
        }
        Update: {
          key?: string
          window_start?: string
          count?: number
        }
        Relationships: []
      }
      rate_requests: {
        Row: {
          id: string
          tenant_id: string
          task_id: string | null
          itinerary_id: string | null
          row_key: string
          kind: string
          rate_table: string | null
          rate_id: string | null
          is_alternative: boolean
          supplier_id: string | null
          supplier_name: string
          channel: string
          recipient_email: string | null
          recipient_phone: string | null
          reference: string
          details: Json
          subject: string
          body: string
          status: string
          sent_at: string
          reply_due_at: string
          reminded_at: string | null
          no_reply_notified_at: string | null
          answered_at: string | null
          replies: Json
          created_by: string | null
          created_at: string
          updated_at: string
          agent_id: string | null
          last_reply_at: string | null
          agent_summary: Json | null
          messages: Json
          rates_saved_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          task_id?: string | null
          itinerary_id?: string | null
          row_key: string
          kind: string
          rate_table?: string | null
          rate_id?: string | null
          is_alternative?: boolean
          supplier_id?: string | null
          supplier_name: string
          channel?: string
          recipient_email?: string | null
          recipient_phone?: string | null
          reference: string
          details?: Json
          subject: string
          body: string
          status?: string
          sent_at?: string
          reply_due_at: string
          reminded_at?: string | null
          no_reply_notified_at?: string | null
          answered_at?: string | null
          replies?: Json
          created_by?: string | null
          created_at?: string
          updated_at?: string
          agent_id?: string | null
          last_reply_at?: string | null
          agent_summary?: Json | null
          messages?: Json
          rates_saved_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          task_id?: string | null
          itinerary_id?: string | null
          row_key?: string
          kind?: string
          rate_table?: string | null
          rate_id?: string | null
          is_alternative?: boolean
          supplier_id?: string | null
          supplier_name?: string
          channel?: string
          recipient_email?: string | null
          recipient_phone?: string | null
          reference?: string
          details?: Json
          subject?: string
          body?: string
          status?: string
          sent_at?: string
          reply_due_at?: string
          reminded_at?: string | null
          no_reply_notified_at?: string | null
          answered_at?: string | null
          replies?: Json
          created_by?: string | null
          created_at?: string
          updated_at?: string
          agent_id?: string | null
          last_reply_at?: string | null
          agent_summary?: Json | null
          messages?: Json
          rates_saved_at?: string | null
        }
        Relationships: []
      }
      restaurant_contacts: {
        Row: {
          id: string
          tenant_id: string
          name: string
          restaurant_type: string | null
          cuisine_type: string | null
          city: string
          address: string | null
          contact_person: string | null
          phone: string | null
          email: string | null
          whatsapp: string | null
          capacity: number | null
          meal_types: string[] | null
          dietary_options: string[] | null
          notes: string | null
          is_active: boolean | null
          tier: string | null
          is_preferred: boolean | null
          rate_per_person_eur: number | null
          rate_breakfast_eur: number | null
          rate_lunch_eur: number | null
          rate_dinner_eur: number | null
          rate_per_person_non_eur: number | null
          rate_breakfast_non_eur: number | null
          rate_lunch_non_eur: number | null
          rate_dinner_non_eur: number | null
          drinks_included: boolean | null
          tip_included: boolean | null
          child_discount_percent: number | null
          group_discount_percent: number | null
          group_min_size: number | null
          rate_valid_from: string | null
          rate_valid_to: string | null
          created_at: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          name: string
          restaurant_type?: string | null
          cuisine_type?: string | null
          city: string
          address?: string | null
          contact_person?: string | null
          phone?: string | null
          email?: string | null
          whatsapp?: string | null
          capacity?: number | null
          meal_types?: string[] | null
          dietary_options?: string[] | null
          notes?: string | null
          is_active?: boolean | null
          tier?: string | null
          is_preferred?: boolean | null
          rate_per_person_eur?: number | null
          rate_breakfast_eur?: number | null
          rate_lunch_eur?: number | null
          rate_dinner_eur?: number | null
          rate_per_person_non_eur?: number | null
          rate_breakfast_non_eur?: number | null
          rate_lunch_non_eur?: number | null
          rate_dinner_non_eur?: number | null
          drinks_included?: boolean | null
          tip_included?: boolean | null
          child_discount_percent?: number | null
          group_discount_percent?: number | null
          group_min_size?: number | null
          rate_valid_from?: string | null
          rate_valid_to?: string | null
          created_at?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          name?: string
          restaurant_type?: string | null
          cuisine_type?: string | null
          city?: string
          address?: string | null
          contact_person?: string | null
          phone?: string | null
          email?: string | null
          whatsapp?: string | null
          capacity?: number | null
          meal_types?: string[] | null
          dietary_options?: string[] | null
          notes?: string | null
          is_active?: boolean | null
          tier?: string | null
          is_preferred?: boolean | null
          rate_per_person_eur?: number | null
          rate_breakfast_eur?: number | null
          rate_lunch_eur?: number | null
          rate_dinner_eur?: number | null
          rate_per_person_non_eur?: number | null
          rate_breakfast_non_eur?: number | null
          rate_lunch_non_eur?: number | null
          rate_dinner_non_eur?: number | null
          drinks_included?: boolean | null
          tip_included?: boolean | null
          child_discount_percent?: number | null
          group_discount_percent?: number | null
          group_min_size?: number | null
          rate_valid_from?: string | null
          rate_valid_to?: string | null
          created_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_contacts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      road_times: {
        Row: {
          id: string
          tenant_id: string
          city_a: string
          city_b: string
          km: number
          minutes: number
          updated_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          city_a: string
          city_b: string
          km: number
          minutes: number
          updated_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          city_a?: string
          city_b?: string
          km?: number
          minutes?: number
          updated_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "road_times_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduled_emails: {
        Row: {
          id: string
          tenant_id: string
          user_id: string
          gmail_draft_id: string
          gmail_thread_id: string | null
          send_at: string
          status: string
          to_summary: string | null
          subject: string | null
          error: string | null
          attempts: number
          claimed_at: string | null
          sent_at: string | null
          gmail_message_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          user_id: string
          gmail_draft_id: string
          gmail_thread_id?: string | null
          send_at: string
          status?: string
          to_summary?: string | null
          subject?: string | null
          error?: string | null
          attempts?: number
          claimed_at?: string | null
          sent_at?: string | null
          gmail_message_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          user_id?: string
          gmail_draft_id?: string
          gmail_thread_id?: string | null
          send_at?: string
          status?: string
          to_summary?: string | null
          subject?: string | null
          error?: string | null
          attempts?: number
          claimed_at?: string | null
          sent_at?: string | null
          gmail_message_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_emails_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduled_sends: {
        Row: {
          id: string
          tenant_id: string
          template_id: string
          recipient_type: string
          recipient_id: string
          recipient_contact: string
          channel: string
          subject: string | null
          body: string
          scheduled_for: string
          timezone: string | null
          status: string
          sent_at: string | null
          error_message: string | null
          created_by: string | null
          created_at: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          template_id: string
          recipient_type: string
          recipient_id: string
          recipient_contact: string
          channel: string
          subject?: string | null
          body: string
          scheduled_for: string
          timezone?: string | null
          status?: string
          sent_at?: string | null
          error_message?: string | null
          created_by?: string | null
          created_at?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          template_id?: string
          recipient_type?: string
          recipient_id?: string
          recipient_contact?: string
          channel?: string
          subject?: string | null
          body?: string
          scheduled_for?: string
          timezone?: string | null
          status?: string
          sent_at?: string | null
          error_message?: string | null
          created_by?: string | null
          created_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_sends_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_sends_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "message_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      schema_migrations: {
        Row: {
          name: string
          applied_at: string
        }
        Insert: {
          name: string
          applied_at?: string
        }
        Update: {
          name?: string
          applied_at?: string
        }
        Relationships: []
      }
      conversation_requests: {
        Row: {
          id: string
          tenant_id: string
          conversation_id: string
          case_id: string
          from_at: string
          moved_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          conversation_id: string
          case_id: string
          from_at: string
          moved_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          conversation_id?: string
          case_id?: string
          from_at?: string
          moved_by?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_requests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_requests_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "unified_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_requests_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "sales_cases"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_case_history: {
        Row: {
          id: string
          tenant_id: string
          case_id: string
          event: string
          detail: Json
          actor: string | null
          created_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          case_id: string
          event: string
          detail?: Json
          actor?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          case_id?: string
          event?: string
          detail?: Json
          actor?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_case_history_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_case_history_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "sales_cases"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_cases: {
        Row: {
          id: string
          tenant_id: string
          client_id: string
          opened_at: string
          source: string
          publish_enquiry_id: string | null
          concierge_brief_id: string | null
          itinerary_id: string | null
          booking_id: string | null
          assigned_to: string | null
          manual_quote_amount: number | null
          manual_quote_currency: string | null
          manual_quoted_at: string | null
          first_reply_at: string | null
          closed_as: string | null
          closed_at: string | null
          closed_by: string | null
          lost_reason: string | null
          lost_note: string | null
          updated_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          client_id: string
          opened_at?: string
          source?: string
          publish_enquiry_id?: string | null
          concierge_brief_id?: string | null
          itinerary_id?: string | null
          booking_id?: string | null
          assigned_to?: string | null
          manual_quote_amount?: number | null
          manual_quote_currency?: string | null
          manual_quoted_at?: string | null
          first_reply_at?: string | null
          closed_as?: string | null
          closed_at?: string | null
          closed_by?: string | null
          lost_reason?: string | null
          lost_note?: string | null
          updated_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          client_id?: string
          opened_at?: string
          source?: string
          publish_enquiry_id?: string | null
          concierge_brief_id?: string | null
          itinerary_id?: string | null
          booking_id?: string | null
          assigned_to?: string | null
          manual_quote_amount?: number | null
          manual_quote_currency?: string | null
          manual_quoted_at?: string | null
          first_reply_at?: string | null
          closed_as?: string | null
          closed_at?: string | null
          closed_by?: string | null
          lost_reason?: string | null
          lost_note?: string | null
          updated_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_cases_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_cases_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_cases_publish_enquiry_id_fkey"
            columns: ["publish_enquiry_id"]
            isOneToOne: false
            referencedRelation: "publish_enquiries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_cases_concierge_brief_id_fkey"
            columns: ["concierge_brief_id"]
            isOneToOne: false
            referencedRelation: "concierge_briefs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_cases_itinerary_id_fkey"
            columns: ["itinerary_id"]
            isOneToOne: false
            referencedRelation: "itineraries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_cases_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_cases_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      seats: {
        Row: {
          takes_past_clients: boolean
          id: string
          tenant_id: string
          department_id: string
          name: string
          description: string | null
          holder_member_id: string | null
          holder_agent_id: string | null
          takes_generated: boolean
          takes_trip_checks: boolean
          takes_enquiries: boolean
          sort_order: number
          created_by: string | null
          created_at: string
          updated_at: string
          backup_member_id: string | null
        }
        Insert: {
          takes_past_clients?: boolean
          id?: string
          tenant_id: string
          department_id: string
          name: string
          description?: string | null
          holder_member_id?: string | null
          holder_agent_id?: string | null
          takes_generated?: boolean
          takes_trip_checks?: boolean
          takes_enquiries?: boolean
          sort_order?: number
          created_by?: string | null
          created_at?: string
          updated_at?: string
          backup_member_id?: string | null
        }
        Update: {
          takes_past_clients?: boolean
          id?: string
          tenant_id?: string
          department_id?: string
          name?: string
          description?: string | null
          holder_member_id?: string | null
          holder_agent_id?: string | null
          takes_generated?: boolean
          takes_trip_checks?: boolean
          takes_enquiries?: boolean
          sort_order?: number
          created_by?: string | null
          created_at?: string
          updated_at?: string
          backup_member_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "seats_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seats_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seats_holder_member_id_fkey"
            columns: ["holder_member_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seats_holder_agent_id_fkey"
            columns: ["holder_agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seats_backup_member_id_fkey"
            columns: ["backup_member_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      service_booking_events: {
        Row: {
          id: string
          tenant_id: string
          booking_id: string
          service_booking_id: string
          occurred_at: string
          actor_kind: string
          actor_user_id: string | null
          actor_label: string | null
          channel: string
          from_status: string | null
          to_status: string | null
          note: string | null
          details: Json
        }
        Insert: {
          id?: string
          tenant_id: string
          booking_id: string
          service_booking_id: string
          occurred_at?: string
          actor_kind: string
          actor_user_id?: string | null
          actor_label?: string | null
          channel: string
          from_status?: string | null
          to_status?: string | null
          note?: string | null
          details?: Json
        }
        Update: {
          id?: string
          tenant_id?: string
          booking_id?: string
          service_booking_id?: string
          occurred_at?: string
          actor_kind?: string
          actor_user_id?: string | null
          actor_label?: string | null
          channel?: string
          from_status?: string | null
          to_status?: string | null
          note?: string | null
          details?: Json
        }
        Relationships: [
          {
            foreignKeyName: "service_booking_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_booking_events_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_booking_events_service_booking_id_fkey"
            columns: ["service_booking_id"]
            isOneToOne: false
            referencedRelation: "booking_supplier_status"
            referencedColumns: ["id"]
          },
        ]
      }
      service_booking_links: {
        Row: {
          id: string
          tenant_id: string
          booking_id: string
          service_booking_id: string
          token: string
          created_by: string | null
          created_at: string
          expires_at: string | null
          last_opened_at: string | null
          revoked_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          booking_id: string
          service_booking_id: string
          token: string
          created_by?: string | null
          created_at?: string
          expires_at?: string | null
          last_opened_at?: string | null
          revoked_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          booking_id?: string
          service_booking_id?: string
          token?: string
          created_by?: string | null
          created_at?: string
          expires_at?: string | null
          last_opened_at?: string | null
          revoked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_booking_links_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_booking_links_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_booking_links_service_booking_id_fkey"
            columns: ["service_booking_id"]
            isOneToOne: false
            referencedRelation: "booking_supplier_status"
            referencedColumns: ["id"]
          },
        ]
      }
      site_photos: {
        Row: {
          id: string
          tenant_id: string
          match_key: string
          name: string
          city: string
          storage_path: string
          image_url: string
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          match_key: string
          name: string
          city: string
          storage_path: string
          image_url: string
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          match_key?: string
          name?: string
          city?: string
          storage_path?: string
          image_url?: string
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_photos_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sleeping_train_rates: {
        Row: {
          id: string
          tenant_id: string | null
          service_code: string | null
          origin_city: string
          destination_city: string
          cabin_type: string
          rate_oneway_eur: number
          rate_roundtrip_eur: number | null
          rate_oneway_non_eur: number | null
          rate_roundtrip_non_eur: number | null
          departure_time: string | null
          arrival_time: string | null
          departure_days: string | null
          rate_valid_from: string | null
          rate_valid_to: string | null
          season: string | null
          operator_name: string | null
          supplier_id: string | null
          description: string | null
          notes: string | null
          is_active: boolean
          created_at: string
          updated_at: string
          rate_currency: string | null
          property_id: string | null
          guide_rate: number | null
        }
        Insert: {
          id?: string
          tenant_id?: string | null
          service_code?: string | null
          origin_city: string
          destination_city: string
          cabin_type?: string
          rate_oneway_eur?: number
          rate_roundtrip_eur?: number | null
          rate_oneway_non_eur?: number | null
          rate_roundtrip_non_eur?: number | null
          departure_time?: string | null
          arrival_time?: string | null
          departure_days?: string | null
          rate_valid_from?: string | null
          rate_valid_to?: string | null
          season?: string | null
          operator_name?: string | null
          supplier_id?: string | null
          description?: string | null
          notes?: string | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
          rate_currency?: string | null
          property_id?: string | null
          guide_rate?: number | null
        }
        Update: {
          id?: string
          tenant_id?: string | null
          service_code?: string | null
          origin_city?: string
          destination_city?: string
          cabin_type?: string
          rate_oneway_eur?: number
          rate_roundtrip_eur?: number | null
          rate_oneway_non_eur?: number | null
          rate_roundtrip_non_eur?: number | null
          departure_time?: string | null
          arrival_time?: string | null
          departure_days?: string | null
          rate_valid_from?: string | null
          rate_valid_to?: string | null
          season?: string | null
          operator_name?: string | null
          supplier_id?: string | null
          description?: string | null
          notes?: string | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
          rate_currency?: string | null
          property_id?: string | null
          guide_rate?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "sleeping_train_rates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sleeping_train_rates_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sleeping_train_rates_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "supplier_properties"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_links: {
        Row: {
          id: string
          tenant_id: string
          itinerary_id: string
          itinerary_resource_id: string
          token: string
          created_by: string | null
          created_at: string
          revoked_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          itinerary_id: string
          itinerary_resource_id: string
          token: string
          created_by?: string | null
          created_at?: string
          revoked_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          itinerary_id?: string
          itinerary_resource_id?: string
          token?: string
          created_by?: string | null
          created_at?: string
          revoked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "staff_links_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_links_itinerary_id_fkey"
            columns: ["itinerary_id"]
            isOneToOne: false
            referencedRelation: "itineraries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_links_itinerary_resource_id_fkey"
            columns: ["itinerary_resource_id"]
            isOneToOne: false
            referencedRelation: "itinerary_resources"
            referencedColumns: ["id"]
          },
        ]
      }
      stripe_webhook_events: {
        Row: {
          event_id: string
          event_type: string
          received_at: string
          processed_at: string | null
          error: string | null
        }
        Insert: {
          event_id: string
          event_type: string
          received_at?: string
          processed_at?: string | null
          error?: string | null
        }
        Update: {
          event_id?: string
          event_type?: string
          received_at?: string
          processed_at?: string | null
          error?: string | null
        }
        Relationships: []
      }
      subscription_plans: {
        Row: {
          id: string
          name: string
          slug: string
          description: string | null
          price_monthly: number | null
          price_yearly: number | null
          currency: string
          stripe_price_id_monthly: string | null
          stripe_price_id_yearly: string | null
          stripe_product_id: string | null
          features: Json
          is_active: boolean | null
          created_at: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          name: string
          slug: string
          description?: string | null
          price_monthly?: number | null
          price_yearly?: number | null
          currency?: string
          stripe_price_id_monthly?: string | null
          stripe_price_id_yearly?: string | null
          stripe_product_id?: string | null
          features?: Json
          is_active?: boolean | null
          created_at?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          name?: string
          slug?: string
          description?: string | null
          price_monthly?: number | null
          price_yearly?: number | null
          currency?: string
          stripe_price_id_monthly?: string | null
          stripe_price_id_yearly?: string | null
          stripe_product_id?: string | null
          features?: Json
          is_active?: boolean | null
          created_at?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      supplier_account_links: {
        Row: {
          id: string
          account_id: string
          tenant_id: string
          supplier_id: string
          status: string
          requested_at: string
          decided_by: string | null
          decided_at: string | null
        }
        Insert: {
          id?: string
          account_id: string
          tenant_id: string
          supplier_id: string
          status?: string
          requested_at?: string
          decided_by?: string | null
          decided_at?: string | null
        }
        Update: {
          id?: string
          account_id?: string
          tenant_id?: string
          supplier_id?: string
          status?: string
          requested_at?: string
          decided_by?: string | null
          decided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_account_links_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "supplier_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_account_links_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_account_links_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_accounts: {
        Row: {
          id: string
          phone: string
          display_name: string | null
          created_at: string
          last_login_at: string | null
          disabled_at: string | null
        }
        Insert: {
          id?: string
          phone: string
          display_name?: string | null
          created_at?: string
          last_login_at?: string | null
          disabled_at?: string | null
        }
        Update: {
          id?: string
          phone?: string
          display_name?: string | null
          created_at?: string
          last_login_at?: string | null
          disabled_at?: string | null
        }
        Relationships: []
      }
      supplier_contracts: {
        Row: {
          id: string
          tenant_id: string
          supplier_id: string
          property_id: string | null
          document_type: string
          title: string
          valid_from: string | null
          valid_to: string | null
          notes: string | null
          storage_path: string
          mime_type: string
          size_bytes: number
          original_filename: string | null
          uploaded_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          supplier_id: string
          property_id?: string | null
          document_type?: string
          title: string
          valid_from?: string | null
          valid_to?: string | null
          notes?: string | null
          storage_path: string
          mime_type: string
          size_bytes: number
          original_filename?: string | null
          uploaded_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          supplier_id?: string
          property_id?: string | null
          document_type?: string
          title?: string
          valid_from?: string | null
          valid_to?: string | null
          notes?: string | null
          storage_path?: string
          mime_type?: string
          size_bytes?: number
          original_filename?: string | null
          uploaded_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_contracts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_contracts_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_contracts_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "supplier_properties"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_documents: {
        Row: {
          id: string
          tenant_id: string
          document_type: string
          document_number: string
          itinerary_id: string | null
          supplier_id: string | null
          supplier_name: string
          supplier_contact_name: string | null
          supplier_contact_email: string | null
          supplier_contact_phone: string | null
          supplier_address: string | null
          client_name: string
          client_nationality: string | null
          num_adults: number
          num_children: number
          city: string | null
          service_date: string | null
          check_in: string | null
          check_out: string | null
          pickup_time: string | null
          pickup_location: string | null
          dropoff_location: string | null
          services: Json | null
          currency: string | null
          total_cost: number | null
          payment_terms: string | null
          special_requests: string | null
          internal_notes: string | null
          status: string
          sent_at: string | null
          confirmed_at: string | null
          completed_at: string | null
          created_at: string | null
          updated_at: string | null
          vehicle_type: string | null
          driver_name: string | null
          sync_key: string | null
          synced_hash: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          document_type: string
          document_number: string
          itinerary_id?: string | null
          supplier_id?: string | null
          supplier_name: string
          supplier_contact_name?: string | null
          supplier_contact_email?: string | null
          supplier_contact_phone?: string | null
          supplier_address?: string | null
          client_name: string
          client_nationality?: string | null
          num_adults?: number
          num_children?: number
          city?: string | null
          service_date?: string | null
          check_in?: string | null
          check_out?: string | null
          pickup_time?: string | null
          pickup_location?: string | null
          dropoff_location?: string | null
          services?: Json | null
          currency?: string | null
          total_cost?: number | null
          payment_terms?: string | null
          special_requests?: string | null
          internal_notes?: string | null
          status?: string
          sent_at?: string | null
          confirmed_at?: string | null
          completed_at?: string | null
          created_at?: string | null
          updated_at?: string | null
          vehicle_type?: string | null
          driver_name?: string | null
          sync_key?: string | null
          synced_hash?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          document_type?: string
          document_number?: string
          itinerary_id?: string | null
          supplier_id?: string | null
          supplier_name?: string
          supplier_contact_name?: string | null
          supplier_contact_email?: string | null
          supplier_contact_phone?: string | null
          supplier_address?: string | null
          client_name?: string
          client_nationality?: string | null
          num_adults?: number
          num_children?: number
          city?: string | null
          service_date?: string | null
          check_in?: string | null
          check_out?: string | null
          pickup_time?: string | null
          pickup_location?: string | null
          dropoff_location?: string | null
          services?: Json | null
          currency?: string | null
          total_cost?: number | null
          payment_terms?: string | null
          special_requests?: string | null
          internal_notes?: string | null
          status?: string
          sent_at?: string | null
          confirmed_at?: string | null
          completed_at?: string | null
          created_at?: string | null
          updated_at?: string | null
          vehicle_type?: string | null
          driver_name?: string | null
          sync_key?: string | null
          synced_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_documents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_documents_itinerary_id_fkey"
            columns: ["itinerary_id"]
            isOneToOne: false
            referencedRelation: "itineraries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_documents_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_invoice_expenses: {
        Row: {
          id: string
          tenant_id: string
          supplier_invoice_id: string
          expense_id: string
          matched_amount: number | null
          notes: string | null
          created_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          supplier_invoice_id: string
          expense_id: string
          matched_amount?: number | null
          notes?: string | null
          created_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          supplier_invoice_id?: string
          expense_id?: string
          matched_amount?: number | null
          notes?: string | null
          created_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_invoice_expenses_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_invoice_expenses_supplier_invoice_id_fkey"
            columns: ["supplier_invoice_id"]
            isOneToOne: false
            referencedRelation: "supplier_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_invoice_expenses_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "expenses"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_invoices: {
        Row: {
          id: string
          tenant_id: string
          supplier_invoice_number: string
          internal_reference: string | null
          supplier_name: string
          supplier_id: string | null
          invoice_date: string
          due_date: string | null
          amount: number
          currency: string | null
          tax_amount: number | null
          description: string | null
          line_items: Json | null
          status: string | null
          match_status: string | null
          matched_amount: number | null
          discrepancy_amount: number | null
          discrepancy_notes: string | null
          document_url: string | null
          document_filename: string | null
          document_storage_path: string | null
          approved_by: string | null
          approved_at: string | null
          paid_at: string | null
          payment_method: string | null
          payment_reference: string | null
          notes: string | null
          itinerary_id: string | null
          client_invoice_id: string | null
          created_by: string | null
          created_at: string | null
          updated_at: string | null
          booking_id: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          supplier_invoice_number: string
          internal_reference?: string | null
          supplier_name: string
          supplier_id?: string | null
          invoice_date: string
          due_date?: string | null
          amount: number
          currency?: string | null
          tax_amount?: number | null
          description?: string | null
          line_items?: Json | null
          status?: string | null
          match_status?: string | null
          matched_amount?: number | null
          discrepancy_amount?: number | null
          discrepancy_notes?: string | null
          document_url?: string | null
          document_filename?: string | null
          document_storage_path?: string | null
          approved_by?: string | null
          approved_at?: string | null
          paid_at?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          notes?: string | null
          itinerary_id?: string | null
          client_invoice_id?: string | null
          created_by?: string | null
          created_at?: string | null
          updated_at?: string | null
          booking_id?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          supplier_invoice_number?: string
          internal_reference?: string | null
          supplier_name?: string
          supplier_id?: string | null
          invoice_date?: string
          due_date?: string | null
          amount?: number
          currency?: string | null
          tax_amount?: number | null
          description?: string | null
          line_items?: Json | null
          status?: string | null
          match_status?: string | null
          matched_amount?: number | null
          discrepancy_amount?: number | null
          discrepancy_notes?: string | null
          document_url?: string | null
          document_filename?: string | null
          document_storage_path?: string | null
          approved_by?: string | null
          approved_at?: string | null
          paid_at?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          notes?: string | null
          itinerary_id?: string | null
          client_invoice_id?: string | null
          created_by?: string | null
          created_at?: string | null
          updated_at?: string | null
          booking_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_invoices_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_invoices_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_login_codes: {
        Row: {
          id: string
          account_id: string
          code_hash: string
          channel: string
          sent_to: string
          created_at: string
          expires_at: string
          attempts: number
          used_at: string | null
        }
        Insert: {
          id?: string
          account_id: string
          code_hash: string
          channel: string
          sent_to: string
          created_at?: string
          expires_at: string
          attempts?: number
          used_at?: string | null
        }
        Update: {
          id?: string
          account_id?: string
          code_hash?: string
          channel?: string
          sent_to?: string
          created_at?: string
          expires_at?: string
          attempts?: number
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_login_codes_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "supplier_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_network_documents: {
        Row: {
          id: string
          account_id: string
          kind: string
          title: string
          storage_path: string
          mime_type: string | null
          size_bytes: number | null
          uploaded_at: string
        }
        Insert: {
          id?: string
          account_id: string
          kind: string
          title: string
          storage_path: string
          mime_type?: string | null
          size_bytes?: number | null
          uploaded_at?: string
        }
        Update: {
          id?: string
          account_id?: string
          kind?: string
          title?: string
          storage_path?: string
          mime_type?: string | null
          size_bytes?: number | null
          uploaded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_network_documents_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "supplier_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_network_profiles: {
        Row: {
          account_id: string
          display_name: string
          kinds: string[]
          cities: string[]
          languages: string[]
          about: string | null
          listed: boolean
          verification_status: string
          verification_note: string | null
          verified_at: string | null
          verified_by: string | null
          created_at: string
          updated_at: string
          search_cities: string[] | null
          search_languages: string[] | null
          papers_reminded_at: string | null
          papers_reminder_count: number
        }
        Insert: {
          account_id: string
          display_name: string
          kinds?: string[]
          cities?: string[]
          languages?: string[]
          about?: string | null
          listed?: boolean
          verification_status?: string
          verification_note?: string | null
          verified_at?: string | null
          verified_by?: string | null
          created_at?: string
          updated_at?: string
          search_cities?: string[] | null
          search_languages?: string[] | null
          papers_reminded_at?: string | null
          papers_reminder_count?: number
        }
        Update: {
          account_id?: string
          display_name?: string
          kinds?: string[]
          cities?: string[]
          languages?: string[]
          about?: string | null
          listed?: boolean
          verification_status?: string
          verification_note?: string | null
          verified_at?: string | null
          verified_by?: string | null
          created_at?: string
          updated_at?: string
          search_cities?: string[] | null
          search_languages?: string[] | null
          papers_reminded_at?: string | null
          papers_reminder_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "supplier_network_profiles_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "supplier_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_portal_links: {
        Row: {
          id: string
          tenant_id: string
          supplier_id: string
          token: string
          created_by: string | null
          created_at: string
          last_opened_at: string | null
          revoked_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          supplier_id: string
          token: string
          created_by?: string | null
          created_at?: string
          last_opened_at?: string | null
          revoked_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          supplier_id?: string
          token?: string
          created_by?: string | null
          created_at?: string
          last_opened_at?: string | null
          revoked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_portal_links_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_portal_links_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_properties: {
        Row: {
          id: string
          tenant_id: string
          supplier_id: string
          property_type: string
          name: string
          city: string | null
          category: string | null
          contact_name: string | null
          contact_phone: string | null
          contact_email: string | null
          notes: string | null
          is_active: boolean
          created_at: string
          updated_at: string
          accommodation_type: string | null
          lat: number | null
          lng: number | null
          position_source: string | null
          position_set_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          supplier_id: string
          property_type: string
          name: string
          city?: string | null
          category?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          contact_email?: string | null
          notes?: string | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
          accommodation_type?: string | null
          lat?: number | null
          lng?: number | null
          position_source?: string | null
          position_set_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          supplier_id?: string
          property_type?: string
          name?: string
          city?: string | null
          category?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          contact_email?: string | null
          notes?: string | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
          accommodation_type?: string | null
          lat?: number | null
          lng?: number | null
          position_source?: string | null
          position_set_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_properties_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_properties_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_sessions: {
        Row: {
          id: string
          account_id: string
          token_hash: string
          created_at: string
          expires_at: string
          last_seen_at: string | null
          revoked_at: string | null
        }
        Insert: {
          id?: string
          account_id: string
          token_hash: string
          created_at?: string
          expires_at: string
          last_seen_at?: string | null
          revoked_at?: string | null
        }
        Update: {
          id?: string
          account_id?: string
          token_hash?: string
          created_at?: string
          expires_at?: string
          last_seen_at?: string | null
          revoked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_sessions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "supplier_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_unavailable_days: {
        Row: {
          id: string
          tenant_id: string
          supplier_id: string
          day: string
          note: string | null
          marked_by: string
          created_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          supplier_id: string
          day: string
          note?: string | null
          marked_by?: string
          created_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          supplier_id?: string
          day?: string
          note?: string | null
          marked_by?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_unavailable_days_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_unavailable_days_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          pay_terms: Json | null
          id: string
          supplier_code: string | null
          company_name: string
          contact_name: string | null
          email: string | null
          phone: string | null
          supplier_type: string | null
          address: string | null
          city: string | null
          country: string | null
          payment_terms: string | null
          tax_id: string | null
          is_active: boolean | null
          notes: string | null
          created_at: string | null
          updated_at: string | null
          phone2: string | null
          whatsapp: string | null
          website: string | null
          contact_email: string | null
          contact_phone: string | null
          default_commission_rate: number | null
          commission_type: string | null
          bank_details: string | null
          languages: string[] | null
          vehicle_types: string[] | null
          star_rating: string | null
          cuisine_types: string[] | null
          routes: string[] | null
          cabin_count: number | null
          capacity: number | null
          name: string | null
          type: string | null
          status: string | null
          tenant_id: string
          types: string[]
          network_account_id: string | null
          phone_tails: string[] | null
          other_cities: string[]
          works_all_cities: boolean
        }
        Insert: {
          pay_terms?: Json | null
          id?: string
          supplier_code?: string | null
          company_name: string
          contact_name?: string | null
          email?: string | null
          phone?: string | null
          supplier_type?: string | null
          address?: string | null
          city?: string | null
          country?: string | null
          payment_terms?: string | null
          tax_id?: string | null
          is_active?: boolean | null
          notes?: string | null
          created_at?: string | null
          updated_at?: string | null
          phone2?: string | null
          whatsapp?: string | null
          website?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          default_commission_rate?: number | null
          commission_type?: string | null
          bank_details?: string | null
          languages?: string[] | null
          vehicle_types?: string[] | null
          star_rating?: string | null
          cuisine_types?: string[] | null
          routes?: string[] | null
          cabin_count?: number | null
          capacity?: number | null
          name?: string | null
          type?: string | null
          status?: string | null
          tenant_id: string
          types?: string[]
          network_account_id?: string | null
          phone_tails?: string[] | null
          other_cities?: string[]
          works_all_cities?: boolean
        }
        Update: {
          pay_terms?: Json | null
          id?: string
          supplier_code?: string | null
          company_name?: string
          contact_name?: string | null
          email?: string | null
          phone?: string | null
          supplier_type?: string | null
          address?: string | null
          city?: string | null
          country?: string | null
          payment_terms?: string | null
          tax_id?: string | null
          is_active?: boolean | null
          notes?: string | null
          created_at?: string | null
          updated_at?: string | null
          phone2?: string | null
          whatsapp?: string | null
          website?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          default_commission_rate?: number | null
          commission_type?: string | null
          bank_details?: string | null
          languages?: string[] | null
          vehicle_types?: string[] | null
          star_rating?: string | null
          cuisine_types?: string[] | null
          routes?: string[] | null
          cabin_count?: number | null
          capacity?: number | null
          name?: string | null
          type?: string | null
          status?: string | null
          tenant_id?: string
          types?: string[]
          network_account_id?: string | null
          phone_tails?: string[] | null
          other_cities?: string[]
          works_all_cities?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "suppliers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "suppliers_network_account_id_fkey"
            columns: ["network_account_id"]
            isOneToOne: false
            referencedRelation: "supplier_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      support_conversations: {
        Row: {
          id: string
          tenant_id: string
          subject: string | null
          status: string
          created_by: string | null
          created_at: string
          last_message_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          subject?: string | null
          status?: string
          created_by?: string | null
          created_at?: string
          last_message_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          subject?: string | null
          status?: string
          created_by?: string | null
          created_at?: string
          last_message_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_conversations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      support_messages: {
        Row: {
          id: string
          conversation_id: string
          tenant_id: string
          sender_type: string
          sender_user_id: string | null
          body: string
          created_at: string
        }
        Insert: {
          id?: string
          conversation_id: string
          tenant_id: string
          sender_type: string
          sender_user_id?: string | null
          body: string
          created_at?: string
        }
        Update: {
          id?: string
          conversation_id?: string
          tenant_id?: string
          sender_type?: string
          sender_user_id?: string | null
          body?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "support_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_messages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          id: string
          tenant_id: string
          title: string
          description: string | null
          due_date: string | null
          priority: string | null
          status: string | null
          assigned_to: string | null
          linked_type: string | null
          linked_id: string | null
          notes: string | null
          completed_at: string | null
          archived: boolean | null
          archived_at: string | null
          created_at: string | null
          updated_at: string | null
          department_id: string | null
          service_type: string | null
          generation_snapshot: Json | null
          checklist: Json | null
          created_by: string | null
          seat_id: string | null
          assigned_agent_id: string | null
          completed_by_agent_id: string | null
          deliverables: Json
          needs_person: boolean
          woken_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          title: string
          description?: string | null
          due_date?: string | null
          priority?: string | null
          status?: string | null
          assigned_to?: string | null
          linked_type?: string | null
          linked_id?: string | null
          notes?: string | null
          completed_at?: string | null
          archived?: boolean | null
          archived_at?: string | null
          created_at?: string | null
          updated_at?: string | null
          department_id?: string | null
          service_type?: string | null
          generation_snapshot?: Json | null
          checklist?: Json | null
          created_by?: string | null
          seat_id?: string | null
          assigned_agent_id?: string | null
          completed_by_agent_id?: string | null
          deliverables?: Json
          needs_person?: boolean
          woken_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          title?: string
          description?: string | null
          due_date?: string | null
          priority?: string | null
          status?: string | null
          assigned_to?: string | null
          linked_type?: string | null
          linked_id?: string | null
          notes?: string | null
          completed_at?: string | null
          archived?: boolean | null
          archived_at?: string | null
          created_at?: string | null
          updated_at?: string | null
          department_id?: string | null
          service_type?: string | null
          generation_snapshot?: Json | null
          checklist?: Json | null
          created_by?: string | null
          seat_id?: string | null
          assigned_agent_id?: string | null
          completed_by_agent_id?: string | null
          deliverables?: Json
          needs_person?: boolean
          woken_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tasks_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_seat_id_fkey"
            columns: ["seat_id"]
            isOneToOne: false
            referencedRelation: "seats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_assigned_agent_id_fkey"
            columns: ["assigned_agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_completed_by_agent_id_fkey"
            columns: ["completed_by_agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
        ]
      }
      team_members: {
        Row: {
          id: string
          tenant_id: string
          name: string
          email: string | null
          phone: string | null
          role: string | null
          is_active: boolean | null
          notes: string | null
          created_at: string | null
          updated_at: string | null
          department_id: string | null
          user_id: string | null
          staff_type: string
          whatsapp: string | null
          photo_url: string | null
          is_available: boolean
          max_conversations: number
        }
        Insert: {
          id?: string
          tenant_id: string
          name: string
          email?: string | null
          phone?: string | null
          role?: string | null
          is_active?: boolean | null
          notes?: string | null
          created_at?: string | null
          updated_at?: string | null
          department_id?: string | null
          user_id?: string | null
          staff_type?: string
          whatsapp?: string | null
          photo_url?: string | null
          is_available?: boolean
          max_conversations?: number
        }
        Update: {
          id?: string
          tenant_id?: string
          name?: string
          email?: string | null
          phone?: string | null
          role?: string | null
          is_active?: boolean | null
          notes?: string | null
          created_at?: string | null
          updated_at?: string | null
          department_id?: string | null
          user_id?: string | null
          staff_type?: string
          whatsapp?: string | null
          photo_url?: string | null
          is_available?: boolean
          max_conversations?: number
        }
        Relationships: [
          {
            foreignKeyName: "team_members_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_members_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      template_placeholders: {
        Row: {
          id: string
          tenant_id: string
          placeholder: string
          display_name: string | null
          category: string | null
          example_value: string | null
          created_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          placeholder: string
          display_name?: string | null
          category?: string | null
          example_value?: string | null
          created_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          placeholder?: string
          display_name?: string | null
          category?: string | null
          example_value?: string | null
          created_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "template_placeholders_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      template_send_log: {
        Row: {
          id: string
          tenant_id: string
          template_id: string | null
          client_id: string | null
          recipient_id: string | null
          recipient_type: string | null
          channel: string | null
          recipient_email: string | null
          recipient_phone: string | null
          subject: string | null
          body_preview: string | null
          status: string | null
          error_message: string | null
          sent_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          template_id?: string | null
          client_id?: string | null
          recipient_id?: string | null
          recipient_type?: string | null
          channel?: string | null
          recipient_email?: string | null
          recipient_phone?: string | null
          subject?: string | null
          body_preview?: string | null
          status?: string | null
          error_message?: string | null
          sent_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          template_id?: string | null
          client_id?: string | null
          recipient_id?: string | null
          recipient_type?: string | null
          channel?: string | null
          recipient_email?: string | null
          recipient_phone?: string | null
          subject?: string | null
          body_preview?: string | null
          status?: string | null
          error_message?: string | null
          sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "template_send_log_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "template_send_log_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "message_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_activity_logs: {
        Row: {
          id: string
          tenant_id: string
          user_id: string | null
          action_type: string
          resource_type: string | null
          resource_id: string | null
          details: Json | null
          ip_address: string | null
          user_agent: string | null
          created_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          user_id?: string | null
          action_type: string
          resource_type?: string | null
          resource_id?: string | null
          details?: Json | null
          ip_address?: string | null
          user_agent?: string | null
          created_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          user_id?: string | null
          action_type?: string
          resource_type?: string | null
          resource_id?: string | null
          details?: Json | null
          ip_address?: string | null
          user_agent?: string | null
          created_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_activity_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_closures: {
        Row: {
          tenant_id: string
          requested_by: string | null
          requested_at: string
          purge_after: string
          attempts: number
          last_attempt_at: string | null
          last_error: string | null
        }
        Insert: {
          tenant_id: string
          requested_by?: string | null
          requested_at?: string
          purge_after: string
          attempts?: number
          last_attempt_at?: string | null
          last_error?: string | null
        }
        Update: {
          tenant_id?: string
          requested_by?: string | null
          requested_at?: string
          purge_after?: string
          attempts?: number
          last_attempt_at?: string | null
          last_error?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_closures_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_destinations: {
        Row: {
          id: string
          tenant_id: string
          catalog_id: string
          is_default: boolean
          generation_brief: string | null
          glossary: Json | null
          is_active: boolean
          created_at: string
          updated_at: string
          city_ids: string[] | null
        }
        Insert: {
          id?: string
          tenant_id: string
          catalog_id: string
          is_default?: boolean
          generation_brief?: string | null
          glossary?: Json | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
          city_ids?: string[] | null
        }
        Update: {
          id?: string
          tenant_id?: string
          catalog_id?: string
          is_default?: boolean
          generation_brief?: string | null
          glossary?: Json | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
          city_ids?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_destinations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_destinations_catalog_id_fkey"
            columns: ["catalog_id"]
            isOneToOne: false
            referencedRelation: "destination_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_features: {
        Row: {
          id: string
          tenant_id: string
          logo_url: string | null
          primary_color: string | null
          secondary_color: string | null
          custom_settings: Json | null
          created_at: string | null
          updated_at: string | null
          onboarding_completed: boolean | null
          onboarding_completed_at: string | null
          onboarding_step: number | null
          current_pricing_tier: string | null
          whatsapp_ai_enabled: boolean | null
          concierge_enabled: boolean
          copilot_pregenerate_enabled: boolean
          activity_summary_enabled: boolean
          copilot_system_prompt: string | null
          group_tours_reply_enabled: boolean
          group_tours_url: string | null
          group_tours_message: string | null
          book_on_accept: boolean
          quiet_alerts: boolean
          reads_requests: boolean
        }
        Insert: {
          id?: string
          tenant_id: string
          logo_url?: string | null
          primary_color?: string | null
          secondary_color?: string | null
          custom_settings?: Json | null
          created_at?: string | null
          updated_at?: string | null
          onboarding_completed?: boolean | null
          onboarding_completed_at?: string | null
          onboarding_step?: number | null
          current_pricing_tier?: string | null
          whatsapp_ai_enabled?: boolean | null
          concierge_enabled?: boolean
          copilot_pregenerate_enabled?: boolean
          activity_summary_enabled?: boolean
          copilot_system_prompt?: string | null
          group_tours_reply_enabled?: boolean
          group_tours_url?: string | null
          group_tours_message?: string | null
          book_on_accept?: boolean
          quiet_alerts?: boolean
          reads_requests?: boolean
        }
        Update: {
          id?: string
          tenant_id?: string
          logo_url?: string | null
          primary_color?: string | null
          secondary_color?: string | null
          custom_settings?: Json | null
          created_at?: string | null
          updated_at?: string | null
          onboarding_completed?: boolean | null
          onboarding_completed_at?: string | null
          onboarding_step?: number | null
          current_pricing_tier?: string | null
          whatsapp_ai_enabled?: boolean | null
          concierge_enabled?: boolean
          copilot_pregenerate_enabled?: boolean
          activity_summary_enabled?: boolean
          copilot_system_prompt?: string | null
          group_tours_reply_enabled?: boolean
          group_tours_url?: string | null
          group_tours_message?: string | null
          book_on_accept?: boolean
          quiet_alerts?: boolean
          reads_requests?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "tenant_features_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_invitations: {
        Row: {
          id: string
          tenant_id: string
          email: string
          role: string
          invited_by: string
          invitation_token: string
          status: string
          expires_at: string
          accepted_at: string | null
          created_at: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          email: string
          role?: string
          invited_by: string
          invitation_token: string
          status?: string
          expires_at: string
          accepted_at?: string | null
          created_at?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          email?: string
          role?: string
          invited_by?: string
          invitation_token?: string
          status?: string
          expires_at?: string
          accepted_at?: string | null
          created_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_invitations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_members: {
        Row: {
          id: string
          tenant_id: string
          user_id: string
          role: string
          status: string
          invited_by: string | null
          invited_at: string | null
          joined_at: string | null
          created_at: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          user_id: string
          role?: string
          status?: string
          invited_by?: string | null
          invited_at?: string | null
          joined_at?: string | null
          created_at?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          user_id?: string
          role?: string
          status?: string
          invited_by?: string | null
          invited_at?: string | null
          joined_at?: string | null
          created_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_members_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_subscriptions: {
        Row: {
          id: string
          tenant_id: string
          plan_id: string
          stripe_customer_id: string
          stripe_subscription_id: string | null
          stripe_payment_method_id: string | null
          status: string
          billing_cycle: string
          current_period_start: string
          current_period_end: string
          trial_ends_at: string | null
          canceled_at: string | null
          ends_at: string | null
          metadata: Json | null
          created_at: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          plan_id: string
          stripe_customer_id: string
          stripe_subscription_id?: string | null
          stripe_payment_method_id?: string | null
          status?: string
          billing_cycle?: string
          current_period_start: string
          current_period_end: string
          trial_ends_at?: string | null
          canceled_at?: string | null
          ends_at?: string | null
          metadata?: Json | null
          created_at?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          plan_id?: string
          stripe_customer_id?: string
          stripe_subscription_id?: string | null
          stripe_payment_method_id?: string | null
          status?: string
          billing_cycle?: string
          current_period_start?: string
          current_period_end?: string
          trial_ends_at?: string | null
          canceled_at?: string | null
          ends_at?: string | null
          metadata?: Json | null
          created_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_subscriptions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_usage: {
        Row: {
          id: string
          tenant_id: string
          subscription_id: string
          period_start: string
          period_end: string
          quotes_created: number | null
          whatsapp_messages_sent: number | null
          gmail_emails_fetched: number | null
          pdfs_generated: number | null
          api_calls: number | null
          storage_used: number | null
          created_at: string | null
          updated_at: string | null
          itinerary_runs: number | null
          pricing_runs: number | null
          itineraries_created: number | null
        }
        Insert: {
          id?: string
          tenant_id: string
          subscription_id: string
          period_start: string
          period_end: string
          quotes_created?: number | null
          whatsapp_messages_sent?: number | null
          gmail_emails_fetched?: number | null
          pdfs_generated?: number | null
          api_calls?: number | null
          storage_used?: number | null
          created_at?: string | null
          updated_at?: string | null
          itinerary_runs?: number | null
          pricing_runs?: number | null
          itineraries_created?: number | null
        }
        Update: {
          id?: string
          tenant_id?: string
          subscription_id?: string
          period_start?: string
          period_end?: string
          quotes_created?: number | null
          whatsapp_messages_sent?: number | null
          gmail_emails_fetched?: number | null
          pdfs_generated?: number | null
          api_calls?: number | null
          storage_used?: number | null
          created_at?: string | null
          updated_at?: string | null
          itinerary_runs?: number | null
          pricing_runs?: number | null
          itineraries_created?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_usage_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_usage_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "tenant_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_vocabularies: {
        Row: {
          id: string
          tenant_id: string
          kind: string
          key: string
          label: string
          description: string | null
          behavior: string | null
          rank: number
          meta: Json
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          kind: string
          key: string
          label: string
          description?: string | null
          behavior?: string | null
          rank?: number
          meta?: Json
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          kind?: string
          key?: string
          label?: string
          description?: string | null
          behavior?: string | null
          rank?: number
          meta?: Json
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_vocabularies_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants: {
        Row: {
          supplier_pay_terms: Json
          trip_cash_receipt_over: Json
          child_rules: Json | null
          id: string
          company_name: string
          contact_email: string | null
          created_at: string | null
          updated_at: string | null
          logo_url: string | null
          primary_color: string | null
          secondary_color: string | null
          timezone: string | null
          date_format: string | null
          currency: string | null
          settings: Json | null
          default_currency: string | null
          services_offered: Json | null
          company_website: string | null
          company_phone: string | null
          tagline: string | null
          is_primary: boolean | null
          locale: string
          stripe_customer_id: string | null
          email_domain: string | null
          email_from_local: string
          resend_domain_id: string | null
          email_domain_status: string
          email_domain_verified_at: string | null
          default_margin_percent: number | null
          markup_by_type: Json | null
          rates_currency: string | null
          deposit_percent: number | null
          day_tour_deposit_percent: number | null
          balance_due: string | null
          balance_days_before: number | null
          deposit_pay_link: string | null
          deposit_due_days: number | null
          office_email_addresses: string[]
          company_address: string | null
          license_number: string | null
          tax_number: string | null
          document_footer_text: string | null
          min_margin_percent: number | null
          operating_country: string | null
          contract_governing_law: string | null
          whatsapp_number: string | null
          whatsapp_shared_number: boolean
          default_max_groups_per_day: number | null
          supplier_sourcing: string
          default_cost_mode: string
          default_tier: string | null
          default_quote_currency: string | null
          conversion_buffer_percent: number
          currencies_in_use: string[] | null
          agents_enabled: boolean
          my_company_enabled: boolean
          sales_board_enabled: boolean
          working_hours: Json | null
          agent_runs_enabled: boolean
          agent_run_token_cap: number
          customer_page: Json | null
          public_rate_excludes_flights: boolean
        }
        Insert: {
          supplier_pay_terms?: Json
          trip_cash_receipt_over?: Json
          child_rules?: Json | null
          id?: string
          company_name: string
          contact_email?: string | null
          created_at?: string | null
          updated_at?: string | null
          logo_url?: string | null
          primary_color?: string | null
          secondary_color?: string | null
          timezone?: string | null
          date_format?: string | null
          currency?: string | null
          settings?: Json | null
          default_currency?: string | null
          services_offered?: Json | null
          company_website?: string | null
          company_phone?: string | null
          tagline?: string | null
          is_primary?: boolean | null
          locale?: string
          stripe_customer_id?: string | null
          email_domain?: string | null
          email_from_local?: string
          resend_domain_id?: string | null
          email_domain_status?: string
          email_domain_verified_at?: string | null
          default_margin_percent?: number | null
          markup_by_type?: Json | null
          rates_currency?: string | null
          deposit_percent?: number | null
          day_tour_deposit_percent?: number | null
          balance_due?: string | null
          balance_days_before?: number | null
          deposit_pay_link?: string | null
          deposit_due_days?: number | null
          office_email_addresses?: string[]
          company_address?: string | null
          license_number?: string | null
          tax_number?: string | null
          document_footer_text?: string | null
          min_margin_percent?: number | null
          operating_country?: string | null
          contract_governing_law?: string | null
          whatsapp_number?: string | null
          whatsapp_shared_number?: boolean
          default_max_groups_per_day?: number | null
          supplier_sourcing?: string
          default_cost_mode?: string
          default_tier?: string | null
          default_quote_currency?: string | null
          conversion_buffer_percent?: number
          currencies_in_use?: string[] | null
          agents_enabled?: boolean
          my_company_enabled?: boolean
          sales_board_enabled?: boolean
          working_hours?: Json | null
          agent_runs_enabled?: boolean
          agent_run_token_cap?: number
          customer_page?: Json | null
          public_rate_excludes_flights?: boolean
        }
        Update: {
          supplier_pay_terms?: Json
          trip_cash_receipt_over?: Json
          child_rules?: Json | null
          id?: string
          company_name?: string
          contact_email?: string | null
          created_at?: string | null
          updated_at?: string | null
          logo_url?: string | null
          primary_color?: string | null
          secondary_color?: string | null
          timezone?: string | null
          date_format?: string | null
          currency?: string | null
          settings?: Json | null
          default_currency?: string | null
          services_offered?: Json | null
          company_website?: string | null
          company_phone?: string | null
          tagline?: string | null
          is_primary?: boolean | null
          locale?: string
          stripe_customer_id?: string | null
          email_domain?: string | null
          email_from_local?: string
          resend_domain_id?: string | null
          email_domain_status?: string
          email_domain_verified_at?: string | null
          default_margin_percent?: number | null
          markup_by_type?: Json | null
          rates_currency?: string | null
          deposit_percent?: number | null
          day_tour_deposit_percent?: number | null
          balance_due?: string | null
          balance_days_before?: number | null
          deposit_pay_link?: string | null
          deposit_due_days?: number | null
          office_email_addresses?: string[]
          company_address?: string | null
          license_number?: string | null
          tax_number?: string | null
          document_footer_text?: string | null
          min_margin_percent?: number | null
          operating_country?: string | null
          contract_governing_law?: string | null
          whatsapp_number?: string | null
          whatsapp_shared_number?: boolean
          default_max_groups_per_day?: number | null
          supplier_sourcing?: string
          default_cost_mode?: string
          default_tier?: string | null
          default_quote_currency?: string | null
          conversion_buffer_percent?: number
          currencies_in_use?: string[] | null
          agents_enabled?: boolean
          my_company_enabled?: boolean
          sales_board_enabled?: boolean
          working_hours?: Json | null
          agent_runs_enabled?: boolean
          agent_run_token_cap?: number
          customer_page?: Json | null
          public_rate_excludes_flights?: boolean
        }
        Relationships: []
      }
      tipping_rates: {
        Row: {
          id: string
          tenant_id: string | null
          service_code: string | null
          role_type: string
          context: string | null
          rate_unit: string | null
          rate_eur: number
          description: string | null
          notes: string | null
          is_active: boolean | null
          created_at: string | null
          updated_at: string | null
          rate_currency: string | null
          city: string | null
          guide_language: string | null
        }
        Insert: {
          id?: string
          tenant_id?: string | null
          service_code?: string | null
          role_type: string
          context?: string | null
          rate_unit?: string | null
          rate_eur?: number
          description?: string | null
          notes?: string | null
          is_active?: boolean | null
          created_at?: string | null
          updated_at?: string | null
          rate_currency?: string | null
          city?: string | null
          guide_language?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string | null
          service_code?: string | null
          role_type?: string
          context?: string | null
          rate_unit?: string | null
          rate_eur?: number
          description?: string | null
          notes?: string | null
          is_active?: boolean | null
          created_at?: string | null
          updated_at?: string | null
          rate_currency?: string | null
          city?: string | null
          guide_language?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tipping_rates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tour_day_activities: {
        Row: {
          id: string
          tenant_id: string
          template_id: string | null
          tour_day_id: string | null
          day_number: number | null
          sequence_order: number | null
          content_id: string | null
          activity_type: string | null
          activity_name: string | null
          city: string | null
          duration_hours: number | null
          start_time: string | null
          entrance_id: string | null
          transportation_id: string | null
          is_optional: boolean | null
          is_included: boolean | null
          requires_guide: boolean | null
          notes: string | null
          activity_notes: string | null
          internal_notes: string | null
          created_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          template_id?: string | null
          tour_day_id?: string | null
          day_number?: number | null
          sequence_order?: number | null
          content_id?: string | null
          activity_type?: string | null
          activity_name?: string | null
          city?: string | null
          duration_hours?: number | null
          start_time?: string | null
          entrance_id?: string | null
          transportation_id?: string | null
          is_optional?: boolean | null
          is_included?: boolean | null
          requires_guide?: boolean | null
          notes?: string | null
          activity_notes?: string | null
          internal_notes?: string | null
          created_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          template_id?: string | null
          tour_day_id?: string | null
          day_number?: number | null
          sequence_order?: number | null
          content_id?: string | null
          activity_type?: string | null
          activity_name?: string | null
          city?: string | null
          duration_hours?: number | null
          start_time?: string | null
          entrance_id?: string | null
          transportation_id?: string | null
          is_optional?: boolean | null
          is_included?: boolean | null
          requires_guide?: boolean | null
          notes?: string | null
          activity_notes?: string | null
          internal_notes?: string | null
          created_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tour_day_activities_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tour_day_activities_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "tour_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tour_day_activities_tour_day_id_fkey"
            columns: ["tour_day_id"]
            isOneToOne: false
            referencedRelation: "tour_days"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tour_day_activities_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_library"
            referencedColumns: ["id"]
          },
        ]
      }
      tour_days: {
        Row: {
          id: string
          tenant_id: string
          template_id: string
          day_number: number
          city: string | null
          accommodation_id: string | null
          breakfast_included: boolean | null
          lunch_meal_id: string | null
          dinner_meal_id: string | null
          guide_required: boolean | null
          guide_id: string | null
          notes: string | null
          created_at: string | null
          description: string | null
          is_arrival: boolean | null
          is_departure: boolean | null
          title: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          template_id: string
          day_number: number
          city?: string | null
          accommodation_id?: string | null
          breakfast_included?: boolean | null
          lunch_meal_id?: string | null
          dinner_meal_id?: string | null
          guide_required?: boolean | null
          guide_id?: string | null
          notes?: string | null
          created_at?: string | null
          description?: string | null
          is_arrival?: boolean | null
          is_departure?: boolean | null
          title?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          template_id?: string
          day_number?: number
          city?: string | null
          accommodation_id?: string | null
          breakfast_included?: boolean | null
          lunch_meal_id?: string | null
          dinner_meal_id?: string | null
          guide_required?: boolean | null
          guide_id?: string | null
          notes?: string | null
          created_at?: string | null
          description?: string | null
          is_arrival?: boolean | null
          is_departure?: boolean | null
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tour_days_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tour_departures: {
        Row: {
          id: string
          tenant_id: string
          template_id: string | null
          variation_id: string | null
          tour_name: string
          tour_code: string | null
          duration_days: number
          start_date: string
          end_date: string
          max_pax: number
          booked_pax: number
          min_pax: number | null
          status: string
          cutoff_days: number | null
          is_guaranteed: boolean | null
          price_per_person: number | null
          currency: string | null
          assigned_guide_id: string | null
          assigned_vehicle_id: string | null
          public_notes: string | null
          internal_notes: string | null
          created_at: string | null
          updated_at: string | null
          created_by: string | null
          external_source: string | null
          external_id: string | null
          external_synced_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          template_id?: string | null
          variation_id?: string | null
          tour_name: string
          tour_code?: string | null
          duration_days?: number
          start_date: string
          end_date: string
          max_pax?: number
          booked_pax?: number
          min_pax?: number | null
          status?: string
          cutoff_days?: number | null
          is_guaranteed?: boolean | null
          price_per_person?: number | null
          currency?: string | null
          assigned_guide_id?: string | null
          assigned_vehicle_id?: string | null
          public_notes?: string | null
          internal_notes?: string | null
          created_at?: string | null
          updated_at?: string | null
          created_by?: string | null
          external_source?: string | null
          external_id?: string | null
          external_synced_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          template_id?: string | null
          variation_id?: string | null
          tour_name?: string
          tour_code?: string | null
          duration_days?: number
          start_date?: string
          end_date?: string
          max_pax?: number
          booked_pax?: number
          min_pax?: number | null
          status?: string
          cutoff_days?: number | null
          is_guaranteed?: boolean | null
          price_per_person?: number | null
          currency?: string | null
          assigned_guide_id?: string | null
          assigned_vehicle_id?: string | null
          public_notes?: string | null
          internal_notes?: string | null
          created_at?: string | null
          updated_at?: string | null
          created_by?: string | null
          external_source?: string | null
          external_id?: string | null
          external_synced_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tour_departures_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tour_departures_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "tour_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tour_departures_variation_id_fkey"
            columns: ["variation_id"]
            isOneToOne: false
            referencedRelation: "tour_variations"
            referencedColumns: ["id"]
          },
        ]
      }
      tour_pricing: {
        Row: {
          id: string
          tenant_id: string
          tour_id: string | null
          pax: number
          is_euro_passport: boolean | null
          total_accommodation: number | null
          total_meals: number | null
          total_guides: number | null
          total_transportation: number | null
          total_entrances: number | null
          grand_total: number
          per_person_total: number
          created_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          tour_id?: string | null
          pax: number
          is_euro_passport?: boolean | null
          total_accommodation?: number | null
          total_meals?: number | null
          total_guides?: number | null
          total_transportation?: number | null
          total_entrances?: number | null
          grand_total: number
          per_person_total: number
          created_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          tour_id?: string | null
          pax?: number
          is_euro_passport?: boolean | null
          total_accommodation?: number | null
          total_meals?: number | null
          total_guides?: number | null
          total_transportation?: number | null
          total_entrances?: number | null
          grand_total?: number
          per_person_total?: number
          created_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tour_pricing_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tour_pricing_tour_id_fkey"
            columns: ["tour_id"]
            isOneToOne: false
            referencedRelation: "tours"
            referencedColumns: ["id"]
          },
        ]
      }
      tour_quotes: {
        Row: {
          id: string
          quote_number: string
          variation_id: string | null
          partner_id: string | null
          client_name: string | null
          client_email: string | null
          client_phone: string | null
          client_nationality: string | null
          travel_date: string | null
          num_adults: number
          num_children: number | null
          services_snapshot: Json | null
          total_cost: number | null
          margin_percent: number | null
          margin_amount: number | null
          selling_price: number | null
          price_per_person: number | null
          currency: string | null
          status: string | null
          valid_until: string | null
          converted_to_itinerary_id: string | null
          converted_at: string | null
          notes: string | null
          created_at: string | null
          updated_at: string | null
          created_by: string | null
          tour_leader_included: boolean | null
          tour_leader_cost: number | null
          single_supplement: number | null
          is_eur_passport: boolean | null
          season: string | null
          itinerary_id: string | null
          trip_name: string | null
          source: string | null
          version: number | null
          last_modified_by: string | null
          last_modified_at: string | null
          tenant_id: string | null
        }
        Insert: {
          id?: string
          quote_number: string
          variation_id?: string | null
          partner_id?: string | null
          client_name?: string | null
          client_email?: string | null
          client_phone?: string | null
          client_nationality?: string | null
          travel_date?: string | null
          num_adults?: number
          num_children?: number | null
          services_snapshot?: Json | null
          total_cost?: number | null
          margin_percent?: number | null
          margin_amount?: number | null
          selling_price?: number | null
          price_per_person?: number | null
          currency?: string | null
          status?: string | null
          valid_until?: string | null
          converted_to_itinerary_id?: string | null
          converted_at?: string | null
          notes?: string | null
          created_at?: string | null
          updated_at?: string | null
          created_by?: string | null
          tour_leader_included?: boolean | null
          tour_leader_cost?: number | null
          single_supplement?: number | null
          is_eur_passport?: boolean | null
          season?: string | null
          itinerary_id?: string | null
          trip_name?: string | null
          source?: string | null
          version?: number | null
          last_modified_by?: string | null
          last_modified_at?: string | null
          tenant_id?: string | null
        }
        Update: {
          id?: string
          quote_number?: string
          variation_id?: string | null
          partner_id?: string | null
          client_name?: string | null
          client_email?: string | null
          client_phone?: string | null
          client_nationality?: string | null
          travel_date?: string | null
          num_adults?: number
          num_children?: number | null
          services_snapshot?: Json | null
          total_cost?: number | null
          margin_percent?: number | null
          margin_amount?: number | null
          selling_price?: number | null
          price_per_person?: number | null
          currency?: string | null
          status?: string | null
          valid_until?: string | null
          converted_to_itinerary_id?: string | null
          converted_at?: string | null
          notes?: string | null
          created_at?: string | null
          updated_at?: string | null
          created_by?: string | null
          tour_leader_included?: boolean | null
          tour_leader_cost?: number | null
          single_supplement?: number | null
          is_eur_passport?: boolean | null
          season?: string | null
          itinerary_id?: string | null
          trip_name?: string | null
          source?: string | null
          version?: number | null
          last_modified_by?: string | null
          last_modified_at?: string | null
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tour_quotes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tour_promotion_tours: {
        Row: {
          promotion_id: string
          tour_template_id: string
          tenant_id: string
        }
        Insert: {
          promotion_id: string
          tour_template_id: string
          tenant_id: string
        }
        Update: {
          promotion_id?: string
          tour_template_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tour_promotion_tours_promotion_id_fkey"
            columns: ["promotion_id"]
            isOneToOne: false
            referencedRelation: "tour_promotions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tour_promotion_tours_tour_template_id_fkey"
            columns: ["tour_template_id"]
            isOneToOne: false
            referencedRelation: "tour_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tour_promotion_tours_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tour_promotion_uses: {
        Row: {
          booking_id: string
          promotion_id: string
          tenant_id: string
          itinerary_id: string | null
          client_id: string | null
          created_at: string
        }
        Insert: {
          booking_id: string
          promotion_id: string
          tenant_id: string
          itinerary_id?: string | null
          client_id?: string | null
          created_at?: string
        }
        Update: {
          booking_id?: string
          promotion_id?: string
          tenant_id?: string
          itinerary_id?: string | null
          client_id?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tour_promotion_uses_promotion_id_fkey"
            columns: ["promotion_id"]
            isOneToOne: false
            referencedRelation: "tour_promotions"
            referencedColumns: ["id"]
          },
        ]
      }
      tour_promotions: {
        Row: {
          id: string
          tenant_id: string
          name: string
          kind: string
          value: number
          currency: string | null
          starts_on: string
          ends_on: string
          travel_from: string | null
          travel_to: string | null
          started_at: string | null
          started_by: string | null
          stopped_at: string | null
          code: string | null
          all_tours: boolean
          max_uses: number | null
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          name: string
          kind: string
          value: number
          currency?: string | null
          starts_on: string
          ends_on: string
          travel_from?: string | null
          travel_to?: string | null
          started_at?: string | null
          started_by?: string | null
          stopped_at?: string | null
          code?: string | null
          all_tours?: boolean
          max_uses?: number | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          name?: string
          kind?: string
          value?: number
          currency?: string | null
          starts_on?: string
          ends_on?: string
          travel_from?: string | null
          travel_to?: string | null
          started_at?: string | null
          started_by?: string | null
          stopped_at?: string | null
          code?: string | null
          all_tours?: boolean
          max_uses?: number | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tour_promotions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tour_templates: {
        Row: {
          id: string
          tenant_id: string
          template_code: string
          template_name: string
          short_description: string | null
          long_description: string | null
          duration_days: number
          duration_nights: number
          destination_id: string | null
          highlights: string[] | null
          main_attractions: string[] | null
          is_active: boolean | null
          created_at: string | null
          updated_at: string | null
          tour_type: string | null
          cities_covered: string[] | null
          destinations_covered: string[] | null
          best_for: string[] | null
          physical_level: string | null
          age_suitability: string | null
          pickup_required: boolean | null
          accommodation_nights: number | null
          meals_included: string[] | null
          image_url: string | null
          gallery_urls: string[] | null
          is_featured: boolean | null
          popularity_score: number | null
          default_transportation_service: string | null
          transportation_city: string | null
          itinerary: Json | null
          inclusions: string[] | null
          exclusions: string[] | null
          primary_destination_id: string | null
          cached_starting_price: number | null
          cached_starting_tier: string | null
          cached_price_updated_at: string | null
          duration_hours: number | null
          tour_theme: string | null
          departure_days: string[]
          cancellation_policy_id: string | null
          meeting_point: string | null
          guide_languages: string[]
          external_source: string | null
          external_id: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          template_code: string
          template_name: string
          short_description?: string | null
          long_description?: string | null
          duration_days?: number
          duration_nights?: number
          destination_id?: string | null
          highlights?: string[] | null
          main_attractions?: string[] | null
          is_active?: boolean | null
          created_at?: string | null
          updated_at?: string | null
          tour_type?: string | null
          cities_covered?: string[] | null
          destinations_covered?: string[] | null
          best_for?: string[] | null
          physical_level?: string | null
          age_suitability?: string | null
          pickup_required?: boolean | null
          accommodation_nights?: number | null
          meals_included?: string[] | null
          image_url?: string | null
          gallery_urls?: string[] | null
          is_featured?: boolean | null
          popularity_score?: number | null
          default_transportation_service?: string | null
          transportation_city?: string | null
          itinerary?: Json | null
          inclusions?: string[] | null
          exclusions?: string[] | null
          primary_destination_id?: string | null
          cached_starting_price?: number | null
          cached_starting_tier?: string | null
          cached_price_updated_at?: string | null
          duration_hours?: number | null
          tour_theme?: string | null
          departure_days?: string[]
          cancellation_policy_id?: string | null
          meeting_point?: string | null
          guide_languages?: string[]
          external_source?: string | null
          external_id?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          template_code?: string
          template_name?: string
          short_description?: string | null
          long_description?: string | null
          duration_days?: number
          duration_nights?: number
          destination_id?: string | null
          highlights?: string[] | null
          main_attractions?: string[] | null
          is_active?: boolean | null
          created_at?: string | null
          updated_at?: string | null
          tour_type?: string | null
          cities_covered?: string[] | null
          destinations_covered?: string[] | null
          best_for?: string[] | null
          physical_level?: string | null
          age_suitability?: string | null
          pickup_required?: boolean | null
          accommodation_nights?: number | null
          meals_included?: string[] | null
          image_url?: string | null
          gallery_urls?: string[] | null
          is_featured?: boolean | null
          popularity_score?: number | null
          default_transportation_service?: string | null
          transportation_city?: string | null
          itinerary?: Json | null
          inclusions?: string[] | null
          exclusions?: string[] | null
          primary_destination_id?: string | null
          cached_starting_price?: number | null
          cached_starting_tier?: string | null
          cached_price_updated_at?: string | null
          duration_hours?: number | null
          tour_theme?: string | null
          departure_days?: string[]
          cancellation_policy_id?: string | null
          meeting_point?: string | null
          guide_languages?: string[]
          external_source?: string | null
          external_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tour_templates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tour_templates_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destinations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tour_templates_cancellation_policy_id_fkey"
            columns: ["cancellation_policy_id"]
            isOneToOne: false
            referencedRelation: "cancellation_policies"
            referencedColumns: ["id"]
          },
        ]
      }
      tour_variation_services: {
        Row: {
          id: string
          tenant_id: string
          variation_id: string
          service_name: string
          service_category: string | null
          rate_type: string | null
          rate_id: string | null
          quantity_mode: string | null
          quantity_value: number | null
          cost_per_unit: number | null
          day_number: number | null
          sequence_order: number | null
          is_optional: boolean | null
          optional_price_override: number | null
          notes: string | null
          created_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          variation_id: string
          service_name: string
          service_category?: string | null
          rate_type?: string | null
          rate_id?: string | null
          quantity_mode?: string | null
          quantity_value?: number | null
          cost_per_unit?: number | null
          day_number?: number | null
          sequence_order?: number | null
          is_optional?: boolean | null
          optional_price_override?: number | null
          notes?: string | null
          created_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          variation_id?: string
          service_name?: string
          service_category?: string | null
          rate_type?: string | null
          rate_id?: string | null
          quantity_mode?: string | null
          quantity_value?: number | null
          cost_per_unit?: number | null
          day_number?: number | null
          sequence_order?: number | null
          is_optional?: boolean | null
          optional_price_override?: number | null
          notes?: string | null
          created_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tour_variation_services_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tour_variation_services_variation_id_fkey"
            columns: ["variation_id"]
            isOneToOne: false
            referencedRelation: "tour_variations"
            referencedColumns: ["id"]
          },
        ]
      }
      tour_variations: {
        Row: {
          id: string
          tenant_id: string
          template_id: string
          variation_code: string
          variation_name: string
          tier: string
          group_type: string | null
          min_pax: number | null
          max_pax: number | null
          guide_type: string | null
          guide_languages: string[] | null
          vehicle_type: string | null
          inclusions: string[] | null
          exclusions: string[] | null
          optional_extras: Json | null
          is_active: boolean | null
          created_at: string | null
          updated_at: string | null
          optimal_pax: number | null
          accommodation_standard: string | null
          meal_quality: string | null
          private_experience: boolean | null
          skip_line_access: boolean | null
          vip_treatment: boolean | null
          flexible_itinerary: boolean | null
          typical_start_time: string | null
          typical_end_time: string | null
          pickup_time_range: string | null
          available_seasons: string[] | null
          notes: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          template_id: string
          variation_code: string
          variation_name: string
          tier?: string
          group_type?: string | null
          min_pax?: number | null
          max_pax?: number | null
          guide_type?: string | null
          guide_languages?: string[] | null
          vehicle_type?: string | null
          inclusions?: string[] | null
          exclusions?: string[] | null
          optional_extras?: Json | null
          is_active?: boolean | null
          created_at?: string | null
          updated_at?: string | null
          optimal_pax?: number | null
          accommodation_standard?: string | null
          meal_quality?: string | null
          private_experience?: boolean | null
          skip_line_access?: boolean | null
          vip_treatment?: boolean | null
          flexible_itinerary?: boolean | null
          typical_start_time?: string | null
          typical_end_time?: string | null
          pickup_time_range?: string | null
          available_seasons?: string[] | null
          notes?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          template_id?: string
          variation_code?: string
          variation_name?: string
          tier?: string
          group_type?: string | null
          min_pax?: number | null
          max_pax?: number | null
          guide_type?: string | null
          guide_languages?: string[] | null
          vehicle_type?: string | null
          inclusions?: string[] | null
          exclusions?: string[] | null
          optional_extras?: Json | null
          is_active?: boolean | null
          created_at?: string | null
          updated_at?: string | null
          optimal_pax?: number | null
          accommodation_standard?: string | null
          meal_quality?: string | null
          private_experience?: boolean | null
          skip_line_access?: boolean | null
          vip_treatment?: boolean | null
          flexible_itinerary?: boolean | null
          typical_start_time?: string | null
          typical_end_time?: string | null
          pickup_time_range?: string | null
          available_seasons?: string[] | null
          notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tour_variations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tour_variations_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "tour_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      tours: {
        Row: {
          id: string
          tenant_id: string
          tour_code: string
          tour_name: string
          duration_days: number
          cities: string[] | null
          tour_type: string | null
          is_template: boolean | null
          description: string | null
          created_by: string | null
          created_at: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          tour_code: string
          tour_name: string
          duration_days: number
          cities?: string[] | null
          tour_type?: string | null
          is_template?: boolean | null
          description?: string | null
          created_by?: string | null
          created_at?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          tour_code?: string
          tour_name?: string
          duration_days?: number
          cities?: string[] | null
          tour_type?: string | null
          is_template?: boolean | null
          description?: string | null
          created_by?: string | null
          created_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tours_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      train_rates: {
        Row: {
          id: string
          tenant_id: string | null
          service_code: string | null
          origin_city: string
          destination_city: string
          class_type: string | null
          operator_name: string | null
          rate_eur: number
          duration_hours: number | null
          departure_times: string | null
          rate_valid_from: string | null
          rate_valid_to: string | null
          description: string | null
          notes: string | null
          supplier_id: string | null
          is_active: boolean | null
          created_at: string | null
          updated_at: string | null
          rate_currency: string | null
          property_id: string | null
          guide_rate: number | null
        }
        Insert: {
          id?: string
          tenant_id?: string | null
          service_code?: string | null
          origin_city: string
          destination_city: string
          class_type?: string | null
          operator_name?: string | null
          rate_eur?: number
          duration_hours?: number | null
          departure_times?: string | null
          rate_valid_from?: string | null
          rate_valid_to?: string | null
          description?: string | null
          notes?: string | null
          supplier_id?: string | null
          is_active?: boolean | null
          created_at?: string | null
          updated_at?: string | null
          rate_currency?: string | null
          property_id?: string | null
          guide_rate?: number | null
        }
        Update: {
          id?: string
          tenant_id?: string | null
          service_code?: string | null
          origin_city?: string
          destination_city?: string
          class_type?: string | null
          operator_name?: string | null
          rate_eur?: number
          duration_hours?: number | null
          departure_times?: string | null
          rate_valid_from?: string | null
          rate_valid_to?: string | null
          description?: string | null
          notes?: string | null
          supplier_id?: string | null
          is_active?: boolean | null
          created_at?: string | null
          updated_at?: string | null
          rate_currency?: string | null
          property_id?: string | null
          guide_rate?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "train_rates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "train_rates_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "train_rates_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "supplier_properties"
            referencedColumns: ["id"]
          },
        ]
      }
      transportation_rates: {
        Row: {
          id: string
          tenant_id: string
          service_type: string | null
          vehicle_type: string
          origin_city: string | null
          destination_city: string | null
          city: string | null
          base_rate_eur: number | null
          base_rate_non_eur: number | null
          rate_per_day: number | null
          capacity: number | null
          created_at: string | null
          route_name: string | null
          includes: string | null
          duration: string | null
          is_active: boolean | null
          updated_at: string | null
          rate_currency: string | null
          capacity_min: number | null
          capacity_max: number | null
          supplier_id: string | null
          is_preferred: boolean
          zone: string | null
          covers_sights: string[]
          people_prices: Json | null
        }
        Insert: {
          id?: string
          tenant_id: string
          service_type?: string | null
          vehicle_type: string
          origin_city?: string | null
          destination_city?: string | null
          city?: string | null
          base_rate_eur?: number | null
          base_rate_non_eur?: number | null
          rate_per_day?: number | null
          capacity?: number | null
          created_at?: string | null
          route_name?: string | null
          includes?: string | null
          duration?: string | null
          is_active?: boolean | null
          updated_at?: string | null
          rate_currency?: string | null
          capacity_min?: number | null
          capacity_max?: number | null
          supplier_id?: string | null
          is_preferred?: boolean
          zone?: string | null
          covers_sights?: string[]
          people_prices?: Json | null
        }
        Update: {
          id?: string
          tenant_id?: string
          service_type?: string | null
          vehicle_type?: string
          origin_city?: string | null
          destination_city?: string | null
          city?: string | null
          base_rate_eur?: number | null
          base_rate_non_eur?: number | null
          rate_per_day?: number | null
          capacity?: number | null
          created_at?: string | null
          route_name?: string | null
          includes?: string | null
          duration?: string | null
          is_active?: boolean | null
          updated_at?: string | null
          rate_currency?: string | null
          capacity_min?: number | null
          capacity_max?: number | null
          supplier_id?: string | null
          is_preferred?: boolean
          zone?: string | null
          covers_sights?: string[]
          people_prices?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "transportation_rates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transportation_rates_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      traveller_accounts: {
        Row: {
          id: string
          tenant_id: string
          identity_kind: string
          identity: string
          created_at: string
          last_login_at: string | null
          disabled_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          identity_kind: string
          identity: string
          created_at?: string
          last_login_at?: string | null
          disabled_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          identity_kind?: string
          identity?: string
          created_at?: string
          last_login_at?: string | null
          disabled_at?: string | null
        }
        Relationships: []
      }
      traveller_login_codes: {
        Row: {
          id: string
          account_id: string
          code_hash: string
          channel: string
          created_at: string
          expires_at: string
          attempts: number
          used_at: string | null
        }
        Insert: {
          id?: string
          account_id: string
          code_hash: string
          channel: string
          created_at?: string
          expires_at: string
          attempts?: number
          used_at?: string | null
        }
        Update: {
          id?: string
          account_id?: string
          code_hash?: string
          channel?: string
          created_at?: string
          expires_at?: string
          attempts?: number
          used_at?: string | null
        }
        Relationships: []
      }
      traveller_sessions: {
        Row: {
          id: string
          account_id: string
          tenant_id: string
          token_hash: string
          created_at: string
          expires_at: string
          last_seen_at: string | null
          revoked_at: string | null
        }
        Insert: {
          id?: string
          account_id: string
          tenant_id: string
          token_hash: string
          created_at?: string
          expires_at: string
          last_seen_at?: string | null
          revoked_at?: string | null
        }
        Update: {
          id?: string
          account_id?: string
          tenant_id?: string
          token_hash?: string
          created_at?: string
          expires_at?: string
          last_seen_at?: string | null
          revoked_at?: string | null
        }
        Relationships: []
      }
      trip_events: {
        Row: {
          id: string
          tenant_id: string
          itinerary_id: string
          itinerary_resource_id: string | null
          event_kind: string
          occurred_at: string
          lat: number | null
          lng: number | null
          note: string | null
          actor_name: string | null
          created_at: string
          actor_team_member_id: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          itinerary_id: string
          itinerary_resource_id?: string | null
          event_kind: string
          occurred_at?: string
          lat?: number | null
          lng?: number | null
          note?: string | null
          actor_name?: string | null
          created_at?: string
          actor_team_member_id?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          itinerary_id?: string
          itinerary_resource_id?: string | null
          event_kind?: string
          occurred_at?: string
          lat?: number | null
          lng?: number | null
          note?: string | null
          actor_name?: string | null
          created_at?: string
          actor_team_member_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trip_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_events_itinerary_id_fkey"
            columns: ["itinerary_id"]
            isOneToOne: false
            referencedRelation: "itineraries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_events_itinerary_resource_id_fkey"
            columns: ["itinerary_resource_id"]
            isOneToOne: false
            referencedRelation: "itinerary_resources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_events_actor_team_member_id_fkey"
            columns: ["actor_team_member_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_messages: {
        Row: {
          id: string
          tenant_id: string
          itinerary_id: string
          unified_conversation_id: string | null
          direction: string
          content: string
          sender_name: string | null
          team_member_id: string | null
          is_read: boolean
          created_at: string
          notify_outcome: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          itinerary_id: string
          unified_conversation_id?: string | null
          direction: string
          content: string
          sender_name?: string | null
          team_member_id?: string | null
          is_read?: boolean
          created_at?: string
          notify_outcome?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          itinerary_id?: string
          unified_conversation_id?: string | null
          direction?: string
          content?: string
          sender_name?: string | null
          team_member_id?: string | null
          is_read?: boolean
          created_at?: string
          notify_outcome?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trip_messages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_messages_itinerary_id_fkey"
            columns: ["itinerary_id"]
            isOneToOne: false
            referencedRelation: "itineraries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_messages_unified_conversation_id_fkey"
            columns: ["unified_conversation_id"]
            isOneToOne: false
            referencedRelation: "unified_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_messages_team_member_id_fkey"
            columns: ["team_member_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      website_chats: {
        Row: {
          id: string
          tenant_id: string
          site_conversation_id: string
          brand: string | null
          unified_conversation_id: string | null
          visitor_name: string | null
          visitor_email: string | null
          visitor_phone: string | null
          language: string | null
          mode: string
          mode_changed_at: string | null
          mode_changed_by: string | null
          wants_person_at: string | null
          last_seen_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          site_conversation_id: string
          brand?: string | null
          unified_conversation_id?: string | null
          visitor_name?: string | null
          visitor_email?: string | null
          visitor_phone?: string | null
          language?: string | null
          mode?: string
          mode_changed_at?: string | null
          mode_changed_by?: string | null
          wants_person_at?: string | null
          last_seen_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          site_conversation_id?: string
          brand?: string | null
          unified_conversation_id?: string | null
          visitor_name?: string | null
          visitor_email?: string | null
          visitor_phone?: string | null
          language?: string | null
          mode?: string
          mode_changed_at?: string | null
          mode_changed_by?: string | null
          wants_person_at?: string | null
          last_seen_at?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "website_chats_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "website_chats_unified_conversation_id_fkey"
            columns: ["unified_conversation_id"]
            isOneToOne: false
            referencedRelation: "unified_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      website_chat_messages: {
        Row: {
          id: string
          tenant_id: string
          chat_id: string
          site_message_id: string | null
          author: string
          direction: string
          content: string
          sender_name: string | null
          sent_by: string | null
          is_read: boolean
          delivered_at: string | null
          away_at: string | null
          away_channel: string | null
          away_error: string | null
          created_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          chat_id: string
          site_message_id?: string | null
          author: string
          direction?: string
          content: string
          sender_name?: string | null
          sent_by?: string | null
          is_read?: boolean
          delivered_at?: string | null
          away_at?: string | null
          away_channel?: string | null
          away_error?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          chat_id?: string
          site_message_id?: string | null
          author?: string
          direction?: string
          content?: string
          sender_name?: string | null
          sent_by?: string | null
          is_read?: boolean
          delivered_at?: string | null
          away_at?: string | null
          away_channel?: string | null
          away_error?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "website_chat_messages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "website_chat_messages_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "website_chats"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_page_writing: {
        Row: {
          id: string
          tenant_id: string
          itinerary_id: string
          draft: Json | null
          draft_check: Json | null
          draft_notes: Json
          draft_model: string | null
          drafted_by: string | null
          drafted_at: string | null
          approved: Json | null
          approved_by: string | null
          approved_at: string | null
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          itinerary_id: string
          draft?: Json | null
          draft_check?: Json | null
          draft_notes?: Json
          draft_model?: string | null
          drafted_by?: string | null
          drafted_at?: string | null
          approved?: Json | null
          approved_by?: string | null
          approved_at?: string | null
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          itinerary_id?: string
          draft?: Json | null
          draft_check?: Json | null
          draft_notes?: Json
          draft_model?: string | null
          drafted_by?: string | null
          drafted_at?: string | null
          approved?: Json | null
          approved_by?: string | null
          approved_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_page_writing_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_page_writing_itinerary_id_fkey"
            columns: ["itinerary_id"]
            isOneToOne: false
            referencedRelation: "itineraries"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_plan_sends: {
        Row: {
          id: string
          tenant_id: string
          plan_id: string
          token: string
          snapshot: Json
          channel: string
          parts: string
          recipient: string | null
          message: string | null
          sent_by: string | null
          created_at: string
          expires_at: string
          revoked_at: string | null
          view_count: number
          first_viewed_at: string | null
          last_viewed_at: string | null
          answer: string | null
          answer_note: string | null
          answer_option: number | null
          answer_name: string | null
          answered_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          plan_id: string
          token: string
          snapshot: Json
          channel: string
          parts: string
          recipient?: string | null
          message?: string | null
          sent_by?: string | null
          created_at?: string
          expires_at: string
          revoked_at?: string | null
          view_count?: number
          first_viewed_at?: string | null
          last_viewed_at?: string | null
          answer?: string | null
          answer_note?: string | null
          answer_option?: number | null
          answer_name?: string | null
          answered_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          plan_id?: string
          token?: string
          snapshot?: Json
          channel?: string
          parts?: string
          recipient?: string | null
          message?: string | null
          sent_by?: string | null
          created_at?: string
          expires_at?: string
          revoked_at?: string | null
          view_count?: number
          first_viewed_at?: string | null
          last_viewed_at?: string | null
          answer?: string | null
          answer_note?: string | null
          answer_option?: number | null
          answer_name?: string | null
          answered_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trip_plan_sends_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "trip_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_plan_sends_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_plans: {
        Row: {
          id: string
          tenant_id: string
          kind: string
          name: string
          status: string
          client_id: string | null
          client_name: string | null
          source: string | null
          start_date: string | null
          adults: number | null
          child_ages: Json
          hotel_level: string | null
          days: Json
          notes: string | null
          option_label: string | null
          options: Json
          chosen_option: number | null
          request_text: string | null
          from_saved_id: string | null
          times_used: number
          priced_itinerary_id: string | null
          priced_at: string | null
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          kind?: string
          name?: string
          status?: string
          client_id?: string | null
          client_name?: string | null
          source?: string | null
          start_date?: string | null
          adults?: number | null
          child_ages?: Json
          hotel_level?: string | null
          days?: Json
          notes?: string | null
          option_label?: string | null
          options?: Json
          chosen_option?: number | null
          request_text?: string | null
          from_saved_id?: string | null
          times_used?: number
          priced_itinerary_id?: string | null
          priced_at?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          kind?: string
          name?: string
          status?: string
          client_id?: string | null
          client_name?: string | null
          source?: string | null
          start_date?: string | null
          adults?: number | null
          child_ages?: Json
          hotel_level?: string | null
          days?: Json
          notes?: string | null
          option_label?: string | null
          options?: Json
          chosen_option?: number | null
          request_text?: string | null
          from_saved_id?: string | null
          times_used?: number
          priced_itinerary_id?: string | null
          priced_at?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_plans_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_plans_from_saved_id_fkey"
            columns: ["from_saved_id"]
            isOneToOne: false
            referencedRelation: "trip_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_plans_priced_itinerary_id_fkey"
            columns: ["priced_itinerary_id"]
            isOneToOne: false
            referencedRelation: "itineraries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_plans_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      unified_conversations: {
        Row: {
          id: string
          tenant_id: string
          client_id: string | null
          contact_name: string | null
          contact_email: string | null
          contact_phone: string | null
          whatsapp_conversation_id: string | null
          total_messages: number | null
          unread_messages: number | null
          last_message_at: string | null
          last_message_preview: string | null
          last_message_channel: string | null
          assigned_team_member_id: string | null
          assigned_at: string | null
          status: string | null
          is_starred: boolean | null
          tags: string[] | null
          created_at: string | null
          updated_at: string | null
          last_inbound_at: string | null
          last_outbound_at: string | null
          awaiting_reply_since: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          client_id?: string | null
          contact_name?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          whatsapp_conversation_id?: string | null
          total_messages?: number | null
          unread_messages?: number | null
          last_message_at?: string | null
          last_message_preview?: string | null
          last_message_channel?: string | null
          assigned_team_member_id?: string | null
          assigned_at?: string | null
          status?: string | null
          is_starred?: boolean | null
          tags?: string[] | null
          created_at?: string | null
          updated_at?: string | null
          last_inbound_at?: string | null
          last_outbound_at?: string | null
          awaiting_reply_since?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          client_id?: string | null
          contact_name?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          whatsapp_conversation_id?: string | null
          total_messages?: number | null
          unread_messages?: number | null
          last_message_at?: string | null
          last_message_preview?: string | null
          last_message_channel?: string | null
          assigned_team_member_id?: string | null
          assigned_at?: string | null
          status?: string | null
          is_starred?: boolean | null
          tags?: string[] | null
          created_at?: string | null
          updated_at?: string | null
          last_inbound_at?: string | null
          last_outbound_at?: string | null
          awaiting_reply_since?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "unified_conversations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unified_conversations_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unified_conversations_whatsapp_conversation_id_fkey"
            columns: ["whatsapp_conversation_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unified_conversations_assigned_team_member_id_fkey"
            columns: ["assigned_team_member_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      unified_messages: {
        Row: {
          channel: string | null
          id: string | null
          tenant_id: string | null
          unified_conversation_id: string | null
          contact_identifier: string | null
          content: string | null
          subject: string | null
          direction: string | null
          media_url: string | null
          media_type: string | null
          status: string | null
          message_at: string | null
          is_read: boolean | null
          created_at: string | null
        }
        Insert: {
          channel?: string | null
          id?: string | null
          tenant_id?: string | null
          unified_conversation_id?: string | null
          contact_identifier?: string | null
          content?: string | null
          subject?: string | null
          direction?: string | null
          media_url?: string | null
          media_type?: string | null
          status?: string | null
          message_at?: string | null
          is_read?: boolean | null
          created_at?: string | null
        }
        Update: {
          channel?: string | null
          id?: string | null
          tenant_id?: string | null
          unified_conversation_id?: string | null
          contact_identifier?: string | null
          content?: string | null
          subject?: string | null
          direction?: string | null
          media_url?: string | null
          media_type?: string | null
          status?: string | null
          message_at?: string | null
          is_read?: boolean | null
          created_at?: string | null
        }
        Relationships: []
      }
      user_activity_daily: {
        Row: {
          tenant_id: string
          user_id: string
          day: string
          active_minutes: number
          first_seen_at: string | null
          last_seen_at: string | null
        }
        Insert: {
          tenant_id: string
          user_id: string
          day: string
          active_minutes?: number
          first_seen_at?: string | null
          last_seen_at?: string | null
        }
        Update: {
          tenant_id?: string
          user_id?: string
          day?: string
          active_minutes?: number
          first_seen_at?: string | null
          last_seen_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_activity_daily_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      user_preferences: {
        Row: {
          id: string
          user_id: string
          default_cost_mode: string | null
          default_tier: string | null
          default_margin_percent: number | null
          default_currency: string | null
          created_at: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          user_id: string
          default_cost_mode?: string | null
          default_tier?: string | null
          default_margin_percent?: number | null
          default_currency?: string | null
          created_at?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          default_cost_mode?: string | null
          default_tier?: string | null
          default_margin_percent?: number | null
          default_currency?: string | null
          created_at?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      user_profiles: {
        Row: {
          id: string
          email: string
          full_name: string | null
          company_name: string | null
          phone: string | null
          is_active: boolean | null
          avatar_url: string | null
          created_at: string | null
          updated_at: string | null
          last_seen_at: string | null
          active_tenant_id: string | null
        }
        Insert: {
          id: string
          email: string
          full_name?: string | null
          company_name?: string | null
          phone?: string | null
          is_active?: boolean | null
          avatar_url?: string | null
          created_at?: string | null
          updated_at?: string | null
          last_seen_at?: string | null
          active_tenant_id?: string | null
        }
        Update: {
          id?: string
          email?: string
          full_name?: string | null
          company_name?: string | null
          phone?: string | null
          is_active?: boolean | null
          avatar_url?: string | null
          created_at?: string | null
          updated_at?: string | null
          last_seen_at?: string | null
          active_tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_profiles_active_tenant_id_fkey"
            columns: ["active_tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      user_settings: {
        Row: {
          id: string
          user_id: string
          notification_preferences: Json | null
          theme: string | null
          language: string | null
          created_at: string | null
          updated_at: string | null
          email_settings: Json | null
        }
        Insert: {
          id?: string
          user_id: string
          notification_preferences?: Json | null
          theme?: string | null
          language?: string | null
          created_at?: string | null
          updated_at?: string | null
          email_settings?: Json | null
        }
        Update: {
          id?: string
          user_id?: string
          notification_preferences?: Json | null
          theme?: string | null
          language?: string | null
          created_at?: string | null
          updated_at?: string | null
          email_settings?: Json | null
        }
        Relationships: []
      }
      variation_daily_itinerary: {
        Row: {
          id: string
          tenant_id: string
          variation_id: string
          day_number: number
          title: string | null
          day_title: string | null
          description: string | null
          day_description: string | null
          city: string | null
          overnight_city: string | null
          breakfast_included: boolean | null
          lunch_included: boolean | null
          dinner_included: boolean | null
          created_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          variation_id: string
          day_number: number
          title?: string | null
          day_title?: string | null
          description?: string | null
          day_description?: string | null
          city?: string | null
          overnight_city?: string | null
          breakfast_included?: boolean | null
          lunch_included?: boolean | null
          dinner_included?: boolean | null
          created_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          variation_id?: string
          day_number?: number
          title?: string | null
          day_title?: string | null
          description?: string | null
          day_description?: string | null
          city?: string | null
          overnight_city?: string | null
          breakfast_included?: boolean | null
          lunch_included?: boolean | null
          dinner_included?: boolean | null
          created_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "variation_daily_itinerary_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "variation_daily_itinerary_variation_id_fkey"
            columns: ["variation_id"]
            isOneToOne: false
            referencedRelation: "tour_variations"
            referencedColumns: ["id"]
          },
        ]
      }
      variation_pricing: {
        Row: {
          id: string
          tenant_id: string
          variation_id: string
          pax_count: number
          price_per_person: number
          total_price: number
          season: string | null
          valid_from: string | null
          valid_until: string | null
          created_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          variation_id: string
          pax_count: number
          price_per_person: number
          total_price: number
          season?: string | null
          valid_from?: string | null
          valid_until?: string | null
          created_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          variation_id?: string
          pax_count?: number
          price_per_person?: number
          total_price?: number
          season?: string | null
          valid_from?: string | null
          valid_until?: string | null
          created_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "variation_pricing_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "variation_pricing_variation_id_fkey"
            columns: ["variation_id"]
            isOneToOne: false
            referencedRelation: "tour_variations"
            referencedColumns: ["id"]
          },
        ]
      }
      variation_services: {
        Row: {
          id: string
          tenant_id: string
          variation_id: string
          service_category: string | null
          service_name: string | null
          quantity_type: string | null
          cost_per_unit: number | null
          applies_to_day: number | null
          is_mandatory: boolean | null
          created_at: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          variation_id: string
          service_category?: string | null
          service_name?: string | null
          quantity_type?: string | null
          cost_per_unit?: number | null
          applies_to_day?: number | null
          is_mandatory?: boolean | null
          created_at?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          variation_id?: string
          service_category?: string | null
          service_name?: string | null
          quantity_type?: string | null
          cost_per_unit?: number | null
          applies_to_day?: number | null
          is_mandatory?: boolean | null
          created_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "variation_services_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "variation_services_variation_id_fkey"
            columns: ["variation_id"]
            isOneToOne: false
            referencedRelation: "tour_variations"
            referencedColumns: ["id"]
          },
        ]
      }
      vehicles: {
        Row: {
          id: string
          vehicle_code: string | null
          vehicle_type: string
          make: string | null
          model: string | null
          year: number | null
          license_plate: string | null
          passenger_capacity: number | null
          luggage_capacity: number | null
          daily_rate: number | null
          supplier_id: string | null
          is_active: boolean | null
          notes: string | null
          created_at: string | null
          updated_at: string | null
          tenant_id: string
          name: string | null
          registration_number: string | null
          has_ac: boolean | null
          has_wifi: boolean | null
          is_luxury: boolean | null
          current_mileage: number | null
          last_service_date: string | null
          next_service_date: string | null
          insurance_expiry: string | null
          rate_per_km: number | null
          default_driver_name: string | null
          default_driver_phone: string | null
          photo_url: string | null
          tier: string | null
          is_preferred: boolean | null
          city: string | null
          default_driver_id: string | null
        }
        Insert: {
          id?: string
          vehicle_code?: string | null
          vehicle_type: string
          make?: string | null
          model?: string | null
          year?: number | null
          license_plate?: string | null
          passenger_capacity?: number | null
          luggage_capacity?: number | null
          daily_rate?: number | null
          supplier_id?: string | null
          is_active?: boolean | null
          notes?: string | null
          created_at?: string | null
          updated_at?: string | null
          tenant_id: string
          name?: string | null
          registration_number?: string | null
          has_ac?: boolean | null
          has_wifi?: boolean | null
          is_luxury?: boolean | null
          current_mileage?: number | null
          last_service_date?: string | null
          next_service_date?: string | null
          insurance_expiry?: string | null
          rate_per_km?: number | null
          default_driver_name?: string | null
          default_driver_phone?: string | null
          photo_url?: string | null
          tier?: string | null
          is_preferred?: boolean | null
          city?: string | null
          default_driver_id?: string | null
        }
        Update: {
          id?: string
          vehicle_code?: string | null
          vehicle_type?: string
          make?: string | null
          model?: string | null
          year?: number | null
          license_plate?: string | null
          passenger_capacity?: number | null
          luggage_capacity?: number | null
          daily_rate?: number | null
          supplier_id?: string | null
          is_active?: boolean | null
          notes?: string | null
          created_at?: string | null
          updated_at?: string | null
          tenant_id?: string
          name?: string | null
          registration_number?: string | null
          has_ac?: boolean | null
          has_wifi?: boolean | null
          is_luxury?: boolean | null
          current_mileage?: number | null
          last_service_date?: string | null
          next_service_date?: string | null
          insurance_expiry?: string | null
          rate_per_km?: number | null
          default_driver_name?: string | null
          default_driver_phone?: string | null
          photo_url?: string | null
          tier?: string | null
          is_preferred?: boolean | null
          city?: string | null
          default_driver_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vehicles_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vehicles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vehicles_default_driver_id_fkey"
            columns: ["default_driver_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      website_webhook_secrets: {
        Row: {
          brand_key: string
          created_at: string
          created_by: string | null
          last_own_used_at: string | null
          last_shared_used_at: string | null
          previous_secret_ciphertext: string | null
          previous_secret_expires_at: string | null
          rotated_at: string | null
          rotated_by: string | null
          secret_ciphertext: string
          shared_secret_allowed: boolean
          updated_at: string
        }
        Insert: {
          brand_key: string
          created_at?: string
          created_by?: string | null
          last_own_used_at?: string | null
          last_shared_used_at?: string | null
          previous_secret_ciphertext?: string | null
          previous_secret_expires_at?: string | null
          rotated_at?: string | null
          rotated_by?: string | null
          secret_ciphertext: string
          shared_secret_allowed?: boolean
          updated_at?: string
        }
        Update: {
          brand_key?: string
          created_at?: string
          created_by?: string | null
          last_own_used_at?: string | null
          last_shared_used_at?: string | null
          previous_secret_ciphertext?: string | null
          previous_secret_expires_at?: string | null
          rotated_at?: string | null
          rotated_by?: string | null
          secret_ciphertext?: string
          shared_secret_allowed?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "website_webhook_secrets_brand_key_fkey"
            columns: ["brand_key"]
            isOneToOne: true
            referencedRelation: "concierge_brand_mappings"
            referencedColumns: ["brand_key"]
          },
        ]
      }
      whatsapp_blocked_numbers: {
        Row: {
          id: string
          tenant_id: string
          phone_number: string
          reason: string | null
          blocked_by: string | null
          blocked_message_count: number
          last_blocked_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          phone_number: string
          reason?: string | null
          blocked_by?: string | null
          blocked_message_count?: number
          last_blocked_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          phone_number?: string
          reason?: string | null
          blocked_by?: string | null
          blocked_message_count?: number
          last_blocked_at?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_blocked_numbers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_connect_access: {
        Row: {
          tenant_id: string
          enabled_by: string | null
          enabled_at: string
        }
        Insert: {
          tenant_id: string
          enabled_by?: string | null
          enabled_at?: string
        }
        Update: {
          tenant_id?: string
          enabled_by?: string | null
          enabled_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_connect_access_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      request_cards: {
        Row: {
          case_id: string
          tenant_id: string
          details: Json
          suggested: Json
          dismissed: Json
          read_at: string | null
          read_failed_at: string | null
          updated_by: string | null
          updated_at: string
          created_at: string
        }
        Insert: {
          case_id: string
          tenant_id: string
          details?: Json
          suggested?: Json
          dismissed?: Json
          read_at?: string | null
          read_failed_at?: string | null
          updated_by?: string | null
          updated_at?: string
          created_at?: string
        }
        Update: {
          case_id?: string
          tenant_id?: string
          details?: Json
          suggested?: Json
          dismissed?: Json
          read_at?: string | null
          read_failed_at?: string | null
          updated_by?: string | null
          updated_at?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "request_cards_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: true
            referencedRelation: "sales_cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "request_cards_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_window_alerts: {
        Row: {
          conversation_id: string
          waiting_since: string
          tenant_id: string
          created_at: string
        }
        Insert: {
          conversation_id: string
          waiting_since: string
          tenant_id: string
          created_at?: string
        }
        Update: {
          conversation_id?: string
          waiting_since?: string
          tenant_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_window_alerts_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "unified_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_window_alerts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_readings: {
        Row: {
          conversation_id: string
          tenant_id: string
          due_at: string
          waiting_since: string
          tries: number
        }
        Insert: {
          conversation_id: string
          tenant_id: string
          due_at: string
          waiting_since?: string
          tries?: number
        }
        Update: {
          conversation_id?: string
          tenant_id?: string
          due_at?: string
          waiting_since?: string
          tries?: number
        }
        Relationships: [
          {
            foreignKeyName: "chat_readings_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: true
            referencedRelation: "unified_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_readings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_usage_days: {
        Row: {
          tenant_id: string
          day: string
          kind: string
          model: string
          calls: number
          input_tokens: number
          output_tokens: number
          cost_usd: number
        }
        Insert: {
          tenant_id: string
          day: string
          kind: string
          model: string
          calls?: number
          input_tokens?: number
          output_tokens?: number
          cost_usd?: number
        }
        Update: {
          tenant_id?: string
          day?: string
          kind?: string
          model?: string
          calls?: number
          input_tokens?: number
          output_tokens?: number
          cost_usd?: number
        }
        Relationships: [
          {
            foreignKeyName: "ai_usage_days_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_old_numbers: {
        Row: {
          tenant_id: string
          number: string
          since: string
          pin_sealed: string | null
        }
        Insert: {
          tenant_id: string
          number: string
          since?: string
          pin_sealed?: string | null
        }
        Update: {
          tenant_id?: string
          number?: string
          since?: string
          pin_sealed?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_old_numbers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_connections: {
        Row: {
          tenant_id: string
          state: string
          waba_id: string | null
          phone_number_id: string | null
          number: string | null
          meta_business_id: string | null
          access_token_sealed: string | null
          token_expires_at: string | null
          pin_sealed: string | null
          problem: string | null
          connected_by: string | null
          connected_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          tenant_id: string
          state?: string
          waba_id?: string | null
          phone_number_id?: string | null
          number?: string | null
          meta_business_id?: string | null
          access_token_sealed?: string | null
          token_expires_at?: string | null
          pin_sealed?: string | null
          problem?: string | null
          connected_by?: string | null
          connected_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          tenant_id?: string
          state?: string
          waba_id?: string | null
          phone_number_id?: string | null
          number?: string | null
          meta_business_id?: string | null
          access_token_sealed?: string | null
          token_expires_at?: string | null
          pin_sealed?: string | null
          problem?: string | null
          connected_by?: string | null
          connected_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_connections_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_consent_events: {
        Row: {
          id: string
          tenant_id: string
          phone_number: string
          client_id: string | null
          kind: string
          source: string
          message_sid: string | null
          words: string | null
          happened_at: string
          created_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          phone_number: string
          client_id?: string | null
          kind: string
          source?: string
          message_sid?: string | null
          words?: string | null
          happened_at: string
          created_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          phone_number?: string
          client_id?: string | null
          kind?: string
          source?: string
          message_sid?: string | null
          words?: string | null
          happened_at?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_consent_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_consent_events_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_conversations: {
        Row: {
          id: string
          tenant_id: string
          client_id: string | null
          phone_number: string
          client_name: string | null
          last_message_at: string | null
          message_count: number
          unread_count: number
          status: string
          created_at: string | null
          updated_at: string | null
          assigned_team_member_id: string | null
          assigned_at: string | null
          is_hidden: boolean
          hidden_at: string | null
          hidden_by: string | null
          wa_user_id: string | null
          wa_username: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          client_id?: string | null
          phone_number: string
          client_name?: string | null
          last_message_at?: string | null
          message_count?: number
          unread_count?: number
          status?: string
          created_at?: string | null
          updated_at?: string | null
          assigned_team_member_id?: string | null
          assigned_at?: string | null
          is_hidden?: boolean
          hidden_at?: string | null
          hidden_by?: string | null
          wa_user_id?: string | null
          wa_username?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          client_id?: string | null
          phone_number?: string
          client_name?: string | null
          last_message_at?: string | null
          message_count?: number
          unread_count?: number
          status?: string
          created_at?: string | null
          updated_at?: string | null
          assigned_team_member_id?: string | null
          assigned_at?: string | null
          is_hidden?: boolean
          hidden_at?: string | null
          hidden_by?: string | null
          wa_user_id?: string | null
          wa_username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_conversations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_conversations_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_conversations_assigned_team_member_id_fkey"
            columns: ["assigned_team_member_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_held_messages: {
        Row: {
          alerted_at: string | null
          id: string
          message_sid: string
          from_number: string
          to_number: string | null
          sender_name: string | null
          message_body: string | null
          media_url: string | null
          media_storage_path: string | null
          media_type: string | null
          media_filename: string | null
          reason: string
          candidate_tenant_ids: string[]
          received_at: string
          assigned_tenant_id: string | null
          assigned_by: string | null
          assigned_by_email: string | null
          assigned_at: string | null
          assigned_conversation_id: string | null
        }
        Insert: {
          alerted_at?: string | null
          id?: string
          message_sid: string
          from_number: string
          to_number?: string | null
          sender_name?: string | null
          message_body?: string | null
          media_url?: string | null
          media_storage_path?: string | null
          media_type?: string | null
          media_filename?: string | null
          reason: string
          candidate_tenant_ids?: string[]
          received_at?: string
          assigned_tenant_id?: string | null
          assigned_by?: string | null
          assigned_by_email?: string | null
          assigned_at?: string | null
          assigned_conversation_id?: string | null
        }
        Update: {
          alerted_at?: string | null
          id?: string
          message_sid?: string
          from_number?: string
          to_number?: string | null
          sender_name?: string | null
          message_body?: string | null
          media_url?: string | null
          media_storage_path?: string | null
          media_type?: string | null
          media_filename?: string | null
          reason?: string
          candidate_tenant_ids?: string[]
          received_at?: string
          assigned_tenant_id?: string | null
          assigned_by?: string | null
          assigned_by_email?: string | null
          assigned_at?: string | null
          assigned_conversation_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_held_messages_assigned_conversation_id_fkey"
            columns: ["assigned_conversation_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_held_messages_assigned_tenant_id_fkey"
            columns: ["assigned_tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_messages: {
        Row: {
          id: string
          tenant_id: string
          conversation_id: string
          message_text: string | null
          direction: string
          media_url: string | null
          media_type: string | null
          status: string
          sent_at: string | null
          delivered_at: string | null
          read_at: string | null
          created_at: string | null
          message_body: string | null
          message_sid: string | null
          metadata: Json | null
          sent_by: string | null
          media_storage_path: string | null
          media_filename: string | null
          business_number: string | null
        }
        Insert: {
          id?: string
          tenant_id: string
          conversation_id: string
          message_text?: string | null
          direction: string
          media_url?: string | null
          media_type?: string | null
          status?: string
          sent_at?: string | null
          delivered_at?: string | null
          read_at?: string | null
          created_at?: string | null
          message_body?: string | null
          message_sid?: string | null
          metadata?: Json | null
          sent_by?: string | null
          media_storage_path?: string | null
          media_filename?: string | null
          business_number?: string | null
        }
        Update: {
          id?: string
          tenant_id?: string
          conversation_id?: string
          message_text?: string | null
          direction?: string
          media_url?: string | null
          media_type?: string | null
          status?: string
          sent_at?: string | null
          delivered_at?: string | null
          read_at?: string | null
          created_at?: string | null
          message_body?: string | null
          message_sid?: string | null
          metadata?: Json | null
          sent_by?: string | null
          media_storage_path?: string | null
          media_filename?: string | null
          business_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_messages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_outbound: {
        Row: {
          from_number: string | null
          id: string
          tenant_id: string | null
          message_sid: string
          to_number: string
          body_preview: string | null
          sent_by: string | null
          status: string
          error_code: string | null
          error_message: string | null
          created_at: string
          updated_at: string
          kind: string | null
          category: string | null
          billable: boolean | null
          template_name: string | null
        }
        Insert: {
          from_number?: string | null
          id?: string
          tenant_id?: string | null
          message_sid: string
          to_number: string
          body_preview?: string | null
          sent_by?: string | null
          status?: string
          error_code?: string | null
          error_message?: string | null
          created_at?: string
          updated_at?: string
          kind?: string | null
          category?: string | null
          billable?: boolean | null
          template_name?: string | null
        }
        Update: {
          from_number?: string | null
          id?: string
          tenant_id?: string | null
          message_sid?: string
          to_number?: string
          body_preview?: string | null
          sent_by?: string | null
          status?: string
          error_code?: string | null
          error_message?: string | null
          created_at?: string
          updated_at?: string
          kind?: string | null
          category?: string | null
          billable?: boolean | null
          template_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_outbound_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_templates: {
        Row: {
          id: string
          tenant_id: string
          purpose: string
          language: string
          body: string
          fields: string[]
          content_sid: string | null
          meta_name: string | null
          meta_language: string | null
          status: string
          category: string | null
          rejection_reason: string | null
          status_at: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          purpose: string
          language: string
          body: string
          fields?: string[]
          content_sid?: string | null
          meta_name?: string | null
          meta_language?: string | null
          status?: string
          category?: string | null
          rejection_reason?: string | null
          status_at?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          purpose?: string
          language?: string
          body?: string
          fields?: string[]
          content_sid?: string | null
          meta_name?: string | null
          meta_language?: string | null
          status?: string
          category?: string | null
          rejection_reason?: string | null
          status_at?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_templates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      writing_rules: {
        Row: {
          id: string
          tenant_id: string | null
          name: string
          slug: string | null
          category: string | null
          description: string
          examples: string[] | null
          applies_to_tiers: string[] | null
          applies_to_categories: string[] | null
          is_active: boolean | null
          sort_order: number | null
          created_at: string | null
          updated_at: string | null
          created_by: string | null
          updated_by: string | null
          rule_type: string | null
          priority: number | null
          applies_to: string[] | null
          examples_json: Json | null
        }
        Insert: {
          id?: string
          tenant_id?: string | null
          name: string
          slug?: string | null
          category?: string | null
          description: string
          examples?: string[] | null
          applies_to_tiers?: string[] | null
          applies_to_categories?: string[] | null
          is_active?: boolean | null
          sort_order?: number | null
          created_at?: string | null
          updated_at?: string | null
          created_by?: string | null
          updated_by?: string | null
          rule_type?: string | null
          priority?: number | null
          applies_to?: string[] | null
          examples_json?: Json | null
        }
        Update: {
          id?: string
          tenant_id?: string | null
          name?: string
          slug?: string | null
          category?: string | null
          description?: string
          examples?: string[] | null
          applies_to_tiers?: string[] | null
          applies_to_categories?: string[] | null
          is_active?: boolean | null
          sort_order?: number | null
          created_at?: string | null
          updated_at?: string | null
          created_by?: string | null
          updated_by?: string | null
          rule_type?: string | null
          priority?: number | null
          applies_to?: string[] | null
          examples_json?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "writing_rules_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    // NOTE: must be `{ [_ in never]: never }`, NOT `Record<string, never>`.
    // Record's string index signature makes `keyof Functions` = string, which
    // postgrest-js reads as "every column is a computed field" — collapsing
    // every select('*') result to {}.
    Views: { [_ in never]: never }
    Functions: {
      action_intent_scope: {
        Args: {
          p_kind?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      action_intents_expire_due: {
        Args: Record<PropertyKey, never>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      disconnect_whatsapp_connection: {
        Args: { p_tenant_id: string; p_phone_number_id: string }
        Returns: string
      }
      activate_whatsapp_connection: {
        Args: { p_tenant_id: string; p_phone_number_id: string }
        Returns: string
      }
      agent_authenticate: {
        Args: {
          p_per_minute?: number
          p_token_hash?: string
          p_write?: boolean
          p_writes_per_hour?: number
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      agent_claim: {
        Args: {
          p_key?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      agent_idempotency_claim: {
        Args: {
          p_hash?: string
          p_key?: string
          p_token?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      agent_idempotency_store: {
        Args: {
          p_key?: string
          p_response?: Json
          p_status?: number
          p_token?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      agent_is_current: {
        Args: Record<PropertyKey, never>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      agent_summarise_rate_request: {
        Args: { p_request: string; p_summary: Json }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      agent_prune_activity: {
        Args: {
          p_keep_days?: number
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      agent_reaches_task: {
        Args: {
          p_assigned_agent?: string
          p_assigned_to?: string
          p_seat?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      agent_record_activity: {
        Args: {
          p_duration_ms?: number
          p_method?: string
          p_record_ids?: string[]
          p_route?: string
          p_scope?: string
          p_status?: number
          p_token_id?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      agent_record_booking_payment: {
        Args: {
          p_amount?: number
          p_booking_id?: string
          p_notes?: string
          p_payment_date?: string
          p_payment_method?: string
          p_payment_type?: string
          p_transaction_reference?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      agent_write_allowed: {
        Args: {
          p_scope?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      attraction_alias_resolves: {
        Args: {
          p_canonical?: string
          p_tenant?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      booking_payment_status: {
        Args: {
          p_deposit?: number
          p_paid?: number
          p_status?: string
          p_total?: number
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      cancellation_tiers_valid: {
        Args: {
          t?: Json
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      client_note_author_name: {
        Args: {
          p_user?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      convert_amount: {
        Args: {
          p_amount?: number
          p_from?: string
          p_to?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      create_b2b_quote_version: {
        Args: {
          p_change_reason?: string
          p_changed_by?: string
          p_quote_id?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      create_b2c_quote_version: {
        Args: {
          p_change_reason?: string
          p_changed_by?: string
          p_quote_id?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      data_table_columns: {
        Args: {
          p_tables?: string[]
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      events_claim_deliveries: {
        Args: {
          p_lease_seconds?: number
          p_limit?: number
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      events_claim_unbuilt: {
        Args: {
          p_lease_seconds?: number
          p_limit?: number
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      events_client_stage: {
        Args: {
          p_status?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      events_enqueue: {
        Args: {
          p_company?: string
          p_entity_id?: string
          p_entity_table?: string
          p_from?: string
          p_source?: string
          p_to?: string
          p_type?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      events_fan_out: {
        Args: {
          p_event_id?: number
          p_payload?: Json
          p_schema_version?: number
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      events_finish_delivery: {
        Args: {
          p_dead?: boolean
          p_delivery_id?: number
          p_duration_ms?: number
          p_error?: string
          p_http_status?: number
          p_next_attempt_at?: string
          p_ok?: boolean
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      events_is_watched: {
        Args: {
          p_company?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      events_prune: {
        Args: {
          p_keep_days?: number
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      events_record_code_event: {
        Args: {
          p_company?: string
          p_entity_id?: string
          p_entity_table?: string
          p_type?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      events_set_build_error: {
        Args: {
          p_error?: string
          p_event_id?: number
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      events_suppressed: {
        Args: Record<PropertyKey, never>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      client_matches: {
        Args: { p_tenant_id: string; p_email: string; p_phone: string }
        Returns: { id: string; full_name: string | null }[]
      }
      find_or_create_client: {
        Args: { p_tenant_id: string; p_email: string; p_phone: string; p_new: Json }
        Returns: { id: string; full_name: string | null; created: boolean }[]
      }
      duplicate_clients: {
        Args: { p_tenant_id: string }
        Returns: { client_a: string; client_b: string; same_email: boolean; same_phone: boolean }[]
      }
      merge_clients: {
        Args: { p_tenant_id: string; p_keep: string; p_remove: string; p_by: string }
        Returns: string
      }
      move_conversation_request: {
        Args: { p_tenant_id: string; p_conversation_id: string; p_case_id: string; p_by: string }
        Returns: undefined
      }
      note_whatsapp_consent: {
        Args: { p_tenant_id: string; p_message_sid: string; p_stop: boolean; p_words?: string }
        Returns: string
      }
      whatsapp_windows_closing: {
        Args: { p_tenant_id: string; p_now: string }
        Returns: { conversation_id: string; waiting_since: string; last_inbound_at: string; name: string | null; assigned_to: string | null }[]
      }
      whatsapp_sender: {
        Args: { p_tenant_id: string; p_user_id: string; p_phone?: string }
        Returns: string
      }
      whatsapp_send_state: {
        Args: { p_tenant_id: string; p_phone: string; p_number?: string; p_meta?: boolean }
        Returns: { last_inbound_at: string | null; elsewhere_at: string | null; stopped_at: string | null }[]
      }
      whatsapp_usage_by_month: {
        Args: { p_tenant_id: string; p_from: string }
        Returns: { month: string; kind: string | null; category: string | null; sent: number; charged: number; failed: number }[]
      }
      request_of_message: {
        Args: { p_conversation_id: string; p_at: string }
        Returns: string | null
      }
      open_sales_case: {
        Args: { p_tenant_id: string; p_client_id: string; p_kind: string; p_source: string; p_at: string; p_by?: string }
        Returns: string | null
      }
      fill_sales_cases: {
        Args: { p_days?: number }
        Returns: number
      }
      add_ai_usage: {
        Args: { p_tenant_id: string; p_kind: string; p_model: string; p_input: number; p_output: number; p_cost: number }
        Returns: undefined
      }
      answer_request_card: {
        Args: { p_tenant_id: string; p_case_id: string; p_set: Json; p_drop: string[]; p_by: string; p_passport?: string | null }
        Returns: undefined
      }
      claim_away_replies: {
        Args: { p_message_id?: string | null; p_limit?: number }
        Returns: { id: string; tenant_id: string; content: string; sender_name: string | null; visitor_name: string | null; visitor_email: string | null; visitor_phone: string | null; language: string | null }[]
      }
      claim_chat_readings: {
        Args: { p_limit: number }
        Returns: { conversation_id: string; tenant_id: string; due_at: string; tries: number }[]
      }
      save_request_reading: {
        Args: { p_tenant_id: string; p_case_id: string; p_found: Json }
        Returns: undefined
      }
      sales_board_cards: {
        Args: { p_tenant_id: string; p_scope: string; p_today: string; p_from?: string; p_case_id?: string }
        Returns: {
          id: string
          client_id: string
          client_name: string | null
          opened_at: string
          source: string
          assigned_to: string | null
          first_reply_at: string | null
          manual_quote_amount: number | null
          manual_quote_currency: string | null
          manual_quoted_at: string | null
          closed_as: string | null
          closed_at: string | null
          lost_reason: string | null
          lost_note: string | null
          conversation_id: string | null
          last_inbound_at: string | null
          awaiting_reply_since: string | null
          booking: Json
          itinerary: Json
          quotes: Json
          enquiry: Json
          brief: Json
          plan: Json
        }[]
      }
      lead_reply_times: {
        Args: { p_tenant_id: string; p_from: string }
        Returns: { client_id: string; client_name: string; source: string; asked_at: string; replied_at: string }[]
      }
      find_or_create_unified_conversation: {
        Args: {
          p_email?: string
          p_name?: string
          p_phone?: string
          p_tenant_id?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      generate_b2b_quote_number: {
        Args: Record<PropertyKey, never>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      generate_b2c_quote_number: {
        Args: Record<PropertyKey, never>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      generate_booking_number: {
        Args: Record<PropertyKey, never>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      generate_payment_number: {
        Args: Record<PropertyKey, never>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      get_primary_tenant_id: {
        Args: Record<PropertyKey, never>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      get_quote_pdf_path: {
        Args: {
          p_quote_id?: string
          p_quote_type?: string
          p_tenant_id?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      get_tenant_agent_memories: {
        Args: {
          p_limit?: number
          p_min_confidence?: number
          p_subject_id?: string
          p_subject_type?: string
          p_tenant_id?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      get_tenant_logo_path: {
        Args: {
          p_file_extension?: string
          p_tenant_id?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      get_tenant_subscription: {
        Args: {
          p_tenant_id?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      get_user_tenant_id: {
        Args: Record<PropertyKey, never>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      increment_activity_minutes: {
        Args: {
          p_day?: string
          p_minutes?: number
          p_tenant_id?: string
          p_user_id?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      increment_usage: {
        Args: {
          p_amount?: number
          p_metric?: string
          p_period_end?: string
          p_period_start?: string
          p_tenant_id?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      is_staff_member: {
        Args: {
          p_tenant?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      log_activity: {
        Args: {
          p_action_type?: string
          p_details?: Json
          p_ip_address?: string
          p_resource_id?: string
          p_resource_type?: string
          p_tenant_id?: string
          p_user_agent?: string
          p_user_id?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      mark_overdue_followups: {
        Args: Record<PropertyKey, never>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      match_copilot_knowledge: {
        Args: {
          p_match_count?: number
          p_query_embedding?: string
          p_source_types?: string[]
          p_tenant_id?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      member_can_write: {
        Args: {
          p_tenant?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      next_supplier_invoice_reference: {
        Args: Record<PropertyKey, never>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      pending_invitation_tenant: {
        Args: {
          p_email?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      phone_tail: {
        Args: {
          p?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      publish_can_manage: {
        Args: {
          p_tenant?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      publish_changed_keys: {
        Args: {
          new_row?: Json
          old_row?: Json
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      publish_hostname_available: {
        Args: {
          p_hostname?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      publish_is_watched: {
        Args: {
          p_tenant?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      purge_expired_agent_memories: {
        Args: Record<PropertyKey, never>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      purge_tenant: {
        Args: {
          p_tenant_id?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      rate_limit_take: {
        Args: {
          p_key?: string
          p_limit?: number
          p_window_seconds?: number
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      record_booking_payment: {
        Args: {
          p_amount?: number
          p_booking_id?: string
          p_created_by?: string
          p_notes?: string
          p_payment_date?: string
          p_payment_method?: string
          p_payment_number?: string
          p_payment_type?: string
          p_tenant_id?: string
          p_transaction_reference?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      recount_client_bookings: {
        Args: {
          p_client_id?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      reset_tenant_vocabulary: {
        Args: {
          p_kind?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      revert_b2b_quote_to_version: {
        Args: {
          p_quote_id?: string
          p_revert_reason?: string
          p_reverted_by?: string
          p_version_number?: number
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      revert_b2c_quote_to_version: {
        Args: {
          p_quote_id?: string
          p_revert_reason?: string
          p_reverted_by?: string
          p_version_number?: number
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      save_pricing_grid_days: {
        Args: {
          p_days?: Json
          p_itinerary_id?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      save_tour_promotion: {
        Args: {
          p_id: string | null
          p_sale: Json
          p_tenant_id: string
          p_tours: string[]
          p_user: string
        }
        Returns: string
      }
      search_words: {
        Args: {
          p?: string[]
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      seed_tenant_vocabulary: {
        Args: {
          p_kind?: string
          p_tenant?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      seed_tour_type_day_range: {
        Args: Record<PropertyKey, never>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      staff_reaches_task: {
        Args: {
          p_assigned_agent?: string
          p_assigned_to?: string
          p_seat?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      tenant_data_tables: {
        Args: Record<PropertyKey, never>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      trip_unread_counts: {
        Args: {
          p_itinerary_ids?: string[]
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      update_unified_conversation_stats: {
        Args: {
          p_unified_id?: string
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
      viewer_company_ids: { Args: never; Returns: string[] }
      user_has_role: {
        Args: {
          required_roles?: string[]
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Returns: any
      }
    }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}

export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row']
export type TablesInsert<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Insert']
export type TablesUpdate<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Update']
