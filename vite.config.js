import { appendFile, mkdir, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const csvPath = resolve('output/rsvps.csv');
const csvColumns = [
  'submitted_at',
  'name',
  'email',
  'attending',
  'guests',
  'dietary_requirements',
];

function csvCell(value) {
  const safeValue = String(value ?? '').replace(/^[=+\-@\t\r]/, "'$&");
  return `"${safeValue.replaceAll('"', '""')}"`;
}

function rsvpCsvEndpoint() {
  return {
    name: 'rsvp-csv-endpoint',
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        if (request.url?.split('?')[0] !== '/api/rsvp') return next();
        if (request.method !== 'POST') {
          response.writeHead(405, { Allow: 'POST' });
          response.end('Method not allowed');
          return;
        }

        try {
          let body = '';
          for await (const chunk of request) {
            body += chunk;
            if (Buffer.byteLength(body) > 20_000) {
              response.writeHead(413);
              response.end('Request too large');
              return;
            }
          }

          const data = JSON.parse(body);
          const name = String(data.name ?? '').trim();
          const email = String(data.email ?? '').trim();
          const attending = String(data.attending ?? '').trim();
          const guests = Number(data.guests);
          if (!name || !email || !['Yes', 'No'].includes(attending) || !Number.isInteger(guests) || guests < 1 || guests > 10) {
            response.writeHead(400, { 'Content-Type': 'application/json' });
            response.end(JSON.stringify({ error: 'Please provide valid RSVP details.' }));
            return;
          }

          await mkdir(resolve('output'), { recursive: true });
          let needsHeader = false;
          try {
            needsHeader = (await stat(csvPath)).size === 0;
          } catch {
            needsHeader = true;
          }

          const row = [
            new Date().toISOString(),
            name,
            email,
            attending,
            guests,
            String(data.dietary_requirements ?? '').trim(),
          ].map(csvCell).join(',');
          const header = needsHeader ? `${csvColumns.join(',')}\n` : '';
          await appendFile(csvPath, `${header}${row}\n`, 'utf8');

          response.writeHead(201, { 'Content-Type': 'application/json' });
          response.end(JSON.stringify({ saved: true }));
        } catch {
          response.writeHead(400, { 'Content-Type': 'application/json' });
          response.end(JSON.stringify({ error: 'Could not save this RSVP.' }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), rsvpCsvEndpoint()],
});
