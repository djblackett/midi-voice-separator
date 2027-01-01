# Keyboard shortcuts

<!-- Generated from src/app/keyboard/keyboardCommands.ts. Do not edit by hand: run
     `npm run docs:shortcuts` after changing a binding. A unit test fails when this
     file is out of date. -->

Ctrl means Cmd on macOS, and Alt means Option. Letter keys are matched by the
character they type, so on a non-QWERTY layout they follow the printed letter;
punctuation keys (`[`, `]`, `,`, `.`, `=`) may need Shift or AltGr there.
Shortcuts never fire while a text field has focus.

## Both workspaces

### Help

| Keys | Command |
| --- | --- |
| ? | Keyboard shortcuts |
| Ctrl+K | Command palette |

### Session

| Keys | Command |
| --- | --- |
| Ctrl+S | Save session |

### Editing

| Keys | Command |
| --- | --- |
| Ctrl+Shift+Z | Redo |
| Ctrl+Z | Undo |

## Separation editor

### Selection & review

| Keys | Command |
| --- | --- |
| Esc | Clear selection, or leave paint mode |
| Shift+Tab | Previous flagged note |
| Tab | Next flagged note |
| E | Expand selection to the next musical object |
| Shift+E | Contract selection back down |

### Paint tools

| Keys | Command |
| --- | --- |
| P | Pencil tool |
| B | Brush tool |
| L | Lasso tool |
| W | Magic wand tool |
| F | Follow-line brush |
| [ | Smaller brush |
| ] | Larger brush |

### Voices

| Keys | Command |
| --- | --- |
| 1 ... 9 | Assign selection to a voice (or pick the paint voice) |

### Note repair

| Keys | Command |
| --- | --- |
| Up | Transpose note up a semitone |
| Down | Transpose note down a semitone |
| Left | Nudge note earlier |
| Right | Nudge note later |
| Shift+Left | Shorten note |
| Shift+Right | Lengthen note |
| Del or Backspace | Delete note |

### View

| Keys | Command |
| --- | --- |
| H | Toggle the confidence heatmap |
| A | Toggle arpeggio figures |
| T | Toggle voice threads |

### Comparison

| Keys | Command |
| --- | --- |
| Alt+A | Edit side A |
| Alt+B | Edit side B |

## Reconstruction workspace

### Part extraction

| Keys | Command |
| --- | --- |
| X | Extract or move selection to the destination track |
| U | Return selection to unassigned |
| T | Move selection to… (choose any track) |
| F | Focus the active track in the main editor, or return |
| G | Hide or show ghost notes behind the focused track |
| L | Hear only the active track (again to return) |
| R | Toggle rapid extraction |
| V | Next visibility mode (in focus: next ghost notes) |
| N | New destination track |
| Shift+N | New destination track from selection |
| [ | Previous destination track |
| ] | Next destination track |
| , | Keep only the short notes of the selection |
| . | Keep only the long notes of the selection |
| 1 ... 9 | Make a track the destination |
| M | Mute the destination track |
| S | Solo the destination track |
| Space | Play, or end playback |
| Shift+Space | Play again from the start of the loop or passage |
| C | Loop on or off (cycle); the region is kept |
| Shift+C | Loop the selected passage |
| < | Play slower |
| > | Play faster |
| Ctrl+C | Copy selected notes |
| Ctrl+V | Paste at playhead |
| Ctrl+Shift+V | Paste options (beat, bar or onset) |
| Shift+M | Mix + Selection (again to return) |
| I | Hear only the selected notes (again to return) |
| O | Hear all but the selected notes (again to return) |
| Ctrl+A | Select every selectable note shown |
| Ctrl+Shift+A | Select same pitch (every such note in the same part) |
| Ctrl+Left | Select the previous note |
| Ctrl+Right | Select the next note |
| Ctrl+Up | Select the next higher sounding note |
| Ctrl+Down | Select the next lower sounding note |
| Ctrl+Shift+Left | Extend selection to the previous note |
| Ctrl+Shift+Right | Extend selection to the next note |
| Ctrl+Shift+Up | Extend selection to a higher sounding note |
| Ctrl+Shift+Down | Extend selection to a lower sounding note |
| = or + | Zoom in on time |
| - | Zoom out on time |
| 0 | Show the whole piece |
| PageUp | Previous timeline page |
| PageDown | Next timeline page |
| Home | Center the timeline on the playhead |
| Ctrl+Shift+D | Reselect the previous selection |
| Ctrl+I | Invert the selection among the shown notes |
| Esc | Clear selection, then leave rapid extraction, note editing or the focused track |

