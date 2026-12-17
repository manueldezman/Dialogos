# Specification Addendum

## Updates Since `voice_cloned_audiobook_app_full_spec.md`

**Purpose:** This document records only the specification decisions made
after the existing base specification. It is an addendum, not a
replacement. Keep the original specification and apply these updates to
it.

---

## 1. Document Format Detection and Processing

The app must support more than PDF documents.

When a user imports a file, the app must:

1. Detect the file type.
2. Select the appropriate processing method for that file type.
3. Extract the content and preserve its reading order.
4. Preserve available document structure.
5. Pass the extracted content into the app's shared reader and playback
   system.

Do not use one extraction method for every format.

The formats discussed are:

- **PDF:** Extract text from text-based PDFs. Use OCR for scanned
  PDFs.
- **EPUB:** Extract the content and use its available chapter and
  navigation structure.
- **HTML:** Parse the content and preserve available headings and
  structure.
- **TXT:** Extract plain text and identify paragraphs and chapter
  headings where possible. A TXT file can contain headings and a table
  of contents as ordinary text.
- **Audiobook audio:** Use the existing audio. Do not generate
  narration for it with Pocket TTS.

The exact list of supported formats and the implementation details for
each processor can be finalised during implementation. Do not treat this
list as a requirement to support every possible file format.

## 2. Normal Reading Experience

The app must support normal on-screen reading as well as audio playback.

Users must be able to open an imported document and read its extracted
content without starting narration.

The reader must use the content extracted by the format-specific
processing system. It must preserve the available reading order and
structure.

## 3. Chapter Heading Detection and Navigation

The app needs chapter headings for document navigation. It does not need
to identify every section heading.

- Use existing chapter information when the source format provides it.
- For example, use EPUB navigation information or audiobook chapter
  markers when available.
- When the source does not provide chapter information, use a suitable
  method to identify chapter headings.
- Use the resulting chapter structure for the table of contents and
  chapter navigation.

Chapter navigation remains separate from paragraph-level audio
generation.

## 4. Audiobook Text and Audio Synchronisation

Audiobook files already contain audio. The app must use that audio
instead of generating new narration with Pocket TTS.

The app must support synchronised text display while the audiobook
plays.

### 4.1 Transcript and timestamps

- Obtain a transcript and word-level timestamps from the audiobook
  audio through Deepgram's pre-recorded transcription service.
- If the user also imports the accompanying document, use that
  document's text for the reader display.
- Align the recognised words and their timestamps with the
  accompanying document text.
- Use the timestamps to highlight words as the audiobook plays.

### 4.2 Audio and text sources

The app must support these cases:

- **Audiobook only:** Use the transcript obtained from the audio for
  text display and synchronisation.
- **Audiobook plus accompanying document:** Display the accompanying
  document text and align it with the audiobook audio.

Do not send audiobook audio to Pocket TTS for narration generation.

**Deferred item:** The method for processing very large audiobook files
in smaller transcription units was discussed but deliberately left for
later. Do not treat a specific chunking method or file-size limit as an
approved requirement in this addendum.

## 5. Five-Paragraph Audio Batch Availability

This section clarifies the existing paragraph-level audio generation
workflow.

The app must generate audio and process timestamps one paragraph at a
time. However, it must make audio available for playback in groups of
five paragraphs.

The workflow is:

1. Select the next five paragraphs.
2. Generate the audio for each paragraph.
3. Process the word-level timestamps for each paragraph.
4. Save each paragraph's audio and timestamp data.
5. Do not make the batch available until all five paragraphs are ready.
6. Allow the user to start playback from the first paragraph in the
   ready batch.
7. While the user listens to the current batch, prepare the next five
   paragraphs.
8. Make the next batch available only when all five paragraphs in it
   are ready.
9. Repeat until the document is prepared.

Do not make a batch available as soon as its first paragraph is ready.
The user must not reach an unprepared paragraph within a batch that has
already become available.

If playback reaches the end of a ready batch and the next batch is not
ready, playback must wait until that next batch is ready.

The paragraph remains the unit of audio generation and timestamp
processing. The five-paragraph batch is the unit of playback
availability.

## 6. Research Notes

### 6.1 Purpose and organisation

The app must provide a Notes feature for collecting research points from
multiple documents under one named note.

A note represents a topic or area of research. It is not limited to one
document.

For example, a user may import five documents about one topic and save
relevant points from all five documents into the same note.

### 6.2 Creating and selecting a note

When the user highlights a passage and selects **Save to notes**:

- If the user has no existing notes, ask them to create a named note.
- After the user creates the note, allow them to save the selected
  passage and a personal comment.
- When the user saves another point later, show the list of existing
  notes.
- Allow the user to select an existing note.
- Allow the user to create a new note from this flow.

The user must be able to add points from different source documents to
the same note.

### 6.3 Saved point structure

Each saved point must contain both:

**Source passage**

- Store the passage selected by the user.
- Store a reference to the original document.
- Store the passage's exact location in that document.
- Provide a way to open the original document at that location.

**Personal comment**

- Store the user's own comment separately from the source passage.
- The comment can contain the user's explanation, interpretation,
  observation, or idea.

Do not combine the source passage and personal comment into one field.

### 6.4 Viewing and sorting points

When a user opens a note, show its saved points.

The default order must be the order in which the user added the points.

Allow the user to sort the points:

- **By time added:** Show the points in chronological order, with the
  option to view the oldest or newest first.
- **By document:** Group the points by their source document.

### 6.5 Managing notes and points

The Notes feature must support normal note-management operations.

At minimum, users must be able to:

- Create a note.
- Rename a note.
- Edit a note.
- Delete a note.
- Add points to a note.
- Edit saved points and their comments.
- Delete saved points.
- Organise saved points within their notes.

Deleting a saved point must not delete its source document.

Deleting a note must not delete its source documents.

### 6.6 Returning to the source

Every saved point must retain a persistent reference to its source
document and exact passage location.

When the user opens that reference:

1. Open the original document.
2. Navigate to the saved passage.
3. Make the passage easy to identify.

The reference must continue to work after the app closes and reopens.

If a source document is deleted, the app must handle its related saved
points without leaving unexplained broken references.

---

## 7. Integration Requirements

Apply these updates to the existing specification without replacing or
removing previously approved requirements.

In particular:

- Keep the existing React Native and Expo approach.
- Keep Pocket TTS for generated document narration.
- Keep Deepgram for voice conversations and transcription.
- Keep local storage for documents and generated playback assets.
- Keep the existing playback, conversation, and recovery requirements
  unless an update above changes them.
- Treat audiobook playback as a separate path from Pocket TTS
  narration.
- Integrate Notes with the document reader and document library.
- Preserve source references so notes can navigate back to the correct
  document and passage.

Do not infer additional product requirements from implementation
suggestions in this addendum. Where a detail is not specified, leave it
open for a later decision.
