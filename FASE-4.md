# Marketplace local · Fase 4

Descomprime este ZIP en la raíz de la aplicación de la Fase 3, donde se encuentra package.json. Si personalizaste el catálogo, el layout, globals.css o src/proxy.ts, integra tus cambios al combinar los archivos. Mantén los paquetes y .env.local que ya usa la Fase 3.

## Supabase

Esta entrega usa marketplace_fase2.sql y la función pública checkout(p_store,p_address,p_method,p_items,p_key). Si ese esquema ya está instalado, no hay migraciones que ejecutar. El registro crea el perfil mediante el trigger marketplace_new_user. La página Mi perfil guarda el WhatsApp y una o más direcciones. El cliente confirma el pedido con su sesión y una clave de intento reproducible. Supabase guarda las líneas, descuenta el inventario y calcula los importes dentro de una transacción.

En Authentication → Sign In / Providers, activa Email y el registro de usuarios. En URL Configuration configura el Site URL de producción y autoriza las rutas de retorno de tu aplicación (por ejemplo http://localhost:3000/auth/callback** y la ruta equivalente de tu dominio HTTPS en Vercel). Con confirmación por correo, conserva una plantilla que enlace a {{ .ConfirmationURL }}. Abre el correo en el mismo navegador donde iniciaste el registro para completar el intercambio de código. Si ya confirmaste en otro dispositivo, inicia sesión con correo y contraseña.

Los pagos se leen de store_payment_methods por tienda. Configura recipient_name, account_or_key e instructions para los métodos activos. El método bank_transfer se presenta como Bancolombia. Los otros códigos son nequi, daviplata y cash. Antes de recibir pedidos reales, reemplaza los datos ficticios de la Fase 2 y configura stores.whatsapp_phone con indicativo y solo dígitos. La clave del cliente es NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.

## Prueba del recorrido

1. Ejecuta npm run dev. Agrega un producto, recarga y abre Ver carrito. Intenta agregar uno de otra tienda. Cancelar conserva el primero y aceptar empieza el nuevo pedido.
2. Abre el checkout sin sesión. Registra una cuenta, confirma el correo si corresponde e inicia sesión. Volverás a /cart. En Mi perfil guarda nombre, WhatsApp y dirección. Puedes agregar otra dirección para verificar el selector.
3. Confirma un pedido de prueba. Comprueba que el recibo coincide con orders y order_items, que el total incluye domicilio y que disminuyó el stock. Usa el enlace del recibo para abrir WhatsApp y revisar el mensaje antes de enviarlo.
4. Prueba efectivo y un método de transferencia. Solo la transferencia muestra titular y cuenta. Desde Mi perfil puedes volver a abrir el comprobante.
5. Reduce el stock desde el panel de tu tienda de prueba antes de confirmar otro pedido. La función debe rechazar una cantidad superior a la disponible. Actualiza las existencias y ajusta el carrito.

Para compilar, ejecuta npm run build en tu proyecto de la Fase 3 con sus dependencias instaladas.
