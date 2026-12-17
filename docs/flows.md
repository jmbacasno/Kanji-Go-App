# Kanji Go — Application & Feature Flows

This document outlines the end-to-end user and state flows across every route in **Kanji Go**.

---

## 1. App Entry & Onboarding Flow (`/onboarding` → `/`)

`App.tsx` hydrates settings and progress from `localStorage` (`kanji-go-onboarding`) and IndexedDB (`KanjiGoTrackerDB`). First-time visitors are routed exclusively to `/onboarding` until `onboardingCompleted` becomes `true`.

```mermaid
flowchart TD
  Start["App Load / Route Request"] --> Guard{"settings.onboardingCompleted?"}
  Guard -- "true" --> Home["Redirect / Render AppShell + Home (/)"]
  Guard -- "false" --> Step1["Step 1: Welcome (/onboarding)"]

  Step1 -- "Import backup (JSON)" --> Validate{"Valid Backup JSON?"}
  Validate -- "No" --> Err["Show error; keep state unchanged"]
  Validate -- "Yes" --> Restore["Restore settings, progress & logs"] --> Home

  Step1 -- "Get started" --> Step2["Step 2: Pick a Goal (JLPT / School grades / All Jōyō)"]
  Step2 -- "Continue" --> Step3["Step 3: Mark Known Kanji (5-col grid / Select all / Clear)"]
  Step3 -- "Finish or Skip for now" --> Complete["Save goal, dailyTarget = 20,\nset marked kanji Mastered (reviews spread 7–35d),\nset onboardingCompleted = true"] --> Home
```

---

## 2. Home Dashboard Flow (`/`)

`HomePage` uses `useFocusNow()` (`focus` / `visibilitychange`) and mirrors the exact same daily review state as `/review`, displaying sections in a fixed order across 1-column mobile and 2-column desktop layouts.

```mermaid
flowchart TD
  Focus["Mount or Window Focus / Visibility Change"] --> Recheck["Refresh local todayKey & compute state"]
  Recheck --> Greeting["1. Greeting (+ Backup reminder if last export > 14 days)"]
  Greeting --> ReviewCard["2. Due for Review Card (mirrors /review state)"]

  ReviewCard -- "reviews-available" --> GoReview["Start review → /review"]
  ReviewCard -- "daily-goal-done" --> GoMore["Increase today's limit → /review?mode=more\nor Practice quiz → /quiz"]
  ReviewCard -- "all-caught-up / no-started" --> GoStudyOrQuiz["Study a new kanji → /kanji/:id\nor Practice quiz → /quiz"]

  Recheck --> GoalStreak["3. Accumulative Goal Progress (mastered / total) & Streak"]
  GoalStreak -- "100% mastered" --> NextGoal["Show congrats & switch to next goal CTA"]

  Recheck --> TodaysKanji["4. Today's Kanji (pinned all day: Study List first, then goal 'new')"]
  TodaysKanji -- "Study" --> Detail["/kanji/:id"]

  Recheck --> StudyList["5. Study List Count + 'Quizzes don't affect your progress'"]
  StudyList -- "Open list" --> LibStudy["/library?filter=study-list"]
  StudyList -- "Practice quiz" --> QuizStudy["/quiz?pool=study-list"]

  Recheck --> Stats["6. 5-Week Heatmap, Level Bars & Finish Estimate (7+ active days)"]
```

---

## 3. Flashcard Review & End-of-Day SRS Flow (`/review`)

Flashcard Review is the **only** feature that updates spaced-repetition schedules. The daily limit (default `20`) counts **unique kanji** reviewed across the whole local calendar day (`YYYY-MM-DD`), excludes retries, and resets automatically at midnight or when the app regains focus.

