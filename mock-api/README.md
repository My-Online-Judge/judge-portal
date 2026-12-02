# Lightweight portal demo

This read-only server serves the production UI from `dist/` and a small in-memory API on the same origin. It exists for reviewing the portal without starting PostgreSQL, Redis, the gateway, identity, problem, submission or judge-worker services.

```bash
VITE_API_BASE_URL=/api/v1 npm run build-only
npm run serve:demo
```

Open <http://localhost:4174>. The Node heap is capped at 128 MiB. Demo data resets when the process stops. Problem and contest browsing, problem statements, contest standings and language lists have sample data. Sign-in, code judging, admin writes and persistence are disabled; write requests return HTTP 501.

To stop it, press `Ctrl+C` in the terminal running the server.
