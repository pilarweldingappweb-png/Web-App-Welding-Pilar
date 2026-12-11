/**
 * Crea (o deja al día) los usuarios de prueba del dueño y del empleado.
 *   node --env-file=.env.local scripts/usuarios-prueba.ts
 * Quedan marcados con app_metadata.prueba = true: los borra supabase/limpiar-datos-prueba.sql.
 * Las contraseñas salen de PRUEBA_CONTRASENA_DUENIO y PRUEBA_CONTRASENA_EMPLEADO (nunca se muestran).
 */
import { createClient } from "@supabase/supabase-js";

const DOMINIO = "usuarios.weldingpilar.com.ar";

export const USUARIOS_PRUEBA = [
  { usuario: "duenio-prueba", nombre: "Rubén Prueba", rol: "duenio", variable: "PRUEBA_CONTRASENA_DUENIO" },
  { usuario: "empleado-prueba", nombre: "César Prueba", rol: "empleado", variable: "PRUEBA_CONTRASENA_EMPLEADO" },
] as const;

function exigir(nombre: string): string {
  const valor = process.env[nombre];
  if (!valor) {
    console.error(`Falta ${nombre} en .env.local`);
    process.exit(1);
  }
  return valor;
}

const admin = createClient(exigir("NEXT_PUBLIC_SUPABASE_URL"), exigir("SUPABASE_SERVICE_ROLE_KEY"), {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function buscarPorMail(mail: string): Promise<string | null> {
  for (let pagina = 1; pagina < 50; pagina++) {
    const { data, error } = await admin.auth.admin.listUsers({ page: pagina, perPage: 200 });
    if (error) throw error;
    const encontrado = data.users.find((u) => u.email === mail);
    if (encontrado) return encontrado.id;
    if (data.users.length < 200) return null;
  }
  return null;
}

for (const u of USUARIOS_PRUEBA) {
  const mail = `${u.usuario}@${DOMINIO}`;
  const contrasena = exigir(u.variable);
  let id = await buscarPorMail(mail);
  if (id) {
    const { error } = await admin.auth.admin.updateUserById(id, {
      password: contrasena,
      ban_duration: "none",
      app_metadata: { rol: u.rol, prueba: true },
    });
    if (error) throw error;
  } else {
    const { data, error } = await admin.auth.admin.createUser({
      email: mail,
      password: contrasena,
      email_confirm: true,
      user_metadata: { nombre: u.nombre },
      app_metadata: { rol: u.rol, prueba: true },
    });
    if (error || !data.user) throw error ?? new Error("No se pudo crear el usuario");
    id = data.user.id;
  }
  const { error } = await admin
    .from("profiles")
    .upsert({ id, nombre: u.nombre, usuario: u.rol === "empleado" ? u.usuario : null, rol: u.rol, activo: true });
  if (error) throw error;
  console.log(`✓ ${u.usuario} (${u.rol})`);
}
