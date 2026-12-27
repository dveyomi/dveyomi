# Message for the canvas owner: add the name-suggestion boards

Paste this into a Claude session on the account that owns the "Voice entries journey" canvas
(https://claude.ai/artifact/VgmZWp2TVTz2jsjHknRrct).

---

Add four new boards to the "Voice entries journey" canvas. Change nothing else.

1. Fetch the branch claude/friendly-pasteur-w17o5g-namesuggest from github.com/dveyomi/dveyomi and
   open docs/design/canvas/new-boards/name-suggestions/.
2. Upload Flow-C2s1.dc.html, Flow-C2s2.dc.html, Flow-C2s3.dc.html and Flow-C2s4.dc.html to the
   canvas's project/ folder, unchanged.
3. In project/canvas.json, using canvas-entries.json from the same folder:
   - add the four entries under "boards";
   - add the four file names to "order", right after "Flow-C2.dc.html";
   - add the note "fl_u_C2s" under "notes", and its id at the end of "noteOrder".
   Keep every other entry as it is.
4. Open the canvas and check that the four boards sit in the C row, to the right of the existing
   boards, with the purple note under them, and that nothing else moved.
5. Reply with the canvas version after the upload.
