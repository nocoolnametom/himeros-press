/**
 * Interactive input utilities
 *
 * Provides functions for reading user input from stdin.
 *
 * @module
 */

/**
 * Read a line of input from stdin
 *
 * @param prompt - Prompt to display
 * @returns User input (trimmed)
 */
export async function readLine(prompt: string): Promise<string> {
  // Write prompt
  const encoder = new TextEncoder();
  await Deno.stdout.write(encoder.encode(prompt));

  // Read line
  const decoder = new TextDecoder();
  const buf = new Uint8Array(1024);
  const n = await Deno.stdin.read(buf);

  if (n === null) {
    return "";
  }

  return decoder.decode(buf.subarray(0, n)).trim();
}

/**
 * Read multiple lines until Ctrl-C or empty line
 *
 * @param prompt - Prompt to display for each line
 * @param allowEmpty - Allow empty lines (default: false)
 * @returns Array of non-empty lines
 */
export async function readLines(
  prompt: string,
  allowEmpty = false,
): Promise<string[]> {
  const lines: string[] = [];

  while (true) {
    try {
      const line = await readLine(prompt);

      if (!allowEmpty && line === "") {
        break;
      }

      if (line !== "") {
        lines.push(line);
      }
    } catch (error) {
      // Ctrl-C or error
      if (error instanceof Deno.errors.Interrupted) {
        break;
      }
      throw error;
    }
  }

  return lines;
}

/**
 * Confirm a yes/no question
 *
 * @param prompt - Question to ask
 * @param defaultValue - Default value if user just presses enter
 * @returns true for yes, false for no
 */
export async function confirm(
  prompt: string,
  defaultValue = false,
): Promise<boolean> {
  const suffix = defaultValue ? " [Y/n] " : " [y/N] ";
  const response = await readLine(prompt + suffix);

  if (response === "") {
    return defaultValue;
  }

  return response.toLowerCase() === "y" || response.toLowerCase() === "yes";
}
