/** Vite's `?raw` imports give a file's text (used by src/fileSize.test.ts). */
declare module '*?raw' {
  const source: string;
  export default source;
}
