// Compresses assets/models/*.glb in place, after build_peter.py or build_shore.py. Needs, in any folder above this one:
//   npm i @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer
import { statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";

const files = process.argv.length > 2 ? process.argv.slice(2)
  : ["peter", "shore"].map((name) => fileURLToPath(new URL(`../assets/models/${name}.glb`, import.meta.url)));
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
for (const file of files) {
  const model = await io.read(file);
  await model.transform(dedup(), weld(), prune({ keepLeaves: true }), meshopt({ encoder: MeshoptEncoder, level: "high" }));
  await io.write(file, model);
  console.log(`${(statSync(file).size / 1024).toFixed(0)} KB`);
}
