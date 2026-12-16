import { prisma } from "../../database/index.js";
import { importProblemCatalogue } from "./catalogue.js";

const args = process.argv.slice(2);
const unknownArgs = args.filter((arg) => arg !== "--force");

if (unknownArgs.length > 0) {
  console.error("Usage: npm run catalogue:import --workspace server -- --force");
  process.exitCode = 1;
} else {
  try {
    const result = await importProblemCatalogue({ force: args.includes("--force") });
    console.log("Catalogue import completed", result);
  } catch (error) {
    console.error("Catalogue import failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}

await prisma.$disconnect();
