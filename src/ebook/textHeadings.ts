const CHAPTER_PATTERN =
  /^(chapter|book|part|section|act|prologue|epilogue|introduction|preface)\b/i;

function looksLikeTocEntry(line: string) {
  return /(\.{2,}|…|\t)\s*\d*\s*$/.test(line) && /\d\s*$/.test(line);
}

function looksLikeHeading(line: string) {
  if (!line || line.length > 80) {
    return false;
  }

  if (/[.!?,;:]$/.test(line)) {
    return false;
  }

  if (looksLikeTocEntry(line)) {
    return false;
  }

  if (CHAPTER_PATTERN.test(line)) {
    return true;
  }

  const letters = line.replace(/[^A-Za-z]/g, "");

  return (
    letters.length >= 3 &&
    letters === letters.toUpperCase() &&
    line.split(/\s+/).length <= 10
  );
}

export function markPlainTextHeadings(text: string) {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const output: string[] = [];

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const trimmed = line.trim();
    const previousBlank = index === 0 || !lines[index - 1].trim();
    const nextBlank = index === lines.length - 1 || !lines[index + 1].trim();

    if (
      previousBlank &&
      nextBlank &&
      looksLikeHeading(trimmed) &&
      !trimmed.startsWith("#")
    ) {
      output.push(`# ${trimmed}`);
    } else {
      output.push(line);
    }
  }

  return output.join("\n");
}
