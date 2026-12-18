import { fileURLToPath } from "node:url";
import { startCanvas } from "./serve-canvas.mjs";
import review from "../portal/api/review.js";

// Keep the local review database with the portal, outside the static export.
process.chdir(fileURLToPath(new URL("../portal/", import.meta.url)));
const { port } = await startCanvas(Number(process.env.PORT || 4174), {
  review,
});
console.log("http://127.0.0.1:" + port + "/painel");
