/** Files of the published WebAssembly host, from the `standaloneHost` plugin in vite.config.ts. */
declare module 'virtual:standalone-host' {
  const files: import('./engine').HostFiles;
  export default files;
}
