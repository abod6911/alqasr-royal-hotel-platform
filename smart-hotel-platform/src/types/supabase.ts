export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type StaffRoleDb =
  | "super_admin"
  | "manager"
  | "reception"
  | "kitchen"
  | "room_service"
  | "housekeeping"
  | "maintenance";

export type RoomStatusDb =
  | "available"
  | "occupied"
  | "pending_payment"
  | "needs_cleaning"
  | "do_not_disturb"
  | "under_maintenance";

export type RequestKindDb =
  | "room_service"
  | "quick_request"
  | "maintenance"
  | "upsell"
  | "concierge_message";

export type RequestDepartmentDb =
  | "kitchen"
  | "room_service"
  | "housekeeping"
  | "maintenance"
  | "reception";

export type RequestStatusDb =
  | "received"
  | "in_progress"
  | "ready_for_delivery"
  | "on_the_way"
  | "completed"
  | "approved"
  | "declined";

export interface GuestStaySessionPayload {
  stay_session_id: string;
  stay_token?: string;
  hotel_id: string;
  guest_name: string;
  check_in_date: string;
  check_out_date: string;
  expires_at: string;
  room: {
    id: string;
    room_number: string;
    floor: number;
    category_id: string;
    status: RoomStatusDb;
    dnd_enabled: boolean;
  };
  wifi_ssid: string;
  wifi_password: string;
  requests?: Database["public"]["Tables"]["guest_requests"]["Row"][];
}

export interface CheckinRoomSessionResult {
  stay_session_id: string;
  room_id: string;
  room_number: string;
  pin: string;
  stay_token: string;
  expires_at: string;
}

export interface CheckoutRoomSessionResult {
  room_id: string;
  room_number: string;
  status: RoomStatusDb;
  revoked_sessions: number;
}

export interface CreateDirectBookingResult {
  booking_id: string;
  booking_ref: string;
  total_amount: number;
  booking_status: string;
  payment_status: string;
}

export interface MaintenanceUploadUrlResponse {
  path: string;
  token: string;
  signedUrl: string;
  bucket: "maintenance-photos";
}

