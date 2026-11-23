# SPECTR Workspace

A personal workspace for projects, learning, coding, résumés and an optional AI assistant. Each installation has its own workspace password, data and provider configuration.

## First run on a laptop

1. Install Node.js 22.13 or later. Download and extract the source, or clone this repository. Open a terminal in the directory containing package.json.
2. Run the following commands, one at a time.

   ```sh
   npm ci
   npm run setup
   ```

3. Give your workspace a name and a password of at least 16 characters. Choose **local** storage and **skip** for AI to try the workspace with no accounts or API keys. Open the local address printed by the terminal and sign in. Keep the terminal running.
4. For later sessions run `npm start` in the same directory. To use the browser setup wizard instead, run `npm start` on a fresh installation and enter the one-time code printed in your terminal.

## Optional services

Open [the setup guide](setup/Getting-started.html) locally in your browser for detailed instructions.

- **AI**. Choose your own Groq, Cloudflare Workers AI or locally installed Ollama model. Provider accounts and quotas belong to each owner.
- **Cloud storage**. Use your own dedicated Supabase project and confirmed Auth user. Create the private bucket and follow the SQL instructions in the guide. The project database password, Auth user's password and SPECTR workspace password serve different purposes.
- **Sandbox**. On Windows start Docker Desktop with Linux containers and run `Setup-Sandbox.cmd`. Ordinary workspace features can run without Docker.
- **Android**. The repository includes Android source and a manually triggered debug APK workflow. Connecting a phone independently of the laptop requires a separately hosted workspace. Each owner supplies their own server address.

## Before updating or sharing

Keep your existing installation and its backups private. Back up the workspace before replacing code. Publish reviewed source files only. Keep credentials, data directories, chat exports and personal documents out of Git.

Run `npm run check` and `npm test` to verify the source. A public source repository does not provision hosting or copy your private workspace to another installation.

Created by Taher Saifee. See [LICENSE](LICENSE), [NOTICE](NOTICE) and [third-party notices](THIRD-PARTY-NOTICES.md).
