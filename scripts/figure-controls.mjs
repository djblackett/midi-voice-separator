// Run the unmodified editor controls on the same blinded event arrays as Rust.
import { createServer } from "vite";
import { readFileSync } from "node:fs";

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
try {
  const load = (name) => server.ssrLoadModule(`/src/domain/midi/${name}.ts`);
  const { detectRepeatGroups } = await load("repeatGroups");
  const { buildBarGrid } = await load("barGrid");
  const { detectArpeggioFigures } = await load("arpeggioFigures");
  for (const events of JSON.parse(readFileSync(0, "utf8"))) {
    const notes = events.map(([startTick, endTick, pitch, channel, velocity], i) => ({
      id: String(i),
      startTick,
      endTick,
      durationTicks: endTick - startTick,
      pitch,
      channel,
      velocity,
      sourceTrackIndex: 0,
      voiceId: "",
    }));
    const ppq = 480;
    const durationTicks = Math.max(0, ...notes.map((n) => n.endTick));
    const grid = buildBarGrid({ ppq, durationTicks, timeSignatures: [] });
    const bars = detectRepeatGroups(notes, grid).map((g) =>
      g.noteIdsByBar.map((ids) => ids.map(Number)),
    );
    const cycles = detectArpeggioFigures(notes, { ppq }).map((f) => [
      f.noteIds.map(Number),
      f.period,
    ]);
    console.log(JSON.stringify({ bars, cycles }));
  }
} finally {
  await server.close();
}