export interface Database {
  public: {
    Tables: {
      hotels: {
        Row: {
          id: string;
          slug: string;
          name: Json;
          public_settings: Json;
          feature_flags: Json;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          name?: Json;
          public_settings?: Json;
          feature_flags?: Json;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          name?: Json;
          public_settings?: Json;
          feature_flags?: Json;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      hotel_private_config: {
        Row: {
          hotel_id: string;
          wifi_ssid: string;
          wifi_password: string;
          internal_notes: string | null;
          updated_at: string;
        };
        Insert: {
          hotel_id: string;
          wifi_ssid?: string;
          wifi_password?: string;
          internal_notes?: string | null;
          updated_at?: string;
        };
        Update: {
          hotel_id?: string;
          wifi_ssid?: string;
          wifi_password?: string;
          internal_notes?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      staff_memberships: {
        Row: {
          id: string;
          user_id: string;
          hotel_id: string | null;
          role: StaffRoleDb;
          display_name: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          hotel_id?: string | null;
          role: StaffRoleDb;
          display_name?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          hotel_id?: string | null;
          role?: StaffRoleDb;
          display_name?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      room_categories: {
        Row: {
          id: string;
          hotel_id: string;
          slug: string;
          name: Json;
          description: Json;
          bed_type: Json;
          capacity: number;
          size_sqm: number;
          nightly_rate: number;
          amenities: Json;
          image_url: string;
          panorama_title: Json;
          panorama_preset: string;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          hotel_id: string;
          slug: string;
          name?: Json;
          description?: Json;
          bed_type?: Json;
          capacity?: number;
          size_sqm?: number;
          nightly_rate?: number;
          amenities?: Json;
          image_url?: string;
          panorama_title?: Json;
          panorama_preset?: string;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          hotel_id?: string;
          slug?: string;
          name?: Json;
          description?: Json;
          bed_type?: Json;
          capacity?: number;
          size_sqm?: number;
          nightly_rate?: number;
          amenities?: Json;
          image_url?: string;
          panorama_title?: Json;
          panorama_preset?: string;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      rooms: {
        Row: {
          id: string;
          hotel_id: string;
          room_number: string;
          category_id: string;
          floor: number;
          status: RoomStatusDb;
          dnd_enabled: boolean;
          current_guest_name: string | null;
          check_out_date: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          hotel_id: string;
          room_number: string;
          category_id: string;
          floor?: number;
          status?: RoomStatusDb;
          dnd_enabled?: boolean;
          current_guest_name?: string | null;
          check_out_date?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          hotel_id?: string;
          room_number?: string;
          category_id?: string;
          floor?: number;
          status?: RoomStatusDb;
          dnd_enabled?: boolean;
          current_guest_name?: string | null;
          check_out_date?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      stay_sessions: {
        Row: {
          id: string;
          hotel_id: string;
          room_id: string;
          guest_name: string;
          check_in_date: string;
          check_out_date: string;
          pin_hash: string;
          token_hash: string;
          failed_pin_attempts: number;
          locked_until: string | null;
          is_active: boolean;
          expires_at: string;
          revoked_at: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          hotel_id: string;
          room_id: string;
          guest_name: string;
          check_in_date: string;
          check_out_date: string;
          pin_hash: string;
          token_hash: string;
          failed_pin_attempts?: number;
          locked_until?: string | null;
          is_active?: boolean;
          expires_at: string;
          revoked_at?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          hotel_id?: string;
          room_id?: string;
          guest_name?: string;
          check_in_date?: string;
          check_out_date?: string;
          pin_hash?: string;
          token_hash?: string;
          failed_pin_attempts?: number;
          locked_until?: string | null;
          is_active?: boolean;
          expires_at?: string;
          revoked_at?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      stay_session_tokens: {
        Row: {
          id: string;
          stay_session_id: string;
          hotel_id: string;
          token_hash: string;
          auth_method: "qr" | "pin";
          expires_at: string;
          revoked_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          stay_session_id: string;
          hotel_id: string;
          token_hash: string;
          auth_method: "qr" | "pin";
          expires_at: string;
          revoked_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          stay_session_id?: string;
          hotel_id?: string;
          token_hash?: string;
          auth_method?: "qr" | "pin";
          expires_at?: string;
          revoked_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      guest_requests: {
        Row: {
          id: string;
          hotel_id: string;
          room_id: string | null;
          room_number: string;
          stay_session_id: string | null;
          kind: RequestKindDb;
          department: RequestDepartmentDb;
          status: RequestStatusDb;
          title: Json;
          original_lang: "ar" | "en" | "fr" | "tr";
          original_text: string;
          translated_lang: "ar" | "en";
          translated_text: string;
          items: Json | null;
          maintenance_category: "ac" | "lighting" | "plumbing" | "tv_wifi" | "other" | null;
          photo_path: string | null;
          upsell_offer_id: string | null;
          upsell_category: string | null;
          amount: number | null;
          idempotency_key: string | null;
          accepted_at: string | null;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          hotel_id: string;
          room_id?: string | null;
          room_number: string;
          stay_session_id?: string | null;
          kind: RequestKindDb;
          department: RequestDepartmentDb;
          status?: RequestStatusDb;
          title?: Json;
          original_lang?: "ar" | "en" | "fr" | "tr";
          original_text: string;
          translated_lang?: "ar" | "en";
          translated_text?: string;
          items?: Json | null;
          maintenance_category?: "ac" | "lighting" | "plumbing" | "tv_wifi" | "other" | null;
          photo_path?: string | null;
          upsell_offer_id?: string | null;
          upsell_category?: string | null;
          amount?: number | null;
          idempotency_key?: string | null;
          accepted_at?: string | null;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          hotel_id?: string;
          room_id?: string | null;
          room_number?: string;
          stay_session_id?: string | null;
          kind?: RequestKindDb;
          department?: RequestDepartmentDb;
          status?: RequestStatusDb;
          title?: Json;
          original_lang?: "ar" | "en" | "fr" | "tr";
          original_text?: string;
          translated_lang?: "ar" | "en";
          translated_text?: string;
          items?: Json | null;
          maintenance_category?: "ac" | "lighting" | "plumbing" | "tv_wifi" | "other" | null;
          photo_path?: string | null;
          upsell_offer_id?: string | null;
          upsell_category?: string | null;
          amount?: number | null;
          idempotency_key?: string | null;
          accepted_at?: string | null;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      menu_items: {
        Row: {
          id: string;
          hotel_id: string;
          category: "breakfast" | "mains" | "beverages" | "desserts";
          name: Json;
          description: Json;
          price: number;
          prep_minutes: number;
          dietary_tags: Json;
          image_url: string;
          image_path: string | null;
          available: boolean;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          hotel_id: string;
          category: "breakfast" | "mains" | "beverages" | "desserts";
          name?: Json;
          description?: Json;
          price?: number;
          prep_minutes?: number;
          dietary_tags?: Json;
          image_url?: string;
          image_path?: string | null;
          available?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          hotel_id?: string;
          category?: "breakfast" | "mains" | "beverages" | "desserts";
          name?: Json;
          description?: Json;
          price?: number;
          prep_minutes?: number;
          dietary_tags?: Json;
          image_url?: string;
          image_path?: string | null;
          available?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      upsell_items: {
        Row: {
          id: string;
          hotel_id: string;
          category: string;
          title: Json;
          description: Json;
          price: number;
          original_price: number | null;
          badge: Json | null;
          image_url: string | null;
          image_path: string | null;
          available: boolean;
          requires_approval: boolean;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          hotel_id: string;
          category: string;
          title?: Json;
          description?: Json;
          price?: number;
          original_price?: number | null;
          badge?: Json | null;
          image_url?: string | null;
          image_path?: string | null;
          available?: boolean;
          requires_approval?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          hotel_id?: string;
          category?: string;
          title?: Json;
          description?: Json;
          price?: number;
          original_price?: number | null;
          badge?: Json | null;
          image_url?: string | null;
          image_path?: string | null;
          available?: boolean;
          requires_approval?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      hotel_events: {
        Row: {
          id: string;
          hotel_id: string;
          title: Json;
          time_label: string;
          location: Json;
          description: Json;
          day_tag: Json;
          is_active: boolean;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          hotel_id: string;
          title?: Json;
          time_label?: string;
          location?: Json;
          description?: Json;
          day_tag?: Json;
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          hotel_id?: string;
          title?: Json;
          time_label?: string;
          location?: Json;
          description?: Json;
          day_tag?: Json;
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      city_guide_places: {
        Row: {
          id: string;
          hotel_id: string;
          category: "cafe" | "restaurant" | "pharmacy" | "landmark";
          name: Json;
          description: Json;
          distance_label: string;
          rating: number;
          map_query: string;
          is_featured_partner: boolean;
          is_active: boolean;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          hotel_id: string;
          category: "cafe" | "restaurant" | "pharmacy" | "landmark";
          name?: Json;
          description?: Json;
          distance_label?: string;
          rating?: number;
          map_query?: string;
          is_featured_partner?: boolean;
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          hotel_id?: string;
          category?: "cafe" | "restaurant" | "pharmacy" | "landmark";
          name?: Json;
          description?: Json;
          distance_label?: string;
          rating?: number;
          map_query?: string;
          is_featured_partner?: boolean;
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      faq_items: {
        Row: {
          id: string;
          hotel_id: string;
          question: Json;
          answer: Json;
          sort_order: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          hotel_id: string;
          question?: Json;
          answer?: Json;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          hotel_id?: string;
          question?: Json;
          answer?: Json;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      direct_bookings: {
        Row: {
          id: string;
          hotel_id: string;
          booking_ref: string;
          category_id: string;
          assigned_room_id: string | null;
          assigned_room_number: string | null;
          guest_name: string;
          guest_email: string;
          guest_phone: string;
          check_in_date: string;
          check_out_date: string;
          nights: number;
          guests_count: number;
          promo_code: string | null;
          subtotal: number;
          discount_amount: number;
          vat_amount: number;
          total_amount: number;
          payment_provider: "moyasar" | "hyperpay" | "tap" | "stripe" | "pay_at_hotel";
          payment_status: "paid" | "pending_payment" | "refunded";
          booking_status: "pending" | "confirmed" | "checked_in" | "checked_out" | "cancelled";
          policy_accepted: boolean;
          idempotency_key: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          hotel_id: string;
          booking_ref: string;
          category_id: string;
          assigned_room_id?: string | null;
          assigned_room_number?: string | null;
          guest_name: string;
          guest_email: string;
          guest_phone: string;
          check_in_date: string;
          check_out_date: string;
          nights: number;
          guests_count: number;
          promo_code?: string | null;
          subtotal?: number;
          discount_amount?: number;
          vat_amount?: number;
          total_amount?: number;
          payment_provider: "moyasar" | "hyperpay" | "tap" | "stripe" | "pay_at_hotel";
          payment_status?: "paid" | "pending_payment" | "refunded";
          booking_status?: "pending" | "confirmed" | "checked_in" | "checked_out" | "cancelled";
          policy_accepted?: boolean;
          idempotency_key?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          hotel_id?: string;
          booking_ref?: string;
          category_id?: string;
          assigned_room_id?: string | null;
          assigned_room_number?: string | null;
          guest_name?: string;
          guest_email?: string;
          guest_phone?: string;
          check_in_date?: string;
          check_out_date?: string;
          nights?: number;
          guests_count?: number;
          promo_code?: string | null;
          subtotal?: number;
          discount_amount?: number;
          vat_amount?: number;
          total_amount?: number;
          payment_provider?: "moyasar" | "hyperpay" | "tap" | "stripe" | "pay_at_hotel";
          payment_status?: "paid" | "pending_payment" | "refunded";
          booking_status?: "pending" | "confirmed" | "checked_in" | "checked_out" | "cancelled";
          policy_accepted?: boolean;
          idempotency_key?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      audit_logs: {
        Row: {
          id: string;
          hotel_id: string | null;
          actor_user_id: string | null;
          actor_role: string;
          action: string;
          entity_type: string;
          entity_id: string | null;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          hotel_id?: string | null;
          actor_user_id?: string | null;
          actor_role: string;
          action: string;
          entity_type: string;
          entity_id?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          hotel_id?: string | null;
          actor_user_id?: string | null;
          actor_role?: string;
          action?: string;
          entity_type?: string;
          entity_id?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Relationships: [];
      };
      promo_codes: {
        Row: {
          id: string;
          hotel_id: string;
          code: string;
          discount_rate: number;
          max_uses: number | null;
          used_count: number;
          per_email_limit: number;
          valid_from: string | null;
          valid_until: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          hotel_id: string;
          code: string;
          discount_rate: number;
          max_uses?: number | null;
          used_count?: number;
          per_email_limit?: number;
          valid_from?: string | null;
          valid_until?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          code?: string;
          discount_rate?: number;
          max_uses?: number | null;
          used_count?: number;
          per_email_limit?: number;
          valid_from?: string | null;
          valid_until?: string | null;
          is_active?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      is_super_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      has_hotel_role: {
        Args: {
          p_hotel_id: string;
          p_roles: string[];
        };
        Returns: boolean;
      };
      can_access_guest_request: {
        Args: {
          p_hotel_id: string;
          p_department: string;
          p_kind: string;
          p_status: string;
          p_title: Json;
        };
        Returns: boolean;
      };
      validate_guest_stay_token: {
        Args: {
          p_hotel_slug: string;
          p_room_number: string;
          p_stay_token: string;
        };
        Returns: Json;
      };
      verify_guest_stay_pin: {
        Args: {
          p_hotel_slug: string;
          p_room_number: string;
          p_pin: string;
        };
        Returns: Json;
      };
      get_guest_portal_session: {
        Args: {
          p_hotel_slug: string;
          p_room_number: string;
          p_stay_token: string;
        };
        Returns: Json;
      };
      submit_guest_request: {
        Args: {
          p_hotel_slug: string;
          p_room_number: string;
          p_stay_token: string;
          p_kind: string;
          p_department: string;
          p_title: Json;
          p_original_text: string;
          p_items?: Json | null;
          p_photo_path?: string | null;
          p_amount?: number | null;
          p_idempotency_key?: string | null;
          p_original_lang?: string;
          p_translated_lang?: string;
          p_translated_text?: string;
          p_maintenance_category?: string | null;
          p_upsell_offer_id?: string | null;
          p_upsell_category?: string | null;
        };
        Returns: Json;
      };
      toggle_guest_dnd: {
        Args: {
          p_hotel_slug: string;
          p_room_number: string;
          p_stay_token: string;
          p_dnd: boolean;
        };
        Returns: Json;
      };
      checkin_room_session: {
        Args: {
          p_hotel_id: string;
          p_room_id: string;
          p_guest_name: string;
          p_check_in_date: string;
          p_check_out_date: string;
        };
        Returns: Json;
      };
      checkout_room_session: {
        Args: {
          p_hotel_id: string;
          p_room_id: string;
        };
        Returns: Json;
      };
      create_direct_booking: {
        Args: {
          p_hotel_slug: string;
          p_category_id: string;
          p_guest_name: string;
          p_guest_email: string;
          p_guest_phone: string;
          p_check_in_date: string;
          p_check_out_date: string;
          p_guests_count: number;
          p_payment_provider: string;
          p_promo_code?: string | null;
          p_policy_accepted?: boolean;
          p_idempotency_key?: string | null;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}
