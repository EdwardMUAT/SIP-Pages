FOCUSFLOW - FIXED STYLESHEET
============================

WHY YOUR CSS "WASN'T SHOWING UP"
The original styles.css was loading correctly, but it only contained
about 40 lines: a dark background, a 400px column, and tab hiding.
The polished FocusFlow design (fonts, cards, glowing timer, styled
buttons) lives inside FFlow.js, the React version, as embedded styles.
So the vanilla pages looked plain by design, not because of a bug.

WHAT CHANGED
styles.css has been rewritten as a full dark theme matching the React
version's design language: card-style tab panels, a glowing green
monospace timer, pill navigation buttons, styled task rows with hover
states, and stat cards on the analytics tab. It is a drop-in
replacement: every selector targets your existing HTML structure, so
index.html and app.js are unchanged (included here for convenience).

HOW TO USE
Replace your old styles.css with this one, keep it in the same folder
as index.html, and hard refresh (Ctrl+F5).
