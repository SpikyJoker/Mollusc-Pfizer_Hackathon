Feature: Scan local documents and review findings
  Background:
    Given an isolated workspace with a "normal" document

  Scenario: Review findings from a real backend scan
    When I start a scan
    Then I see the organised note and calendar event
    And the backend reports 1 processed file

  Scenario: Resume the current scan stage when returning from another page
    Given the model returns "slow"
    When I start a scan
    Then Scan navigation resumes progress and review while explicit home actions show the dashboard

  Scenario: Save a note with a chosen title without overwriting
    When I start a scan
    And I choose the note title "Project handover"
    And I save the note twice
    Then two separate text files contain the chosen title and note body

  Scenario: Download plain-text and calendar exports
    When I start a scan
    Then the text download contains the note body
    And the calendar download contains the event title and timing

  Scenario: Flag an event with missing timing
    Given the model returns "missing timing"
    When I start a scan
    Then the calendar date tag shows an unknown date
    And the date tag remains unknown before export

  Scenario: Show calendar timing in a corner tag
    When I start a scan
    Then the calendar timing is shown in a tag instead of the body

  Scenario: Complete a scan with no matching findings
    Given the model returns "empty findings"
    When I start a scan
    Then the no findings page clearly explains the empty result

  Scenario: Finish an entirely skipped scan without file choices and remember its files
    Given all documents are excluded by the initial AI check
    And I enable skipping previously processed content
    When I start a scan
    Then I can finish skipped files directly and avoid screening them again

  Scenario: Surface model failures and allow another scan
    Given the model returns "failure"
    When I start a scan
    Then I see a readable model error
    When I return to scan settings
    And the model returns "normal"
    And I start a scan
    Then I see the organised note and calendar event

  Scenario: Cancel an in-progress scan and retry its content
    Given the model returns "slow"
    When I start a scan
    And I cancel the running scan
    Then the backend reports cancellation after cleaning staged files
    When the model returns "normal"
    And I enable skipping previously processed content
    And I start a scan
    Then I see the organised note and calendar event

  Scenario: Keep scan progress visible while discovered files scroll
    Given the scan returns many file previews
    When I start a scan
    Then scan controls stay fixed while files scroll on desktop and mobile

  Scenario: Keep review decisions visible with long AI content
    Given the scan returns a long finding with AI justification
    When I start a scan
    Then review fills the viewport and long content scrolls without moving decisions

  Scenario: Skip content successfully processed by a previous scan
    When I start a scan
    And I complete review while keeping original files
    And I enable skipping previously processed content
    And I start a scan
    Then the backend reports 0 processed files
    And the no findings page clearly explains the empty result

  Scenario: Reprocess an edited document
    When I start a scan
    And I complete review while keeping original files
    And I enable skipping previously processed content
    And I edit the source document
    And I start a scan
    Then the backend reports 1 processed file

  Scenario: Keep download available after a folder save failure
    Given the destination is unwritable
    When I start a scan
    And I save the note
    Then I see a folder save error
    And the text download contains the note body

  Scenario: Exclude a directory and its children
    Given the document is in an excluded child directory
    When I start a scan
    Then the backend reports 0 found files

  Scenario: Filter out documents older than seven days
    Given the source document is eight days old
    When I start a scan
    Then the backend reports 0 found files

  Scenario: Continue past an unreadable document
    Given an invalid Word document exists beside the readable document
    When I start a scan
    Then I see the organised note and calendar event
    And a warning identifies the unreadable document

  Scenario: Show active final review work without counting skipped files as unfinished
    Given an invalid Word document exists beside the readable document
    And the model returns "slow review"
    When I start a scan
    Then review preparation shows activity and counts only eligible files

  Scenario: Reconnect after the backend becomes available
    Given the browser cannot reach the backend
    When I open the workspace
    Then starting a scan is disabled and a connection error is shown
    When the backend connection is restored
    Then I can start a scan

  Scenario: Save scan settings across a page reload
    When I change the destination folder
    And I reload the workspace
    Then the destination folder is preserved

  Scenario: Show unavailable connectors and prevent selecting them
    When I open scan settings
    Then Sticky Notes is marked unavailable and cannot be selected

  Scenario: Recover from a temporary polling connection failure
    Given the model returns "slow"
    When I start a scan
    And one progress request loses its connection
    Then the scan eventually opens the review page

  Scenario: Apply the selected file type filter
    Given only plain text files are selected
    When I start a scan
    Then the backend reports 0 found files

  Scenario: Include older documents when the recent filter is disabled
    Given the source document is eight days old
    When I disable the recent filter
    And I start a scan
    Then the backend reports 1 processed file

  Scenario: Do not expose results before a scan finishes
    Given the model returns "slow"
    When I start a scan
    Then results are unavailable while the scan is running

  Scenario: Report an unknown scan
    When I request a scan that does not exist
    Then the backend responds with error 404

  Scenario: Report inaccessible document locations instead of a successful empty scan
    Given the backend cannot access any document folders
    When I start a scan
    Then the scan fails with a document access explanation

  Scenario: Identify inaccessible source folders before scanning
    Given the backend cannot access any document folders
    When I reload the workspace
    Then I see a warning about inaccessible document folders

  Scenario: Show which host document locations are being checked
    When I open scan settings
    Then the source folder list identifies the fixture document directory

  Scenario: Do not invent meetings from an application settings file
    Given the source is a settings file containing only fullscreen=1
    When I start a scan
    Then the no findings page clearly explains the empty result
    And full finding analysis has not been called

  Scenario: Reject model findings whose evidence is absent from the document
    Given the model returns "invented evidence"
    When I start a scan
    Then the no findings page clearly explains the empty result
    And the backend reports 1 processed file

  Scenario: Reject invented calendar titles even when the model quotes a real passage
    Given the model returns "invented title"
    When I start a scan
    Then the review contains an organised note but no calendar events

  Scenario: Remove invented attendees and locations from a real event
    Given the model returns "invented attendees and location"
    When I start a scan
    Then I see the organised note and calendar event
    And the event has no invented attendees or location

  Scenario Outline: Reject invalid scan requests
    When I submit a scan with an invalid <field>
    Then the backend rejects it with validation error 422

    Examples:
      | field     |
      | app       |
      | file type |

  Scenario: Browse discovered files after a scan with no findings
    Given the model returns "empty findings"
    When I start a scan
    Then the no findings page clearly explains the empty result
    When I view the files found
    Then I can browse the original file and its preview
    When I return to the empty scan results
    Then the no findings page clearly explains the empty result
    When I use the primary home action
    Then I am back on the home page

  Scenario: Exclude hash matches from the discovered files view
    When I start a scan
    And I complete review while keeping original files
    And I enable skipping previously processed content
    And I start a scan
    Then the no findings page clearly explains the empty result
    When I view the files found
    Then the files view excludes the previously reviewed source file

  Scenario: Browse the empty file list and return home
    Given only plain text files are selected
    When I start a scan
    Then the no findings page clearly explains the empty result
    When I view the files found
    Then the files view explains that no files were found
    When I use the primary home action
    Then I am back on the home page

  Scenario: Show a discovered file in the platform file manager
    When I start a scan
    And I browse the files from the findings page
    And I reveal a discovered file
    Then the file manager action confirms success

  Scenario: Explain when the Docker file-manager helper is unavailable
    When I start a scan
    And I browse the files from the findings page
    And I reveal a file without the host helper
    Then the files page explains how to start the helper

  Scenario: Search discovered files and match all or any filters
    Given the workspace has files in today's folder and an older archive
    When I start a scan
    And I browse the files from the findings page
    And I search files for "previous"
    And I filter files to today's folder
    Then no files match the active filters
    When I match at least one file filter
    Then both source files are listed
    When I clear the file filters
    Then both source files are listed

  Scenario: Automatically identify and save related notes during a scan
    Given the workspace has files in today's folder and an older archive
    And the local AI identifies a relationship between those notes
    When I start a scan
    Then related notes appear automatically with both source files
    And the relationship and supporting notes are saved locally

  Scenario: Confirm and reject findings one at a time
    When I start a scan
    Then only one finding is shown with confirm and reject actions
    When I confirm the current finding
    Then the next finding is shown
    When I reject the current finding
    Then the decisions table opens automatically
    And the backend has one confirmed and one rejected finding
    When I open confirmed finding exports
    Then only the confirmed note can be exported

  Scenario: Keep changed rows in place until Apply
    When I start a scan
    And I open all findings
    And I filter the table to not decided
    And I mark the first table finding as confirmed
    Then both table rows remain visible
    And the backend still has no decisions
    When I apply the table changes
    Then only one undecided table row remains
    And the backend saves the confirmed decision

  Scenario: Correct a table misclick before applying
    When I start a scan
    And I open all findings
    Then the unapplied changes reminder is hidden
    When I mark the first table finding as confirmed
    Then the unapplied changes reminder is shown
    When I reset that table finding to not decided
    Then the unapplied changes reminder is hidden
    Then both table rows remain visible
    When I apply the table changes
    Then both table rows remain visible
    And the backend still has no decisions

  Scenario: Stage status filters until Apply
    When I start a scan
    And I open all findings
    And I select only the confirmed status filter
    Then both table rows remain visible
    When I apply the table changes
    Then no table findings match the applied filter

  Scenario: Preserve draft changes after an Apply failure
    When I start a scan
    And I open all findings
    And I mark the first table finding as confirmed
    And the next decision save fails
    And I apply the table changes
    Then the draft is retained with a readable save error
    When I apply the table changes
    Then the backend saves the confirmed decision

  Scenario: Source filters retain automatically related findings
    Given the workspace has files in today's folder and an older archive
    And the local AI identifies a relationship between those notes
    When I start a scan
    And I open all findings
    And I require all related source files in the table
    And I apply the table changes
    Then only the related finding matches the table

  Scenario: Inner and outer date filters cover related sources
    Given the workspace has files in today's folder and an older archive
    And the local AI identifies a relationship between those notes
    When I start a scan
    And I open all findings
    And I filter table sources to an inner range of today
    And I apply the table changes
    Then both table rows remain visible
    When I constrain the table outer range to today
    And I apply the table changes
    Then only one table row remains

  Scenario: Use creation date only when exporting an undated confirmed event
    Given the model returns "missing timing"
    And the source document is eight days old
    When I disable the recent filter
    And I start a scan
    Then the calendar export uses the source creation date as a labelled placeholder

  Scenario: Finish reviewing findings before starting a new scan
    When I start a scan
    And I return to scan settings
    Then a new scan is blocked until findings are reviewed
    When I continue reviewing findings
    And I confirm the current finding
    And I reject the current finding
    And I finish the findings process
    And I save the reviewed files and finish
    Then I can start a new scan

  Scenario: Finish from the findings table and export by title
    When I start a scan
    And I open all findings
    Then Done is disabled and the table has only back navigation
    When I export the first finding by title
    And I decide every table finding
    And the next decision save fails
    And I finish the findings process
    Then finishing stays on the table after a save error
    When I finish the findings process
    And I save the reviewed files and finish
    Then I can start a new scan

  Scenario: Retain findings across status filters and undo unsaved edits
    When I start a scan
    And I open all findings
    Then status filters preserve saved findings and undo restores the last applied state

  Scenario: Render Markdown findings with compact semantic formatting
    Given the scan returns a Markdown finding
    When I start a scan
    Then Markdown formatting is rendered inside the finding

  Scenario: Export a plain text note without source metadata or tags
    When I start a scan
    And I open all findings
    Then the overview downloads a plain text finding without source details or tags

  Scenario: Keep the undecided review queue aligned with saved overview decisions
    When I start a scan
    Then single review decisions immediately match the overview and reviewed items stay out of the queue

  Scenario: Read original file text in an on-demand modal
    When I start a scan
    Then original file content is available only through the source modal

  Scenario: Navigate original files with icons or view them all together
    Given a finding has two original source files
    When I start a scan
    Then the icon source viewer switches files and shows all files in a scrollable modal

  Scenario: Keep the settings card inside the dashboard viewport
    Then the dashboard stays fixed while its settings card scrolls

  Scenario: Keep timing out of titles and original files in a larger header control
    Given the calendar title repeats its scheduling information
    When I start a scan
    Then the title is concise and the larger file viewer is in the finding header

  Scenario: Keep dashboard geometry stable when scan settings toggle
    Then scan settings expand in height without changing dashboard width or position

  Scenario: Preserve and clean up reviewed files in the user library
    When I start a scan
    And I confirm the current finding
    And I reject the current finding
    And I open the post-review file choices
    Then cleanup defaults preserve processed originals and remove them from their old folders
    When I save the reviewed files and finish
    Then the library contains the confirmed finding and preserved original only

  Scenario: Keep skipped and AI-filtered files out of final file choices
    Given an invalid Word document exists beside the readable document
    And discovery includes an unrelated software document
    When I start a scan
    And I confirm the current finding
    And I reject the current finding
    And I open the post-review file choices
    Then only processed files appear in final choices and excluded originals are kept

  Scenario: Ask about the library without rewriting its files
    Given the Mollusc library contains an RTB project note
    When I start library collation
    Then question-led collation reads selected library files without changing them

  Scenario: Screen files during discovery and animate irrelevant content out
    Given discovery includes an unrelated software document
    When I start a scan
    Then the unrelated file tints red slides left fades and the remaining file moves up

  Scenario: Navigate between Scan and the separate Mollusc findings page
    Then header navigation separates scanning from the settings-free Mollusc page

  Scenario: Collation does not depend on Scan settings
    Given the Mollusc library contains an RTB project note
    And scan settings have no selected apps or file types
    When I start library collation
    Then question-led collation reads selected library files without changing them

  Scenario: Browse export and delete a finding after completion
    When I start a scan
    And I confirm the current finding
    And I reject the current finding
    And I open the post-review file choices
    And I save the reviewed files and finish
    And I open saved findings
    Then I can read export and recycle the saved finding without deleting archived context

  Scenario: Browse saved findings without an active scan
    Given the library already contains saved notes calendar events and archived originals
    When I open saved findings
    Then saved findings support search project and type filters with calendar export

  Scenario: Ask a focused question and explicitly select its supporting files
    Given the library contains two related notes and unrelated context
    When I ask a focused question about Casey
    Then I review retrieved files before the model runs and can exclude evidence
    When I collate both retrieved files
    Then the answer separates facts from assumptions with readable evidence and changes no files

  Scenario: Retry a question without losing evidence after Ollama fails
    Given the library contains two related notes and unrelated context
    When I ask a focused question about Casey
    Then an answer failure keeps the question and selected files for retry

  Scenario: Stop a focused answer without changing saved files
    Given the library contains two related notes and unrelated context
    When I ask a focused question about Casey
    Then I can stop an answer without changing any files

  Scenario: Keep unfinished file choices in pending history
    Given the library contains two related notes and unrelated context
    When I ask a focused question about Casey
    Then unfinished file choices resume from the animated history page

  Scenario: Delete pending collations directly from compact history
    Given the library contains two related notes and unrelated context
    When I ask a focused question about Casey
    Then pending history fits its content and can be deleted directly

  Scenario: Resume a pending review and export even after rejecting it
    Given the library contains two related notes and unrelated context
    When I ask a focused question about Casey
    Then a pending review survives leaving and can be rejected and exported immediately

  Scenario: Accept and save a collated finding
    Given the library contains two related notes and unrelated context
    When I ask a focused question about Casey
    Then accepting the collated finding saves it and removes it from pending history

  Scenario: Use readable meeting times without repeated participant labels
    Given the library contains two related notes and unrelated context
    When I ask a focused question about Casey
    Then collated times are readable and participant names are not repeated

  Scenario: Do not invent an agenda from a timing-only meeting note
    Given the library contains two related notes and unrelated context
    When I ask a focused question about Casey
    Then a timing-only note cannot supply an invented meeting agenda
