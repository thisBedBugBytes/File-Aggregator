# File-Aggregator


A software engineering course project built around SOLID principles. The core idea: you have multiple Google Drive and Dropbox accounts across different logins, and you want to treat them as one unified storage pool. Upload a file and the system figures out where to put it based on available space. View, download, and delete across all accounts from one place.

There's also a Telegram bot that lets you ask questions about your stored documents — but with a deliberate privacy decision baked in (more on that below).

> **Note:** This is an experimental project, not production-ready. Running it locally requires setting up OAuth credentials for Google Drive, Dropbox, and Gemini.

---

## What it does

- Connects multiple Google Drive and/or Dropbox accounts (across different logins)
- Optimizes uploads based on available space across all connected accounts
- Unified view, download, and delete across all storage
- Telegram bot with document Q&A powered by Gemini Pro + Pinecone RAG

---

## The RAG architecture (and why it's built this way)

The document Q&A feature uses Retrieval-Augmented Generation, but with a privacy-first approach: **raw text is never stored in Pinecone**.

Instead, Pinecone stores only metadata pointers:
- **PDFs** — chunked by page; metadata stores the page number and file reference
- **CSVs** — chunked by row ranges; metadata stores the row range (e.g. rows 50–100)
- **Docs** — chunked by paragraph; metadata stores the paragraph index

When a query comes in, the relevant chunk metadata is retrieved from Pinecone, the actual text is pulled on-demand from the file in storage, and then sent to Gemini Pro for answering. Nothing sensitive sits in the vector database.

This was a conscious design choice: the point of the aggregator is to be a neutral wrapper over your existing storage, not to duplicate your data somewhere else.

---

## Tech stack

- **Backend:** Node.js + Express
- **Web frontend:** EJS templates
- **Storage APIs:** Google Drive API, Dropbox API
- **Bot:** Telegram Bot API
- **LLM:** Gemini Pro
- **Vector DB:** Pinecone
- **Auth:** OAuth 2.0 (Google + Dropbox)

---

## Design

This project was built with SOLID principles as a core constraint — it was the main academic goal of the software engineering course it was made for. The service, controller, and route layers are separated accordingly.

---

## Project structure

- `routes` — Express API endpoints.
- `controllers` — Authentication controller logic.
- `services` — Google Drive and Dropbox storage integrations.
- `tokens` — OAuth token collection, refresh, and management.
- `files` — File and chunk handling.
- `scripts` — Firebase setup, authentication, and metadata helpers.
- `views` — EJS pages rendered by the app.

## Related repos

- Android app: *[https://github.com/thisBedBugBytes/File-Aggregator-Mobile]*
- Telegram bot: *[https://github.com/thisBedBugBytes/File-Aggregator-Telegram-Bot]*

---

## Running locally

You'll need to set up credentials for:
- Google Cloud Console (Drive API + OAuth)
- Dropbox developer portal
- Gemini API key
- Pinecone API key + index
- Telegram bot token (via BotFather)

Create a `.env` file with these values (see `.env.example`). Then:

```bash
npm install
node index.js
```

This is an academic project, so rough edges can be expected.
