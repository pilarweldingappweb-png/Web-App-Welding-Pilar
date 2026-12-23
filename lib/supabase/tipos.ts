// Generado con `pnpm db:tipos` (supabase gen types). No editar a mano.


export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '17.1'
  }
  "public": {
          Tables: {
            "auditoria": {
                  Row: {
                    "accion": string,"antes": Json | null,"created_at": string,"despues": Json | null,"id": string,"motivo": string | null,"registro_id": string | null,"tabla": string,"usuario_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accion": string,"antes"?: Json | null,"created_at"?: string,"despues"?: Json | null,"id"?: string,"motivo"?: string | null,"registro_id"?: string | null,"tabla": string,"usuario_id"?: string | null
                  }
                  Update: {
                    "accion"?: string,"antes"?: Json | null,"created_at"?: string,"despues"?: Json | null,"id"?: string,"motivo"?: string | null,"registro_id"?: string | null,"tabla"?: string,"usuario_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"avisos_pospuestos": {
                  Row: {
                    "created_at": string,"created_by": string | null,"desde": string,"hasta": string | null,"id": string,"para_usuario": string | null,"tipo": string,"tubo_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"desde": string,"hasta"?: string | null,"id"?: string,"para_usuario"?: string | null,"tipo": string,"tubo_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"desde"?: string,"hasta"?: string | null,"id"?: string,"para_usuario"?: string | null,"tipo"?: string,"tubo_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "avisos_pospuestos_tubo_id_fkey"
      columns: ["tubo_id"]
isOneToOne: false
      referencedRelation: "tubos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "avisos_pospuestos_tubo_id_fkey"
      columns: ["tubo_id"]
isOneToOne: false
      referencedRelation: "v_tubo_publico"
      referencedColumns: ["id"]
    }
                  ]
                },"avisos_vistos": {
                  Row: {
                    "aviso_clave": string,"usuario_id": string,"visto_en": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aviso_clave": string,"usuario_id": string,"visto_en"?: string
                  }
                  Update: {
                    "aviso_clave"?: string,"usuario_id"?: string,"visto_en"?: string
                  }
                  Relationships: [
                    
                  ]
                },"clientes": {
                  Row: {
                    "activo": boolean,"alquiler_mes_propio": number | null,"condicion_iva": string | null,"contacto": string | null,"created_at": string,"created_by": string | null,"cuit": string | null,"direccion": string | null,"email": string | null,"id": string,"lat": number | null,"lng": number | null,"localidad": string | null,"nombre": string,"notas": string | null,"paga_alquiler": boolean,"razon_social": string | null,"telefono_e164": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"alquiler_mes_propio"?: number | null,"condicion_iva"?: string | null,"contacto"?: string | null,"created_at"?: string,"created_by"?: string | null,"cuit"?: string | null,"direccion"?: string | null,"email"?: string | null,"id"?: string,"lat"?: number | null,"lng"?: number | null,"localidad"?: string | null,"nombre": string,"notas"?: string | null,"paga_alquiler"?: boolean,"razon_social"?: string | null,"telefono_e164"?: string | null
                  }
                  Update: {
                    "activo"?: boolean,"alquiler_mes_propio"?: number | null,"condicion_iva"?: string | null,"contacto"?: string | null,"created_at"?: string,"created_by"?: string | null,"cuit"?: string | null,"direccion"?: string | null,"email"?: string | null,"id"?: string,"lat"?: number | null,"lng"?: number | null,"localidad"?: string | null,"nombre"?: string,"notas"?: string | null,"paga_alquiler"?: boolean,"razon_social"?: string | null,"telefono_e164"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"clientes_alquiler_hist": {
                  Row: {
                    "alquiler_mes_propio": number | null,"cliente_id": string,"created_at": string,"created_by": string | null,"desde": string,"id": string,"paga_alquiler": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "alquiler_mes_propio"?: number | null,"cliente_id": string,"created_at"?: string,"created_by"?: string | null,"desde": string,"id"?: string,"paga_alquiler": boolean
                  }
                  Update: {
                    "alquiler_mes_propio"?: number | null,"cliente_id"?: string,"created_at"?: string,"created_by"?: string | null,"desde"?: string,"id"?: string,"paga_alquiler"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "clientes_alquiler_hist_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "clientes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "clientes_alquiler_hist_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_cliente_publico"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "clientes_alquiler_hist_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_cliente_saldo"
      referencedColumns: ["cliente_id"]
    }
                  ]
                },"errores_app": {
                  Row: {
                    "created_at": string,"id": string,"mensaje": string,"ruta": string,"stack": string | null,"user_agent": string | null,"usuario_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"mensaje": string,"ruta": string,"stack"?: string | null,"user_agent"?: string | null,"usuario_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"mensaje"?: string,"ruta"?: string,"stack"?: string | null,"user_agent"?: string | null,"usuario_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"estadias": {
                  Row: {
                    "cliente_id": string,"created_at": string,"desde": string,"hasta": string | null,"id": string,"mov_entrega_id": string | null,"mov_retiro_id": string | null,"periodos_sin_cargo": number,"tubo_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cliente_id": string,"created_at"?: string,"desde": string,"hasta"?: string | null,"id"?: string,"mov_entrega_id"?: string | null,"mov_retiro_id"?: string | null,"periodos_sin_cargo"?: number,"tubo_id": string
                  }
                  Update: {
                    "cliente_id"?: string,"created_at"?: string,"desde"?: string,"hasta"?: string | null,"id"?: string,"mov_entrega_id"?: string | null,"mov_retiro_id"?: string | null,"periodos_sin_cargo"?: number,"tubo_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "estadias_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "clientes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "estadias_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_cliente_publico"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "estadias_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_cliente_saldo"
      referencedColumns: ["cliente_id"]
    },{
      foreignKeyName: "estadias_mov_entrega_id_fkey"
      columns: ["mov_entrega_id"]
isOneToOne: false
      referencedRelation: "movimientos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "estadias_mov_retiro_id_fkey"
      columns: ["mov_retiro_id"]
isOneToOne: false
      referencedRelation: "movimientos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "estadias_tubo_id_fkey"
      columns: ["tubo_id"]
isOneToOne: false
      referencedRelation: "tubos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "estadias_tubo_id_fkey"
      columns: ["tubo_id"]
isOneToOne: false
      referencedRelation: "v_tubo_publico"
      referencedColumns: ["id"]
    }
                  ]
                },"facturas": {
                  Row: {
                    "archivo_path": string | null,"cliente_id": string,"created_at": string,"created_by": string | null,"fecha": string,"id": string,"importe": number,"notas": string | null,"numero": string,"periodo": string | null,"vencimiento": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archivo_path"?: string | null,"cliente_id": string,"created_at"?: string,"created_by"?: string | null,"fecha": string,"id"?: string,"importe": number,"notas"?: string | null,"numero": string,"periodo"?: string | null,"vencimiento"?: string | null
                  }
                  Update: {
                    "archivo_path"?: string | null,"cliente_id"?: string,"created_at"?: string,"created_by"?: string | null,"fecha"?: string,"id"?: string,"importe"?: number,"notas"?: string | null,"numero"?: string,"periodo"?: string | null,"vencimiento"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "facturas_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "clientes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "facturas_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_cliente_publico"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "facturas_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_cliente_saldo"
      referencedColumns: ["cliente_id"]
    }
                  ]
                },"jornadas_camion": {
                  Row: {
                    "cerrada": boolean,"cerrada_en": string | null,"created_at": string,"faltantes": Json | null,"fecha": string,"id": string,"usuario_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cerrada"?: boolean,"cerrada_en"?: string | null,"created_at"?: string,"faltantes"?: Json | null,"fecha"?: string,"id"?: string,"usuario_id"?: string | null
                  }
                  Update: {
                    "cerrada"?: boolean,"cerrada_en"?: string | null,"created_at"?: string,"faltantes"?: Json | null,"fecha"?: string,"id"?: string,"usuario_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"movimientos": {
                  Row: {
                    "cliente_anterior": string | null,"cliente_id": string | null,"created_at": string,"desde_anterior": string | null,"estado_anterior": Database["public"]['Enums']["estado_tubo"] | null,"id": string,"idempotency_key": string | null,"lat": number | null,"lng": number | null,"notas": string | null,"ocurrido_en": string,"precision_m": number | null,"tanda_id": string | null,"tipo": Database["public"]['Enums']["tipo_movimiento"],"tubo_id": string,"usuario_id": string | null,"visita_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cliente_anterior"?: string | null,"cliente_id"?: string | null,"created_at"?: string,"desde_anterior"?: string | null,"estado_anterior"?: Database["public"]['Enums']["estado_tubo"] | null,"id"?: string,"idempotency_key"?: string | null,"lat"?: number | null,"lng"?: number | null,"notas"?: string | null,"ocurrido_en"?: string,"precision_m"?: number | null,"tanda_id"?: string | null,"tipo": Database["public"]['Enums']["tipo_movimiento"],"tubo_id": string,"usuario_id"?: string | null,"visita_id"?: string | null
                  }
                  Update: {
                    "cliente_anterior"?: string | null,"cliente_id"?: string | null,"created_at"?: string,"desde_anterior"?: string | null,"estado_anterior"?: Database["public"]['Enums']["estado_tubo"] | null,"id"?: string,"idempotency_key"?: string | null,"lat"?: number | null,"lng"?: number | null,"notas"?: string | null,"ocurrido_en"?: string,"precision_m"?: number | null,"tanda_id"?: string | null,"tipo"?: Database["public"]['Enums']["tipo_movimiento"],"tubo_id"?: string,"usuario_id"?: string | null,"visita_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "movimientos_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "clientes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "movimientos_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_cliente_publico"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "movimientos_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_cliente_saldo"
      referencedColumns: ["cliente_id"]
    },{
      foreignKeyName: "movimientos_tanda_id_fkey"
      columns: ["tanda_id"]
isOneToOne: false
      referencedRelation: "tandas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "movimientos_tubo_id_fkey"
      columns: ["tubo_id"]
isOneToOne: false
      referencedRelation: "tubos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "movimientos_tubo_id_fkey"
      columns: ["tubo_id"]
isOneToOne: false
      referencedRelation: "v_tubo_publico"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "movimientos_visita_id_fkey"
      columns: ["visita_id"]
isOneToOne: false
      referencedRelation: "visitas"
      referencedColumns: ["id"]
    }
                  ]
                },"negocio_config": {
                  Row: {
                    "aviso_ph_dias": number,"bloquear_entrega_ph_vencida": boolean,"cuit": string | null,"dias_ph_entrega": number,"dias_vencimiento_factura": number,"direccion": string | null,"id": number,"logo_path": string | null,"mapeo_columnas": NonNullable<Json>,"nombre": string,"periodo_alquiler_dias": number,"periodos_sin_cargo": number,"telefono": string | null,"umbral_parado_dias": number,"umbral_sin_movimiento_dias": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aviso_ph_dias"?: number,"bloquear_entrega_ph_vencida"?: boolean,"cuit"?: string | null,"dias_ph_entrega"?: number,"dias_vencimiento_factura"?: number,"direccion"?: string | null,"id"?: number,"logo_path"?: string | null,"mapeo_columnas"?: NonNullable<Json>,"nombre"?: string,"periodo_alquiler_dias"?: number,"periodos_sin_cargo"?: number,"telefono"?: string | null,"umbral_parado_dias"?: number,"umbral_sin_movimiento_dias"?: number,"updated_at"?: string
                  }
                  Update: {
                    "aviso_ph_dias"?: number,"bloquear_entrega_ph_vencida"?: boolean,"cuit"?: string | null,"dias_ph_entrega"?: number,"dias_vencimiento_factura"?: number,"direccion"?: string | null,"id"?: number,"logo_path"?: string | null,"mapeo_columnas"?: NonNullable<Json>,"nombre"?: string,"periodo_alquiler_dias"?: number,"periodos_sin_cargo"?: number,"telefono"?: string | null,"umbral_parado_dias"?: number,"umbral_sin_movimiento_dias"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"pago_aplicaciones": {
                  Row: {
                    "created_at": string,"factura_id": string,"id": string,"importe": number,"pago_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"factura_id": string,"id"?: string,"importe": number,"pago_id": string
                  }
                  Update: {
                    "created_at"?: string,"factura_id"?: string,"id"?: string,"importe"?: number,"pago_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pago_aplicaciones_factura_id_fkey"
      columns: ["factura_id"]
isOneToOne: false
      referencedRelation: "facturas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pago_aplicaciones_factura_id_fkey"
      columns: ["factura_id"]
isOneToOne: false
      referencedRelation: "v_cliente_saldo"
      referencedColumns: ["factura_vencida_id"]
    },{
      foreignKeyName: "pago_aplicaciones_factura_id_fkey"
      columns: ["factura_id"]
isOneToOne: false
      referencedRelation: "v_factura_estado"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pago_aplicaciones_pago_id_fkey"
      columns: ["pago_id"]
isOneToOne: false
      referencedRelation: "pagos"
      referencedColumns: ["id"]
    }
                  ]
                },"pagos": {
                  Row: {
                    "cheque_fecha_cobro": string | null,"cliente_id": string,"comprobante_path": string | null,"confirmado_en": string | null,"confirmado_por": string | null,"created_at": string,"created_by": string | null,"estado": Database["public"]['Enums']["estado_pago"],"factura_elegida_id": string | null,"fecha": string,"id": string,"idempotency_key": string | null,"importe": number,"medio": Database["public"]['Enums']["medio_pago"],"motivo": string | null,"notas": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cheque_fecha_cobro"?: string | null,"cliente_id": string,"comprobante_path"?: string | null,"confirmado_en"?: string | null,"confirmado_por"?: string | null,"created_at"?: string,"created_by"?: string | null,"estado": Database["public"]['Enums']["estado_pago"],"factura_elegida_id"?: string | null,"fecha"?: string,"id"?: string,"idempotency_key"?: string | null,"importe": number,"medio": Database["public"]['Enums']["medio_pago"],"motivo"?: string | null,"notas"?: string | null
                  }
                  Update: {
                    "cheque_fecha_cobro"?: string | null,"cliente_id"?: string,"comprobante_path"?: string | null,"confirmado_en"?: string | null,"confirmado_por"?: string | null,"created_at"?: string,"created_by"?: string | null,"estado"?: Database["public"]['Enums']["estado_pago"],"factura_elegida_id"?: string | null,"fecha"?: string,"id"?: string,"idempotency_key"?: string | null,"importe"?: number,"medio"?: Database["public"]['Enums']["medio_pago"],"motivo"?: string | null,"notas"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "pagos_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "clientes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pagos_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_cliente_publico"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pagos_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_cliente_saldo"
      referencedColumns: ["cliente_id"]
    },{
      foreignKeyName: "pagos_factura_elegida_id_fkey"
      columns: ["factura_elegida_id"]
isOneToOne: false
      referencedRelation: "facturas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pagos_factura_elegida_id_fkey"
      columns: ["factura_elegida_id"]
isOneToOne: false
      referencedRelation: "v_cliente_saldo"
      referencedColumns: ["factura_vencida_id"]
    },{
      foreignKeyName: "pagos_factura_elegida_id_fkey"
      columns: ["factura_elegida_id"]
isOneToOne: false
      referencedRelation: "v_factura_estado"
      referencedColumns: ["id"]
    }
                  ]
                },"paradas": {
                  Row: {
                    "cliente_id": string | null,"created_at": string,"created_by": string | null,"destino": string | null,"fecha": string,"hecha": boolean,"id": string,"orden": number,"pedido_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cliente_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"destino"?: string | null,"fecha"?: string,"hecha"?: boolean,"id"?: string,"orden"?: number,"pedido_id"?: string | null
                  }
                  Update: {
                    "cliente_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"destino"?: string | null,"fecha"?: string,"hecha"?: boolean,"id"?: string,"orden"?: number,"pedido_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "paradas_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "clientes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "paradas_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_cliente_publico"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "paradas_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_cliente_saldo"
      referencedColumns: ["cliente_id"]
    },{
      foreignKeyName: "paradas_pedido_id_fkey"
      columns: ["pedido_id"]
isOneToOne: false
      referencedRelation: "pedidos"
      referencedColumns: ["id"]
    }
                  ]
                },"pedidos": {
                  Row: {
                    "cantidad": number,"cliente_id": string,"created_at": string,"created_by": string | null,"fecha": string,"hecho": boolean,"id": string,"nota": string | null,"tipo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cantidad"?: number,"cliente_id": string,"created_at"?: string,"created_by"?: string | null,"fecha"?: string,"hecho"?: boolean,"id"?: string,"nota"?: string | null,"tipo": string
                  }
                  Update: {
                    "cantidad"?: number,"cliente_id"?: string,"created_at"?: string,"created_by"?: string | null,"fecha"?: string,"hecho"?: boolean,"id"?: string,"nota"?: string | null,"tipo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pedidos_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "clientes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pedidos_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_cliente_publico"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pedidos_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_cliente_saldo"
      referencedColumns: ["cliente_id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "activo": boolean,"created_at": string,"id": string,"nombre": string,"rol": Database["public"]['Enums']["rol_usuario"],"usuario": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"created_at"?: string,"id": string,"nombre": string,"rol": Database["public"]['Enums']["rol_usuario"],"usuario"?: string | null
                  }
                  Update: {
                    "activo"?: boolean,"created_at"?: string,"id"?: string,"nombre"?: string,"rol"?: Database["public"]['Enums']["rol_usuario"],"usuario"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"remito_items": {
                  Row: {
                    "accion": string,"id": string,"remito_id": string,"tubo_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accion": string,"id"?: string,"remito_id": string,"tubo_id": string
                  }
                  Update: {
                    "accion"?: string,"id"?: string,"remito_id"?: string,"tubo_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "remito_items_remito_id_fkey"
      columns: ["remito_id"]
isOneToOne: false
      referencedRelation: "remitos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "remito_items_tubo_id_fkey"
      columns: ["tubo_id"]
isOneToOne: false
      referencedRelation: "tubos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "remito_items_tubo_id_fkey"
      columns: ["tubo_id"]
isOneToOne: false
      referencedRelation: "v_tubo_publico"
      referencedColumns: ["id"]
    }
                  ]
                },"remitos": {
                  Row: {
                    "cliente_id": string,"created_at": string,"fecha": string,"id": string,"numero": number,"pdf_path": string | null,"token": string,"visita_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cliente_id": string,"created_at"?: string,"fecha"?: string,"id"?: string,"numero"?: number,"pdf_path"?: string | null,"token": string,"visita_id": string
                  }
                  Update: {
                    "cliente_id"?: string,"created_at"?: string,"fecha"?: string,"id"?: string,"numero"?: number,"pdf_path"?: string | null,"token"?: string,"visita_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "remitos_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "clientes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "remitos_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_cliente_publico"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "remitos_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_cliente_saldo"
      referencedColumns: ["cliente_id"]
    },{
      foreignKeyName: "remitos_visita_id_fkey"
      columns: ["visita_id"]
isOneToOne: true
      referencedRelation: "visitas"
      referencedColumns: ["id"]
    }
                  ]
                },"tanda_items": {
                  Row: {
                    "created_at": string,"id": string,"tanda_id": string,"tubo_id": string,"volvio_en": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"tanda_id": string,"tubo_id": string,"volvio_en"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"tanda_id"?: string,"tubo_id"?: string,"volvio_en"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "tanda_items_tanda_id_fkey"
      columns: ["tanda_id"]
isOneToOne: false
      referencedRelation: "tandas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tanda_items_tubo_id_fkey"
      columns: ["tubo_id"]
isOneToOne: false
      referencedRelation: "tubos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tanda_items_tubo_id_fkey"
      columns: ["tubo_id"]
isOneToOne: false
      referencedRelation: "v_tubo_publico"
      referencedColumns: ["id"]
    }
                  ]
                },"tandas": {
                  Row: {
                    "cerrada": boolean,"created_at": string,"created_by": string | null,"destino": string | null,"estado": Database["public"]['Enums']["estado_tanda"],"id": string,"salida": string,"tipo": Database["public"]['Enums']["tipo_tanda"],"vuelta_estimada": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cerrada"?: boolean,"created_at"?: string,"created_by"?: string | null,"destino"?: string | null,"estado"?: Database["public"]['Enums']["estado_tanda"],"id"?: string,"salida"?: string,"tipo": Database["public"]['Enums']["tipo_tanda"],"vuelta_estimada"?: string | null
                  }
                  Update: {
                    "cerrada"?: boolean,"created_at"?: string,"created_by"?: string | null,"destino"?: string | null,"estado"?: Database["public"]['Enums']["estado_tanda"],"id"?: string,"salida"?: string,"tipo"?: Database["public"]['Enums']["tipo_tanda"],"vuelta_estimada"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"tarifas": {
                  Row: {
                    "capacidad": string | null,"concepto": string,"created_at": string,"created_by": string | null,"gas_id": string | null,"id": string,"precio": number,"vigente_desde": string
                  }
                  ComputedFields: never
                  Insert: {
                    "capacidad"?: string | null,"concepto": string,"created_at"?: string,"created_by"?: string | null,"gas_id"?: string | null,"id"?: string,"precio": number,"vigente_desde": string
                  }
                  Update: {
                    "capacidad"?: string | null,"concepto"?: string,"created_at"?: string,"created_by"?: string | null,"gas_id"?: string | null,"id"?: string,"precio"?: number,"vigente_desde"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tarifas_gas_id_fkey"
      columns: ["gas_id"]
isOneToOne: false
      referencedRelation: "tipos_gas"
      referencedColumns: ["id"]
    }
                  ]
                },"tipos_gas": {
                  Row: {
                    "activo": boolean,"created_at": string,"id": string,"nombre": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"created_at"?: string,"id"?: string,"nombre": string
                  }
                  Update: {
                    "activo"?: boolean,"created_at"?: string,"id"?: string,"nombre"?: string
                  }
                  Relationships: [
                    
                  ]
                },"tubos": {
                  Row: {
                    "anio_fabricacion": number | null,"capacidad": string | null,"certificado_path": string | null,"cliente_id": string | null,"codigo": string,"created_at": string,"created_by": string | null,"desde": string,"estado": Database["public"]['Enums']["estado_tubo"],"gas_id": string,"id": string,"material": string | null,"motivo_baja": string | null,"numero_grabado": string | null,"ph_ultima": string | null,"ph_vence": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "anio_fabricacion"?: number | null,"capacidad"?: string | null,"certificado_path"?: string | null,"cliente_id"?: string | null,"codigo": string,"created_at"?: string,"created_by"?: string | null,"desde"?: string,"estado"?: Database["public"]['Enums']["estado_tubo"],"gas_id": string,"id"?: string,"material"?: string | null,"motivo_baja"?: string | null,"numero_grabado"?: string | null,"ph_ultima"?: string | null,"ph_vence"?: never
                  }
                  Update: {
                    "anio_fabricacion"?: number | null,"capacidad"?: string | null,"certificado_path"?: string | null,"cliente_id"?: string | null,"codigo"?: string,"created_at"?: string,"created_by"?: string | null,"desde"?: string,"estado"?: Database["public"]['Enums']["estado_tubo"],"gas_id"?: string,"id"?: string,"material"?: string | null,"motivo_baja"?: string | null,"numero_grabado"?: string | null,"ph_ultima"?: string | null,"ph_vence"?: never
                  }
                  Relationships: [
                    {
      foreignKeyName: "tubos_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "clientes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tubos_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_cliente_publico"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tubos_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_cliente_saldo"
      referencedColumns: ["cliente_id"]
    },{
      foreignKeyName: "tubos_gas_id_fkey"
      columns: ["gas_id"]
isOneToOne: false
      referencedRelation: "tipos_gas"
      referencedColumns: ["id"]
    }
                  ]
                },"tubos_de_clientes": {
                  Row: {
                    "cliente_id": string,"created_at": string,"created_by": string | null,"tubo_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cliente_id": string,"created_at"?: string,"created_by"?: string | null,"tubo_id": string
                  }
                  Update: {
                    "cliente_id"?: string,"created_at"?: string,"created_by"?: string | null,"tubo_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tubos_de_clientes_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "clientes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tubos_de_clientes_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_cliente_publico"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tubos_de_clientes_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_cliente_saldo"
      referencedColumns: ["cliente_id"]
    },{
      foreignKeyName: "tubos_de_clientes_tubo_id_fkey"
      columns: ["tubo_id"]
isOneToOne: true
      referencedRelation: "tubos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tubos_de_clientes_tubo_id_fkey"
      columns: ["tubo_id"]
isOneToOne: true
      referencedRelation: "v_tubo_publico"
      referencedColumns: ["id"]
    }
                  ]
                },"visitas": {
                  Row: {
                    "abierta": boolean,"cerrada_en": string | null,"cliente_id": string,"created_at": string,"firma_path": string | null,"firmante": string | null,"id": string,"lat": number | null,"lng": number | null,"precision_m": number | null,"usuario_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "abierta"?: boolean,"cerrada_en"?: string | null,"cliente_id": string,"created_at"?: string,"firma_path"?: string | null,"firmante"?: string | null,"id"?: string,"lat"?: number | null,"lng"?: number | null,"precision_m"?: number | null,"usuario_id"?: string | null
                  }
                  Update: {
                    "abierta"?: boolean,"cerrada_en"?: string | null,"cliente_id"?: string,"created_at"?: string,"firma_path"?: string | null,"firmante"?: string | null,"id"?: string,"lat"?: number | null,"lng"?: number | null,"precision_m"?: number | null,"usuario_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "visitas_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "clientes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visitas_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_cliente_publico"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visitas_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_cliente_saldo"
      referencedColumns: ["cliente_id"]
    }
                  ]
                }
          }
          Views: {
            "v_avisos": {
                  Row: {
                    "cliente": string | null,"cliente_id": string | null,"codigo": string | null,"detalle": string | null,"dias": number | null,"en_recorrido": boolean | null,"fecha": string | null,"monto": number | null,"ref_id": string | null,"telefono": string | null,"tipo": string | null,"tubo_id": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"v_cliente_publico": {
                  Row: {
                    "direccion": string | null,"id": string,"lat": number | null,"lng": number | null,"nombre": string,"telefono_e164": string | null,"tubos": (string)[]
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"v_cliente_saldo": {
                  Row: {
                    "cliente_id": string,"dias_atraso": number,"factura_vencida_id": string | null,"factura_vencida_numero": string | null,"factura_vencida_vencimiento": string | null,"facturado": number,"nombre": string,"pagado": number,"saldo": number | null,"saldo_a_favor": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"v_factura_estado": {
                  Row: {
                    "aplicado": number,"archivo_path": string | null,"cliente_id": string,"dias_atraso": number | null,"estado": string | null,"fecha": string,"id": string,"importe": number,"numero": string,"periodo": string | null,"saldo": number | null,"vencida": boolean | null,"vencimiento": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "facturas_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "clientes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "facturas_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_cliente_publico"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "facturas_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_cliente_saldo"
      referencedColumns: ["cliente_id"]
    }
                  ]
                },"v_tubo_publico": {
                  Row: {
                    "capacidad": string | null,"cliente_id": string | null,"cliente_nombre": string | null,"codigo": string,"estado": Database["public"]['Enums']["estado_tubo"],"gas": string,"id": string,"numero_grabado": string | null,"ph_vence": string | null,"propietario_id": string | null,"propietario_nombre": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "tubos_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "clientes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tubos_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_cliente_publico"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tubos_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_cliente_saldo"
      referencedColumns: ["cliente_id"]
    },{
      foreignKeyName: "tubos_de_clientes_cliente_id_fkey"
      columns: ["propietario_id"]
isOneToOne: false
      referencedRelation: "clientes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tubos_de_clientes_cliente_id_fkey"
      columns: ["propietario_id"]
isOneToOne: false
      referencedRelation: "v_cliente_publico"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tubos_de_clientes_cliente_id_fkey"
      columns: ["propietario_id"]
isOneToOne: false
      referencedRelation: "v_cliente_saldo"
      referencedColumns: ["cliente_id"]
    }
                  ]
                }
          }
          Functions: {
            "abrir_visita":
{ Args: { "p_cliente": string,"p_lat"?: number,"p_lng"?: number,"p_precision"?: number }; Returns: string
                           },
"actualizar_ph":
{ Args: { "p_fecha": string,"p_motivo"?: string,"p_tubo": string }; Returns: string
                           },
"actualizar_telefono_cliente":
{ Args: { "p_cliente": string,"p_telefono": string }; Returns: undefined
                           },
"alquiler_tubo_anio":
{ Args: { "p_anio": number,"p_tubo": string }; Returns: number
                           },
"alta_tubo":
{ Args: { "p_anio"?: number,"p_capacidad"?: string,"p_codigo": string,"p_estado"?: Database["public"]['Enums']["estado_tubo"],"p_gas": string,"p_idempotency"?: string,"p_material"?: string,"p_numero_grabado"?: string,"p_ph_ultima"?: string }; Returns: string
                           },
"alta_tubo_cliente":
{ Args: { "p_capacidad"?: string,"p_cliente": string,"p_confirmado"?: boolean,"p_estado"?: Database["public"]['Enums']["estado_tubo"],"p_gas": string,"p_idempotency"?: string,"p_numero"?: string,"p_ph_ultima"?: string }; Returns: Json
                           },
"anular_pago":
{ Args: { "p_motivo": string,"p_pago": string }; Returns: undefined
                           },
"aplicar_pago":
{ Args: { "p_pago": string }; Returns: undefined
                           },
"armar_tanda":
{ Args: { "p_destino"?: string,"p_tipo": Database["public"]['Enums']["tipo_tanda"],"p_vuelta_estimada"?: string }; Returns: string
                           },
"avisos":
{ Args: Record<PropertyKey, never>; Returns: {
              "cliente": string,"cliente_id": string,"codigo": string,"detalle": string,"dias": number,"en_recorrido": boolean,"fecha": string,"monto": number,"ref_id": string,"telefono": string,"tipo": string,"tubo_id": string
            }[]
                           },
"borrar_factura":
{ Args: { "p_factura": string,"p_motivo": string }; Returns: undefined
                           },
"borrar_tanda_vacia":
{ Args: { "p_id": string }; Returns: undefined
                           },
"buscar_tubo":
{ Args: { "p_texto": string }; Returns: {
              "capacidad": string | null,
"cliente_id": string | null,
"cliente_nombre": string | null,
"codigo": string,
"estado": Database["public"]['Enums']["estado_tubo"],
"gas": string,
"id": string,
"numero_grabado": string | null,
"ph_vence": string | null,
"propietario_id": string | null,
"propietario_nombre": string | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "v_tubo_publico"
        isOneToOne: false
        isSetofReturn: true
      } },
"cambiar_propietario":
{ Args: { "p_cliente"?: string,"p_tubo": string }; Returns: undefined
                           },
"cargos_acarreo":
{ Args: { "p_anio": number,"p_mes": number }; Returns: {
              "cliente": string,"cliente_id": string,"codigo": string,"fecha": string,"gas": string,"movimiento_id": string,"precio": number,"remito_numero": number,"tubo_id": string
            }[]
                           },
"cargos_alquiler":
{ Args: { "p_anio": number,"p_hoy"?: string,"p_mes": number }; Returns: {
              "cliente": string,"cliente_id": string,"codigo": string,"cumplido": string,"desde": string,"dias": number,"estadia_id": string,"gas": string,"hasta": string,"importe": number,"mes_numero": number,"precio": number,"tubo_id": string
            }[]
                           },
"cerrar_jornada":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"cerrar_visita":
{ Args: { "p_firma_path"?: string,"p_firmante"?: string,"p_visita": string }; Returns: string
                           },
"cobro_mes":
{ Args: { "p_anio": number,"p_hoy"?: string,"p_mes": number }; Returns: Json
                           },
"completar_clientes":
{ Args: { "p_filas": Json }; Returns: number
                           },
"condicion_cliente":
{ Args: { "p_cliente": string,"p_dia": string }; Returns: {
              "paga": boolean,"propio": number
            }[]
                           },
"confirmar_pago":
{ Args: { "p_pago": string }; Returns: undefined
                           },
"crear_cliente_rapido":
{ Args: { "p_nombre": string,"p_telefono"?: string }; Returns: string
                           },
"datos_negocio":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"datos_remito":
{ Args: { "p_remito": string }; Returns: Json
                           },
"dentro_de_argentina":
{ Args: { "p_lat": number,"p_lng": number }; Returns: boolean
                           },
"detalle_remito":
{ Args: { "p_remito": string }; Returns: Json
                           },
"detalle_visita":
{ Args: { "p_visita": string }; Returns: Json
                           },
"es_duenio":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"es_empleado_activo":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"es_usuario_activo":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"estado_camion":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"fecha_ar":
{ Args: { "p_instante": string }; Returns: string
                           },
"guardar_pdf_remito":
{ Args: { "p_pdf_path": string,"p_remito": string }; Returns: undefined
                           },
"hoy_ar":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"importar_clientes":
{ Args: { "p_filas": Json }; Returns: Json
                           },
"llenos_para_entregar":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"marcar_avisos_vistos":
{ Args: { "p_claves": (string)[] }; Returns: undefined
                           },
"marcar_parada":
{ Args: { "p_hecha": boolean,"p_id": string }; Returns: undefined
                           },
"nombre_duenio":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"normalizar_nombre_cliente":
{ Args: { "p": string }; Returns: string
                           },
"ordenar_paradas":
{ Args: { "p_ids": (string)[] }; Returns: undefined
                           },
"plazos_prueba":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"posponer_aviso":
{ Args: { "p_dias"?: number,"p_tubo": string }; Returns: undefined
                           },
"precio_vigente":
{ Args: { "p_capacidad"?: string,"p_concepto": string,"p_dia": string,"p_gas"?: string }; Returns: number
                           },
"quitar_de_visita":
{ Args: { "p_tubo": string,"p_visita": string }; Returns: Json
                           },
"quitar_parada":
{ Args: { "p_id": string }; Returns: undefined
                           },
"reaplicar_cliente":
{ Args: { "p_cliente": string }; Returns: undefined
                           },
"rechazar_pago":
{ Args: { "p_motivo": string,"p_pago": string }; Returns: undefined
                           },
"registrar_movimiento":
{ Args: { "p_certificado_path"?: string,"p_cliente"?: string,"p_confirmado"?: boolean,"p_idempotency"?: string,"p_lat"?: number,"p_lng"?: number,"p_notas"?: string,"p_ph_nueva"?: string,"p_precision"?: number,"p_tanda"?: string,"p_tipo": Database["public"]['Enums']["tipo_movimiento"],"p_tubo": string,"p_visita"?: string }; Returns: Json
                           },
"registrar_pago":
{ Args: { "p_cheque_fecha_cobro"?: string,"p_cliente": string,"p_comprobante_path"?: string,"p_factura_elegida"?: string,"p_fecha"?: string,"p_idempotency"?: string,"p_importe": number,"p_medio": Database["public"]['Enums']["medio_pago"],"p_notas"?: string }; Returns: string
                           },
"retirar_lleno":
{ Args: { "p_cliente"?: string,"p_confirmado"?: boolean,"p_idempotency"?: string,"p_lat"?: number,"p_lng"?: number,"p_precision"?: number,"p_tubo": string,"p_visita"?: string }; Returns: Json
                           },
"sumar_parada":
{ Args: { "p_cliente": string,"p_pedido"?: string }; Returns: string
                           },
"tanda_salio":
{ Args: { "p_fecha"?: string,"p_id": string }; Returns: undefined
                           },
"tubos_en_camion":
{ Args: { "p_usuario": string }; Returns: {
              "capacidad": string,"cliente": string,"codigo": string,"gas": string,"lleno": boolean,"subio_en": string,"tubo_id": string
            }[]
                           }
          }
          Enums: {
            "estado_pago": "confirmado"|"a_confirmar"|"rechazado"|"anulado","estado_tanda": "armando"|"afuera"|"volvio","estado_tubo": "galpon_lleno"|"galpon_vacio"|"cliente"|"camion"|"recarga"|"prueba"|"baja","medio_pago": "efectivo"|"transferencia"|"cheque"|"otro","rol_usuario": "duenio"|"empleado","tipo_movimiento": "alta"|"entrega"|"retiro"|"carga_camion"|"descarga_camion"|"envio_recarga"|"vuelta_recarga"|"envio_prueba"|"vuelta_prueba"|"baja"|"ajuste","tipo_tanda": "recarga"|"prueba"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "estado_pago": ["confirmado", "a_confirmar", "rechazado", "anulado"],"estado_tanda": ["armando", "afuera", "volvio"],"estado_tubo": ["galpon_lleno", "galpon_vacio", "cliente", "camion", "recarga", "prueba", "baja"],"medio_pago": ["efectivo", "transferencia", "cheque", "otro"],"rol_usuario": ["duenio", "empleado"],"tipo_movimiento": ["alta", "entrega", "retiro", "carga_camion", "descarga_camion", "envio_recarga", "vuelta_recarga", "envio_prueba", "vuelta_prueba", "baja", "ajuste"],"tipo_tanda": ["recarga", "prueba"]
          }
        }
} as const
