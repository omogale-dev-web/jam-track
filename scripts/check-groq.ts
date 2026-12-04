// Makes one real generation request to confirm the key, model and output quality.
import { generateQuestions } from "../src/lib/generator";

async function main() {
  const questions = await generateQuestions(
    { topic: "Matrices", subtopic: null, difficulty: "Medium", types: ["MCQ", "NAT"], count: 2, minutes: 10 },
    [],
  );
  for (const q of questions) console.log(`\n[${q.type}] ${q.statement}\n`, q.options ?? "", q.correct);
  console.log("\nGroq is working.");
}

main().catch((e: Error) => {
  console.error("Groq check failed:", e.message);
  process.exit(1);
});
