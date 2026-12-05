// Overlay de estadísticas de TikTok LIVE para OBS (Viewers, Likes, Earned Diamonds)
// Funciona en tu PC o en la nube (Render). Usa la misma librería que tiktok-chat-reader.zerody.one
//
// Enlaces:
//   /                       página para conectar y generar el URL
//   /panel?user=DELAZTV     panel completo (azul)
//   /barra?user=DELAZTV     barra simple (Viewers, Likes, Diamonds)
//   /viewers?user=DELAZTV   solo viewers
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebcastPushConnection } from 'tiktok-live-connector/legacy';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let config = {};
try { config = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8')); } catch {}

const USUARIO_DEFECTO = limpiar(process.env.TIKTOK_USER || config.usuarioTikTok || '');
const PUERTO = Number(process.env.PORT) || Number(config.puerto) || 8080;
const REINTENTO_MS = (Number(config.reintentarCadaSegundos) || 30) * 1000;
const CERRAR_SIN_CLIENTES_MS = 5 * 60 * 1000; // suelta la conexión si nadie mira en 5 min

function limpiar(u) {
    return String(u || '').replace(/^@/, '').trim().toLowerCase().replace(/[^a-z0-9._]/g, '');
}

// ---------- Una "sala" por usuario de TikTok ----------
const salas = new Map();

function obtenerSala(usuario) {
    if (salas.has(usuario)) return salas.get(usuario);
    const sala = {
        usuario,
        stats: nuevasStats(),
        clientes: new Set(),
        conexion: null,
        reintento: null,
        cierre: null,
    };
    salas.set(usuario, sala);
    conectar(sala);
    return sala;
}

function nuevasStats() {
    return {
        viewers: 0, pico: 0, likes: 0, compartidos: 0, seguidores: 0,
        comentarios: 0, diamonds: 0, inicio: null, conectado: false, ultimo: null,
    };
}

function nombre(d) {
    return String(d.nickname || d.uniqueId || 'Alguien').slice(0, 40);
}

function evento(sala, tipo, texto) {
    sala.stats.ultimo = { tipo, texto, t: Date.now() };
}

function enviar(sala) {
    const data = `data: ${JSON.stringify(sala.stats)}\n\n`;
    for (const res of sala.clientes) res.write(data);
}

function programarReintento(sala) {
    clearTimeout(sala.reintento);
    if (!salas.has(sala.usuario)) return;
    sala.reintento = setTimeout(() => conectar(sala), REINTENTO_MS);
}

function cerrarSala(sala) {
    clearTimeout(sala.reintento);
    clearTimeout(sala.cierre);
    if (sala.conexion) {
        sala.conexion.removeAllListeners();
        try { sala.conexion.disconnect(); } catch {}
    }
    salas.delete(sala.usuario);
    console.log(`Sala de @${sala.usuario} cerrada (nadie la estaba viendo).`);
}

function conectar(sala) {
    if (!salas.has(sala.usuario)) return;
    if (sala.conexion) {
        sala.conexion.removeAllListeners();
        try { sala.conexion.disconnect(); } catch {}
    }

    const c = new WebcastPushConnection(sala.usuario, { enableExtendedGiftInfo: false });
    sala.conexion = c;

    c.on('roomUser', (d) => {
        if (typeof d.viewerCount === 'number') {
            sala.stats.viewers = d.viewerCount;
            sala.stats.pico = Math.max(sala.stats.pico, d.viewerCount);
            enviar(sala);
        }
    });

    c.on('like', (d) => {
        if (typeof d.totalLikeCount === 'number') { sala.stats.likes = d.totalLikeCount; enviar(sala); }
    });

    c.on('chat', () => { sala.stats.comentarios++; enviar(sala); });

    c.on('follow', (d) => {
        sala.stats.seguidores++;
        evento(sala, 'follow', `Último seguidor: ${nombre(d)}`);
        enviar(sala);
    });

    c.on('share', (d) => {
        sala.stats.compartidos++;
        evento(sala, 'share', `Compartió el LIVE: ${nombre(d)}`);
        enviar(sala);
    });

    c.on('gift', (d) => {
        // Regalos en racha (giftType 1): se cuentan solo al terminar la racha
        if (d.giftType === 1 && !d.repeatEnd) return;
        const cantidad = Number(d.repeatCount) || 1;
        const total = (Number(d.diamondCount) || 0) * cantidad;
        sala.stats.diamonds += total;
        const regalo = d.giftName || 'un regalo';
        evento(sala, 'gift', `Último regalo: ${nombre(d)} mandó ${cantidad > 1 ? cantidad + 'x ' : ''}${regalo} (${total} 💎)`);
        enviar(sala);
    });

    c.on('streamEnd', () => {
        console.log(`@${sala.usuario}: el LIVE terminó. Los contadores se reinician en el próximo LIVE.`);
        sala.stats = nuevasStats();
        enviar(sala);
        programarReintento(sala);
    });

    c.on('disconnected', () => {
        sala.stats.conectado = false;
        enviar(sala);
        programarReintento(sala);
    });

    c.connect()
        .then((state) => {
            console.log(`✅ Conectado al LIVE de @${sala.usuario} (sala ${state.roomId})`);
            const info = state.roomInfo || {};
            const v = Number(info.user_count ?? 0);
            const l = Number(info.like_count ?? info.stats?.like_count ?? 0);
            if (v) { sala.stats.viewers = v; sala.stats.pico = Math.max(sala.stats.pico, v); }
            if (l) sala.stats.likes = l;
            // Hora de inicio del LIVE (si TikTok la manda); si no, desde que nos conectamos
            const creado = Number(info.create_time ?? info.createTime ?? 0);
            if (!sala.stats.inicio) sala.stats.inicio = creado > 1e9 ? creado * 1000 : Date.now();
            sala.stats.conectado = true;
            enviar(sala);
        })
        .catch((err) => {
            console.log(`⏳ @${sala.usuario} no está en LIVE (o falló la conexión). Reintento en ${REINTENTO_MS / 1000}s.`);
            console.log('   Detalle:', String(err?.message || err));
            sala.stats.conectado = false;
            enviar(sala);
            programarReintento(sala);
        });
}

// ---------- Servidor web ----------
const paginas = { '/': 'inicio.html', '/panel': 'panel.html', '/barra': 'overlay.html', '/viewers': 'viewers.html' };

const servidor = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const usuario = limpiar(url.searchParams.get('user')) || USUARIO_DEFECTO;

    // Mantiene despierto el servidor en Render mientras OBS tenga el overlay abierto
    if (url.pathname === '/ping') {
        res.writeHead(204, { 'Cache-Control': 'no-store' });
        res.end();
        return;
    }

    if (url.pathname === '/eventos') {
        if (!usuario) { res.writeHead(400); res.end('Falta ?user='); return; }
        const sala = obtenerSala(usuario);
        clearTimeout(sala.cierre);
        res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            Connection: 'keep-alive',
            'X-Accel-Buffering': 'no',
        });
        res.write(`data: ${JSON.stringify(sala.stats)}\n\n`);
        sala.clientes.add(res);
        req.on('close', () => {
            sala.clientes.delete(res);
            if (sala.clientes.size === 0) {
                sala.cierre = setTimeout(() => cerrarSala(sala), CERRAR_SIN_CLIENTES_MS);
            }
        });
        return;
    }

    if (url.pathname === '/reset') {
        const sala = salas.get(usuario);
        if (sala) { const ini = sala.stats.inicio, con = sala.stats.conectado; sala.stats = nuevasStats(); sala.stats.inicio = ini; sala.stats.conectado = con; enviar(sala); }
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(`Contadores de @${usuario} reiniciados a 0`);
        return;
    }

    const archivo = paginas[url.pathname];
    if (!archivo) { res.writeHead(404); res.end('No encontrado'); return; }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    fs.createReadStream(path.join(__dirname, 'public', archivo)).pipe(res);
});

servidor.listen(PUERTO, () => {
    const u = USUARIO_DEFECTO || 'TUUSUARIO';
    console.log('');
    console.log('==============================================');
    console.log('  Overlay de TikTok LIVE para OBS');
    console.log('  Pega en OBS (Fuente > Navegador):');
    console.log(`   Página para conectar: http://localhost:${PUERTO}/`);
    console.log(`   Panel completo: http://localhost:${PUERTO}/panel?user=${u}`);
    console.log(`   Barra simple:   http://localhost:${PUERTO}/barra?user=${u}`);
    console.log(`   Solo viewers:   http://localhost:${PUERTO}/viewers?user=${u}`);
    console.log('==============================================');
    console.log('');
});

// Mantener vivas las conexiones SSE
setInterval(() => {
    for (const sala of salas.values()) for (const res of sala.clientes) res.write(': ping\n\n');
}, 20000);
