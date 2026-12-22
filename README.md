# Cycle

A private period and cycle tracker. Log your period, see when the next one is due, and spot patterns in how you feel. Installs on your phone's home screen and works offline.

<p>
  <img src="docs/screenshots/2-today.png" width="240" alt="Today screen with cycle ring">
  <img src="docs/screenshots/5-calendar.png" width="240" alt="Calendar with period, fertile window and ovulation">
  <img src="docs/screenshots/6-insights.png" width="240" alt="Insights: averages, cycle history and symptoms">
</p>

## What it does

- **Quick start:** enter when your last period started and your usual cycle and period lengths.
- **Today:** a cycle ring with your cycle day, days until your next period (or how late it is), and the current phase.
- **One tap logging:** "My period started today", then "Period ended today" or "Ended yesterday".
- **Calendar:** logged periods, predicted periods, fertile window and estimated ovulation. Tap any day to mark it as a period day or fix a past one.
- **Daily log:** flow (spotting to heavy), mood, symptoms and a note.
- **Predictions that learn:** averages your last 6 cycles; gaps over 60 days (a missed log) are ignored.
- **Insights:** average cycle and period length, shortest and longest cycle, regular or irregular, cycle history and most common symptoms.
- **Privacy:** no account, no server, no tracking. Data lives only in the browser's local storage on your phone. Optional 4-digit PIN screen, which locks again when you leave the app.
- **Backup and restore** as a JSON file, and **delete all data** in one step.
- **Light, dark or automatic theme.** Option to hide the fertile window.

Predictions are estimates. They are not birth control and not medical advice.

## How predictions work

- Next period = last period start + your average cycle length (settings until you have a full cycle logged).
- Ovulation = next period − 14 days (the luteal phase). Fertile window = 5 days before ovulation to 1 day after.
- A cycle counts as regular when your recent cycles (at least 3) vary by 7 days or less.

## Stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Vitest. Same setup as the habit tracker and expense splitter, deploys as a static site on Vercel.

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
```

## Checks

```bash
npm test           # cycle, prediction, logging and backup logic
npm run check-types
npm run build
```

## Ideas for later

Reminders before a period is due, pill and contraception tracking, basal temperature and ovulation test logs, pregnancy mode, optional encrypted sync between devices, partner sharing, and export as a PDF for a doctor.
