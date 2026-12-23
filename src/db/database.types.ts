export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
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
  public: {
    Tables: {
      allocations: {
        Row: {
          amount_pence: number;
          category_id: string;
          id: string;
          period_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount_pence: number;
          category_id: string;
          id?: string;
          period_id: string;
          user_id?: string;
        };
        Update: {
          amount_pence?: number;
          category_id?: string;
          id?: string;
          period_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "allocations_category_id_user_id_fkey";
            columns: ["category_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "allocations_period_id_user_id_fkey";
            columns: ["period_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "budget_periods";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      bank_holidays: {
        Row: {
          date: string;
          region: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          date: string;
          region: string;
          title: string;
        };
        Update: {
          date?: string;
          region?: string;
          title?: string;
        };
        Relationships: [];
      };
      budget_periods: {
        Row: {
          end_date: string;
          id: string;
          income_pence: number;
          reviewed_at: string | null;
          closed_unreviewed: boolean;
          savings_pence: number;
          short_seen_at: string | null;
          start_date: string;
          unassigned_carry_pence: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          end_date: string;
          id?: string;
          income_pence: number;
          reviewed_at?: string | null;
          closed_unreviewed?: boolean;
          savings_pence: number;
          short_seen_at?: string | null;
          start_date: string;
          unassigned_carry_pence?: number;
          user_id?: string;
        };
        Update: {
          end_date?: string;
          id?: string;
          income_pence?: number;
          reviewed_at?: string | null;
          closed_unreviewed?: boolean;
          savings_pence?: number;
          short_seen_at?: string | null;
          start_date?: string;
          unassigned_carry_pence?: number;
          user_id?: string;
        };
        Relationships: [];
      };
      category_moves: {
        Row: {
          category_id: string;
          created_at: string;
          id: string;
          parts: Json;
          period_id: string;
          undo_adjustments: Json;
          undone_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          created_at?: string;
          id?: string;
          parts: Json;
          period_id: string;
          undo_adjustments?: Json;
          undone_at?: string | null;
          user_id?: string;
        };
        Update: {
          category_id?: string;
          created_at?: string;
          id?: string;
          parts?: Json;
          period_id?: string;
          undo_adjustments?: Json;
          undone_at?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      carry_adjustments: {
        Row: {
          amount_pence: number;
          created_at: string;
          fund_id: string | null;
          id: string;
          period_id: string;
          reason: string;
          source_period_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount_pence: number;
          created_at?: string;
          fund_id?: string | null;
          id?: string;
          period_id: string;
          reason: string;
          source_period_id?: string | null;
          user_id?: string;
        };
        Update: {
          amount_pence?: number;
          created_at?: string;
          fund_id?: string | null;
          id?: string;
          period_id?: string;
          reason?: string;
          source_period_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "carry_adjustments_fund_id_user_id_fkey";
            columns: ["fund_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "funds";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "carry_adjustments_period_id_user_id_fkey";
            columns: ["period_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "budget_periods";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "carry_adjustments_source_period_id_user_id_fkey";
            columns: ["source_period_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "budget_periods";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      cash_spends: {
        Row: {
          home_amount: number;
          local_amount: number;
          transaction_id: string;
          user_id: string;
          withdrawal_id: string;
        };
        ComputedFields: never;
        Insert: {
          home_amount: number;
          local_amount: number;
          transaction_id: string;
          user_id?: string;
          withdrawal_id: string;
        };
        Update: {
          home_amount?: number;
          local_amount?: number;
          transaction_id?: string;
          user_id?: string;
          withdrawal_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cash_spends_transaction_id_user_id_fkey";
            columns: ["transaction_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "transactions";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "cash_spends_withdrawal_id_user_id_fkey";
            columns: ["withdrawal_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "cash_withdrawals";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      cash_withdrawals: {
        Row: {
          fund_id: string | null;
          trip_id: string | null;
          created_at: string;
          currency: string;
          date: string;
          home_amount: number;
          id: string;
          local_amount: number;
          note: string | null;
          user_id: string;
          written_off: number;
        };
        ComputedFields: never;
        Insert: {
          fund_id?: string | null;
          trip_id?: string | null;
          created_at?: string;
          currency: string;
          date: string;
          home_amount: number;
          id?: string;
          local_amount: number;
          note?: string | null;
          user_id?: string;
          written_off?: number;
        };
        Update: {
          fund_id?: string | null;
          trip_id?: string | null;
          created_at?: string;
          currency?: string;
          date?: string;
          home_amount?: number;
          id?: string;
          local_amount?: number;
          note?: string | null;
          user_id?: string;
          written_off?: number;
        };
        Relationships: [];
      };
      categories: {
        Row: {
          colour: string | null;
          icon: string | null;
          id: string;
          kind: string;
          name: string;
          removed_from: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          colour?: string | null;
          icon?: string | null;
          id?: string;
          kind: string;
          name: string;
          removed_from?: string | null;
          user_id?: string;
        };
        Update: {
          colour?: string | null;
          icon?: string | null;
          id?: string;
          kind?: string;
          name?: string;
          removed_from?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      feedback: {
        Row: {
          context: Json | null;
          created_at: string;
          id: string;
          issue_url: string | null;
          kind: string;
          message: string;
          status: string;
          triaged_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          context?: Json | null;
          created_at?: string;
          id?: string;
          issue_url?: string | null;
          kind: string;
          message: string;
          status?: string;
          triaged_at?: string | null;
          user_id?: string;
        };
        Update: {
          context?: Json | null;
          created_at?: string;
          id?: string;
          issue_url?: string | null;
          kind?: string;
          message?: string;
          status?: string;
          triaged_at?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      fund_additions: {
        Row: {
          amount_pence: number;
          created_at: string;
          fund_id: string;
          id: string;
          movement_id: string;
          period_id: string | null;
          undone_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount_pence: number;
          created_at?: string;
          fund_id: string;
          id?: string;
          movement_id: string;
          period_id?: string | null;
          undone_at?: string | null;
          user_id?: string;
        };
        Update: {
          amount_pence?: number;
          created_at?: string;
          fund_id?: string;
          id?: string;
          movement_id?: string;
          period_id?: string | null;
          undone_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fund_additions_fund_id_user_id_fkey";
            columns: ["fund_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "funds";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      fund_undos: {
        Row: {
          amount_pence: number;
          created_at: string;
          id: string;
          kind: string;
          movement_ids: string[];
          period_id: string | null;
          undone_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount_pence: number;
          created_at?: string;
          id?: string;
          kind: string;
          movement_ids: string[];
          period_id?: string | null;
          undone_at?: string | null;
          user_id?: string;
        };
        Update: {
          amount_pence?: number;
          created_at?: string;
          id?: string;
          kind?: string;
          movement_ids?: string[];
          period_id?: string | null;
          undone_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fund_undos_period_id_user_id_fkey";
            columns: ["period_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "budget_periods";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      fund_movements: {
        Row: {
          amount_pence: number;
          date: string;
          fund_id: string;
          id: string;
          kind: string;
          note: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount_pence: number;
          date: string;
          fund_id: string;
          id?: string;
          kind: string;
          note?: string | null;
          user_id?: string;
        };
        Update: {
          amount_pence?: number;
          date?: string;
          fund_id?: string;
          id?: string;
          kind?: string;
          note?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fund_movements_fund_id_user_id_fkey";
            columns: ["fund_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "funds";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      debts: {
        Row: {
          colour: string | null;
          created_at: string;
          icon: string | null;
          id: string;
          monthly_pence: number | null;
          name: string;
          owed_pence: number;
          paid_off_at: string | null;
          pay_by: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          colour?: string | null;
          created_at?: string;
          icon?: string | null;
          id?: string;
          monthly_pence?: number | null;
          name: string;
          owed_pence: number;
          paid_off_at?: string | null;
          pay_by?: string | null;
          user_id?: string;
        };
        Update: {
          colour?: string | null;
          created_at?: string;
          icon?: string | null;
          id?: string;
          monthly_pence?: number | null;
          name?: string;
          owed_pence?: number;
          paid_off_at?: string | null;
          pay_by?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      funds: {
        Row: {
          colour: string | null;
          icon: string | null;
          kind: string;
          id: string;
          name: string;
          opening_pence: number;
          target_date: string | null;
          target_pence: number | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          colour?: string | null;
          icon?: string | null;
          kind?: string;
          id?: string;
          name: string;
          opening_pence?: number;
          target_date?: string | null;
          target_pence?: number | null;
          user_id?: string;
        };
        Update: {
          colour?: string | null;
          icon?: string | null;
          kind?: string;
          id?: string;
          name?: string;
          opening_pence?: number;
          target_date?: string | null;
          target_pence?: number | null;
          user_id?: string;
        };
        Relationships: [];
      };
      import_batches: {
        Row: {
          created_at: string;
          filename: string;
          id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          filename: string;
          id?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          filename?: string;
          id?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      leftover_movements: {
        Row: {
          amount_pence: number;
          carried_to_period_id: string | null;
          destination: string;
          fund_id: string | null;
          fund_movement_id: string | null;
          id: string;
          kind: string;
          nudge_dismissed_at: string | null;
          period_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount_pence: number;
          carried_to_period_id?: string | null;
          destination: string;
          fund_id?: string | null;
          fund_movement_id?: string | null;
          id?: string;
          kind?: string;
          nudge_dismissed_at?: string | null;
          period_id: string;
          user_id?: string;
        };
        Update: {
          amount_pence?: number;
          carried_to_period_id?: string | null;
          destination?: string;
          fund_id?: string | null;
          fund_movement_id?: string | null;
          id?: string;
          kind?: string;
          nudge_dismissed_at?: string | null;
          period_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "leftover_movements_carried_to_fkey";
            columns: ["carried_to_period_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "budget_periods";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "leftover_movements_fund_id_user_id_fkey";
            columns: ["fund_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "funds";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "leftover_movements_fund_movement_fkey";
            columns: ["fund_movement_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "fund_movements";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "leftover_movements_period_id_user_id_fkey";
            columns: ["period_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "budget_periods";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      payday_overrides: {
        Row: {
          day: number;
          month: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          day: number;
          month: number;
          user_id?: string;
        };
        Update: {
          day?: number;
          month?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payday_overrides_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      profiles: {
        Row: {
          budget_start_day: number;
          currency: string;
          holiday_region: string | null;
          language: string;
          nonworking_rule: string;
          pay_anchor: string | null;
          pay_schedule: string;
          signin_defaults_at: string | null;
          timezone: string;
          timezone_detected: boolean;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          budget_start_day: number;
          currency?: string;
          holiday_region?: string | null;
          language?: string;
          nonworking_rule?: string;
          pay_anchor?: string | null;
          pay_schedule?: string;
          signin_defaults_at?: string | null;
          timezone?: string;
          timezone_detected?: boolean;
          user_id?: string;
        };
        Update: {
          budget_start_day?: number;
          currency?: string;
          holiday_region?: string | null;
          language?: string;
          nonworking_rule?: string;
          pay_anchor?: string | null;
          pay_schedule?: string;
          signin_defaults_at?: string | null;
          timezone?: string;
          timezone_detected?: boolean;
          user_id?: string;
        };
        Relationships: [];
      };
      recurring_dismissals: {
        Row: {
          name_key: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          name_key: string;
          user_id?: string;
        };
        Update: {
          name_key?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      recurring_prices: {
        Row: {
          amount_pence: number;
          effective_from: string;
          id: string;
          rule_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount_pence: number;
          effective_from: string;
          id?: string;
          rule_id: string;
          user_id?: string;
        };
        Update: {
          amount_pence?: number;
          effective_from?: string;
          id?: string;
          rule_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "recurring_prices_rule_id_user_id_fkey";
            columns: ["rule_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "recurring_rules";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      recurring_rules: {
        Row: {
          debt_id: string | null;
          anchor_date: string;
          category_id: string;
          end_date: string | null;
          frequency: string;
          fund_id: string | null;
          generated_through: string | null;
          id: string;
          made_from_suggestion: boolean;
          name: string;
          paused_until: string | null;
          skipped_dates: string[];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          debt_id?: string | null;
          anchor_date: string;
          category_id: string;
          end_date?: string | null;
          frequency: string;
          fund_id?: string | null;
          generated_through?: string | null;
          id?: string;
          made_from_suggestion?: boolean;
          name: string;
          paused_until?: string | null;
          skipped_dates?: string[];
          user_id?: string;
        };
        Update: {
          debt_id?: string | null;
          anchor_date?: string;
          category_id?: string;
          end_date?: string | null;
          frequency?: string;
          fund_id?: string | null;
          generated_through?: string | null;
          id?: string;
          made_from_suggestion?: boolean;
          name?: string;
          paused_until?: string | null;
          skipped_dates?: string[];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "recurring_rules_category_id_user_id_fkey";
            columns: ["category_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "recurring_rules_fund_id_user_id_fkey";
            columns: ["fund_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "funds";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      savings_prompts: {
        Row: {
          period_id: string;
          split: NonNullable<Json>;
          status: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          period_id: string;
          split?: NonNullable<Json>;
          status: string;
          user_id?: string;
        };
        Update: {
          period_id?: string;
          split?: NonNullable<Json>;
          status?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "savings_prompts_period_id_user_id_fkey";
            columns: ["period_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "budget_periods";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      trip_cash_answers: {
        Row: {
          answer: string;
          created_at: string;
          currency: string;
          home_amount: number;
          local_amount: number;
          transaction_id: string | null;
          trip_id: string;
          user_id: string;
          written_off: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          answer: string;
          created_at?: string;
          currency: string;
          home_amount: number;
          local_amount: number;
          transaction_id?: string | null;
          trip_id: string;
          user_id?: string;
          written_off?: NonNullable<Json>;
        };
        Update: {
          answer?: string;
          created_at?: string;
          currency?: string;
          home_amount?: number;
          local_amount?: number;
          transaction_id?: string | null;
          trip_id?: string;
          user_id?: string;
          written_off?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: "trip_cash_answers_transaction_id_user_id_fkey";
            columns: ["transaction_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "transactions";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "trip_cash_answers_trip_id_user_id_fkey";
            columns: ["trip_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      trip_costs: {
        Row: {
          booked: boolean;
          created_at: string;
          icon: string | null;
          id: string;
          name: string;
          paid_pence: number | null;
          planned_pence: number;
          transaction_id: string | null;
          trip_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          booked?: boolean;
          created_at?: string;
          icon?: string | null;
          id?: string;
          name: string;
          paid_pence?: number | null;
          planned_pence: number;
          transaction_id?: string | null;
          trip_id: string;
          user_id?: string;
        };
        Update: {
          booked?: boolean;
          created_at?: string;
          icon?: string | null;
          id?: string;
          name?: string;
          paid_pence?: number | null;
          planned_pence?: number;
          transaction_id?: string | null;
          trip_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "trip_costs_transaction_id_user_id_fkey";
            columns: ["transaction_id", "user_id"];
            isOneToOne: true;
            referencedRelation: "transactions";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      trip_leftovers: {
        Row: {
          adjustment_id: string | null;
          amount_pence: number;
          contribution_id: string | null;
          created_at: string;
          fund_id: string | null;
          period_id: string | null;
          trip_id: string;
          user_id: string;
          withdrawal_id: string;
        };
        ComputedFields: never;
        Insert: {
          adjustment_id?: string | null;
          amount_pence: number;
          contribution_id?: string | null;
          created_at?: string;
          fund_id?: string | null;
          period_id?: string | null;
          trip_id: string;
          user_id?: string;
          withdrawal_id: string;
        };
        Update: {
          adjustment_id?: string | null;
          amount_pence?: number;
          contribution_id?: string | null;
          created_at?: string;
          fund_id?: string | null;
          period_id?: string | null;
          trip_id?: string;
          user_id?: string;
          withdrawal_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "trip_leftovers_fund_id_user_id_fkey";
            columns: ["fund_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "funds";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "trip_leftovers_trip_id_user_id_fkey";
            columns: ["trip_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      trip_stops: {
        Row: {
          end_date: string;
          flag: string | null;
          id: string;
          place: string;
          start_date: string;
          trip_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          end_date: string;
          flag?: string | null;
          id?: string;
          place: string;
          start_date: string;
          trip_id: string;
          user_id?: string;
        };
        Update: {
          end_date?: string;
          flag?: string | null;
          id?: string;
          place?: string;
          start_date?: string;
          trip_id?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      transactions: {
        Row: {
          debt_id: string | null;
          account_label: string | null;
          amount_pence: number;
          cash_amount: number | null;
          cash_currency: string | null;
          category_id: string;
          date: string;
          external_id: string | null;
          fund_id: string | null;
          id: string;
          import_batch_id: string | null;
          name: string;
          notes: string | null;
          paid_with: string;
          recurring_rule_id: string | null;
          source: string;
          trip_id: string | null;
          trip_override: boolean;
          unchecked: boolean;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          debt_id?: string | null;
          account_label?: string | null;
          amount_pence: number;
          cash_amount?: number | null;
          cash_currency?: string | null;
          category_id: string;
          date: string;
          external_id?: string | null;
          fund_id?: string | null;
          id?: string;
          import_batch_id?: string | null;
          name: string;
          notes?: string | null;
          paid_with?: string;
          recurring_rule_id?: string | null;
          source?: string;
          trip_id?: string | null;
          trip_override?: boolean;
          unchecked?: boolean;
          user_id?: string;
        };
        Update: {
          debt_id?: string | null;
          account_label?: string | null;
          amount_pence?: number;
          cash_amount?: number | null;
          cash_currency?: string | null;
          category_id?: string;
          date?: string;
          external_id?: string | null;
          fund_id?: string | null;
          id?: string;
          import_batch_id?: string | null;
          name?: string;
          notes?: string | null;
          paid_with?: string;
          recurring_rule_id?: string | null;
          source?: string;
          trip_id?: string | null;
          trip_override?: boolean;
          unchecked?: boolean;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "transactions_category_id_user_id_fkey";
            columns: ["category_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "transactions_fund_id_user_id_fkey";
            columns: ["fund_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "funds";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "transactions_import_batch_id_user_id_fkey";
            columns: ["import_batch_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "import_batches";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "transactions_recurring_rule_id_user_id_fkey";
            columns: ["recurring_rule_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "recurring_rules";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "transactions_trip_id_user_id_fkey";
            columns: ["trip_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      trips: {
        Row: {
          leftover_handled_at: string | null;
          fund_id: string | null;
          flag: string | null;
          budget_pence: number | null;
          budget_set_on: string | null;
          end_date: string;
          id: string;
          name: string;
          place: string | null;
          start_date: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          leftover_handled_at?: string | null;
          fund_id?: string | null;
          flag?: string | null;
          budget_pence?: number | null;
          budget_set_on?: string | null;
          end_date: string;
          id?: string;
          name: string;
          place?: string | null;
          start_date: string;
          user_id?: string;
        };
        Update: {
          leftover_handled_at?: string | null;
          fund_id?: string | null;
          flag?: string | null;
          budget_pence?: number | null;
          budget_set_on?: string | null;
          end_date?: string;
          id?: string;
          name?: string;
          place?: string | null;
          start_date?: string;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      add_money_to_fund: {
        Args: {
          p_amount_pence: number;
          p_date: string;
          p_from_period_id?: string;
          p_fund_id: string;
          p_note?: string;
        };
        Returns: string;
      };
      add_to_fund: {
        Args: { p_amount_pence: number; p_date: string; p_from_period_id?: string; p_fund_id: string; p_note?: string };
        Returns: undefined;
      };
      add_trip_stop: {
        Args: { p_end: string; p_flag: string; p_place: string; p_start: string; p_trip_id: string };
        Returns: string;
      };
      answer_trip_cash: {
        Args: {
          p_answer: string;
          p_category_id: string;
          p_currency: string;
          p_name: string;
          p_today: string;
          p_trip_id: string;
        };
        Returns: undefined;
      };
      apply_recurring_price: {
        Args: { p_amount_pence: number; p_checked_id?: string; p_from: string; p_rule_id: string; p_updates: Json };
        Returns: undefined;
      };
      convert_fund_to_trip: {
        Args: {
          p_fund_id: string;
          p_trip_id: string;
          p_transaction_ids: string[];
          p_already_paid: Json;
          p_budget_pence: number;
        };
        Returns: undefined;
      };
      close_older_reviews: {
        Args: { p_today: string };
        Returns: number;
      };
      close_cash: {
        Args: {
          p_category_id: string | null;
          p_currency: string;
          p_home_received: number | null;
          p_how: string;
          p_name: string;
          p_today: string;
        };
        Returns: undefined;
      };
      complete_onboarding: {
        Args: {
          p_categories: Json;
          p_currency?: string;
          p_end: string;
          p_funds: Json;
          p_income_pence: number;
          p_pay_anchor?: string;
          p_pay_schedule?: string;
          p_savings_pence: number;
          p_start: string;
          p_start_day: number;
        };
        Returns: string;
      };
      confirm_savings_split: { Args: { p_date: string; p_period_id: string; p_split: Json }; Returns: string | null };
      cover_overspend: { Args: { p_parts: Json; p_period_id: string; p_today: string }; Returns: undefined };
      create_recurring_rule: {
        Args: {
          p_amount_pence: number;
          p_anchor_date: string;
          p_category_id: string;
          p_frequency: string;
          p_fund_id?: string;
          p_link_ids?: string[];
          p_made_from_suggestion?: boolean;
          p_name: string;
        };
        Returns: string;
      };
      delete_cash_withdrawal: { Args: { p_id: string }; Returns: undefined };
      delete_recurring_rule: { Args: { p_rule_id: string; p_today: string }; Returns: undefined };
      delete_category: { Args: { p_category_id: string; p_period_id: string }; Returns: undefined };
      import_expenses: { Args: { p_filename: string; p_rows: Json; p_today: string }; Returns: Json };
      mark_trip_cost_paid: {
        Args: { p_amount_pence?: number; p_category_id?: string; p_cost_id: string; p_date?: string; p_transaction_id?: string };
        Returns: string;
      };
      move_between_funds: {
        Args: { p_amount_pence: number; p_date: string; p_from_id: string; p_note?: string; p_to_id: string };
        Returns: string;
      };
      move_trip_leftover: {
        Args: { p_to_fund_id: string; p_today: string; p_trip_id: string };
        Returns: number;
      };
      raise_allocation: {
        Args: { p_amount_pence: number; p_category_id: string; p_next_end: string; p_period_id: string };
        Returns: undefined;
      };
      record_leftover: {
        Args: {
          p_amount_pence: number;
          p_destination?: string;
          p_fund_id?: string;
          p_new_fund_name?: string;
          p_period_id: string;
          p_today: string;
        };
        Returns: undefined;
      };
      record_leftover_split: {
        Args: { p_amount_pence: number; p_parts: Json; p_period_id: string; p_today: string };
        Returns: undefined;
      };
      move_money_to_category: { Args: { p_category_id: string; p_parts: Json; p_period_id: string; p_today: string }; Returns: string };
      count_as_recurring_payment: { Args: { p_due_date: string; p_rule_id: string; p_transaction_id: string }; Returns: undefined };
      delete_expense: { Args: { p_id: string }; Returns: Json };
      trip_cash: {
        Args: { p_trip_id: string };
        Returns: { currency: string; left_home: number; left_local: number }[];
      };
      undo_add_money_to_fund: { Args: { p_id: string }; Returns: undefined };
      undo_fund_change: { Args: { p_id: string }; Returns: undefined };
      delete_fund: { Args: { p_fund_id: string }; Returns: undefined };
      set_debt_rule: { Args: { p_debt_id: string; p_rule_id?: string }; Returns: undefined };
      undo_delete_expense: { Args: { p_snapshot: Json }; Returns: string };
      set_expense_repeat: { Args: { p_id: string; p_repeat: string | null; p_today: string }; Returns: undefined };
      remove_category_from_budget: { Args: { p_category_id: string; p_period_id: string }; Returns: Json };
      remove_from_budget: {
        Args: { p_category_id: string; p_next_end: string; p_period_id: string; p_scope: string };
        Returns: undefined;
      };
      renew_period: {
        Args: { p_end: string; p_start: string };
        Returns: {
          end_date: string;
          id: string;
          income_pence: number;
          reviewed_at: string | null;
          closed_unreviewed: boolean;
          savings_pence: number;
          short_seen_at: string | null;
          start_date: string;
          unassigned_carry_pence: number;
          user_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "budget_periods";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      save_recurring_rule: {
        Args: {
          p_amount_pence: number;
          p_category_id: string;
          p_debt_id?: string;
          p_frequency: string;
          p_fund_id?: string;
          p_name: string;
          p_next_date: string;
          p_reschedule: boolean;
          p_rule_id: string;
          p_today: string;
        };
        Returns: undefined;
      };
      save_budget: {
        Args: {
          p_categories: Json;
          p_income_pence: number;
          p_next_end: string;
          p_period_id: string;
          p_savings_pence: number;
          p_scope: string;
        };
        Returns: undefined;
      };
      save_cash_withdrawal: {
        Args: { p_currency: string; p_date: string; p_home: number; p_id: string | null; p_local: number; p_note: string | null };
        Returns: string;
      };
      save_expense: {
        Args: {
          p_account_label?: string;
          p_amount_pence: number;
          p_amount_scope?: string;
          p_category_id?: string;
          p_date: string;
          p_fund_id?: string;
          p_id?: string;
          p_name: string;
          p_new_category_kind?: string;
          p_new_category_name?: string;
          p_notes?: string;
          p_price_updates?: Json;
          p_repeat?: string;
          p_trip?: string;
          p_paid_with?: string;
          p_cash_currency?: string;
          p_cash_amount?: number;
        };
        Returns: string;
      };
      send_feedback: {
        Args: { p_context?: Json; p_kind: string; p_message: string };
        Returns: {
          context: Json | null;
          created_at: string;
          id: string;
          issue_url: string | null;
          kind: string;
          message: string;
          status: string;
          triaged_at: string | null;
          user_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "feedback";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      undo_move_money_to_category: { Args: { p_move_id: string }; Returns: undefined };
      undo_remove_category_from_budget: { Args: { p_allocations: Json; p_category_id: string }; Returns: undefined };
      undo_import: { Args: { p_batch_id: string }; Returns: number };
      undo_make_recurring: { Args: { p_rule_id: string }; Returns: undefined };
      undo_leftover: {
        Args: { p_period_id: string; p_today: string };
        Returns: undefined;
      };
      undo_trip_cash_answer: {
        Args: { p_currency: string; p_trip_id: string };
        Returns: undefined;
      };
      undo_trip_leftover: { Args: { p_trip_id: string }; Returns: undefined };
      withdraw_from_fund: {
        Args: { p_amount_pence: number; p_date: string; p_fund_id: string; p_note?: string; p_to_period_id?: string };
        Returns: string;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const;
