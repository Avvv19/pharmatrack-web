export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      alerts: {
        Row: {
          alert_type: string
          channel: string
          created_at: string
          drug_id: string
          id: string
          is_active: boolean
          last_triggered_at: string | null
          pharmacy_id: string | null
          threshold_price: number | null
          user_id: string
        }
        Insert: {
          alert_type?: string
          channel?: string
          created_at?: string
          drug_id: string
          id?: string
          is_active?: boolean
          last_triggered_at?: string | null
          pharmacy_id?: string | null
          threshold_price?: number | null
          user_id: string
        }
        Update: {
          alert_type?: string
          channel?: string
          created_at?: string
          drug_id?: string
          id?: string
          is_active?: boolean
          last_triggered_at?: string | null
          pharmacy_id?: string | null
          threshold_price?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "alerts_drug_id_fkey"
            columns: ["drug_id"]
            isOneToOne: false
            referencedRelation: "drugs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alerts_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
        ]
      }
      consent_records: {
        Row: {
          consent_type: Database["public"]["Enums"]["consent_type"]
          granted: boolean
          granted_at: string
          id: string
          ip_address: string | null
          user_id: string
          version: string
        }
        Insert: {
          consent_type: Database["public"]["Enums"]["consent_type"]
          granted: boolean
          granted_at?: string
          id?: string
          ip_address?: string | null
          user_id: string
          version?: string
        }
        Update: {
          consent_type?: Database["public"]["Enums"]["consent_type"]
          granted?: boolean
          granted_at?: string
          id?: string
          ip_address?: string | null
          user_id?: string
          version?: string
        }
        Relationships: []
      }
      contact_sales: {
        Row: {
          created_at: string
          full_name: string
          id: string
          message: string | null
          org_type: string | null
          organization: string
          work_email: string
        }
        Insert: {
          created_at?: string
          full_name: string
          id?: string
          message?: string | null
          org_type?: string | null
          organization: string
          work_email: string
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          message?: string | null
          org_type?: string | null
          organization?: string
          work_email?: string
        }
        Relationships: []
      }
      drugs: {
        Row: {
          brand_name: string | null
          created_at: string
          dea_schedule: string | null
          description: string | null
          dosage_form: string | null
          fda_approval_date: string | null
          generic_name: string
          id: string
          is_generic: boolean | null
          manufacturer: string | null
          metadata: Json
          ndc_code: string | null
          rxnorm_cui: string | null
          strength: string | null
          therapeutic_class: string | null
        }
        Insert: {
          brand_name?: string | null
          created_at?: string
          dea_schedule?: string | null
          description?: string | null
          dosage_form?: string | null
          fda_approval_date?: string | null
          generic_name: string
          id?: string
          is_generic?: boolean | null
          manufacturer?: string | null
          metadata?: Json
          ndc_code?: string | null
          rxnorm_cui?: string | null
          strength?: string | null
          therapeutic_class?: string | null
        }
        Update: {
          brand_name?: string | null
          created_at?: string
          dea_schedule?: string | null
          description?: string | null
          dosage_form?: string | null
          fda_approval_date?: string | null
          generic_name?: string
          id?: string
          is_generic?: boolean | null
          manufacturer?: string | null
          metadata?: Json
          ndc_code?: string | null
          rxnorm_cui?: string | null
          strength?: string | null
          therapeutic_class?: string | null
        }
        Relationships: []
      }
      email_outbox: {
        Row: {
          attempts: number
          created_at: string
          id: string
          last_error: string | null
          payload: Json
          resend_id: string | null
          sent_at: string | null
          status: string
          template: string
          to_email: string
          to_name: string | null
        }
        Insert: {
          attempts?: number
          created_at?: string
          id?: string
          last_error?: string | null
          payload?: Json
          resend_id?: string | null
          sent_at?: string | null
          status?: string
          template: string
          to_email: string
          to_name?: string | null
        }
        Update: {
          attempts?: number
          created_at?: string
          id?: string
          last_error?: string | null
          payload?: Json
          resend_id?: string | null
          sent_at?: string | null
          status?: string
          template?: string
          to_email?: string
          to_name?: string | null
        }
        Relationships: []
      }
      ingest_status: {
        Row: {
          cursor: string | null
          last_error: string | null
          rows_processed: number
          source: string
          started_at: string | null
          status: string
          total_estimate: number | null
          updated_at: string
        }
        Insert: {
          cursor?: string | null
          last_error?: string | null
          rows_processed?: number
          source: string
          started_at?: string | null
          status?: string
          total_estimate?: number | null
          updated_at?: string
        }
        Update: {
          cursor?: string | null
          last_error?: string | null
          rows_processed?: number
          source?: string
          started_at?: string | null
          status?: string
          total_estimate?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      organizations: {
        Row: {
          created_at: string
          id: string
          name: string
          npi: string | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          subscription_status: string
          subscription_tier: string
          tax_id_encrypted: string | null
          type: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          npi?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_status?: string
          subscription_tier?: string
          tax_id_encrypted?: string | null
          type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          npi?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_status?: string
          subscription_tier?: string
          tax_id_encrypted?: string | null
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      pharmacies: {
        Row: {
          address: string | null
          chain_name: string | null
          city: string | null
          created_at: string
          hours: string | null
          hours_jsonb: Json | null
          id: string
          is_active: boolean
          latitude: number | null
          longitude: number | null
          name: string
          npi_number: string | null
          phone: string | null
          state: string | null
          zip: string | null
        }
        Insert: {
          address?: string | null
          chain_name?: string | null
          city?: string | null
          created_at?: string
          hours?: string | null
          hours_jsonb?: Json | null
          id?: string
          is_active?: boolean
          latitude?: number | null
          longitude?: number | null
          name: string
          npi_number?: string | null
          phone?: string | null
          state?: string | null
          zip?: string | null
        }
        Update: {
          address?: string | null
          chain_name?: string | null
          city?: string | null
          created_at?: string
          hours?: string | null
          hours_jsonb?: Json | null
          id?: string
          is_active?: boolean
          latitude?: number | null
          longitude?: number | null
          name?: string
          npi_number?: string | null
          phone?: string | null
          state?: string | null
          zip?: string | null
        }
        Relationships: []
      }
      price_anomalies: {
        Row: {
          anomaly_type: string
          details: Json
          detected_at: string
          drug_id: string
          id: string
          pharmacy_id: string | null
          resolved: boolean
        }
        Insert: {
          anomaly_type: string
          details?: Json
          detected_at?: string
          drug_id: string
          id?: string
          pharmacy_id?: string | null
          resolved?: boolean
        }
        Update: {
          anomaly_type?: string
          details?: Json
          detected_at?: string
          drug_id?: string
          id?: string
          pharmacy_id?: string | null
          resolved?: boolean
        }
        Relationships: []
      }
      price_snapshots: {
        Row: {
          drug_id: string
          id: string
          pharmacy_id: string
          price_cash: number | null
          snapshot_at: string
          trust_score: number | null
        }
        Insert: {
          drug_id: string
          id?: string
          pharmacy_id: string
          price_cash?: number | null
          snapshot_at?: string
          trust_score?: number | null
        }
        Update: {
          drug_id?: string
          id?: string
          pharmacy_id?: string
          price_cash?: number | null
          snapshot_at?: string
          trust_score?: number | null
        }
        Relationships: []
      }
      prices: {
        Row: {
          confidence_score: number | null
          drug_id: string
          freshness_decay: number | null
          id: string
          metadata: Json
          pharmacy_id: string
          price_cash: number | null
          price_coupon: number | null
          price_insurance: number | null
          quantity: number | null
          reported_at: string
          source: string | null
          source_reliability: number | null
          trust_score: number | null
          unit: string | null
          verified: boolean
        }
        Insert: {
          confidence_score?: number | null
          drug_id: string
          freshness_decay?: number | null
          id?: string
          metadata?: Json
          pharmacy_id: string
          price_cash?: number | null
          price_coupon?: number | null
          price_insurance?: number | null
          quantity?: number | null
          reported_at?: string
          source?: string | null
          source_reliability?: number | null
          trust_score?: number | null
          unit?: string | null
          verified?: boolean
        }
        Update: {
          confidence_score?: number | null
          drug_id?: string
          freshness_decay?: number | null
          id?: string
          metadata?: Json
          pharmacy_id?: string
          price_cash?: number | null
          price_coupon?: number | null
          price_insurance?: number | null
          quantity?: number | null
          reported_at?: string
          source?: string | null
          source_reliability?: number | null
          trust_score?: number | null
          unit?: string | null
          verified?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "prices_drug_id_fkey"
            columns: ["drug_id"]
            isOneToOne: false
            referencedRelation: "drugs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prices_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          onboarded: boolean
          organization_id: string | null
          organization_name: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          onboarded?: boolean
          organization_id?: string | null
          organization_name?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          onboarded?: boolean
          organization_id?: string | null
          organization_name?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limits: {
        Row: {
          bucket_key: string
          id: number
          occurred_at: string
        }
        Insert: {
          bucket_key: string
          id?: number
          occurred_at?: string
        }
        Update: {
          bucket_key?: string
          id?: number
          occurred_at?: string
        }
        Relationships: []
      }
      saved_drugs: {
        Row: {
          created_at: string
          drug_id: string
          id: string
          notes: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          drug_id: string
          id?: string
          notes?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          drug_id?: string
          id?: string
          notes?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_drugs_drug_id_fkey"
            columns: ["drug_id"]
            isOneToOne: false
            referencedRelation: "drugs"
            referencedColumns: ["id"]
          },
        ]
      }
      suspicious_activity: {
        Row: {
          created_at: string
          details: Json
          id: string
          ip_address: unknown
          kind: string
          resolved_at: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          details?: Json
          id?: string
          ip_address?: unknown
          kind: string
          resolved_at?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          details?: Json
          id?: string
          ip_address?: unknown
          kind?: string
          resolved_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      system_config: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: Json
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      email_health_today: {
        Row: {
          daily_cap: number | null
          failed_today: number | null
          health_status: string | null
          in_flight: number | null
          pending_now: number | null
          sent_today: number | null
          warning_threshold: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      check_price_alerts: { Args: never; Returns: number }
      check_rate_limit: {
        Args: { p_key: string; p_max: number; p_window_seconds: number }
        Returns: boolean
      }
      count_ai_explanations_since: {
        Args: { p_exclude_model?: string; p_since: string }
        Returns: number
      }
      get_ai_explanation_cache: {
        Args: { p_cache_key: string; p_since: string }
        Returns: {
          citations: Json
          created_at: string
          explanation_text: string
          id: string
          model_used: string
        }[]
      }
      get_alternatives_cache: {
        Args: { p_cache_key: string }
        Returns: {
          expires_at: string
          result: Json
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      insert_ai_explanation: {
        Args: {
          p_cache_key: string
          p_citations: Json
          p_drug_id: string
          p_explanation_text: string
          p_latency_ms: number
          p_model_used: string
          p_pharmacy_a_id: string
          p_pharmacy_b_id: string
          p_price_a: number
          p_price_b: number
          p_tokens_in: number
          p_tokens_out: number
          p_user_id: string
        }
        Returns: string
      }
      insert_rag_document: {
        Args: { p_content: string; p_embedding: string; p_topic: string }
        Returns: string
      }
      list_rag_topics: { Args: never; Returns: string[] }
      match_rag_documents: {
        Args: {
          match_count?: number
          min_similarity?: number
          query_embedding: string
        }
        Returns: {
          content: string
          id: string
          similarity: number
          topic: string
        }[]
      }
      prices_near_zip: {
        Args: { p_drug_id: string; p_radius_miles?: number; p_zip: string }
        Returns: {
          chain_name: string
          city: string
          distance_miles: number
          pharmacy_id: string
          pharmacy_name: string
          price_cash: number
          price_coupon: number
          price_id: string
          price_insurance: number
          reported_at: string
          state: string
          trust_score: number
          verified: boolean
          zip: string
        }[]
      }
      rate_ai_explanation: {
        Args: { p_id: string; p_rating: string }
        Returns: undefined
      }
      show_limit: { Args: never; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      upsert_alternatives_cache: {
        Args: {
          p_cache_key: string
          p_drug_id: string
          p_expires_at: string
          p_result: Json
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role:
        | "patient"
        | "pharmacy_admin"
        | "pharmacy_staff"
        | "enterprise_admin"
        | "clinician"
        | "compliance_officer"
        | "system_admin"
      audit_action:
        | "read"
        | "create"
        | "update"
        | "delete"
        | "login"
        | "logout"
        | "signup"
        | "export"
        | "ai_call"
        | "rate_limit_hit"
        | "admin_action"
        | "data_access"
        | "consent_change"
        | "phi_access"
      consent_type:
        | "data_collection"
        | "ai_processing"
        | "analytics"
        | "marketing"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "patient",
        "pharmacy_admin",
        "pharmacy_staff",
        "enterprise_admin",
        "clinician",
        "compliance_officer",
        "system_admin",
      ],
      audit_action: [
        "read",
        "create",
        "update",
        "delete",
        "login",
        "logout",
        "signup",
        "export",
        "ai_call",
        "rate_limit_hit",
        "admin_action",
        "data_access",
        "consent_change",
        "phi_access",
      ],
      consent_type: [
        "data_collection",
        "ai_processing",
        "analytics",
        "marketing",
      ],
    },
  },
} as const
