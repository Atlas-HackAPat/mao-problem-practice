# Problem Bank — Setup & File Guide

## Overview

A self-hosted, JavaScript-only study tool for competition mathematics.  
No backend required — open `index.html` in any modern browser (or serve via a local server).

---

## Directory Structure

```
problem-bank/
├── index.html
├── css/
│   └── style.css
├── js/
│   └── app.js
└── problems/
    ├── Theta/
    │   ├── questions/    ← problem files  (text or image)
    │   ├── answers/      ← answer files   (text only)
    │   └── solutions/    ← solution files (image or text)
    ├── Alpha/
    ├── Mu/
    ├── Stats/
    ├── AMC/
    └── AIME/
```

---

## File Naming Convention

All files follow the format:

```
XXX_T.ext
```

| Part  | Meaning                                        |
|-------|------------------------------------------------|
| `XXX` | Zero-padded 3-digit number: `001`, `002`, etc. |
| `T`   | File type: `P` (Problem), `A` (Answer), `S` (Solution) |
| `ext` | File extension (see below)                     |

### Examples

| File                                        | Meaning                          |
|---------------------------------------------|----------------------------------|
| `problems/Theta/questions/001_P.txt`        | Problem #1 as plain text         |
| `problems/Theta/questions/001_P.png`        | Problem #1 as a screenshot       |
| `problems/Theta/answers/001_A.txt`          | Answer to problem #1 (text only) |
| `problems/Theta/solutions/001_S.png`        | Solution screenshot for #1       |
| `problems/AIME/questions/042_P.jpg`         | AIME problem #42 as image        |
| `problems/AMC/answers/042_A.txt`            | AMC answer for #42               |

---

## File Types Supported

| Folder       | Type   | Extensions accepted                    |
|--------------|--------|----------------------------------------|
| `questions/` | Text   | `.txt`                                 |
| `questions/` | Image  | `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.svg` |
| `answers/`   | Text   | `.txt` only — **always required**      |
| `solutions/` | Image  | `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.svg` |
| `solutions/` | Text   | `.txt` (fallback if no image found)    |

> **Important:** The answer file (`XXX_A.txt`) must exist for a problem to appear.  
> The app discovers problems by scanning for answer files.

---

## Answer Matching

- Comparison is **case-insensitive** and **whitespace-trimmed**
- `x = 5`, `X = 5`, and `  x = 5  ` all match `x = 5`
- Write the answer exactly as you expect the student to type it

---

## Point System

| Result                  | Points |
|-------------------------|--------|
| Correct on 1st attempt  | +10    |
| Correct on 2nd attempt  | +5     |
| Both incorrect          | +0     |
| Streak bonus (every 3 first-try correct in a row) | +3 bonus |

---

## Running Locally

Because the app fetches files via `fetch()`, you need to serve it over HTTP.

**Quick options:**

```bash
# Python 3
python3 -m http.server 8080
# then open http://localhost:8080

# Node.js (npx)
npx serve .
```

Or use the VS Code Live Server extension.

---

## Topics

| ID     | Description                  |
|--------|------------------------------|
| Theta  | General Mathematics          |
| Alpha  | Algebra & Number Theory      |
| Mu     | Calculus & Analysis          |
| Stats  | Probability & Statistics     |
| AMC    | AMC 8 / 10 / 12              |
| AIME   | Invitational Exam            |
