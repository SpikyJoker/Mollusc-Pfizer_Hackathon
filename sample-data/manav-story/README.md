# Manav demo recording

All people, notes and requests in this preset are fictional.

Start the prepared story with PowerShell:

```powershell
.\start-docker.ps1 -Demo
```

The launcher writes eight text files (six scan inputs and two historical library files) in real Windows folders. Demo scans check only the six demo source folders, use a separate hash history, and use a separate library. Ordinary files and the older sample dataset are not included.

| Location | File | Purpose |
| --- | --- | --- |
| Desktop/Mollusc demo | Meeting with Manav.txt | “Meet Manav tomorrow at midday.” This should produce a calendar event. |
| Documents/Work/Mollusc demo | RTB budget notes.txt | A supplier quote and budget approval dependency, demonstrating an organised note. |
| Downloads/Mollusc demo | Bike repair.txt | A believable personal note saved somewhere inconvenient. |
| Documents/Work/App preferences/Mollusc demo | Screen preferences.txt | App configuration: initial AI filtering and red exit animation. |
| Desktop/Reference pile/Mollusc demo | Garden journal.txt | Over 1,500 words: skipped as longer than approximately three pages. |
| Downloads/Unsorted/Mollusc demo | Untitled note.txt | Empty file: skipped without inference. |
| Documents/Mollusc/.demo/library/findingset-…-demo-manav | 1-Manav pay-rise request.txt | A previous finding, marked as saved seven days ago. |
| The previous findingset’s Originals folder | Manav pay-rise request.txt | The full request, dated fourteen days ago. |

Redirected Desktop/Documents locations are respected. The library records the previous note’s creation and processing dates and its source hash. The meeting date is tomorrow at noon relative to the day the script first runs. The launcher prints its exact date and all source locations.

Ordinary demo startup resumes the current run. It does not recreate a processed/recycled note or overwrite an edit. The seed receipt is `.mollusc/demo-seed.json`; it records exactly which files were generated. If the demo library has been deleted, startup automatically rebuilds the preset with fresh demo state.

For another rehearsal or recording, use:

```powershell
.\start-docker.ps1 -ResetDemo
```

This also enables demo mode. It recreates the six distributed source files, resets their dates to today, creates the historical pay-rise finding and original, and chooses a new isolated library run and hash history. Previous library runs are retained under `Documents/Mollusc/.demo/library/run-…`. Edited preset source notes are backed up in `.mollusc/demo-backups` before replacement. Ordinary documents and normal scan history are untouched. You do not need to delete containers, Docker volumes, or Documents/Mollusc. Refresh the app at its home page after resetting.

## Recording sequence

1. Open the Desktop meeting note in Notepad. Select its contents, type “Meet Manav tomorrow at midday.” and save. Close Notepad. This supplies the typing/saving filler footage.
2. For the failure scene, add a clock transition in the video editor and show this fictional email. Do not actually send it:

   Subject: Our meeting

   Hi, I’m here for our midday meeting. Are you still able to join? Please let me know if we need to rearrange. Best, Manav

3. Rewind the clock in the edit. Refresh Mollusc at `http://localhost:3000/`. Enable **Text files** and **Plain text (.txt)** in Scan settings if your saved settings have them disabled. Press **Start scan**.
4. Confirm the Manav calendar event and review the ordinary notes. Press **Done**, then finish the file choices. Keep **Archive for context** enabled for the meeting so collation retains the full original.
5. Open **View findings** to show the calendar event and saved notes. Its export button downloads the calendar item as `.ics`.
6. Open **Collate findings** and ask: “What is my meeting with Manav tomorrow likely to be about?” The two supporting originals should be the new meeting note and the older pay-rise request. Summaries are excluded because their sources are available.
7. Submit. The answer should describe a possible connection to Manav’s outstanding pay-rise request, with reasoning and tentative wording. The meeting note itself does not state an agenda, so this must remain an inference.
8. Accept the collated note. Show it under **Collated findings** in **View findings**, then open/export it. Collation exports plain text; use the original calendar item for calendar export.
9. Finish with the future-work graphic: background scanning to spread local hardware cost over the day, and a compact metadata index/context consolidation as the library grows. Neither is presented as implemented.

To return to normal scanning and your ordinary library:

```powershell
.\start-docker.ps1
```

Refresh the app after switching modes. Demo files remain where the script created them unless you move/recycle them during the story. Your ordinary library stays separate.