```mermaid
flowchart TD
  Enter["Open /review (or App Focus / ?mode=more)"] --> Compute["computeReviewDayState(todayKey, dailyLimit)"]

  Compute -- "No started kanji (status !== 'new')" --> S0["Start: 'Nothing to review yet'\n→ Study a new kanji (if available)"]
  Compute -- "Reviewed < limit & due > 0" --> S1["Start: Reviews available (remaining limit)\n→ Start review"]
  Compute -- "Reviewed >= limit & due > 0" --> S2["Overview: 'Daily goal done' + waiting count\n→ Increase today's limit (presets / custom) / Practice quiz"]
  Compute -- "Due == 0 (started > 0)" --> S3["Overview: 'お疲れさま — All caught up for today'\nReviewed today · Streak · Next date & count\n→ Study a new kanji / Practice quiz"]

  S1 -- "Start review" --> Q["Question Screen\n(Exit / Progress / Kanji / Space → Show answer)"]
  S2 -- "Add +N & review" --> Q

  Q -- "Show answer / Space" --> A["Answer Screen\n(Meaning, On/Kun, Example word, FSRS interval previews, Undo)"]

  A -- "1: Again" --> Again["FSRS Again (90% retention): streak 0, status = learning\nPersist immediately + record unique daily review\nRe-queue once at end as Retry (isRetry = true)"]
  A -- "2: Hard / 3: Good / 4: Easy" --> Pass["If !isRetry: update FSRS card (stability/difficulty/due),\nstreak + 1 (mastered at streak >= 3 or Easy >= 7d)\nPersist immediately + record unique daily review"]

  Again --> Next{"More items in queue?"}
  Pass --> Next
  A -- "Undo last answer" --> Restore["Restore previous record (with FSRS card), logs, daily tracker, queue & cursor"] --> A

  Next -- "Yes" --> Q
  Next -- "No" --> Compute
  Compute -. "after completed session" .-> Recap["Overview shows Session Complete recap\n(Remembered count · Forgotten + Study List)\nabove live All Caught Up / Daily Goal Done state"]
```

### Review Rules Summary
- **Never early**: Kanji are only due when their stored `nextReviewAt` local date is `<= todayKey`.
- **Queue priority**: Overdue started kanji first, capped by today's remaining limit (`dailyLimit + extraLimit - reviewedToday`, where `extraLimit` resets at midnight).
- **Single retry**: Forgotten cards return once at the end of the session; answering the retry does not change SRS intervals or increment the daily unique review count.
- **Study a new kanji**: Picks the first `'new'` kanji in the user's Study List, falling back to the current accumulative goal in learning order; hidden when none remain. Once marked **Learning**, it is immediately due **today** (Anki style).

---

## 4. Practice Quiz Flow (`/quiz`)

The Practice Quiz builds temporary drills without modifying any kanji's mastery status, streak, or SRS schedule. Completing a quiz only increments today's activity count for streak/heatmap tracking.

```mermaid
flowchart TD
  Setup["Phase 1: Setup (/quiz)\nSelect Pool (All / Needs Study / Study List)\nSelect Mode (Mixed / Kanji→Meaning / Meaning→Kanji /\nWord Meaning / Word Reading / Draw Kanji)\nSelect Length (5 / 10 / 20) & Sound On/Muted"] --> Start["Start Quiz"]

  Start --> Active["Phase 2: Active Question (cursor 1..N)"]
  Active --> CheckType{"Question Type?"}

  CheckType -- "Multiple Choice" --> MCQ["Pick 1 of 4 options (or keys 1–4)\nCorrect: chime + score++\nIncorrect: muted tone + track missedId"]
  CheckType -- "Draw Kanji (Stroke Recall)" --> Draw["Blank pad + Stroke-1 start arrow only\nMatch strokes in order (snaps to KanjiVG ink)\n3rd miss reveals dashed hint path\nClean finish → score++ | Used hint → missedId"]

  MCQ --> Advance["Enter / Space / Next Question"]
  Draw --> Advance

  Advance -- "More questions" --> Active
  Advance -- "Last question completed" --> Log["Play completion fanfare\nrecordQuizCompletion() (activity log only, no SRS change)"] --> Summary

  Summary["Phase 3: Summary\nFinal score % · Missed kanji list\n→ Add missed kanji to Study List\n→ Run Another Quiz"]
```

