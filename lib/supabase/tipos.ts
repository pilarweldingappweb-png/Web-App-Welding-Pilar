// PROVISORIO: se reemplaza con `npx supabase gen types --linked > lib/supabase/tipos.ts`
// apenas la CLI esté vinculada al proyecto. Cubre solo lo que usa la Fase 1.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type RolUsuario = "duenio" | "empleado";

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: { id: string; nombre: string; usuario: string | null; rol: RolUsuario; activo: boolean; created_at: string };
        Insert: { id: string; nombre: string; usuario?: string | null; rol: RolUsuario; activo?: boolean; created_at?: string };
        Update: { id?: string; nombre?: string; usuario?: string | null; rol?: RolUsuario; activo?: boolean; created_at?: string };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      es_duenio: { Args: never; Returns: boolean };
      es_usuario_activo: { Args: never; Returns: boolean };
    };
    Enums: { rol_usuario: RolUsuario };
    CompositeTypes: { [_ in never]: never };
  };
};
