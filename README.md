<div align="center">

# 🧠 Sinapse

**A desktop hub of educational minigames that adapts to you.**

Short daily games across 8 subjects, with difficulty that follows your skill and spaced repetition that brings back what you missed.

[![Download](https://img.shields.io/badge/Download-Windows%20installer-2ea44f?style=for-the-badge&logo=windows)](https://github.com/arthguimaraes/app-sinapse/releases/latest/download/sinapse-installer.exe)

![Electron](https://img.shields.io/badge/Electron-47848F?logo=electron&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_4-06B6D4?logo=tailwindcss&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?logo=sqlite&logoColor=white)

</div>

> [!NOTE]
> The app's interface and content are in **Brazilian Portuguese**.

---

## ✨ Features

- **31 minigames in 8 subjects.** Math, geography, chemistry, history, science, English, Portuguese and computing.
- **Adaptive difficulty.** You and every question have a rating, Elo-style. Win and the next one gets harder; miss and it eases off.
- **Spaced repetition.** Questions you miss come back a few rounds later, until they stick.
- **Generated content.** Questions are built from open datasets (countries, elements, stars, species, historical events, dictionaries), not written by hand.
- **Daily routine.** A daily challenge, a daily goal, a streak counter and a curiosity of the day.
- **Progress you can see.** Your skill network on the home screen, levels and XP, and a profile with your rating per subject.
- **Learn mode.** Short study cards on geography, math, chemistry and Portuguese.
- **Local and private.** Everything runs on your machine. Your progress lives in a local SQLite database, with a daily backup.

## 🎮 Games

| Subject | Games |
| --- | --- |
| 🔢 Math | Nerdle, Contra o relógio |
| 🌍 Geography | Flagle, Contorno, Globo, Clique no mapa, Qual país?, Caminho de fronteiras |
| ⚗️ Chemistry | Elementle, Qual elemento? |
| 📜 History | Linha do tempo, Que século foi?, Quem veio antes? |
| 🔭 Science | Astrodle, Classifique, Qual astro? |
| 🇬🇧 English | Tempos verbais, Vocabulário, Termo EN |
| 📝 Portuguese | Termo, Dueto, Quarteto |
| 💻 Computing | Bits e bases, Porta lógica, Qual é o resultado? |

Plus **Conexões**, a mixed session, practice by subject and the daily challenge.

## 📥 Install

1. Download **[sinapse-installer.exe](https://github.com/arthguimaraes/app-sinapse/releases/latest)** from the latest release.
2. Run it and pick the install folder.
3. Open **Sinapse** from the Start menu.

> [!TIP]
> The installer is not code-signed, so Windows SmartScreen may warn you the first time. Click **More info → Run anyway**.

Windows 10/11 (x64) only. No Python or Node needed: the installer bundles everything.

## 🕹️ How to use

1. On first launch, type your name and pick an avatar.
2. The **home screen** shows today's goal, your focus subject (the one with the lowest rating) and your skill network. Press **Jogar agora** to start a mixed session.
3. Open **Jogos** to pick a specific game or train one subject.
4. After each session, the summary shows what you got right, the XP you earned and how your ratings moved.
5. Check **Curiosidades** for the fact of the day and **Perfil** for your full progress.

Your data is stored in `%APPDATA%\Sinapse\sinapse.db`. A daily backup (last 7 days) is kept in `%APPDATA%\Sinapse\backups`.

## 🛠️ Development

Requirements: Windows, Python 3.12 (via the `py` launcher) and Node.js LTS.

```powershell
npm run setup   # once: installs backend and frontend dependencies
npm run dev     # starts backend, frontend and the app window, with hot reload
npm run build   # builds the frontend
npm start       # opens the app with the built frontend (faster)
npm test        # pytest, type check and Vitest
npm run dist    # builds the Windows installer into build/instalador
```

`SINAPSE_DATA_DIR` changes the database folder (the tests use it).

### Project layout

```
backend/    FastAPI + SQLAlchemy + Alembic. Question generators, ratings, history.
  app/data/   datasets the questions are built from
  scripts/    scripts that rebuild those datasets
frontend/   React 19 + Vite + Tailwind 4. All screens and games.
electron/   desktop shell and the PyInstaller packaging script
docs/       SINAPSE.md, the full spec
```

### Database migrations

After changing `backend/app/models.py`:

```powershell
cd backend
.venv\Scripts\python -m alembic revision --autogenerate -m "description"
```

### Restoring a backup

Close the app, delete `sinapse.db-wal` and `sinapse.db-shm` if they exist, then copy the backup over `sinapse.db`.

## 📚 Data sources

The files in `backend/app/data` are built by the scripts in `backend/scripts`.

| Dataset | Sources |
| --- | --- |
| Countries, flags, outlines | [world-countries](https://github.com/mledoze/countries) (ODbL 1.0, also applies to the derived data), Natural Earth (public domain), Wikidata (CC0), Unicode CLDR (Unicode License v3) |
| Globe relief and rivers | Natural Earth (public domain) |
| Chemical elements | PubChem, Wikidata (CC0) |
| Stars and planets | NASA/JPL |
| Living things | GBIF (CC BY 4.0), Wikidata (CC0) |
| English | FreeDict eng-por (GPL 2+), [FrequencyWords](https://github.com/hermitdave/FrequencyWords) (CC BY-SA 4.0), [dwyl/english-words](https://github.com/dwyl/english-words) (Unlicense) |
| Historical events | Wikidata (CC0), curated in `scripts/build_events.py` |
| Portuguese words | [fserb/pt-br](https://github.com/fserb/pt-br), © 2021 Fernando Serboncini (MIT) |
| Learn mode texts | Portuguese Wikipedia and Wiktionary (CC BY-SA 4.0, also applies to the adapted texts) |
