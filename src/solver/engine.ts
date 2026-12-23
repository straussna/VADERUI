import { Operation } from '../api/soluteTransport';

/** Files of the published WebAssembly host by name, each gzipped and base64-encoded. */
export type HostFiles = Record<string, string>;

/** Runs one operation: request JSON in, response JSON out. Throws with the solver's message for a rejected request. */
export type Engine = (operation: Operation, request: string) => string;

interface DotnetRuntime {
  getAssemblyExports(assembly: string): Promise<{
    VADERUI: { Program: { Simulate(request: string): string; Fit(request: string): string } };
  }>;
}

interface DotnetBuilder {
  withResourceLoader(load: (type: string, name: string) => string | Promise<Response>): DotnetBuilder;
  create(): Promise<DotnetRuntime>;
}

/** Starts the .NET runtime from `files`, with no network access, and returns the SoluteTransport operations. */
export async function startEngine(files: HostFiles): Promise<Engine> {
  const scripts: Record<string, string> = {};
  for (const name of Object.keys(files).filter((f) => f.endsWith('.js'))) {
    // The runtime resolves file names against its script's URL, which must be hierarchical; a blob: URL is not.
    const source = (await unpack(files[name]).text()).split('import.meta.url').join('"https://standalone.invalid/"');
    scripts[name] = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
  }
  const { dotnet } = (await import(/* @vite-ignore */ scripts['dotnet.js'])) as { dotnet: DotnetBuilder };
  const runtime = await dotnet
    .withResourceLoader((_, name) => scripts[name] ?? Promise.resolve(unpack(files[name])))
    .create();
  const { Program } = (await runtime.getAssemblyExports('VADERUI.Standalone')).VADERUI;
  const operations: Record<Operation, (request: string) => string> = {
    simulate: Program.Simulate,
    fit: Program.Fit,
  };
  return (operation, request) => operations[operation](request);
}

function unpack(file: string): Response {
  const bytes = Uint8Array.from(atob(file), (c) => c.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream, { headers: { 'Content-Type': 'application/wasm' } });
}