### Selection tools

| Keys | Command |
| --- | --- |
| Z | Select… (musical objects, tools and rules) |
| Shift+E | Grow the selection to the next musical object |
| Shift+Z | Step back to the selection before growing |
| { | Smaller brush, or smaller pitch steps |
| } | Larger brush, or larger pitch steps |
| Shift+K | Musical structure: motifs, ostinatos, keys, chords |
| Shift+J | Suggestions for unassigned notes |
| Z, then C | Select the chord: notes starting and ending together |
| Z, then O | Select notes starting together |
| Z, then R | Select notes ending together |
| Z, then P | Select connected notes (close in pitch and time) |
| Z, then N | Select the line through the selection |
| Z, then A | Select the arpeggio |
| Z, then G | Select the bar |
| Z, then E | Select the same notes in other bars |
| Z, then U | Keep the highest sounding line of the selection |
| Z, then D | Keep the lowest sounding line of the selection |
| Z, then I | Select the notes in the loop |
| Z, then V | Select the notes in view |
| Z, then Q | Find notes by pitch, bar, length, channel and more |
| Z, then M | Box selection tool |
| Z, then L | Lasso selection tool |
| Z, then B | Brush selection tool |
| Z, then W | Connected-notes tool (magic wand) |
| Z, then F | Follow-line selection tool |
| Z, then 1 | Combine selections: new selection |
| Z, then 2 | Combine selections: add |
| Z, then 3 | Combine selections: remove |
| Z, then 4 | Combine selections: keep common notes |
| (command palette) | Evaluate the tools: record what worked (local only) |

### Note editing

| Keys | Command |
| --- | --- |
| E | Edit notes on the roll (tap to latch, hold for a moment) |
| Up or Alt+Up | Transpose the selection up a semitone |
| Down or Alt+Down | Transpose the selection down a semitone |
| Shift+Up or Alt+Shift+Up | Transpose the selection up an octave |
| Shift+Down or Alt+Shift+Down | Transpose the selection down an octave |
| Left or Alt+Left | Move the selection one snap step earlier |
| Right or Alt+Right | Move the selection one snap step later |
| Shift+Left or Alt+Shift+Left | Shorten the selected notes by one snap step |
| Shift+Right or Alt+Shift+Right | Lengthen the selected notes by one snap step |
| Del or Backspace | Delete the selected notes |
| J | Join selected same-pitch fragments |
| K | Split the selected notes at the playhead |
| Alt+Enter | Edit the selected notes' velocity |

### Sculpting (experimental)

| Keys | Command |
| --- | --- |
| Shift+T | Stretch the selected passage in time, or leave the tool |
| Enter | Apply the stretch |
| Shift+O | Hear the original (hold, or tap to stay on it) |

### Harmony

| Keys | Command |
| --- | --- |
| Y | Declare a key or mode, or close its panel |
| P | Select same pitch class |
| Q | Select notes outside the declared scale |
| Shift+Q | Keep only the selected notes outside the declared scale |
| D | Mark the selected notes outside the scale as intentional, or clear |
| W | Review the notes outside the scale, or close the review |
| H | Show or hide the harmony lane (chords and tonalities) |

### Reference recording

| Keys | Command |
| --- | --- |
| A | Switch between recording and MIDI (A/B) |
| Shift+A | Hear recording and MIDI together (again to return) |
| B | Show or hide the recording's waveform |
