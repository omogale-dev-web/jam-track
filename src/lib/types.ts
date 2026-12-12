export const STUDENT_NAMES = ["Om", "Nandini", "Palak"] as const;
export type StudentName = (typeof STUDENT_NAMES)[number];

export const QUESTION_TYPES = ["MCQ", "MSQ", "NAT"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

/** Official IIT JAM paper: Section A = MCQ, Section B = MSQ, Section C = NAT. */
export const SECTION_OF: Record<QuestionType, "A" | "B" | "C"> = { MCQ: "A", MSQ: "B", NAT: "C" };
export const SECTION_TITLE: Record<"A" | "B" | "C", string> = {
  A: "Section A · MCQ",
  B: "Section B · MSQ",
  C: "Section C · NAT",
};
/** Questions in the official 60-question paper: 30 MCQ, 10 MSQ, 20 NAT. Used to split a shorter test the same way. */
export const PAPER_SPLIT: Record<QuestionType, number> = { MCQ: 30, MSQ: 10, NAT: 20 };

export const DIFFICULTIES = ["Easy", "Medium", "Hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

/** Sections and headings as in the official IIT JAM 2027 Mathematics (MA) syllabus. */
export const SYLLABUS = {
  "Real Analysis": ["Sequences and Series of Real Numbers", "Functions of One Real Variable"],
  "Multivariable Calculus and Differential Equations": [
    "Functions of Two or Three Real Variables",
    "Integral Calculus",
    "Differential Equations",
  ],
  "Linear Algebra and Algebra": ["Basic Algebra", "Matrices", "Finite Dimensional Vector Spaces", "Groups"],
} as const;

export const TOPICS: readonly string[] = Object.values(SYLLABUS).flat();
export const MIXED_TOPIC = "Full Syllabus (Mixed)";

/** What each heading contains, from the official syllabus. Sent to the AI so questions stay inside it. */
export const SCOPE: Record<string, string> = {
  "Sequences and Series of Real Numbers":
    "convergence of sequences; bounded and monotone sequences; Cauchy sequences; Bolzano-Weierstrass theorem; absolute convergence; comparison, ratio and root tests; power series of one real variable, radius and interval of convergence, term-wise differentiation and integration",
  "Functions of One Real Variable":
    "limit; continuity; intermediate value property; differentiation; Rolle's theorem; mean value theorem; L'Hospital rule; Taylor's theorem and series; maxima and minima; Riemann (definite) integrals and their properties; fundamental theorem of calculus",
  "Functions of Two or Three Real Variables": "limit; continuity; partial derivatives; total derivative; maxima and minima",
  "Integral Calculus":
    "double and triple integrals; change of order of integration; surface areas and volumes using double integrals; volumes using triple integrals",
  "Differential Equations":
    "Bernoulli's equation; exact equations; integrating factors; orthogonal trajectories; homogeneous equations; separation of variables; second-order linear equations with constant coefficients; variation of parameters; Cauchy-Euler equation",
  "Basic Algebra": "permutations and combinations; binomial theorem",
  "Matrices": "systems of linear equations; rank; nullity; rank-nullity theorem; inverse; determinant; eigenvalues; eigenvectors",
  "Finite Dimensional Vector Spaces":
    "linear independence; basis; dimension; linear transformations; matrix representation; range space; null space; rank-nullity theorem",
  "Groups":
    "cyclic, abelian and non-abelian groups; permutation groups; normal subgroups; quotient groups; Lagrange's theorem for finite groups; group homomorphisms",
};

/** Names used by earlier versions, so old tests count under the same topic. */
export const RENAMED_TOPICS: Record<string, string> = {
  "Sequences and Series": "Sequences and Series of Real Numbers",
  "Functions of Several Variables": "Functions of Two or Three Real Variables",
  "Vector Spaces and Linear Transformations": "Finite Dimensional Vector Spaces",
  "Group Theory": "Groups",
};

/** The syllabus headings covered by a choice: everything, one section, or one heading. */
export function topicsFor(choice: string): readonly string[] {
  if (choice === MIXED_TOPIC) return TOPICS;
  if (Object.hasOwn(SYLLABUS, choice)) return SYLLABUS[choice as keyof typeof SYLLABUS];
  return TOPICS.includes(choice) ? [choice] : [];
}

export const LIMITS = {
  minQuestions: 1,
  maxQuestions: 20,
  minMinutes: 5,
  maxMinutes: 180,
  maxSubtopic: 80,
} as const;

export const OPTION_KEYS = ["A", "B", "C", "D"] as const;
export type OptionKey = (typeof OPTION_KEYS)[number];

/** MCQ/MSQ: chosen letters. NAT: the number as typed. */
export type Answer = OptionKey[] | string;
export type CorrectAnswer = { keys: OptionKey[] } | { value: number; min: number; max: number };

export interface Student {
  id: string;
  name: StudentName;
}

export interface Exam {
  id: string;
  title: string;
  topic: string;
  subtopic: string | null;
  difficulty: Difficulty;
  duration_minutes: number;
  question_count: number;
  max_score: number;
  created_by: string;
  created_at: string;
}

/** Safe to send to the browser during an examination. */
export interface PublicQuestion {
  id: string;
  position: number;
  type: QuestionType;
  statement: string;
  options: string[] | null;
  marks: number;
  negative_marks: number;
}

/** Server only until the student has submitted. */
export interface FullQuestion extends PublicQuestion {
  correct: CorrectAnswer;
  explanation: string;
  topic: string;
  difficulty: Difficulty;
}

export interface Attempt {
  id: string;
  exam_id: string;
  student_id: string;
  started_at: string;
  deadline: string;
  submitted_at: string | null;
  graded_at: string | null;
  score: number | null;
  max_score: number | null;
  correct_count: number | null;
  incorrect_count: number | null;
  unanswered_count: number | null;
  accuracy: number | null;
  time_taken_seconds: number | null;
}

export interface ResponseRow {
  attempt_id: string;
  question_id: string;
  answer: Answer | null;
  marked: boolean;
  is_correct: boolean | null;
  marks_awarded: number | null;
}

export const PUBLIC_QUESTION_COLUMNS = "id,position,type,statement,options,marks,negative_marks";

/** A test stays in Available this long after it is created, even for students who have submitted it. */
export const OPEN_HOURS = 4;