---

## 5. Kanji Detail, Study & Per-Kanji Practice Flow (`/kanji/:id`)

Each kanji detail page provides a **Study Info** mode and a focused **Practice** mode, alongside Prev/Next character navigation.

```mermaid
flowchart LR
  Detail["Kanji Detail (/kanji/:id)"] --> Tabs{"View Tab"}

  Tabs -- "Study Info" --> Info["Animated KanjiVG Stroke Player\nOn/Kun readings, Mnemonic, Vocab examples\nToggle Study List\nManual Status: New / Learning (due today) / Mastered"]

  Tabs -- "Practice" --> Stage1["Step 1: Guided Stroke Drag\nDrag red arrow handle along each stroke in order\n(or Skip to Quiz)"]
  Stage1 --> Stage2["Step 2: 5-Question Quiz\n1. Kanji → Meaning\n2. Kanji → Reading\n3. Word in Context (Meaning)\n4. Word in Context (Reading)\n5. Draw Kanji (Stroke Recall)"]
  Stage2 --> Stage3["Step 3: Summary\nLogs practice activity (no SRS interval change)\nOptional Mark Learning / Mastered · Practice Again · Next Kanji"]
```

---

## 6. Library Browse, Filter & Bulk Multi-Select Flow (`/library`)

`LibraryPage` renders `漢字一覧` in a responsive grid (5 columns on mobile, auto-fill on desktop) loaded in 60-tile batches while preserving search, filters, and scroll position in store state across `/kanji/:id` visits.

```mermaid
flowchart TD
  Open["Open /library (or /library?filter=study-list)"] --> Controls["Search (kanji / meaning / kana / romaji across all levels)\nLevel filter (defaults to active goal '(your goal)')\nStatus filter (All / New / Learning / Mastered / Study List)\nSort (Learning order / Frequency / Stroke count / Recently updated)"]

  Controls -- "Mobile Filter/Sort" --> Sheet["Open Bottom Sheet → Stage filters → Reset or Apply"] --> Grid
  Controls -- "Desktop Toolbar / Search" --> Grid["Render Matching Kanji Grid (60/batch + Clear filters empty state)"]

  Grid -- "Normal tap" --> GoDetail["Open /kanji/:id (preserves filter & scrollY)"]
  Grid -- "'Select' button or mobile long-press" --> SelectMode["Multi-Select Mode\nSelect all · Clear · Tap tiles · Cancel"]

  SelectMode -- "New" --> BulkNew["Clear review dates + return to 'new'"] --> UndoBar["Show Undo option"]
  SelectMode -- "Learning" --> BulkLearn["All due today (paced by daily limit in Review)"] --> UndoBar
  SelectMode -- "Mastered" --> BulkMast["Spread reviews over 7–35 days"] --> UndoBar
```

---

## 7. Text Scanner & Settings / Backup Flows (`/scanner`, `/settings`)

- **Japanese Text Scanner (`/scanner`)**:
  1. Paste Japanese text (or load a sample passage) → regex extracts unique kanji characters.
  2. Characters are split into **In Your Deck** (showing mastery status and `% Known`) and **Outside Starter Deck**.
  3. Tap **Add Unknown to Study List** to queue unmastered deck kanji, or tap any outside-deck kanji to preview its live KanjiVG stroke animation.
- **Settings & Backup (`/settings`)**:
  1. Update active **Study Goal** or **Daily Target** (`5 / 10 / 15 / 20` or custom `1–50`).
  2. Toggle **Theme** (`Washi Light` / `Sumi Dark`) and **Quiz Sound Effects**.
  3. **Export Backup** downloads a timestamped JSON file and updates `lastBackupExportAt` (clearing any >14-day Home reminder); **Import Backup** validates the JSON schema before restoring IndexedDB + `localStorage`.
  4. **Reset All Data** uses a two-step confirmation before wiping IndexedDB and returning to `/onboarding`.
