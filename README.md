# TikTok LIVE Stats para OBS

Panel gris (estilo OBS) en tiempo real de un LIVE de TikTok, pensado como **dock de navegador personalizado** en OBS (o como fuente de navegador).

Muestra: **Tiempo en vivo · Viewers · Pico · Promedio de viewers · Entradas totales · Likes · Comentarios · Compartidos · Seguidores · Diamantes**, y un "+N ❤️" junto a Likes cada vez que entran likes nuevos.

## Subirlo a la nube (Render, gratis)

1. Entra a https://render.com e inicia sesión con GitHub.
2. **New → Web Service** → elige este repositorio (o **New → Blueprint**, que usa `render.yaml` y ya trae todo configurado).
3. Configura:
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `node server.js`
   - **Instance Type:** Free
4. **Deploy**. Te dará un link como `https://tu-servicio.onrender.com`.

## Cómo se usa (igual que TikTok-Chat-Reader)

1. Abre `https://tu-servicio.onrender.com/`
2. Escribe tu @usuario y dale **Conectar**: verás tus estadísticas en la vista previa.
3. Dale **Generar URL para OBS** y **Copiar**.
4. En OBS: **Docks → Custom Browser Docks…** (Paneles → Paneles de navegador personalizados), ponle un nombre y pega el enlace. Ejemplo:

```
https://tiktok-stats-obs.onrender.com/panel?user=delaztv
```

Puedes dejarlo puesto siempre: cuando entres en LIVE empieza a contar solo.

Para probar cómo se ve sin estar en LIVE agrega `&demo=1` (y `&demo=1&resumen=1` para ver la tarjeta de resumen).

Al terminar el LIVE el panel muestra una **tarjeta de resumen** con los números completos (duración, pico, promedio, entradas, seguidores, likes, comentarios, compartidos, regalos y diamantes). Se cierra con la ✕ o sola cuando empiezas otro LIVE.

### Opciones extra del enlace (opcionales)

| Opción | Qué hace |
|---|---|
| `&tam=18` | Tamaño de letra |
| `&fondo=0` | Fondo transparente (para usarlo como fuente en la escena) |
| `&demo=1` | Datos de prueba |

### Otras vistas

- Panel: `/panel?user=DELAZTV`
- Estado del servidor (datos crudos): `/estado`
- Barra simple (Viewers, Likes, Earned Diamonds): `/barra?user=DELAZTV`
- Solo viewers: `/viewers?user=DELAZTV`
- Reiniciar contadores: `/reset?user=DELAZTV`

## Usarlo en tu PC (sin nube)

Instala Node.js LTS, abre `INICIAR.bat` y usa `http://localhost:8080/` (misma página para conectar y generar el URL).

## Notas

- Solo cuenta mientras el usuario está **en LIVE**. Los contadores se reinician solos al terminar el LIVE.
- En el plan gratis, Render apaga el servicio tras 15 min sin uso; al abrir OBS puede tardar ~1 minuto en despertar. Con el panel abierto se mantiene encendido.
- TikTok a veces bloquea conexiones desde servidores en la nube. Si en Render se queda en 0 estando en LIVE, usa la versión local (`INICIAR.bat`).
- Seguidores, compartidos, comentarios y diamantes cuentan desde que el servidor se conectó al LIVE.
