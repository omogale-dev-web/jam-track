# JAM TRACK

A private IIT JAM Mathematics examination app for Om, Nandini and Palak.
Next.js (App Router), TypeScript, Tailwind, Supabase PostgreSQL, Groq, KaTeX.

## Setup (about 15 minutes)

You need Node.js 20.9 or newer, a Supabase project and a Groq API key.

1. **Install**

       npm install

2. **Database.** In Supabase, open the SQL Editor, paste all of `supabase/schema.sql` and run it.

3. **Environment.** Copy `.env.example` to `.env.local` and fill it in.

   | Variable | Where it comes from |
   |---|---|
   | `SUPABASE_URL` | Supabase project settings, API |
   | `SUPABASE_SERVICE_ROLE_KEY` | Same page: the service-role (secret) key, not the anon key |
   | `GROQ_API_KEY` | console.groq.com, API Keys |
   | `SESSION_SECRET` | `openssl rand -base64 48`, or any random string of 32+ characters |

4. **Create the three students**

       npm run setup

   The three access codes are printed **once**. Send each student only their own.

5. **Check Groq** (makes one small real request)

       npm run check:groq

6. **Run**

       npm run dev          # http://localhost:3000

   For a production run: `npm run build && npm start`.

## Deploying so all three can use it

1. Push this folder to a **private** GitHub repository (`.env.local` is ignored by git).
2. Import it into Vercel and add the four variables under Environment Variables.
3. Share the site address. Each student enters their code once per device.

Generation can run for a few minutes. The route asks for up to 300 seconds, so keep Vercel's Fluid compute enabled (the default for new projects).

## Day to day

- **Lost code, or a code someone else has seen:** `npm run setup -- --reset Nandini`.
  This issues a new code and signs out that student's old devices.
- **Changing the AI model:** set `GROQ_MODEL`. The default is `openai/gpt-oss-120b`.
- Supabase may pause an unused free project. If the app stops loading after a break, resume it from the Supabase dashboard.

## Rules the app applies

| | |
|---|---|
| MCQ | 1 mark (Easy) or 2 marks (Medium, Hard). Wrong answer loses one third |
| MSQ | 2 marks, exact set required, no negative marking |
| NAT | 1 mark (Easy) or 2 marks, no negative marking. Integers must be exact; decimals allow ±0.01 |
| Attempts | One per student per test |
| Timer | Deadline set by the database. Saves are refused after it (3 s grace for requests in transit) |
| Unfinished attempts | Submitted at their deadline, the next time anyone opens a page |
| Accuracy | Correct ÷ attempted |
| Topic accuracy | Correct ÷ questions seen. Strong ≥ 70%, Weak < 40%, needs 3+ questions |
| Test size | Up to 20 questions |

## About AI-written questions

Every question is checked for structure, renderable mathematics and near-duplication. A second AI pass then solves it without seeing the key, and disagreements are discarded. This lowers the number of wrong answer keys but **does not eliminate them**: both passes use a model that can make the same mistake twice. Check any solution that looks suspicious.

If too few questions pass, nothing is saved and you can try again.

## Groq free-tier limits

At the time of writing the free plan allows roughly 8,000 tokens per minute and 200,000 per day for the default model. The app generates in batches of 4 and waits between them. Larger tests are slower and more likely to fail; 4 to 8 questions is a comfortable size.

## Security

- All database access is on the server with the service-role key. Row Level Security is on with no policies, so the public key can read nothing.
- Access codes are stored as salted scrypt hashes. Sessions are signed, httpOnly cookies.
- During an attempt the browser receives no answer keys, explanations or topic labels.
- Solutions appear to a student only after that student submits. Nothing stops a friend from telling another the answers.

## Code map

    supabase/schema.sql   tables, constraints, RLS and the atomic database functions
    scripts/              setup (student codes) and Groq check
    src/lib/              generation, validation, grading, analytics, sessions
    src/app/api/          sign in, generate, start, save, submit
    src/app/              pages
    tests/unit/           `npm test`
