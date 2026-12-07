# SIMULAR (`سيميولار`) — Interactive CS Learning & Experimentation Prototype

An Arabic-first (RTL) & English (LTR) interactive Computer Science learning platform prototype built with **React**, **Vite**, **Monaco Editor**, **Motion**, and **Pyodide (WebAssembly Python in a dedicated Web Worker)**.

## Redesigned Brand & Product Experience

- **Visual Identity**: *"The Tactile Computation Lab"* — Dual-theme design system (**Lab Paper** warm daylight default + **Oscilloscope Slate** dark toggle), **State-Transition S-Mark** logo, **NIB** (`المِسبار نِب`) hardware logic-probe companion, and bidi-isolated technical typography (`IBM Plex Sans Arabic` + `Space Grotesk` + `JetBrains Mono`).
- **Complete Screen Suite**:
  1. **Landing (`landing`)**: Bilingual editorial hero + Live Predict-and-Verify Micro-Lab + 3 differentiators + Subject preview + Mansoura University FCI team colophon.
  2. **Explore (`explore`)**: Searchable/filterable Subject Catalog with bespoke blueprint schematics and Knowledge Bridge prerequisite notes.
  3. **Student Home (`home`)**: Continue Learning card, telemetry KPIs, and interactive Quick Trace Check with NIB.
  4. **Guided Lesson Lab (`lesson`)**: Unified Lab Bench joining Instruction/IDE and Live Visualization across **Stack (`LIFO` + real Pyodide Python IDE + 7-test Balanced Brackets grading)**, **Binary Search**, and **CPU Scheduling (`FCFS` & `Round Robin` Gantt)**.
  5. **Independent Free Workspace (`workspace`)**: Drag-and-drop / click-to-place reusable components (`Stack`, `Queue`, `Array`, `CPU Scheduler`), live input validation, complexity metrics, and `localStorage` Save/Load experiments.
  6. **Progress & Diagnosis (`progress`)**: Rule-classified mistake log, prediction accuracy, and Knowledge Bridge review triggers.
  7. **Design System (`design-system`)**: Live interactive brand & UI token showcase.

## Setup & Run

```bash
npm install
npm run dev
```

Lint & Production Build:

```bash
npm run lint
npm run build
```
