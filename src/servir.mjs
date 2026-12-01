// Prévia local: node src/servir.mjs  ->  http://localhost:4173
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const porta = Number(process.env.PORT) || 4173;
const tipos = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.xml': 'application/xml', '.txt': 'text/plain' };

createServer(async (pedido, resposta) => {
  try {
    let caminho = decodeURIComponent(new URL(pedido.url, 'http://localhost').pathname);
    if (caminho.endsWith('/')) caminho += 'index.html';
    const arquivo = path.join(dist, caminho);
    if (!arquivo.startsWith(dist + path.sep)) throw new Error('fora da pasta');
    const dados = await readFile(arquivo);
    resposta.writeHead(200, { 'Content-Type': tipos[path.extname(arquivo)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    resposta.end(dados);
  } catch {
    const pagina = await readFile(path.join(dist, '404.html')).catch(() => 'Não encontrado');
    resposta.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    resposta.end(pagina);
  }
}).listen(porta, '127.0.0.1', () => console.log(`Prévia em http://localhost:${porta}`));
