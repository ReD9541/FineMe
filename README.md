# FinMe

"Finance for me": a budgeting app for Android, iPhone and the web, built with Expo and Firebase.

## What it does

- **Accounts:** bank, cash, card and other accounts, with balances, transfers between them and a primary account.
- **Transactions:** expenses, income and savings, each with a category, note and date. Search, filter and sort them.
- **Subscriptions:** add the ones that repeat weekly, monthly or yearly. Each payment is added when it is due, and Home lists the next ones.
- **Monthly limits:** set one for any expense category and see how much is used.
- **CSV:** export your transactions, or import them; ones you already have are skipped.
- **Reports:** totals for this month, the last 7, 30 or 90 days, or dates you choose.
- **Sign-in:** email and password, with email verification and password reset.

Amounts show in Australian dollars unless you set another currency in Settings.

## Built with

TypeScript, React Native, Expo SDK 54 with Expo Router, Firebase Authentication and Cloud Firestore.

## Run it

You need Node.js and a Firebase project with email sign-in and Firestore turned on.

```bash
git clone https://github.com/ReD9541/FineMe.git
cd FineMe
npm install
cp .env.example .env
```

Fill in `.env` with your Firebase project's web app settings, then start it:

```bash
npx expo start
```

## Where things are

| Folder | What's in it |
|---|---|
| `app/(auth)` | Sign in and sign up |
| `app/(tabs)` | Home, accounts, add, transactions, reports |
| `src/features` | Accounts, categories, the profile, subscriptions, monthly limits and CSV |
| `src/context` | Who is signed in |
| `src/firebase` | The Firebase connection |
